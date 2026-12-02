<template>
	<div id="page" v-if="!utilisateurBanni && !sessionAnimateur">
		<a href="#conteneur" class="lien-evitement" @click.prevent="allerAuContenu">{{ $t('allerAuContenu') }}</a>
		<div class="lecteur-ecran" aria-live="polite">{{ annonce }}</div>
		<div id="salle">
			<header>
				<div id="conteneur-header">
					<a id="logo" :href="hote" :title="$t('accueil')" :aria-label="$t('accueil')" />

					<div id="titre">
						<span :class="{'tronque': titreTronque}" :title="titreTronque ? texteTitre : null" @click="basculerInfobulleTitre">{{ titre }}</span>
					</div>

					<div id="parametres" v-if="avatar === ''">
						<span class="erreur-horloge" v-if="nerdView" :title="$t('erreurHorloge')">{{ $t('erreurHorlogeCourte', { ms: erreurHorloge }) }}</span>
						<button type="button" id="conteneur-fx" :disabled="disabled" :title="audioActive ? $t('desactiverBruitages') : $t('activerBruitages')" :aria-label="audioActive ? $t('desactiverBruitages') : $t('activerBruitages')" @click="gererBruitages"><i class="material-icons" aria-hidden="true">{{ audioActive ? 'volume_off' : 'volume_up' }}</i></button>
						<button type="button" :disabled="disabled" :title="$t('rechargerDonnees')" :aria-label="$t('rechargerDonnees')" @click="rechargerDonnees('notification')"><i class="material-icons" aria-hidden="true">sync</i></button>
						<button type="button" :disabled="disabled" :title="$t('afficherParametres')" :aria-label="$t('afficherParametres')" @click="afficherModaleParametres"><i class="material-icons" aria-hidden="true">settings</i></button>
					</div>
					<div id="parametres" v-else>
						<span class="erreur-horloge" v-if="nerdView" :title="$t('erreurHorloge')">{{ $t('erreurHorlogeCourte', { ms: erreurHorloge }) }}</span>
						<button type="button" id="conteneur-fx" :disabled="disabled" :title="audioActive ? $t('desactiverBruitages') : $t('activerBruitages')" :aria-label="audioActive ? $t('desactiverBruitages') : $t('activerBruitages')" @click="gererBruitages"><i class="material-icons" aria-hidden="true">{{ audioActive ? 'volume_off' : 'volume_up' }}</i></button>
						<button type="button" :disabled="disabled" :title="$t('rechargerDonnees')" :aria-label="$t('rechargerDonnees')" @click="rechargerDonnees('notification')"><i class="material-icons" aria-hidden="true">sync</i></button>
						<button type="button" :disabled="disabled" :title="$t('afficherParametres')" :aria-label="$t('afficherParametres')" @click="afficherModaleParametres"><img :src="$urlAvatar(avatar)" alt=""></button>
					</div>
				</div>
				<div id="infobulle-titre" aria-hidden="true" v-if="infobulleTitre" @click="infobulleTitre = false">{{ texteTitre }}</div>
			</header>

			<Transition name="fondu">
				<div id="conteneur" tabindex="-1" class="ascenseur avec-footer" v-if="statut === 'ouvert'">
					<p class="essai-tap" role="status" v-if="essaiTap">
						<template v-if="!essaiTap.termine">
							<strong>{{ $t('consigneTap') }}</strong>
							<span>{{ $t('chuteN', { n: Math.min(essaiTap.chutes + 1, chutesDemandees), total: chutesDemandees }) }}</span>
						</template>
						<strong v-else>{{ $t('testTapeTermine') }}</strong>
					</p>
					<div id="conteneur-buzzer">
						<div id="base">
							<button type="button" id="buzzer" :class="essaiTap && !essaiTap.termine ? 'test' : {'desactive': reponse === false || !buzzerOuvert || premiereReponse !== '' || identifiantJoueur === '' || reponses[indexQuestion].includes(identifiantJoueur)}" :disabled="disabled" :title="$t('appuyerBuzzer')" :aria-label="$t('appuyerBuzzer')" :aria-describedby="modeGroupes && !monGroupe ? 'information-groupe' : null" @click="envoyerReponse"></button>
						</div>
					</div>
					<p id="information-groupe" class="information-groupe" v-if="modeGroupes && !monGroupe">{{ $t('aucunGroupeParticipant') }}</p>
					<section id="ordre-buzz" v-if="ordreBuzz.length > 0" :aria-label="$t('ordreBuzz')">
						<h2>{{ $t('ordreBuzz') }}</h2>
						<ol>
							<li v-for="(entree, index) in ordreBuzz" :key="'ordre_' + entree.identifiant" :class="{ moi: entree.repondant === identifiant }">
								<span class="rang">{{ index + 1 }}</span>
								<span class="nom">{{ nomDansOrdre(entree) }}</span>
								<span class="temps">{{ index === 0 ? formaterSecondes(entree.temps) + ' s' : '+' + formaterSecondes(entree.ecart) + ' s' }}<span class="brut" v-if="nerdView"> ({{ index === 0 ? entree.temps : '+' + entree.ecart }} ms)</span></span>
							</li>
						</ol>
					</section>
					<NerdView v-if="nerdView" :salle="salle" :identifiant="identifiant" :animateur="false" :statut-question="donnees.statutQuestion || ''" :nom-de="nomPourNerdView" />
				</div>
			</Transition>

			<Transition name="fondu">
				<div id="conteneur" tabindex="-1" class="salle-fermee" v-if="statut !== 'ouvert'">
					<div class="section">
						<div class="information" v-if="statut === ''">
							{{ $t('sallePasOuverte') }}
						</div>
						<div class="information" v-else-if="statut === 'ferme'">
							{{ $t('sallePlusOuverte') }}
							<p class="suppression-joueur" role="status" v-if="suppression > 0">{{ $t('suppressionDans', { temps: compteARebours }) }}</p>
						</div>
						<div class="information" v-else-if="statut === 'supprime'">
							{{ $t('salleSupprimee') }}
							<a class="retour-accueil" :href="hote + '/'">{{ $t('retourAccueil') }}</a>
						</div>
						<div class="points" v-if="statut !== 'supprime'">
							<span class="point" />
							<span class="point" />
							<span class="point" />
						</div>
					</div>
				</div>
			</Transition>

			<Transition name="fondu">
				<footer v-if="statut === 'ouvert'">
					<div class="section">
						<button type="button" class="nerd-view" :class="{ active: nerdView }" :aria-pressed="nerdView ? 'true' : 'false'" :title="nerdView ? $t('desactiverNerdView') : $t('activerNerdView')" @click="basculerNerdView">{{ $t('nerdView') }}</button>
						<button type="button" class="groupe" :disabled="disabled" :title="$t('afficherGroupe')" :aria-label="$t('afficherGroupe') + ' ' + monGroupe.nom" @click="afficherModaleGroupe" v-if="monGroupe"><i class="material-icons" aria-hidden="true">groups</i><span>{{ monGroupe.nom }}</span></button>
						<span class="score">{{ $t('score') }} {{ score }}</span>
					</div>
				</footer>
			</Transition>
		</div>

		<div class="conteneur-modale" v-if="modaleInformations || modale === 'parametres' || modale === 'question' || modale === 'reponse' || (modale === 'groupe' && monGroupe)">
			<div id="modale-parametres" class="modale" role="dialog" aria-modal="true" :aria-label="$t('parametres')" v-if="modale === 'parametres' || modaleInformations">
				<header v-if="modale === 'parametres'">
					<h2 class="titre">{{ $t('parametres') }}</h2>
					<button type="button" class="fermer" :disabled="disabledModale" :title="$t('fermer')" :aria-label="$t('fermer')" @click="fermerModale"><i class="material-icons" aria-hidden="true">close</i></button>
				</header>
				<div class="conteneur">
					<div class="contenu">
						<label id="libelle-langue-participant" v-if="modale === 'parametres'">{{ $t('langue') }}</label>
						<div class="langue" role="group" aria-labelledby="libelle-langue-participant" v-if="modale === 'parametres'">
							<button v-for="element in langues" :key="'langue_' + element" type="button" :disabled="disabledModale" :title="nomsLangues[element]" :aria-label="element.toUpperCase() + ', ' + nomsLangues[element]" :lang="element" :aria-pressed="langue === element ? 'true' : 'false'" :class="{'selectionne': langue === element}" @click="modifierLangue(element)">{{ element.toUpperCase() }}</button>
						</div>
						<label for="nom">{{ $t('nomOuPseudo') }}</label>
						<input id="nom" type="text" v-model="nomProvisoire" :disabled="nom !== '' && avatar !== '' && statut !== ''">
						<label id="libelle-avatar-participant">{{ $t('avatar') }}</label>
						<div class="avatars" role="group" aria-labelledby="libelle-avatar-participant" v-if="progression === 0">
							<template v-if="nom !== '' && avatar !== '' && statut !== ''">
								<span class="avatar inactif" v-for="(item, index) in avatars" :class="{'actif': item === avatarProvisoire }" :key="'avatar_' + index"><img :src="$urlAvatar(item)" :alt="$t('avatar') + ' ' + (index + 1)"></span>
							</template>
							<template v-else>
								<button type="button" class="avatar" :disabled="disabledModale" v-for="(item, index) in avatars" :class="{'actif': item === avatarProvisoire }" :aria-pressed="item === avatarProvisoire ? 'true' : 'false'" :title="$t('selectionnerAvatar')" :aria-label="$t('selectionnerAvatar') + ' ' + (index + 1)" @click="modifierAvatar(item)" :key="'selection_avatar_' + index"><img :src="$urlAvatar(item)" alt=""></button>
							</template>
							<span role="button" class="avatar ajouter" :tabindex="tabIndexModale" :aria-disabled="disabledModale" :title="$t('televerserFichier')" :aria-label="$t('televerserFichier')" @keydown.enter.space.prevent="afficherSelectionAvatar" v-if="avatar === '' || nom === '' || statut === ''" @click="afficherSelectionAvatar"><i class="material-icons" aria-hidden="true">add_photo_alternate</i></span>
							<input id="televerser" type="file" style="display: none" accept=".jpg, .jpeg, .png" :disabled="disabledModale" @change="televerserAvatar">
							<span class="avatar fichier" :class="{'actif': avatarProvisoire !== '' && !avatars.includes(avatarProvisoire), 'inactif': nom !== '' && avatar !== '' && statut !== ''}"><img :src="$urlAvatar(avatarProvisoire)" alt="" v-if="avatarProvisoire !== '' && !avatars.includes(avatarProvisoire)"></span>
							<span class="avatar fichier" v-if="nom !== '' && avatar !== '' && statut !== ''" />
						</div>
						<div class="televerser" v-else>
							<div class="conteneur-chargement" v-if="progression > 0">
								<progress class="barre-progression" max="100" :value="progression" />
								<div class="chargement" />
							</div>
						</div>
						<div class="actions" :class="{'inactif': progression !== 0}" v-if="avatar === '' || nom === '' || statut === ''">
							<button type="button" class="bouton" :disabled="disabledModale" @click="modifierInformations">{{ $t('valider') }}</button>
						</div>
					</div>
				</div>
			</div>

			<div id="modale-groupe" class="modale" role="dialog" aria-modal="true" aria-labelledby="titre-groupe-participant" v-else-if="modale === 'groupe' && monGroupe">
				<header>
					<h2 id="titre-groupe-participant" class="titre">{{ monGroupe.nom }}</h2>
					<button type="button" class="fermer" :disabled="disabledModale" :title="$t('fermer')" :aria-label="$t('fermer')" @click="fermerModale"><i class="material-icons" aria-hidden="true">close</i></button>
				</header>
				<div class="conteneur">
					<div class="contenu">
						<h3>{{ $t('membres') }}</h3>
						<ul class="membres-groupe">
							<li v-for="membre in monGroupe.membres" :key="'membre_' + membre" :class="{'actif': membre === identifiant}">{{ definirNomParticipant(membre) }}</li>
						</ul>
						<h3>{{ $t('classementGroupes') }}</h3>
						<ol class="classement-groupes">
							<li v-for="groupe in groupesClasses" :key="'classement_' + groupe.identifiant" :class="{'actif': groupe.identifiant === identifiantJoueur}">
								<span class="nom">{{ groupe.nom }}</span>
								<span class="points">{{ groupe.score }}</span>
							</li>
						</ol>
					</div>
				</div>
			</div>

			<div id="modale-question" class="modale" role="dialog" aria-modal="true" aria-labelledby="titre-question-participant" v-else-if="modale === 'question'">
				<div class="conteneur">
					<div class="contenu">
						<span id="titre-question-participant" class="question">{{ $t('question') }} {{ indexQuestion + 1 }}</span>
						<span class="icone" aria-hidden="true"><i class="material-icons" aria-hidden="true">hearing</i></span>
					</div>
				</div>
			</div>

			<div id="modale-reponse" class="modale" role="dialog" aria-modal="true" :aria-label="$t('reponse')" v-else-if="modale === 'reponse'">
				<div class="conteneur">
					<div class="contenu">
						<span class="icone" aria-hidden="true"><i class="material-icons" aria-hidden="true">{{ icone }}</i></span>
						<textarea v-if="options.reponses === 'ecrites' && icone === 'pending'" v-model="texte" :aria-label="$t('reponse')" :placeholder="$t('votreReponse')" :disabled="texteEnvoye" />
						<div class="actions" v-if="options.reponses === 'ecrites' && icone === 'pending' && !texteEnvoye">
							<button type="button" class="bouton" :disabled="disabledModale" @click="envoyerTexte">{{ $t('envoyer') }}</button>
						</div>
					</div>
				</div>
			</div>
		</div>

		<Notification :notification="notification" @fermer="notification = ''" />

		<Message :message="message" @elementPrecedent="definirElementPrecedent" @fermer="fermerMessage" v-if="message !== ''" />

		<Chargement :chargement="chargement" />

		<ChargementPage :chargement="chargementPage" />
	</div>
	<div id="page" v-else>
		<div id="conteneur" tabindex="-1" class="salle-fermee banni">
			<div class="section">
				<div class="information">
					{{ sessionAnimateur ? $t('sessionAnimateur') : $t('utilisateurBanni') }}
				</div>
				<div class="points">
					<span class="point" />
					<span class="point" />
					<span class="point" />
				</div>
			</div>
		</div>
	</div>
