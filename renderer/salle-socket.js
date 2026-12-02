// Drop-in replacement for the Socket.IO client the pages used with the old Express server.
// It keeps the same emit(event, data) / on(event, callback) interface, and runs each former
// server handler here on top of Firebase Realtime Database:
//
//   salles/$salle/proprietaire     uid of the host who created the room
//   salles/$salle/titre, statut    room title and status ('' | 'ouvert' | 'ferme')
//   salles/$salle/donnees          room state as a JSON string (host writes, everyone reads)
//   salles/$salle/prive            host-only JSON string: written answers ({ textes })
//   salles/$salle/textesJoueurs    $uid -> JSON string of that player's own recorded answers
//   salles/$salle/presence         $uid/$connexion -> { nom, avatar }, removed on disconnect
//   salles/$salle/evenements       events broadcast to everyone in the room
//   salles/$salle/animateur        host-only inbox: buzzes and written answers from players
//   salles/$salle/diagnostics      $uid -> that device's clock figures, for Nerd View
//   salles/$salle/manches          $opening -> a round: every light-up and every buzz received
//   salles/$salle/essais           Sync flash and Tap test runs, with each device's result
//
// database.rules.json enforces who may read and write each path.

import {
	ref, push, set, remove, get, update, onValue, onChildAdded, onDisconnect,
	query, orderByKey, startAfter, endAt, runTransaction, serverTimestamp
} from 'firebase/database'
import { db, obtenirUtilisateur } from './firebase'
import { demarrerHorloge, maintenant, abonnerHorloge, etatHorloge } from './horloge'
import * as v from './validation'

const cheminSalle = (salle, ...parties) => ['salles', salle, ...parties].join('/')

// Firebase push keys start with the creation time in a sortable base-64 encoding.
// This builds the smallest key for a given time, to select events older than it.
const CARACTERES_CLE = '-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz'
const cleDepuisDate = (date) => {
	let cle = ''
	for (let i = 0; i < 8; i++) {
		cle = CARACTERES_CLE.charAt(date % 64) + cle
		date = Math.floor(date / 64)
	}
	return cle
}

const dureeConservationEvenements = 60 * 60 * 1000

export const salleValide = (salle) => typeof salle === 'string' && /^[0-9a-f]{16}$/.test(salle)

class SalleSocket {
	constructor () {
		this.ecouteurs = new Map()
		this.ecouteursIo = new Map()
		this.io = {
			on: (evenement, callback) => this._ajouter(this.ecouteursIo, evenement, callback)
		}
		this.uid = ''
		this.salle = ''
		this.proprietaire = ''
		this.connexion = ''
		this.profil = { nom: '', avatar: '' }
		this.dansSalle = false
		this.presence = new Map()
		this.desabonnements = []
		this.file = Promise.resolve()
		this.etaitConnecte = false
		this.desabonnementConnexion = null
	}

	on (evenement, callback) {
		this._ajouter(this.ecouteurs, evenement, callback)
	}

	off (evenement, callback) {
		const liste = this.ecouteurs.get(evenement)
		if (!liste) return
		this.ecouteurs.set(evenement, callback ? liste.filter((c) => c !== callback) : [])
	}

	// Actions run one at a time, in order, like the per-room lock on the old server.
	emit (evenement, donnees) {
		this.file = this.file
			.then(() => this._traiter(evenement, donnees))
			.catch((err) => {
				console.error('[buzzit]', evenement, err)
				this._local('erreur')
			})
		return this
	}

	_ajouter (carte, evenement, callback) {
		if (!carte.has(evenement)) carte.set(evenement, [])
		carte.get(evenement).push(callback)
	}

	_local (evenement, ...args) {
		for (const callback of this.ecouteurs.get(evenement) || []) {
			try {
				callback(...args)
			} catch (err) {
				console.error('[buzzit]', evenement, err)
			}
		}
	}

	_localIo (evenement) {
		for (const callback of this.ecouteursIo.get(evenement) || []) {
			try {
				callback()
			} catch (err) {
				console.error('[buzzit]', evenement, err)
			}
		}
	}

