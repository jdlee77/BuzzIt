// Replacement for the old Express /api/* routes. Each call resolves with { data } and rejects
// with { response: { data } }, the same shape axios gave the pages.

import { ref, get, set, update } from 'firebase/database'
import { db, obtenirUtilisateur } from './firebase'
import { cheminSalle, salleValide } from './salle-socket'
import * as v from './validation'
import { maintenant } from './horloge'
import { delaiSuppression, memoriserSalle } from './nettoyage'

const erreur = (data) => {
	const err = new Error(data)
	err.response = { data }
	return err
}

const nouvelIdentifiantSalle = () => {
	const octets = new Uint8Array(8)
	crypto.getRandomValues(octets)
	return Array.from(octets, (o) => o.toString(16).padStart(2, '0')).join('')
}

// ---- Per-browser settings that the server session used to hold ----

const cleProfil = (salle) => 'buzzit_profil_' + salle

export const lireProfil = (salle) => {
	try {
		const profil = JSON.parse(localStorage.getItem(cleProfil(salle)) || 'null')
		if (profil && v.verifierInformations(profil.nom, profil.avatar)) return profil
	} catch {
		// Storage unavailable or corrupt: fall back to a fresh profile.
	}
	return { nom: '', avatar: 'avatar1.png' }
}

const ecrireProfil = (salle, profil) => {
	try {
		localStorage.setItem(cleProfil(salle), JSON.stringify(profil))
	} catch {
		// Private mode or blocked storage: the profile lasts for this page only.
	}
}

export const lireLangue = () => {
	try {
		const langue = localStorage.getItem('buzzit_lang')
		if (v.langues.includes(langue)) return langue
	} catch {
		// Ignore unavailable storage.
	}
	const parDefaut = import.meta.env.VITE_DEFAULT_LANGUAGE
	return v.langues.includes(parDefaut) ? parDefaut : 'en'
}

// ---- Room data ----

// Reads a room the way /api/recuperer-donnees-salle did. The host also gets the written
// answers; a player gets only their own.
export const recupererSalle = async (salle) => {
	if (!salleValide(salle)) throw erreur('salle_inexistante')
	const utilisateur = await obtenirUtilisateur()
	const lire = (partie) => get(ref(db, cheminSalle(salle, partie))).then((s) => s.val())
	const proprietaire = await lire('proprietaire')
	if (!proprietaire) throw erreur('salle_inexistante')
	const [titre, statut, texteDonnees, suppression] = await Promise.all([lire('titre'), lire('statut'), lire('donnees'), lire('suppression')])
	const donnees = v.analyserJSON(texteDonnees, v.donneesInitiales())
	const animateur = proprietaire === utilisateur.uid
	if (animateur) {
		const prive = v.analyserJSON(await lire('prive'), {})
		donnees.textes = Array.isArray(prive.textes) ? prive.textes : []
	} else {
		const miens = v.analyserJSON(await lire('textesJoueurs/' + utilisateur.uid), {})
		const textes = []
		for (const [index, texte] of Object.entries(miens)) {
			const i = parseInt(index)
			if (!Number.isInteger(i) || i < 0 || i > 10000) continue
			while (textes.length < i + 1) textes.push([])
			textes[i].push({ identifiant: utilisateur.uid, texte: texte })
		}
		donnees.textes = textes
	}
	return { identifiant: utilisateur.uid, animateur, titre: titre || '', statut: statut || '', donnees, suppression: typeof suppression === 'number' ? suppression : 0 }
}

const verifierProprietaire = async (salle) => {
	const utilisateur = await obtenirUtilisateur()
	const proprietaire = await get(ref(db, cheminSalle(salle, 'proprietaire')))
	if (!proprietaire.exists()) throw erreur('erreur')
	if (proprietaire.val() !== utilisateur.uid) throw erreur('non_autorise')
}