</template>

<script>
import ChargementPage from '#root/components/chargement-page.vue'
import Chargement from '#root/components/chargement.vue'
import Message from '#root/components/message.vue'
import Notification from '#root/components/notification.vue'
import NerdView from '#root/components/nerd-view.vue'
import { maintenant, incertitude, abonnerHorloge } from '#root/renderer/horloge.js'
import { executerFlash, preparerAudio } from '#root/renderer/essais.js'
import { lireNerdView, ecrireNerdView } from '#root/renderer/nerd-view.js'
import { chutesDemandees, dedoublonnerTaps } from '#root/renderer/mesures.js'
import { formaterSecondes } from '#root/renderer/buzz.js'
import { supprimerSalleExpiree, oublierSalle, formaterCompteARebours } from '#root/renderer/nettoyage.js'

export default {
	name: 'BuzzItParticiper',
	components: {
		NerdView,
		ChargementPage,
		Chargement,
		Message,
		Notification
	},
	data () {
		return {
			annonce: '',
			chronoAnnonce: '',
			chronoSonReponse: '',
			chargementPage: true,
			chargement: false,
			message: '',
			notification: '',
			mobile: false,
			modale: '',
			modaleInformations: false,
			titreTronque: false,
			infobulleTitre: false,
			texteTitre: '',
			nomProvisoire: '',
			avatarProvisoire: '',
			avatars: ['avatar1.png', 'avatar2.png', 'avatar3.png', 'avatar4.png', 'avatar5.png', 'avatar6.png', 'avatar7.png', 'avatar8.png'],
			options: {
				reponses: 'orales',
				buzzer: 'immediate',
				points: 1000,
				pointsRetranchesActives: false,
				pointsRetranches: 500,
				scoreNegatif: false,
				sonBuzzer: 'classique',
				sonBonneReponse: 'defaut',
				sonMauvaiseReponse: 'defaut'
			},
			sons: {
				sonBuzzer: ['classique', 'sonnette', 'bip', 'jeu', 'klaxon', 'arcade', 'gong', 'sifflet', 'laser', 'piece', 'alarme', 'xylophone', 'aucun'],
				sonBonneReponse: ['defaut', 'carillon', 'fanfare', 'ding', 'victoire', 'aucun'],
				sonMauvaiseReponse: ['defaut', 'trombone', 'buzz', 'bip', 'erreur', 'aucun']
			},
			progression: 0,
			score: 0,
			reponse: false,
			ouverture: 0,
			buzzerOuvert: false,
			ouvertureLocale: 0,
			ouvertureTardive: false,
			chronoOuverture: null,
			ordreBuzz: [],
			nerdView: lireNerdView(),
			erreurHorloge: incertitude(),
			essaiTap: null,
			chutesDemandees,
			suppression: Number(this.$pageContext.pageProps.suppression) || 0,
			instant: 0,
			chronoSuppression: null,
			suppressionLancee: false,
			premiereReponse: '',
			repondant: '',
			modeGroupes: false,
			groupes: [],
			participants: [],
			indexQuestion: -1,
			reponses: [],
			resultats: [],
			textes: [],
			texte: '',
			texteEnvoye: false,
			icone: 'pending',
			audio: '',
			audioInitialise: false,
			audioBuzzer: null,
			audioActive: true,
			verrouVeilleAPI: false,
			verrouVeille: '',
			utilisateurBanni: false,
			elementPrecedent: null,
			hote: this.$pageContext.pageProps.hote,
			identifiant: this.$pageContext.pageProps.identifiant,
			nom: this.$pageContext.pageProps.nom,
			avatar: this.$pageContext.pageProps.avatar,
			langues: this.$pageContext.pageProps.langues,
			nomsLangues: { fr: 'Français', es: 'Español', it: 'Italiano', eu: 'Euskaraz', de: 'Deutsch', en: 'English' },
			langue: this.$pageContext.pageProps.langue,
			salle: this.$pageContext.pageProps.salle,
			titre: this.$pageContext.pageProps.titre,
			statut: this.$pageContext.pageProps.statut,
			donnees: this.$pageContext.pageProps.donnees,
			sessionAnimateur: this.$pageContext.pageProps.sessionAnimateur === true
		}
	},
	computed : {
		tabIndexModale () {
			return this.message === '' ? 0 : -1
		},
		disabled () {
			return this.modale === '' && !this.modaleInformations && this.message === '' ? false : true
		},
		disabledModale () {
			return this.message === '' ? false : true
		},
		compteARebours () {
			return formaterCompteARebours(this.suppression - this.instant)
		},
		monGroupe () {
			if (!this.modeGroupes) return null
			return this.groupes.find((groupe) => groupe.membres.includes(this.identifiant)) || null
		},
		identifiantJoueur () {
			if (!this.modeGroupes) return this.identifiant
			return this.monGroupe ? this.monGroupe.identifiant : ''
		},
		participantRepondant () {
			return this.premiereReponse !== '' && this.premiereReponse === this.identifiantJoueur && (!this.modeGroupes || this.repondant === this.identifiant)
		},
		groupesClasses () {
			const groupes = this.groupes.map((groupe) => ({ identifiant: groupe.identifiant, nom: groupe.nom, score: this.definirScoreIdentifiant(groupe.identifiant) }))
			groupes.sort((a, b) => b.score - a.score)
			return groupes
		}
	},
	created () {
		const params = this.$pageContext.pageProps.params
		const langueNav = navigator.language.substring(0, 2)
		const langueParam = params.lang
		if (langueParam && langueParam !== '' && this.langues.includes(langueParam) === true) {
			this.langue = langueParam
			localStorage.setItem('buzzit_lang', langueParam)
		} else if (!langueParam && langueNav !== '' && this.langues.includes(langueNav) === true) {
			this.langue = langueNav
		} 
		if (localStorage.getItem('buzzit_lang')) {
			this.langue = localStorage.getItem('buzzit_lang')
		}
		this.$i18n.locale = this.langue
		if (this.sessionAnimateur) return
		if (this.langue !== this.$pageContext.pageProps.langue) {
			this.$socket.emit('modifierlangue', this.langue)
		}

		this.ecouterSocket()

		this.$socket.emit('connexion', { salle: this.salle, identifiant: this.identifiant, nom: this.nom, avatar: this.avatar })

		this.indexQuestion = parseInt(this.donnees.indexQuestion)
		this.premiereReponse = this.donnees.premiereReponse
		this.definirGroupes(this.donnees)
		this.definirParticipants(this.donnees.utilisateurs || [])
		if (this.donnees.hasOwnProperty('options')) {
			this.options = this.donnees.options
			if (!this.options.hasOwnProperty('scoreNegatif')) {
				this.options.scoreNegatif = false
			}
			if (!this.sons.sonBuzzer.includes(this.options.sonBuzzer)) {
				this.options.sonBuzzer = 'classique'
			}
			if (!this.sons.sonBonneReponse.includes(this.options.sonBonneReponse)) {
				this.options.sonBonneReponse = 'defaut'
			}
			if (!this.sons.sonMauvaiseReponse.includes(this.options.sonMauvaiseReponse)) {
				this.options.sonMauvaiseReponse = 'defaut'
			}
		}
		if (localStorage.getItem('buzzit_bruitages') === 'desactives') {
			this.audioActive = false
		}
		if (this.donnees.hasOwnProperty('textes')) {
			this.textes = this.donnees.textes
		}
		this.reponses = this.donnees.reponses
		this.resultats = this.donnees.resultats
		if (this.donnees.hasOwnProperty('utilisateursBannis') === true && this.donnees.utilisateursBannis.includes(this.identifiant)) {
			this.utilisateurBanni = true
		}
		this.definirScore()
	},
	async mounted () {
		document.getElementsByTagName('html')[0].setAttribute('lang', this.langue)
		if (this.statut === 'ferme') this.demarrerCompteARebours()
		if (this.sessionAnimateur) return
		this.arreterSuiviHorloge = abonnerHorloge((etat) => {
			this.erreurHorloge = etat.incertitude
		})
		document.addEventListener('pointerdown', preparerAudio, { once: true })
		if (this.statut === '' || this.nom === '' || this.avatar === '') {
			this.afficherModaleInformations()
		}

		if (this.donnees.statutQuestion === 'question') {
			this.modale = 'question'
		} else if (this.donnees.statutQuestion === 'reponses') {
			this.reponse = true
			this.planifierOuverture(Number(this.donnees.ouverture) || 0)
		}
		this.ordreBuzz = Array.isArray(this.donnees.ordreBuzz) ? this.donnees.ordreBuzz : []

		if (this.reponse && this.participantRepondant) {
			this.modale = 'reponse'
			if (this.options.reponses === 'ecrites' && this.textes[this.indexQuestion] && this.textes[this.indexQuestion].length > 0) {
				for (let i = 0; i < this.textes[this.indexQuestion].length; i++) {
					if (this.textes[this.indexQuestion][i].identifiant === this.identifiant) {
						this.texte = this.textes[this.indexQuestion][i].texte
						this.texteEnvoye = true
					}
				}
			}
			if (this.options.reponses === 'ecrites' && this.texteEnvoye === false) {
				this.$nextTick(() => {
					document.querySelector('#modale-reponse textarea')?.focus()
				})
			}
		}

		this.audio = new Audio()
		this.audio.autoplay = true
		this.audio.src = 'data:audio/mpeg;base64,SUQzBAAAAAABEVRYWFgAAAAtAAADY29tbWVudABCaWdTb3VuZEJhbmsuY29tIC8gTGFTb25vdGhlcXVlLm9yZwBURU5DAAAAHQAAA1N3aXRjaCBQbHVzIMKpIE5DSCBTb2Z0d2FyZQBUSVQyAAAABgAAAzIyMzUAVFNTRQAAAA8AAANMYXZmNTcuODMuMTAwAAAAAAAAAAAAAAD/80DEAAAAA0gAAAAATEFNRTMuMTAwVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsRbAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQMSkAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV'

		if ('wakeLock' in navigator) {
			this.verrouVeilleAPI = true
		}

		this.chargementPage = false

		this.mobile = (window.navigator.maxTouchPoints || 'ontouchstart' in document)

		document.addEventListener('keydown', this.gererClavier, false)
		document.body.addEventListener('touchstart', this.initialiserVerrouVeilleAudio, false)
		document.body.addEventListener('click', this.initialiserVerrouVeilleAudio, false)
		window.addEventListener('beforeunload', this.quitterPage, false)
		document.addEventListener('visibilitychange', this.gererVisibilite, false)
	},
	watch: {
		titre () {
			this.$nextTick(() => this.initialiserTitre())
		}
	},
	beforeUnmount () {
		this.observateurTitre?.disconnect()
		if (this.fermerInfobulleTitre) {
			document.removeEventListener('click', this.fermerInfobulleTitre, false)
			document.removeEventListener('keydown', this.fermerInfobulleTitre, false)
		}
		clearTimeout(this.chronoAnnonce)
		clearTimeout(this.chronoSonReponse)
		clearTimeout(this.chronoOuverture)
		clearInterval(this.chronoSuppression)
		this.arreterSuiviHorloge?.()
		document.removeEventListener('keydown', this.gererClavier, false)
		document.body.removeEventListener('touchstart', this.initialiserVerrouVeilleAudio, false)
		document.body.removeEventListener('click', this.initialiserVerrouVeilleAudio, false)
		window.removeEventListener('beforeunload', this.quitterPage, false)
		document.removeEventListener('visibilitychange', this.gererVisibilite, false)
	},
	methods: {
		allerAuContenu () {
			document.querySelector('#conteneur')?.focus()
		},
		annoncer (texte) {
			clearTimeout(this.chronoAnnonce)
			this.annonce = ''
			this.chronoAnnonce = setTimeout(() => {
				this.annonce = texte
			}, 150)
		},
		definirElementPrecedent (element) {
			this.elementPrecedent = element
		},
		fermerMessage () {
			this.message = ''
			this.gererFocus()
		},
		afficherModaleParametres () {
			if (this.modale !== 'question' && this.modale !== 'reponse') {
				this.elementPrecedent = (document.activeElement || document.body)
				this.nomProvisoire = this.nom
				this.avatarProvisoire = this.avatar
				this.modale = 'parametres'
				this.$nextTick(() => {
					if (this.statut === '') {
						document.querySelector('#nom')?.focus()
					} else {
						document.querySelector('.modale .fermer')?.focus()
					}
				})
			}
		},
		afficherModaleGroupe () {
			if (this.monGroupe && this.modale !== 'question' && this.modale !== 'reponse') {
				this.elementPrecedent = (document.activeElement || document.body)
				this.modale = 'groupe'
				this.$nextTick(() => {
					document.querySelector('.modale .fermer')?.focus()
				})
			}
		},
		afficherModaleInformations () {
			if (!this.utilisateurBanni) {
				this.nomProvisoire = this.nom
				this.avatarProvisoire = this.avatar
				this.modaleInformations = true
				this.$nextTick(() => {
					document.querySelector('#nom')?.focus()
				})
			}
		},
		fermerModale () {
			this.modale = ''
			this.nomProvisoire = ''
			this.avatarProvisoire = ''
			this.gererFocus()
		},
		initialiserTitre () {
			const titre = document.querySelector('#titre span')
			if (titre && typeof ResizeObserver !== 'undefined' && titre !== this.elementTitre) {
				this.observateurTitre?.disconnect()
				this.observateurTitre = new ResizeObserver(() => this.verifierTitre())
				this.observateurTitre.observe(titre)
				this.elementTitre = titre
			}
			if (!this.fermerInfobulleTitre) {
				this.fermerInfobulleTitre = (event) => {
					if (!this.infobulleTitre) return
					if (event.type === 'keydown' ? event.key === 'Escape' : !event.target.closest('#titre span, #infobulle-titre')) {
						this.infobulleTitre = false
					}
				}
				document.addEventListener('click', this.fermerInfobulleTitre, false)
				document.addEventListener('keydown', this.fermerInfobulleTitre, false)
			}
			this.verifierTitre()
		},
		verifierTitre () {
			const titre = document.querySelector('#titre span')
			this.texteTitre = titre ? titre.textContent.trim() : ''
			this.titreTronque = titre ? titre.scrollWidth > titre.clientWidth + 1 : false
			if (!this.titreTronque) {
				this.infobulleTitre = false
			}
		},
		basculerInfobulleTitre () {
			this.infobulleTitre = this.titreTronque ? !this.infobulleTitre : false
		},
		modifierLangue (langue) {
			if (this.langue !== langue) {
				this.chargement = true
				this.$api.post('modifier-langue', {
					langue: langue
				}).then(() => {
					this.chargement = false
					this.$i18n.locale = langue
					document.getElementsByTagName('html')[0].setAttribute('lang', langue)
					this.langue = langue
					this.notification = this.$t('langueModifiee')
					localStorage.setItem('buzzit_lang', langue)
				}).catch((err) => {
					this.chargement = false
					if (err.response?.data === 'non_autorise') {
						this.message = this.$t('actionNonAutorisee')
					} else {
						this.message = this.$t('erreurCommunicationServeur')
					}
				})
			}
		},
		modifierInformations () {
			if (this.progression === 0 && this.nomProvisoire !== '' && this.avatarProvisoire !== '' && (this.nomProvisoire !== this.nom || this.avatarProvisoire !== this.avatar)) {
				if (this.modale === 'parametres') {
					this.modale = ''
				} else {
					this.modaleInformations = false
				}
				this.chargement = true
				this.$api.post('modifier-informations', {
					salle: this.salle,
					identifiant: this.identifiant,
					nom: this.nomProvisoire,
					avatar: this.avatarProvisoire
				}).then(() => {
					this.chargement = false
					this.$socket.emit('informations', { salle: this.salle, identifiant: this.identifiant, nom: this.nomProvisoire, avatar: this.avatarProvisoire })
					this.nom = this.nomProvisoire
					this.avatar = this.avatarProvisoire
					this.notification = this.$t('informationsModifiees')
					this.gererFocus()
				}).catch(() => {
					this.chargement = false
					this.message = this.$t('erreurCommunicationServeur')
				})
			} else if (this.progression === 0 && this.nomProvisoire !== '' && this.nomProvisoire === this.nom && this.avatarProvisoire !== '' && this.avatarProvisoire === this.avatar && this.modale === 'parametres') {
				this.modale = ''
			} else if (this.progression === 0 && this.nomProvisoire !== '' && this.nomProvisoire === this.nom && this.avatarProvisoire !== '' && this.avatarProvisoire === this.avatar && this.modaleInformations) {
				this.modaleInformations = false
			}
		},
		modifierAvatar (avatar) {
			if (this.statut === '' || this.nom === '' || this.avatar === '') {
				this.avatarProvisoire = avatar
			}
		},
		afficherSelectionAvatar () {
			document.querySelector('#televerser').click()
		},
		televerserAvatar (event) {
			const champ = event.target
			const formats = ['jpg', 'jpeg', 'png']
			const extension = champ.files[0].name.substring(champ.files[0].name.lastIndexOf('.') + 1).toLowerCase()
			if (champ.files && champ.files[0] && formats.includes(extension) && champ.files[0].size <= 1 * 1024 * 1024) {
				const fichier = champ.files[0]
				this.progression = 50
				// Resized in the browser to a small image stored with the player's profile.
				this.$preparerAvatar(fichier).then((avatar) => {
					this.avatarProvisoire = avatar
					champ.value = ''
					this.progression = 0
				}).catch(() => {
					champ.value = ''
					this.progression = 0
					this.message = this.$t('erreurCommunicationServeur')
				})
			} else {
				champ.value = ''
				if (!formats.includes(extension)) {
					this.message = this.$t('formatImageNonAccepte')
				} else if (champ.files[0].size > 1 * 1024 * 1024) {
					this.message = this.$t('tailleMaximaleImage')
				}
			}
		},
		envoyerReponse () {
			if (this.essaiTap) return this.enregistrerTap()
			if (this.reponse === true && this.buzzerOuvert && this.premiereReponse === '' && this.identifiantJoueur !== '' && this.reponses[this.indexQuestion].includes(this.identifiantJoueur) === false) {
				this.chargement = true
				const chemin = this.cheminSon('sonBuzzer', this.options.sonBuzzer)
				if (this.audioActive && chemin !== '') {
					if (!this.audioBuzzer) {
						this.audioBuzzer = new Audio()
					}
					this.audioBuzzer.pause()
					this.audioBuzzer.src = chemin
					this.audioBuzzer.play().catch(() => {})
				}
				const instant = maintenant()
				const pression = this.ouvertureTardive ? this.ouverture + (instant - this.ouvertureLocale) : instant
				this.notification = this.$t('buzze', { temps: formaterSecondes(pression - this.ouverture) })
				this.$socket.emit('reponse', { salle: this.salle, identifiant: this.identifiant, pression: Math.round(pression), tardif: this.ouvertureTardive, incertitude: incertitude() })
			}
		},
		// Light the buzzer up at the scheduled Shared-clock moment. If this phone heard about it too
		// late, open now and count Press time from here (a Late opening).
		planifierOuverture (ouverture) {
			this.fermerBuzzer()
			this.ouverture = ouverture > 0 ? ouverture : maintenant()
			const ouvrir = () => {
				this.chronoOuverture = null
				this.ouvertureLocale = maintenant()
				this.ouvertureTardive = this.ouvertureLocale - this.ouverture > 50
				this.buzzerOuvert = true
				// Nerd View: every phone reports when its buzzer actually lit up.
				this.$socket.signalerAllumage(this.ouverture, this.ouvertureLocale, this.ouvertureTardive, incertitude())
				this.$nextTick(() => {
					document.querySelector('#buzzer')?.focus()
				})
			}
			const attente = this.ouverture - maintenant()
			if (attente > 0) {
				this.chronoOuverture = setTimeout(ouvrir, attente)
			} else {
				ouvrir()
			}
		},
		// Counts down to the Playroom's automatic deletion; whoever is still here when it ends deletes it.
		demarrerCompteARebours () {
			clearInterval(this.chronoSuppression)
			if (!this.suppression) return
			// Spread players out a little so they don't all delete at the same instant.
			const decalage = Math.random() * 3000
			const tic = () => {
				this.instant = maintenant()
				if (this.instant >= this.suppression + decalage && !this.suppressionLancee) {
					this.suppressionLancee = true
					clearInterval(this.chronoSuppression)
					supprimerSalleExpiree(this.salle).catch(() => {
						this.suppressionLancee = false
						this.chronoSuppression = setInterval(tic, 2000)
					})
				}
			}
			tic()
			this.chronoSuppression = setInterval(tic, 1000)
		},
		// Tap test: a press of the buzzer is a timing sample, never a buzz.
		enregistrerTap () {
			const essai = this.essaiTap
			if (!essai || essai.termine) return
			essai.taps.push(Math.round(maintenant()))
			essai.chutes = dedoublonnerTaps(essai.taps).length
			if (essai.chutes >= chutesDemandees) essai.termine = true
			this.$socket.envoyerResultatEssai(essai.id, { taps: essai.taps.slice(-40) })
		},
		basculerNerdView () {
			this.nerdView = !this.nerdView
			ecrireNerdView(this.nerdView)
		},
		nomPourNerdView (uid) {
			const nom = this.definirNomParticipant(uid)
			return nom === '?' ? '' : nom
		},
		fermerBuzzer () {
			clearTimeout(this.chronoOuverture)
			this.chronoOuverture = null
			this.buzzerOuvert = false
			this.ouvertureTardive = false
		},
		nomDansOrdre (entree) {
			if (this.modeGroupes) return this.groupes.find((groupe) => groupe.identifiant === entree.identifiant)?.nom || '?'
			return this.definirNomParticipant(entree.repondant)
		},
		formaterSecondes (ms) {
			return formaterSecondes(ms)
		},
		envoyerTexte () {
			if (this.reponse === true && this.participantRepondant && this.reponses[this.indexQuestion].includes(this.identifiantJoueur) === true) {
				this.chargement = true
				this.$socket.emit('texte', { salle: this.salle, identifiant: this.identifiant, texte: this.texte })
			}
		},
		definirGroupes (donnees) {
			this.modeGroupes = donnees.modeGroupes === true
			this.groupes = Array.isArray(donnees.groupes) ? donnees.groupes.filter((groupe) => groupe && Array.isArray(groupe.membres)) : []
			this.repondant = typeof donnees.repondant === 'string' ? donnees.repondant : ''
		},
		definirParticipants (utilisateurs) {
			utilisateurs.forEach((utilisateur) => {
				if (!utilisateur || typeof utilisateur.identifiant !== 'string' || !utilisateur.nom) return
				const participant = this.participants.find((item) => item.identifiant === utilisateur.identifiant)
				if (participant) {
					participant.nom = utilisateur.nom
				} else {
					this.participants.push({ identifiant: utilisateur.identifiant, nom: utilisateur.nom })
				}
			})
		},
		definirNomParticipant (identifiant) {
			if (identifiant === this.identifiant && this.nom !== '') return this.nom
			return this.participants.find((participant) => participant.identifiant === identifiant)?.nom || '?'
		},
		definirScoreIdentifiant (identifiant) {
			let score = 0
			this.resultats.forEach((question) => {
				question.forEach((resultat) => {
					if (resultat.identifiant === identifiant) {
						score = score + resultat.points
					}
				})
			})
			if (this.donnees.bonus.map((e) => e.identifiant).includes(identifiant) === true) {
				this.donnees.bonus.forEach((bonus) => {
					if (bonus.identifiant === identifiant) {
						score = score + bonus.points
					}
				})
			}
			if (this.options.scoreNegatif === false && score < 0) {
				score = 0
			}
			return score
		},
		definirScore () {
			this.score = this.definirScoreIdentifiant(this.identifiantJoueur)
		},
		rechargerDonnees (notification) {
			this.chargement = true
			this.$api.post('recuperer-donnees-salle', {
				salle: this.salle
			}).then((reponse) => {
				this.chargement = false
				this.modale = ''
				this.reponse = false
				this.titre = reponse.data.titre
				this.statut = reponse.data.statut
				this.donnees = reponse.data.donnees
				this.indexQuestion = parseInt(this.donnees.indexQuestion)
				if (this.donnees.statutQuestion === 'question') {
					this.modale = 'question'
				} else if (this.donnees.statutQuestion === 'reponses') {
					this.reponse = true
					this.planifierOuverture(Number(this.donnees.ouverture) || 0)
				}
				this.ordreBuzz = Array.isArray(this.donnees.ordreBuzz) ? this.donnees.ordreBuzz : []
				this.premiereReponse = this.donnees.premiereReponse
				this.definirGroupes(this.donnees)
				this.definirParticipants(this.donnees.utilisateurs || [])
				if (this.donnees.hasOwnProperty('options')) {
					this.options = this.donnees.options
					if (!this.options.hasOwnProperty('scoreNegatif')) {
						this.options.scoreNegatif = false
					}
					if (!this.sons.sonBuzzer.includes(this.options.sonBuzzer)) {
						this.options.sonBuzzer = 'classique'
					}
					if (!this.sons.sonBonneReponse.includes(this.options.sonBonneReponse)) {
						this.options.sonBonneReponse = 'defaut'
					}
					if (!this.sons.sonMauvaiseReponse.includes(this.options.sonMauvaiseReponse)) {
						this.options.sonMauvaiseReponse = 'defaut'
					}
				}
				if (this.donnees.hasOwnProperty('textes')) {
					this.textes = this.donnees.textes
				}
				if (this.reponse && this.participantRepondant) {
					this.modale = 'reponse'
					if (this.options.reponses === 'ecrites' && this.textes[this.indexQuestion] && this.textes[this.indexQuestion].length > 0) {
						for (let i = 0; i < this.textes[this.indexQuestion].length; i++) {
							if (this.textes[this.indexQuestion][i].identifiant === this.identifiant) {
								this.texte = this.textes[this.indexQuestion][i].texte
								this.texteEnvoye = true
							}
						}
					}
					if (this.options.reponses === 'ecrites' && this.texteEnvoye === false) {
						this.$nextTick(() => {
							document.querySelector('#modale-reponse textarea')?.focus()
						})
					}
				}
				this.reponses = this.donnees.reponses
				this.resultats = this.donnees.resultats
				if (this.donnees.hasOwnProperty('utilisateursBannis') === true && this.donnees.utilisateursBannis.includes(this.identifiant)) {
					this.utilisateurBanni = true
				}
				this.definirScore()
				if (notification !== '') {
					this.notification = this.$t('donneesRechargees')
				}
				this.$socket.emit('connexion', { salle: this.salle, identifiant: this.identifiant, nom: this.nom, avatar: this.avatar })
			}).catch((err) => {
				this.chargement = false
				if (err.response?.data === 'salle_inexistante') {
					window.location.replace(this.hote + '/')
				} else {
					this.message = this.$t('erreurCommunicationServeur')
				}
			})
		},
		gererClavier (event) {
			if (event.key === 'Escape' && this.message !== '') {
				this.fermerMessage()
			} else if (event.key === 'Escape' && (this.modale === 'parametres' || this.modale === 'groupe' || this.modaleInformations)) {
				this.fermerModale()
			} else if (event.key === ' ' && this.modale === '' && this.statut === 'ouvert') {
				this.envoyerReponse()
			} else if (event.key === 'Tab') {
				if (this.message !== '') {
					const modale = document.querySelector('#message')
					this.piegerFocus(event, modale)
				} else if (this.modale !== '' || this.modaleInformations) {
					const modale = document.querySelector('.modale')
					this.piegerFocus(event, modale)
				}
			}
		},
		gererFocus () {
			this.$nextTick(() => {
				if (this.elementPrecedent) {
					this.elementPrecedent.focus()
					this.elementPrecedent = null
				}
			})
		},
		piegerFocus (event, conteneur) {
			if (!conteneur) return
			const elementFocalisable = el => !el.disabled && el.tabIndex >= 0 && Boolean(el.offsetWidth || el.offsetHeight || el.getClientRects().length)
			const elementsFocalisables = Array.from(conteneur.querySelectorAll('a[href], button, textarea, input:not([type="file"]), select')).filter(elementFocalisable)
			if (elementsFocalisables.length === 0) return
			const premier = elementsFocalisables[0]
			const dernier = elementsFocalisables[elementsFocalisables.length - 1]
			if (event.shiftKey) {
				if (document.activeElement === premier) {
					event.preventDefault()
					dernier.focus()
				}
			} else {
				if (document.activeElement === dernier) {
					event.preventDefault()
					premier.focus()
				}
			}
		},
		cheminSon (type, son) {
			if (!this.sons[type] || !this.sons[type].includes(son) || son === 'aucun') return ''
			if (type === 'sonBonneReponse') {
				return 'fx/vrai-' + son + '.mp3'
			} else if (type === 'sonMauvaiseReponse') {
				return 'fx/faux-' + son + '.mp3'
			}
			return 'fx/buzzer-' + son + '.mp3'
		},
		lireSon (chemin) {
			if (!this.audioActive || chemin === '') return
			this.audio.src = chemin
			this.audio.play().catch(() => {})
		},
		lireSonReponse () {
			let delai = 300
			if (this.audioBuzzer && !this.audioBuzzer.paused && !this.audioBuzzer.ended && Number.isFinite(this.audioBuzzer.duration)) {
				delai = delai + (this.audioBuzzer.duration - this.audioBuzzer.currentTime) * 1000
			}
			clearTimeout(this.chronoSonReponse)
			this.chronoSonReponse = setTimeout(() => {
				if (this.modale === 'reponse' && this.icone === 'pending') {
					this.lireSon('fx/reponse.mp3')
				}
			}, delai)
		},
		gererBruitages () {
			this.audioActive = !this.audioActive
			this.$nextTick(() => {
				document.querySelector('#conteneur-fx')?.focus()
			})
			if (this.audioActive) {
				localStorage.setItem('buzzit_bruitages', 'actives')
			} else {
				this.audio.pause()
				this.audioBuzzer?.pause()
				localStorage.setItem('buzzit_bruitages', 'desactives')
			}
		},
		async initialiserVerrouVeilleAudio () {
			if (this.audioInitialise === false) {
				this.audio.play()
				this.audioInitialise = true
			}
			if (this.verrouVeilleAPI && this.verrouVeille === '') {
				try {
					this.verrouVeille = await navigator.wakeLock.request('screen')
				} catch {
					this.verrouVeille = ''
				}
			}
		},
		async gererVisibilite () {
			if (this.mobile && !this.chargement && document.visibilityState === 'visible' && this.identifiant !== '' && this.nom !== '' && this.avatar !== '') {
				setTimeout(() => {
					this.rechargerDonnees('')
				}, 200)
			} else if (!this.mobile && !this.chargement && document.visibilityState === 'visible' && this.identifiant !== '' && this.nom !== '' && this.avatar !== '') {
				this.rechargerDonnees('')
			}
			if (this.verrouVeilleAPI && this.verrouVeille !== '' && document.visibilityState === 'visible') {
				try {
					this.verrouVeille = await navigator.wakeLock.request('screen')
				} catch {
					this.verrouVeille = ''
				}
			}
		},
		quitterPage () {
			this.$socket.emit('deconnexion', this.salle)
		},
		ecouterSocket () {
			this.$socket.io.on('reconnect', () => {
				this.rechargerDonnees('')
			})

			this.$socket.on('salleouverte', (salle) => {
				this.statut = 'ouvert'
				this.titre = salle.titre
				this.options = salle.options
				if (this.nom !== '' && this.avatar !== '' && this.modaleInformations) {
					this.modaleInformations = false
				}
				this.annoncer(this.$t('salleOuverte'))
			})

			this.$socket.on('sallefermee', (suppression) => {
				this.statut = 'ferme'
				this.suppression = Number(suppression) || 0
				this.demarrerCompteARebours()
				this.annoncer(this.$t('salleFermee'))
			})

			this.$socket.on('sallesupprimee', () => {
				this.fermerBuzzer()
				this.modale = ''
				this.modaleInformations = false
				this.statut = 'supprime'
				this.annoncer(this.$t('salleSupprimee'))
				clearInterval(this.chronoSuppression)
				oublierSalle(this.salle)
			})

			this.$socket.on('question', (indexQuestion) => {
				this.indexQuestion = indexQuestion
				this.reponse = false
				this.fermerBuzzer()
				this.ordreBuzz = []
				this.premiereReponse = ''
				this.repondant = ''
				this.texte = ''
				this.texteEnvoye = false
				this.reponses.push([])
				this.resultats.push([])
				this.textes.push([])
				this.modale = 'question'
				this.annoncer(this.$t('question') + ' ' + (indexQuestion + 1))
			})

			this.$socket.on('reponses', (ouverture) => {
				this.modale = ''
				this.reponse = true
				this.planifierOuverture(Number(ouverture) || 0)
			})

			this.$socket.on('reponse', () => {
				this.chargement = false
			})

			this.$socket.on('essai', (essai) => {
				if (essai?.type === 'flash' && Number(essai.moment) > 0) {
					executerFlash(Number(essai.moment), this.audioActive).then((resultat) => this.$socket.envoyerResultatEssai(essai.id, resultat))
				} else if (essai?.type === 'tape' && typeof essai.id === 'string') {
					this.essaiTap = { id: essai.id, taps: [], chutes: 0, termine: false }
					this.annoncer(this.$t('consigneTap'))
				}
			})

			this.$socket.on('finessai', (id) => {
				if (this.essaiTap && this.essaiTap.id === id) this.essaiTap = null
			})

			this.$socket.on('texte', (donnees) => {
				this.chargement = false
				if (donnees.identifiant === this.identifiant) {
					this.texteEnvoye = true
				}
			})

			this.$socket.on('premierereponse', (identifiant, repondant, ordre) => {
				this.ordreBuzz = Array.isArray(ordre) ? ordre : []
				this.premiereReponse = identifiant
				this.repondant = typeof repondant === 'string' ? repondant : ''
				this.reponses[this.indexQuestion].push(identifiant)
				if (this.participantRepondant) {
					this.annoncer(this.$t('aVousDeRepondre'))
				} else if (this.modeGroupes && identifiant === this.identifiantJoueur) {
					this.annoncer(this.$t('premierBuzzGroupe'))
				} else {
					this.annoncer(this.$t('autreParticipantRepond'))
				}
				if (this.participantRepondant) {
					this.modale = 'reponse'
					this.icone = 'pending'
					this.lireSonReponse()
					if (this.options.reponses === 'ecrites') {
						this.$nextTick(() => {
							document.querySelector('#modale-reponse textarea')?.focus()
						})
					}
				}
			})

			this.$socket.on('reponseannulee', (identifiant, ouverture) => {
				const modaleReponse = this.modale === 'reponse' && this.participantRepondant
				this.premiereReponse = ''
				this.repondant = ''
				if (Number(ouverture) > 0) this.planifierOuverture(Number(ouverture))
				if (identifiant === this.identifiantJoueur) {
					this.annoncer(this.$t('mauvaiseReponse'))
					this.lireSon(this.cheminSon('sonMauvaiseReponse', this.options.sonMauvaiseReponse))
					if (modaleReponse) {
						this.icone = 'clear'
						setTimeout(() => {
							this.modale = ''
							this.icone = 'pending'
						}, 2000)
					}
				}
			})

			this.$socket.on('reponsecomptabilisee', (donnees) => {
				const modaleReponse = this.modale === 'reponse' && this.participantRepondant
				if (donnees.type === 'mauvaise-reponse') {
					this.premiereReponse = ''
					this.repondant = ''
					if (Number(donnees.ouverture) > 0) this.planifierOuverture(Number(donnees.ouverture))
				}
				if (donnees.identifiant === this.identifiantJoueur) {
					this.annoncer(donnees.type === 'mauvaise-reponse' ? this.$t('mauvaiseReponse') : this.$t('bonneReponse'))
					if (donnees.type === 'mauvaise-reponse') {
						this.lireSon(this.cheminSon('sonMauvaiseReponse', this.options.sonMauvaiseReponse))
					} else {
						this.lireSon(this.cheminSon('sonBonneReponse', this.options.sonBonneReponse))
					}
					if (modaleReponse) {
						this.icone = donnees.type === 'mauvaise-reponse' ? 'clear' : 'thumb_up_alt'
						setTimeout(() => {
							this.modale = ''
							this.icone = 'pending'
						}, 2000)
					}
				}
				if (this.resultats[donnees.indexQuestion].map((e) => e.identifiant).includes(donnees.identifiant) === true) {
					this.resultats[donnees.indexQuestion].forEach((resultat, indexResultat) => {
						if (resultat.identifiant === donnees.identifiant) {
							this.resultats[donnees.indexQuestion][indexResultat].points = parseInt(this.resultats[donnees.indexQuestion][indexResultat].points) + parseInt(donnees.points)
						}
					})
				} else {
					this.resultats[donnees.indexQuestion].push({ identifiant: donnees.identifiant, points: parseInt(donnees.points), repondant: donnees.repondant })
				}
				this.definirScore()
			})

			this.$socket.on('score', (donnees) => {
				if (this.donnees.bonus.map((e) => e.identifiant).includes(donnees.identifiant) === true) {
					this.donnees.bonus.forEach((bonus, indexBonus) => {
						if (bonus.identifiant === donnees.identifiant) {
							this.donnees.bonus[indexBonus].points = parseInt(donnees.bonus)
						}
					})
				} else {
					this.donnees.bonus.push({ identifiant: donnees.identifiant, points: parseInt(donnees.bonus) })
				}
				this.definirScore()
			})

			this.$socket.on('groupes', (donnees) => {
				this.definirGroupes({ modeGroupes: donnees.modeGroupes, groupes: donnees.groupes, repondant: this.repondant })
				this.definirScore()
				if (this.modale === 'groupe' && !this.monGroupe) {
					this.modale = ''
				}
			})

			this.$socket.on('connexion', (donnees) => {
				this.definirParticipants(donnees.utilisateurs || [])
			})

			this.$socket.on('informations', (donnees) => {
				this.definirParticipants([donnees])
			})

			this.$socket.on('utilisateurbanni', (identifiant) => {
				if (this.identifiant === identifiant) {
					this.utilisateurBanni = true
				}
			})

			this.$socket.on('utilisateurautorise', (identifiant) => {
				if (this.identifiant === identifiant) {
					this.utilisateurBanni = false
				}
			})

			this.$socket.on('erreur', () => {
				this.message = this.$t('erreurCommunicationServeur')
			})

			this.$socket.on('erreursalle', () => {
				this.message = this.$t('salleInexistante')
			})
		}
	}
}
</script>