	async _traiter (evenement, d) {
		if (!this.uid) {
			const utilisateur = await obtenirUtilisateur()
			this.uid = utilisateur.uid
			this._surveillerConnexion()
			demarrerHorloge()
		}
		switch (evenement) {
		case 'modifierlangue':
			return
		case 'connexion':
			return this._connexion(d)
		case 'deconnexion':
			return this._deconnexion()
		case 'informations':
			return this._informations(d)
		case 'reponse':
			return this._versAnimateur('reponse', d)
		case 'texte':
			if (!v.verifierChaine(d?.texte, v.longueurMaxTexte)) return
			return this._versAnimateur('texte', d)
		}
		// Every other event is a host action on a room the host owns.
		const salle = typeof d === 'string' ? d : d?.salle
		if (!(await this._verifierAnimateur(salle))) return this._local('erreur')
		const action = this['_' + evenement]
		if (typeof action !== 'function') return
		return action.call(this, d)
	}

	// ---- Room membership and presence ----

	async _preparerSalle (salle) {
		if (!salleValide(salle)) return false
		if (this.salle === salle) return true
		this._arreterEcoute()
		const proprietaire = await get(ref(db, cheminSalle(salle, 'proprietaire')))
		if (!proprietaire.exists()) return false
		this.salle = salle
		this.proprietaire = proprietaire.val()
		return true
	}

	async _verifierAnimateur (salle) {
		if (!(await this._preparerSalle(salle))) return false
		return this.proprietaire === this.uid
	}

	async _connexion (d) {
		const salle = d?.salle
		if (!(await this._preparerSalle(salle))) return this._local('erreursalle')
		if (!v.verifierInformations(d.nom, d.avatar)) return this._local('erreur')
		this.profil = { nom: d.nom, avatar: d.avatar }
		const premiereFois = !this.dansSalle
		this.dansSalle = true
		await this._ecrirePresence()
		if (premiereFois) {
			await this._ecouterSalle()
			this._partagerStatsEnContinu()
		}
		const instantane = await get(ref(db, cheminSalle(salle, 'presence')))
		this._remplacerPresence(instantane.val() || {})
		this._local('connexion', {
			utilisateurs: this._listeUtilisateurs(),
			utilisateur: { identifiant: this.uid, nom: this.profil.nom, avatar: this.profil.avatar }
		})
	}

	async _ecrirePresence () {
		if (!this.connexion) {
			this.connexion = push(ref(db, cheminSalle(this.salle, 'presence', this.uid))).key
		}
		const refPresence = ref(db, cheminSalle(this.salle, 'presence', this.uid, this.connexion))
		await onDisconnect(refPresence).remove()
		await set(refPresence, { nom: this.profil.nom, avatar: this.profil.avatar, t: serverTimestamp() })
	}

	async _deconnexion () {
		if (!this.salle || !this.dansSalle || !this.connexion) return
		this.dansSalle = false
		await remove(ref(db, cheminSalle(this.salle, 'presence', this.uid, this.connexion)))
	}

	async _informations (d) {
		if (!this.salle || d?.salle !== this.salle || !this.dansSalle) return this._local('erreur')
		if (!v.verifierInformations(d.nom, d.avatar)) return this._local('erreur')
		this.profil = { nom: d.nom, avatar: d.avatar }
		await this._ecrirePresence()
		this._partagerStats(etatHorloge())
		await this._diffuser('informations', [{ identifiant: this.uid, nom: d.nom, avatar: d.avatar }], true)
	}

	// Reduce presence ($uid -> $connexion -> profile) to one profile per user, newest connection first.
	_profilDepuisConnexions (connexions) {
		let profil = null
		for (const valeur of Object.values(connexions || {})) {
			if (valeur && (!profil || (valeur.t || 0) > (profil.t || 0))) profil = valeur
		}
		return profil
	}

	_remplacerPresence (presence) {
		this.presence = new Map()
		for (const [uid, connexions] of Object.entries(presence)) {
			const profil = this._profilDepuisConnexions(connexions)
			if (profil) this.presence.set(uid, { identifiant: uid, nom: profil.nom || '', avatar: profil.avatar || '' })
		}
	}

	_listeUtilisateurs () {
		return [...this.presence.values()].map((u) => ({ ...u }))
	}