const routes = {
	'creer-salle': async ({ titre }) => {
		if (!v.verifierChaine(titre, v.longueurMaxTitre) || titre === '') throw erreur('erreur')
		const utilisateur = await obtenirUtilisateur()
		const salle = nouvelIdentifiantSalle()
		// The rules only allow creating a room that does not exist yet, owned by the caller.
		await set(ref(db, 'salles/' + salle), {
			proprietaire: utilisateur.uid,
			titre: titre,
			statut: '',
			date: new Date().toISOString(),
			donnees: JSON.stringify(v.donneesInitiales()),
			prive: JSON.stringify({ textes: [] })
		})
		memoriserSalle(salle)
		return { salle }
	},
	'modifier-titre-salle': async ({ salle, titre }) => {
		if (!v.verifierChaine(titre, v.longueurMaxTitre)) throw erreur('erreur')
		await verifierProprietaire(salle)
		await set(ref(db, cheminSalle(salle, 'titre')), titre)
		return 'titre_modifie'
	},
	'modifier-statut-salle': async ({ salle, statut }) => {
		if (!['', 'ouvert', 'ferme'].includes(statut)) throw erreur('non_autorise')
		await verifierProprietaire(salle)
		if (statut === 'ferme') {
			// Closing schedules the Playroom's automatic deletion.
			const suppression = Math.round(maintenant() + delaiSuppression)
			await update(ref(db, 'salles/' + salle), { statut: 'ferme', suppression: suppression })
			return { suppression }
		}
		await set(ref(db, cheminSalle(salle, 'statut')), statut)
		return 'statut_modifie'
	},
	'recuperer-donnees-salle': async ({ salle }) => {
		const r = await recupererSalle(salle)
		return { titre: r.titre, statut: r.statut, donnees: r.donnees }
	},
	'modifier-informations': async ({ salle, nom, avatar }) => {
		if (!v.verifierInformations(nom, avatar)) throw erreur('erreur')
		if (salle) ecrireProfil(salle, { nom, avatar })
		return 'informations_modifiees'
	},
	'modifier-langue': async ({ langue }) => {
		if (!v.langues.includes(langue)) throw erreur('non_autorise')
		try {
			localStorage.setItem('buzzit_lang', langue)
		} catch {
			// Ignore unavailable storage.
		}
		return 'langue_modifiee'
	}
}

export const api = {
	async post (route, corps = {}) {
		const action = routes[route]
		if (!action) throw erreur('erreur')
		try {
			return { data: await action(corps) }
		} catch (err) {
			if (err.response) throw err
			console.error('[buzzit]', route, err)
			throw erreur(err?.code === 'PERMISSION_DENIED' ? 'non_autorise' : 'erreur')
		}
	}
}

// Custom avatars: resized in the browser to a small JPEG data URL instead of uploaded to a server.
export const preparerAvatar = (fichier) => new Promise((resolve, reject) => {
	const lecteur = new FileReader()
	lecteur.onerror = () => reject(erreur('erreur'))
	lecteur.onload = () => {
		const image = new Image()
		image.onerror = () => reject(erreur('erreur'))
		image.onload = () => {
			const largeur = 150
			const hauteur = 160
			const canevas = document.createElement('canvas')
			canevas.width = largeur
			canevas.height = hauteur
			const contexte = canevas.getContext('2d')
			// Crop to fill the 15:16 frame, like the server's sharp resize did.
			const echelle = Math.max(largeur / image.width, hauteur / image.height)
			const l = image.width * echelle
			const h = image.height * echelle
			contexte.fillStyle = '#ffffff'
			contexte.fillRect(0, 0, largeur, hauteur)
			contexte.drawImage(image, (largeur - l) / 2, (hauteur - h) / 2, l, h)
			for (const qualite of [0.8, 0.65, 0.5, 0.35]) {
				const url = canevas.toDataURL('image/jpeg', qualite)
				if (v.verifierAvatar(url)) return resolve(url)
			}
			reject(erreur('erreur'))
		}
		image.src = lecteur.result
	}
	lecteur.readAsDataURL(fichier)
})