<style scoped>
#titre {
	flex-grow: 1;
}

#titre span {
	overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

#titre span.tronque {
	cursor: pointer;
}

#infobulle-titre {
	position: absolute;
	top: calc(100% + 6px);
	left: 10px;
	right: 10px;
	max-width: 1004px;
	margin: 0 auto;
	padding: 10px 14px;
	border-radius: 8px;
	background: var(--raised);
	color: var(--text);
	font-size: 16px;
	font-weight: 400;
	line-height: 1.4;
	letter-spacing: 0.5px;
	text-align: left;
	text-transform: none;
	white-space: normal;
	word-break: break-word;
	box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
	z-index: 1001;
	cursor: pointer;
}

#infobulle-titre:before {
	content: '';
	position: absolute;
	top: -6px;
	left: 60px;
	border-width: 0 6px 6px;
	border-style: solid;
	border-color: transparent transparent var(--raised);
}

#parametres {
	display: flex;
	justify-content: center;
	align-items: center;
	font-size: 24px;
	line-height: 40px;
	margin-left: 20px;
	line-height: 1;
}

#parametres button {
	cursor: pointer;
}

#parametres button:not(:last-child) {
	margin-right: 20px;
}

#parametres button img {
	border-radius: 50%;
	width: 24px;
}

.information-groupe {
	max-width: 400px;
	margin: 30px auto 20px;
	padding: 0 20px;
	font-size: 16px;
	text-align: center;
}