	async _ecouterSalle () {
		const salle = this.salle
		const debut = push(ref(db, cheminSalle(salle, 'evenements'))).key

		// Presence: report joins and departures of other users, like the old 'connexion' / 'deconnexion' broadcasts.
		let presenceInitialisee = false
		this.desabonnements.push(onValue(ref(db, cheminSalle(salle, 'presence')), (instantane) => {
			const avant = this.presence
			this._remplacerPresence(instantane.val() || {})
			if (!presenceInitialisee) {
				// The first snapshot is the starting point: _connexion reports it as one 'connexion'.
				presenceInitialisee = true
				return
			}
			for (const [uid, utilisateur] of this.presence) {
				if (uid !== this.uid && !avant.has(uid)) {
					this._local('connexion', { utilisateurs: this._listeUtilisateurs(), utilisateur: { ...utilisateur } })
				}
			}
			for (const uid of avant.keys()) {
				if (uid !== this.uid && !this.presence.has(uid)) this._local('deconnexion', uid)
			}
		}))

		// The Playroom was deleted (its status disappears): report it once and stop listening.
		let statutVu = false
		this.desabonnements.push(onValue(ref(db, cheminSalle(salle, 'statut')), (instantane) => {
			if (instantane.exists()) {
				statutVu = true
			} else if (statutVu) {
				this._quitterSalleSupprimee()
				this._local('sallesupprimee')
			}
		}))

		// Broadcast events, starting from now.
		const evenements = query(ref(db, cheminSalle(salle, 'evenements')), orderByKey(), startAfter(debut))
		this.desabonnements.push(onChildAdded(evenements, (instantane) => {
			const e = instantane.val()
			if (!e || typeof e.type !== 'string') return
			if (e.exclure && e.de === this.uid) return
			const args = v.analyserJSON(e.args, [])
			if (!Array.isArray(args)) return
			if (e.type === 'informations') {
				// Only the user themself may announce their own name and avatar.
				if (!args[0] || args[0].identifiant !== e.de) return
				if (this.proprietaire === this.uid) {
					this.file = this.file.then(() => this._enregistrerInformations(args[0])).catch((err) => console.error('[buzzit]', err))
				}
			} else if (e.de !== this.proprietaire) {
				return
			}
			this._local(e.type, ...args)
		}))

		if (this.proprietaire === this.uid) {
			// Host inbox: buzzes and written answers, in the order the database received them.
			const boite = query(ref(db, cheminSalle(salle, 'animateur')), orderByKey(), startAfter(debut))
			this.desabonnements.push(onChildAdded(boite, (instantane) => {
				const e = instantane.val()
				remove(instantane.ref).catch(() => {})
				if (!e || !['reponse', 'texte'].includes(e.type)) return
				const donnees = v.analyserJSON(e.args, null)
				if (!donnees || donnees.identifiant !== e.de || donnees.salle !== salle) return
				if (e.type === 'reponse') donnees.recu = typeof e.t === 'number' ? e.t : null
				this._local(e.type, donnees)
			}))
			this._nettoyerAnciensEvenements(salle).catch(() => {})
		}
	}

	// The Playroom no longer exists: stop listening and stop restoring presence in it.
	_quitterSalleSupprimee () {
		if (this.connexion) {
			onDisconnect(ref(db, cheminSalle(this.salle, 'presence', this.uid, this.connexion))).cancel().catch(() => {})
		}
		// Unsubscribe after the current event has been handled.
		setTimeout(() => {
			this._arreterEcoute()
			this.salle = ''
			this.proprietaire = ''
		}, 0)
	}

	_arreterEcoute () {
		this.desabonnements.forEach((desabonner) => desabonner())
		this.desabonnements = []
		this.presence = new Map()
		this.dansSalle = false
		this.connexion = ''
		this.statsArmees = false
	}

	// Fire 'reconnect' after a dropped connection comes back, as Socket.IO did, and restore presence.
	_surveillerConnexion () {
		if (this.desabonnementConnexion) return
		this.desabonnementConnexion = onValue(ref(db, '.info/connected'), (instantane) => {
			const connecte = instantane.val() === true
			if (connecte && this.etaitConnecte === false && this.dejaConnecte) {
				if (this.dansSalle) {
					this.statsArmees = false
					this._ecrirePresence().catch(() => {})
					this._partagerStats(etatHorloge())
				}
				this._localIo('reconnect')
			}
			if (connecte) this.dejaConnecte = true
			this.etaitConnecte = connecte
		})
	}

	async _nettoyerAnciensEvenements (salle) {
		const limite = cleDepuisDate(Date.now() - dureeConservationEvenements)
		for (const branche of ['evenements', 'animateur']) {
			const anciens = await get(query(ref(db, cheminSalle(salle, branche)), orderByKey(), endAt(limite)))
			const suppressions = {}
			instantaneCles(anciens).forEach((cle) => {
				suppressions[cle] = null
			})
			if (Object.keys(suppressions).length > 0) {
				await update(ref(db, cheminSalle(salle, branche)), suppressions)
			}
		}
	}

	// ---- Sending ----

	async _diffuser (type, args, exclure = false) {
		await push(ref(db, cheminSalle(this.salle, 'evenements')), {
			type: type,
			args: JSON.stringify(args),
			de: this.uid,
			exclure: exclure,
			t: serverTimestamp()
		})
	}

	// Equivalent of io.to(salle).emit: everyone, including this client.
	async _diffuserATous (type, ...args) {
		await this._diffuser(type, args, true)
		this._local(type, ...args)
	}

	// Equivalent of socket.to(salle).emit: everyone except this client.
	async _diffuserAuxAutres (type, ...args) {
		await this._diffuser(type, args, true)
	}

	async _versAnimateur (type, d) {
		if (!this.salle || d?.salle !== this.salle || d.identifiant !== this.uid) return
		await push(ref(db, cheminSalle(this.salle, 'animateur')), {
			type: type,
			args: JSON.stringify(d),
			de: this.uid,
			t: serverTimestamp()
		})
		if (type === 'reponse') {
			this._local('reponse')
		} else {
			this._local('texte', { identifiant: d.identifiant })
		}
	}

	// Read-modify-write of the room state in one transaction. `modifier` changes `donnees` in
	// place and returns { ecrire: true } to save, or anything else to leave the room unchanged.
	async _modifierDonnees (modifier) {
		let resultat = {}
		const r = await runTransaction(ref(db, cheminSalle(this.salle, 'donnees')), (courant) => {
			if (courant === null) {
				resultat = { absent: true }
				return courant
			}
			const donnees = v.analyserJSON(courant, {})
			resultat = modifier(donnees) || {}
			resultat.donnees = donnees
			if (resultat.ecrire !== true) return undefined
			return JSON.stringify(donnees)
		}, { applyLocally: false })
		if (!r.snapshot.exists()) return { absent: true }
		return resultat
	}

	_envoyerGroupes (donnees, aTous) {
		const charge = { modeGroupes: donnees.modeGroupes === true, groupes: Array.isArray(donnees.groupes) ? donnees.groupes : [] }
		if (aTous) return this._diffuserATous('groupes', charge)
		this._local('groupes', charge)
	}

	// ---- Host actions (formerly server socket handlers) ----

	async _enregistrerInformations (u) {
		if (!v.verifierInformations(u.nom, u.avatar)) return
		await this._modifierDonnees((donnees) => {
			if (!Array.isArray(donnees.utilisateurs)) donnees.utilisateurs = []
			let modifie = false
			donnees.utilisateurs.forEach((utilisateur) => {
				if (utilisateur.identifiant === u.identifiant) {
					utilisateur.nom = u.nom
					utilisateur.avatar = u.avatar
					modifie = true
				}
			})
			return { ecrire: modifie }
		})
	}

	async _salleouverte (d) {
		if (!v.verifierChaine(d.titre, v.longueurMaxTitre)) return this._local('erreur')
		if (!Object.prototype.hasOwnProperty.call(d, 'options')) {
			return this._diffuserAuxAutres('salleouverte', { salle: this.salle, titre: d.titre })
		}
		const options = v.normaliserOptions(d.options)
		if (!options) return this._local('erreur')
		const r = await this._modifierDonnees((donnees) => {
			donnees.options = options
			return { ecrire: true }
		})
		if (r.absent) return this._local('erreur')
		await this._diffuserAuxAutres('salleouverte', { salle: this.salle, titre: d.titre, options: options })
	}

	async _sallefermee (d) {
		const suppression = Number(d?.suppression) || 0
		await this._diffuserAuxAutres('sallefermee', suppression)
	}

	async _utilisateurs (d) {
		const utilisateurs = v.normaliserUtilisateurs(d.utilisateurs)
		if (!utilisateurs) return this._local('erreur')
		const r = await this._modifierDonnees((donnees) => {
			donnees.utilisateurs = utilisateurs
			return { ecrire: true }
		})
		if (r.absent) this._local('erreursalle')
	}