footer .groupe {
	display: inline-flex;
	align-items: center;
	gap: 7px;
	max-width: 40%;
	font-size: 18px;
	font-weight: 700;
	margin-right: 30px;
	cursor: pointer;
}

footer .groupe i {
	font-size: 24px;
	font-weight: 400;
	line-height: 1;
	user-select: none;
}

footer .groupe span {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

footer .groupe:disabled {
	cursor: default;
}

#modale-groupe {
	max-width: 500px;
}

#modale-groupe h3 {
	font-weight: 700;
	font-size: 17px;
	margin-bottom: 10px;
}

#modale-groupe .membres-groupe,
#modale-groupe .classement-groupes {
	margin-bottom: 20px;
}

#modale-groupe .membres-groupe li,
#modale-groupe .classement-groupes li {
	padding: 7px 0;
	font-size: 16px;
	border-top: 1px solid var(--line-strong);
}

#modale-groupe .classement-groupes {
	list-style: decimal inside;
}

#modale-groupe .classement-groupes .points {
	float: right;
	font-weight: 700;
	color: var(--green);
}

#modale-groupe li.actif {
	font-weight: 700;
}

#conteneur.salle-fermee {
	display: flex;
	justify-content: center;
	flex-wrap: wrap;
	align-items: center;
}