	async _utilisateursbannis (d) {
		const { utilisateursBannis, identifiant, type } = d
		if (!v.verifierIdentifiants(utilisateursBannis) || !v.verifierIdentifiant(identifiant) || !['banni', 'autorise'].includes(type)) return this._local('erreur')
		const r = await this._modifierDonnees((donnees) => {
			donnees.utilisateursBannis = utilisateursBannis
			let groupesModifies = false
			if (Array.isArray(donnees.groupes)) {
				let groupesBannis = (Array.isArray(donnees.groupesBannis) ? donnees.groupesBannis : []).filter((entree) => entree && typeof entree.identifiant === 'string')
				if (type === 'banni') {
					donnees.groupes.forEach((groupe) => {
						if (Array.isArray(groupe.membres) && groupe.membres.includes(identifiant)) {
							groupe.membres = groupe.membres.filter((membre) => membre !== identifiant)
							groupesBannis = groupesBannis.filter((entree) => entree.identifiant !== identifiant)
							groupesBannis.push({ identifiant: identifiant, groupe: groupe.identifiant })
							groupesModifies = true
						}
					})
				} else {
					const entree = groupesBannis.find((item) => item.identifiant === identifiant)
					groupesBannis = groupesBannis.filter((item) => item.identifiant !== identifiant)
					const groupe = entree ? donnees.groupes.find((item) => item.identifiant === entree.groupe) : null
					const participantAffecte = donnees.groupes.some((item) => Array.isArray(item.membres) && item.membres.includes(identifiant))
					if (groupe && Array.isArray(groupe.membres) && !participantAffecte && groupe.membres.length < v.nombreMaxMembres) {
						groupe.membres.push(identifiant)
						groupesModifies = true
					}
				}
				donnees.groupesBannis = groupesBannis
			}
			return { ecrire: true, groupesModifies }
		})
		if (r.absent) return this._local('erreursalle')
		if (r.groupesModifies) await this._envoyerGroupes(r.donnees, true)
		await this._diffuserAuxAutres(type === 'banni' ? 'utilisateurbanni' : 'utilisateurautorise', identifiant)
	}

	async _groupes (d) {
		const { modeGroupes, groupes } = d
		const r = await this._modifierDonnees((donnees) => {
			if (typeof modeGroupes !== 'boolean' || !v.verifierGroupes(groupes)) return { erreur: 'erreur' }
			if (parseInt(donnees.indexQuestion) > -1) return { erreur: 'groupesverrouilles' }
			donnees.modeGroupes = modeGroupes
			donnees.groupes = groupes.map((groupe) => ({ identifiant: groupe.identifiant, nom: groupe.nom.trim(), membres: groupe.membres }))
			return { ecrire: true }
		})
		if (r.absent) return this._local('erreursalle')
		if (r.erreur) {
			this._envoyerGroupes(r.donnees, false)
			return this._local(r.erreur)
		}
		await this._envoyerGroupes(r.donnees, true)
	}

	async _affectergroupe (d) {
		const identifiant = d.identifiant
		const identifiantGroupe = d.groupe
		if (!v.verifierIdentifiant(identifiant) || typeof identifiantGroupe !== 'string') return this._local('erreur')
		const r = await this._modifierDonnees((donnees) => {
			const groupes = Array.isArray(donnees.groupes) ? donnees.groupes : []
			const groupe = groupes.find((item) => item.identifiant === identifiantGroupe)
			const participantConnu = Array.isArray(donnees.utilisateurs) && donnees.utilisateurs.some((utilisateur) => utilisateur.identifiant === identifiant)
			const participantBanni = Array.isArray(donnees.utilisateursBannis) && donnees.utilisateursBannis.includes(identifiant)
			const participantAffecte = groupes.some((item) => Array.isArray(item.membres) && item.membres.includes(identifiant))
			if (donnees.modeGroupes !== true || !groupe || !Array.isArray(groupe.membres) || !participantConnu || participantBanni || participantAffecte || groupe.membres.length >= v.nombreMaxMembres) {
				return { erreur: true }
			}
			groupe.membres.push(identifiant)
			return { ecrire: true }
		})
		if (r.absent) return this._local('erreursalle')
		if (r.erreur) {
			this._envoyerGroupes(r.donnees, false)
			return this._local('erreur')
		}
		await this._envoyerGroupes(r.donnees, true)
	}

	async _renommergroupe (d) {
		const identifiantGroupe = d.groupe
		const nom = typeof d.nom === 'string' ? d.nom.trim() : ''
		if (typeof identifiantGroupe !== 'string' || nom === '' || nom.length > v.longueurMaxNomGroupe) return this._local('erreur')
		const r = await this._modifierDonnees((donnees) => {
			const groupe = Array.isArray(donnees.groupes) ? donnees.groupes.find((item) => item.identifiant === identifiantGroupe) : null
			if (!groupe) return { erreur: true }
			groupe.nom = nom
			return { ecrire: true }
		})
		if (r.absent) return this._local('erreursalle')
		if (r.erreur) {
			this._envoyerGroupes(r.donnees, false)
			return this._local('erreur')
		}
		await this._envoyerGroupes(r.donnees, true)
	}

	async _question (d) {
		const indexQuestion = d.indexQuestion
		if (!Number.isInteger(indexQuestion) || indexQuestion < 0) return this._local('erreur')
		const r = await this._modifierDonnees((donnees) => {
			if (!Array.isArray(donnees.reponses) || !Array.isArray(donnees.resultats) || indexQuestion !== parseInt(donnees.indexQuestion) + 1) return { erreur: 'erreur' }
			if (donnees.modeGroupes === true && donnees.indexQuestion === -1 && !v.verifierMembresGroupes(donnees.groupes)) return { erreur: 'groupessansmembres' }
			if (donnees.modeGroupes === true && !v.verifierGroupesAvecMembres(donnees.groupes)) return { erreur: 'groupesvides' }
			donnees.indexQuestion = indexQuestion
			donnees.statutQuestion = 'question'
			donnees.premiereReponse = ''
			donnees.repondant = ''
			donnees.ouverture = 0
			donnees.ordreBuzz = []
			donnees.reponses.push([])
			donnees.resultats.push([])
			while (donnees.reponses.length < indexQuestion + 1) donnees.reponses.push([])
			while (donnees.resultats.length < indexQuestion + 1) donnees.resultats.push([])
			return { ecrire: true }
		})
		if (r.absent) return this._local('erreursalle')
		if (r.erreur) return this._local(r.erreur)
		await this._diffuserATous('question', indexQuestion)
	}

	async _reponses (d) {
		const ouverture = Number(d?.ouverture)
		if (!v.verifierOuverture(ouverture, maintenant())) return this._local('erreur')
		const r = await this._modifierDonnees((donnees) => {
			donnees.statutQuestion = 'reponses'
			donnees.ouverture = ouverture
			return { ecrire: true }
		})
		if (r.absent) return this._local('erreursalle')
		await this._diffuserATous('reponses', ouverture)
	}

	async _premierereponse (d) {
		const identifiant = d.identifiant
		const repondant = d.repondant === undefined ? '' : d.repondant
		const indexQuestion = d.indexQuestion
		if (!v.verifierIdentifiant(identifiant) || !v.verifierChaine(repondant, v.longueurMaxIdentifiant) || !Number.isInteger(indexQuestion)) return this._local('erreur')
		const ordre = v.normaliserOrdre(d.ordre === undefined ? [] : d.ordre)
		if (!ordre) return this._local('erreur')
		const r = await this._modifierDonnees((donnees) => {
			const premiereReponse = typeof donnees.premiereReponse === 'string' ? donnees.premiereReponse : ''
			const repondantActuel = typeof donnees.repondant === 'string' ? donnees.repondant : ''
			if (premiereReponse === identifiant && repondantActuel === repondant) return { deja: true }
			const participant = repondant !== '' ? repondant : identifiant
			const participantBanni = Array.isArray(donnees.utilisateursBannis) && donnees.utilisateursBannis.includes(participant)
			let reponseValide = premiereReponse === '' && donnees.statutQuestion === 'reponses' && parseInt(donnees.indexQuestion) === indexQuestion && Array.isArray(donnees.reponses) && Array.isArray(donnees.reponses[indexQuestion]) && !donnees.reponses[indexQuestion].includes(identifiant) && !participantBanni
			if (donnees.modeGroupes === true) {
				const groupe = Array.isArray(donnees.groupes) ? donnees.groupes.find((item) => item.identifiant === identifiant) : null
				reponseValide = reponseValide && groupe && Array.isArray(groupe.membres) && groupe.membres.includes(repondant)
			} else {
				reponseValide = reponseValide && (repondant === '' || repondant === identifiant)
			}
			if (!reponseValide) return { refusee: { premiereReponse: premiereReponse, repondant: repondantActuel } }
			donnees.premiereReponse = identifiant
			donnees.repondant = repondant
			donnees.ordreBuzz = ordre
			donnees.reponses[indexQuestion].push(identifiant)
			return { ecrire: true }
		})
		if (r.absent) return this._local('erreursalle')
		if (r.deja) return
		if (r.refusee) return this._local('reponserefusee', r.refusee)
		await this._diffuserATous('premierereponse', identifiant, repondant, ordre)
	}