#conteneur.salle-fermee.banni {
	width: 100%;
	height: 100%;
}

#conteneur.salle-fermee .information {
	display: block;
	width: 100%;
	font-size: 25px;
	font-weight: 700;
	line-height: 1.4;
	margin-bottom: 40px;
	text-align: center;
}

#conteneur.salle-fermee .points {
	display: flex;
	justify-content: center;
	width: 100%;
}

#conteneur.salle-fermee .point {
	display: inline-block;
	width: 50px;
	height: 50px;
	border-radius: 50%;
	margin-right: 15px;
	background: var(--green);
	animation: vague 1.5s linear infinite;
}

#conteneur.salle-fermee .point:nth-child(2) {
	animation-delay: -1.1s;
}

#conteneur.salle-fermee .point:nth-child(3) {
	animation-delay: -0.7s;
}

.suppression-joueur {
	margin-top: 12px;
	color: var(--muted);
	font-size: 16px;
	font-weight: 400;
	font-variant-numeric: tabular-nums;
}

.retour-accueil {
	display: block;
	margin-top: 16px;
	color: var(--text);
	font-size: 16px;
	text-decoration: underline;
	text-underline-offset: 0.2em;
}

#ordre-buzz {
	width: min(340px, 100% - 32px);
	margin: 28px auto 24px;
	padding: 10px 14px;
	border: 1px solid var(--line-strong);
	border-radius: 12px;
	background: var(--panel);
	font-variant-numeric: tabular-nums;
}

#ordre-buzz h2 {
	color: var(--muted);
	font-size: 13px;
	font-weight: 500;
	margin-bottom: 4px;
}

#ordre-buzz ol {
	list-style: none;
}

#ordre-buzz li {
	display: flex;
	gap: 8px;
	padding: 4px 0;
	font-size: 15px;
}

#ordre-buzz li + li {
	border-top: 1px solid var(--line);
}

#ordre-buzz li.moi .nom {
	font-weight: 600;
}

#ordre-buzz .rang {
	color: var(--muted);
	width: 1.2em;
}

#ordre-buzz .nom {
	flex: 1;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

#ordre-buzz .temps {
	color: var(--muted);
}

#conteneur-buzzer {
    background-color: #252525;
    width: 30rem;
    height: 30rem;
    margin-left: auto;
    margin-right: auto;
    margin-top: 40px;
    border-radius: 15rem;
    box-shadow: inset 0px 2px 0px #585858, 1px 1px 0px #000, 2px 2px 5px #000;
}

#base {
    background-color: #151515;
    width: 26rem;
    height: 26rem;
    margin-left: auto;
    margin-right: auto;
    top: 2rem;
    position: relative;
    border-radius: 13rem;
    box-shadow: 1px 1px 0px #5d5d5d;
}

#buzzer {
	display: block;
    width: 25rem;
    height: 25rem;
    margin-left: auto;
    margin-right: auto;
    overflow: auto;
    cursor: pointer;
    top: -0.5rem;
    position: relative;
    background-image: linear-gradient(to top, #ff2d55 0%, red 57%);
    border-radius: 15rem;
    box-shadow: inset 0px 2px 0px #a8a8a8, 0px 2px 0px #2a2a2a, 0px 3px 0px #2a2a2a, 0px 4px 0px #2a2a2a, 0px 5px 0px #2a2a2a, 0px 6px 0px #2a2a2a, 0px 7px 0px #2a2a2a, 0px 8px 0px #2a2a2a, 0px 9px 0px #2a2a2a, 0px 10px 0px #2a2a2a, 10px 20px 10px #000;
    transition: all 0.2s;
    border: none;
    padding: 0;
    appearance: none;
}