	async _texteenvoye (d) {
		const { identifiant, indexQuestion, texte } = d
		if (!v.verifierIdentifiant(identifiant) || !Number.isInteger(indexQuestion) || indexQuestion < 0 || !v.verifierChaine(texte, v.longueurMaxTexte)) return this._local('erreur')
		// Written answers live in a host-only record, not in the room state everyone can read.
		const r = await runTransaction(ref(db, cheminSalle(this.salle, 'prive')), (courant) => {
			const prive = v.analyserJSON(courant, {})
			if (!Array.isArray(prive.textes)) prive.textes = []
			while (prive.textes.length < indexQuestion + 1) prive.textes.push([])
			prive.textes[indexQuestion].push({ identifiant: identifiant, texte: texte })
			return JSON.stringify(prive)
		}, { applyLocally: false })
		if (!r.committed) return this._local('erreur')
		// Each player can read back only their own recorded answers.
		await runTransaction(ref(db, cheminSalle(this.salle, 'textesJoueurs', identifiant)), (courant) => {
			const textes = v.analyserJSON(courant, {})
			textes[indexQuestion] = texte
			return JSON.stringify(textes)
		}, { applyLocally: false })
		this._local('texteenvoye', { identifiant: identifiant, texte: texte })
	}

	async _reponseannulee (d) {
		if (!v.verifierIdentifiant(d.identifiant)) return this._local('erreur')
		// When buzzing goes on (a wrong answer without a penalty), buzzers reopen together at a scheduled time.
		const ouverture = d.ouverture === undefined ? 0 : Number(d.ouverture)
		if (ouverture !== 0 && !v.verifierOuverture(ouverture, maintenant())) return this._local('erreur')
		const r = await this._modifierDonnees((donnees) => {
			donnees.premiereReponse = ''
			donnees.repondant = ''
			donnees.ordreBuzz = []
			if (ouverture !== 0) donnees.ouverture = ouverture
			return { ecrire: true }
		})
		if (r.absent) return this._local('erreursalle')
		await this._diffuserATous('reponseannulee', d.identifiant, ouverture)
	}

	async _reponsecomptabilisee (d) {
		const { identifiant, type, indexQuestion } = d
		const points = parseInt(d.points)
		if (!v.verifierIdentifiant(identifiant) || !['bonne-reponse', 'mauvaise-reponse'].includes(type) || !v.verifierPoints(points) || !Number.isInteger(indexQuestion)) return this._local('erreur')
		const ouverture = type === 'mauvaise-reponse' ? Number(d.ouverture) : 0
		if (type === 'mauvaise-reponse' && !v.verifierOuverture(ouverture, maintenant())) return this._local('erreur')
		const r = await this._modifierDonnees((donnees) => {
			const repondant = typeof donnees.repondant === 'string' && donnees.repondant !== '' ? donnees.repondant : identifiant
			if (!Array.isArray(donnees.resultats) || !Array.isArray(donnees.resultats[indexQuestion])) return {}
			if (type === 'bonne-reponse') {
				donnees.statutQuestion = ''
			} else {
				donnees.premiereReponse = ''
				donnees.repondant = ''
				donnees.ouverture = ouverture
				donnees.ordreBuzz = []
			}
			donnees.resultats[indexQuestion].push({ identifiant: identifiant, points: points, repondant: repondant })
			return { ecrire: true, repondant }
		})
		if (r.absent) return this._local('erreursalle')
		if (!r.ecrire) return
		await this._diffuserATous('reponsecomptabilisee', { identifiant: identifiant, type: type, points: points, repondant: r.repondant, indexQuestion: indexQuestion, ouverture: ouverture })
	}

	// Sync flash or Tap test, between questions (see CONTEXT.md, "Diagnostics").
	async _essai (d) {
		if (!['flash', 'tape'].includes(d?.type)) return this._local('erreur')
		const moment = Number(d.moment) || 0
		if (d.type === 'flash' && !v.verifierOuverture(moment, maintenant())) return this._local('erreur')
		const essai = { type: d.type, debut: Math.round(maintenant()) }
		if (d.type === 'flash') essai.moment = moment
		const id = push(ref(db, cheminSalle(this.salle, 'essais'))).key
		await set(ref(db, cheminSalle(this.salle, 'essais', id)), essai)
		await this._diffuserATous('essai', { id, ...essai })
	}

	async _finessai (d) {
		if (typeof d?.id !== 'string' || !/^[-\w]{1,40}$/.test(d.id)) return this._local('erreur')
		await set(ref(db, cheminSalle(this.salle, 'essais', d.id, 'fin')), Math.round(maintenant()))
		await this._diffuserATous('finessai', d.id)
	}