#buzzer:active {
    top: 0.5rem;
    box-shadow: inset 0px 2px 0px #a8a8a8;
}

#buzzer.test {
	background-image: linear-gradient(to top, #ffb020 0%, var(--amber) 57%);
}

.essai-tap {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 4px;
	width: min(420px, 100% - 32px);
	margin: 24px auto 0;
	padding: 10px 14px;
	border: 1px solid var(--amber);
	border-radius: 12px;
	color: var(--text);
	font-size: 15px;
	text-align: center;
	font-variant-numeric: tabular-nums;
}

.essai-tap span {
	color: var(--amber);
}

#salle footer .nerd-view,
#salle footer .score {
	margin-right: auto;
}

#buzzer.desactive {
	background-image: linear-gradient(to top, #aaa 0%, #777 57%);
}

#salle footer .section {
	display: flex;
	justify-content: center;
	align-items: center;
	height: 100%;
	margin: 0 auto;
}

#salle footer .score {
    font-size: 3rem;
    font-weight: 700;
    color: var(--green);
	line-height: 1;
}

#modale-parametres {
	max-width: 500px;
}

#modale-parametres button.bouton {
	width: 100%;
	text-align: center;
}

#modale-parametres .langue button {
    display: flex;
    justify-content: center;
	align-items: center;
	font-size: 16px;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    border: 1px solid var(--line-strong);
    margin-right: 10px;
	cursor: pointer;
}