	async _score (d) {
		const identifiant = d.identifiant
		const bonus = parseInt(d.bonus)
		if (!v.verifierIdentifiant(identifiant) || !v.verifierPoints(bonus)) return this._local('erreur')
		const r = await this._modifierDonnees((donnees) => {
			if (!Array.isArray(donnees.bonus)) donnees.bonus = []
			const existant = donnees.bonus.find((e) => e.identifiant === identifiant)
			if (existant) {
				existant.points = bonus
			} else {
				donnees.bonus.push({ identifiant: identifiant, points: bonus })
			}
			return { ecrire: true }
		})
		if (r.absent) return this._local('erreursalle')
		await this._diffuserATous('score', { identifiant: identifiant, bonus: bonus })
	}
}

// ---- Nerd View: measurements every device shares (see CONTEXT.md, "Diagnostics") ----
// These write straight to the database instead of going through emit(), so they never wait
// behind (or delay) the game's own actions.

Object.assign(SalleSocket.prototype, {
	_partagerStatsEnContinu () {
		this._partagerStats(etatHorloge())
		this.desabonnements.push(abonnerHorloge((etat) => this._partagerStats(etat)))
	},

	_partagerStats (etat) {
		if (!this.salle || !this.dansSalle || !etat?.meilleur) return
		const reference = ref(db, cheminSalle(this.salle, 'diagnostics', this.uid))
		const m = etat.meilleur
		if (!this.statsArmees) {
			this.statsArmees = true
			onDisconnect(reference).remove().catch(() => { this.statsArmees = false })
		}
		set(reference, {
			nom: String(this.profil.nom || '').slice(0, 100),
			animateur: this.proprietaire === this.uid,
			allerRetour: Math.round(m.allerRetour),
			incertitude: Math.round(m.incertitude),
			decalage: Math.round(m.decalage),
			t: serverTimestamp()
		}).catch(() => {})
	},

	// This phone's buzzer lit up for the opening at `ouverture` (Shared-clock ms).
	signalerAllumage (ouverture, allume, tardif, incertitude) {
		if (!this.salle || !Number.isInteger(ouverture) || ouverture <= 0) return
		set(ref(db, cheminSalle(this.salle, 'manches', String(ouverture), 'allumages', this.uid)), JSON.stringify({
			allume: Math.round(allume),
			tardif: tardif === true,
			incertitude: Math.round(Number(incertitude) || 0)
		})).catch(() => {})
	},

	// Host: a buzz reached the host. `statut` is 'compte', 'rejete' or 'apres' (after the winner).
	enregistrerBuzz (ouverture, buzz, statut) {
		if (!this.salle || this.proprietaire !== this.uid || !Number.isInteger(ouverture) || ouverture <= 0) return
		push(ref(db, cheminSalle(this.salle, 'manches', String(ouverture), 'buzzs')), JSON.stringify({
			repondant: String(buzz.repondant || '').slice(0, 50),
			identifiant: String(buzz.identifiant || '').slice(0, 50),
			pression: Number.isFinite(buzz.pression) ? Math.round(buzz.pression) : null,
			recu: Number.isFinite(buzz.recu) ? Math.round(buzz.recu) : null,
			tardif: buzz.tardif === true,
			incertitude: Math.round(Number(buzz.incertitude) || 0),
			statut
		})).catch(() => {})
	},

	// Host: the round's question number and, once known, its winner.
	enregistrerManche (ouverture, champs) {
		if (!this.salle || this.proprietaire !== this.uid || !Number.isInteger(ouverture) || ouverture <= 0) return
		update(ref(db, cheminSalle(this.salle, 'manches', String(ouverture))), champs).catch(() => {})
	},

	envoyerResultatEssai (id, resultat) {
		if (!this.salle || typeof id !== 'string') return Promise.resolve()
		return set(ref(db, cheminSalle(this.salle, 'essais', id, 'resultats', this.uid)), JSON.stringify(resultat)).catch(() => {})
	},

	// Nerd View: follows device stats, rounds and tests. `rappel(partie, valeur)` gets each
	// part as it changes. Returns a function that stops listening.
	ecouterDiagnostics (rappel) {
		if (!this.salle) return () => {}
		const arrets = ['diagnostics', 'manches', 'essais'].map((partie) => onValue(ref(db, cheminSalle(this.salle, partie)), (instantane) => {
			rappel(partie, instantane.val() || {})
		}, () => {}))
		return () => arrets.forEach((arreter) => arreter())
	}
})

const instantaneCles = (instantane) => {
	const cles = []
	instantane.forEach((enfant) => {
		cles.push(enfant.key)
	})
	return cles
}

export { SalleSocket, cheminSalle }