#modale-parametres .langue button.selectionne {
    background: var(--raised);
    color: var(--text);
    border: 1px solid var(--line-strong);
    cursor: default;
}

.modale .avatars {
	display: flex;
	justify-content: space-between;
	flex-wrap: wrap;
	margin-bottom: 10px;
}

.modale .avatars span,
.modale .avatars button {
	width: 18.5%;
	cursor: pointer;
	border: 2px solid transparent;
	margin-bottom: 10px;
}

.modale .avatars span.fichier {
	cursor: default;
}

.modale .avatars .actif {
	border: 2px solid var(--text);
	border-radius: 12px;
	cursor: pointer;
}

.modale .avatars span.inactif {
	cursor: default;
}

.modale .avatars .ajouter {
    display: flex;
	width: 18.5%;
	cursor: pointer;
    justify-content: center;
    align-items: center;
	font-size: 48px;
	font-weight: 400;
	line-height: 1;
	margin: 0 0 10px 0;
}

.modale .avatars span img,
.modale .avatars button img {
	border-radius: 50%;
}

.modale .actions.inactif .bouton:hover,
.modale .actions.inactif .bouton {
	background: var(--raised);
	border-color: var(--line-strong);
	color: var(--muted);
	cursor: default;
}

#modale-question,
#modale-reponse {
	width: auto;
	max-width: 90%;
}

#modale-question .conteneur,
#modale-reponse .conteneur {
	height: 100%;
}

#modale-question .question {
	display: block;
	font-size: 20px;
	font-weight: 700;
	margin-bottom: 10px;
	text-align: center;
}

#modale-question .icone,
#modale-question,
#modale-reponse .icone,
#modale-reponse {
	font-size: 0;
	line-height: 1;
}

#modale-reponse .icone {
	display: block;
}

#modale-reponse textarea {
	margin-bottom: 0;
}

#modale-reponse textarea + .actions {
	margin-top: 20px;
}

#modale-question .icone i,
#modale-reponse .icone i {
	font-size: 40vh;
}

@keyframes vague {
	0%, 60%, 100% {
		transform: initial;
	}
	30% {
		transform: translateY(-30px);
	}
}

@media screen and (orientation: landscape) and (max-height: 479px) {
	#modale-parametres {
		height: 90%;
	}
}
</style>
