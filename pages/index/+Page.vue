<template>
	<div id="page">
		<div id="accueil" :inert="hub">
			<a href="#contenu" class="lien-evitement" @click.prevent="allerAuContenu">{{ $t('allerAuContenu') }}</a>
			<ul id="langues" :aria-label="$t('langue')">
				<li v-for="element in langues" :key="'langue_' + element">
					<button type="button" class="bouton" :disabled="disabled" :title="nomsLangues[element]" :aria-label="element.toUpperCase() + ', ' + nomsLangues[element]" :lang="element" :aria-pressed="langue === element ? 'true' : 'false'" :class="{'selectionne': langue === element}" @click="modifierLangue(element)">{{ element.toUpperCase() }}</button>
				</li>
			</ul>
			<div id="conteneur">
				<div id="hero">
					<div id="contenu" tabindex="-1">
						<h1>BuzzIt</h1>
						<p class="slogan" v-html="$t('slogan')" />
						<div id="actions">
							<button type="button" class="bouton bouton--principal" :disabled="disabled" @click="ouvrirModaleCreer">{{ $t('creerSalleJeu') }}</button>
							<a class="bouton" href="https://jdlee77.github.io/">{{ $t('plusDeProjets') }}</a>
						</div>
					</div>
					<!-- The app's arcade buzzer, as the picture beside the headline. -->
					<div id="illustration" aria-hidden="true">
						<div class="boitier">
							<div class="socle">
								<div class="dome" />
							</div>
						</div>
					</div>
				</div>
				<footer id="credits">
					<ul v-if="mentionsLegales !== ''">
						<li><a :href="mentionsLegales" target="_blank" rel="noreferrer">{{ $t('mentionsLegales') }}<span class="lecteur-ecran"> ({{ $t('nouvelOnglet') }})</span></a></li>
					</ul>
					<ul>
						<li>{{ new Date().getFullYear() }}</li>
						<li><a href="https://jdlee77.github.io/">Jon Lee</a></li>
						<li><a href="https://codeberg.org/ladigitale/digibuzzer" target="_blank" rel="noreferrer">Based on Digibuzzer by La Digitale<span class="lecteur-ecran"> ({{ $t('nouvelOnglet') }})</span></a></li>
						<li><a href="https://github.com/jdlee77/buzzit" target="_blank" rel="noreferrer">{{ $t('codeSource') }}<span class="lecteur-ecran"> ({{ $t('nouvelOnglet') }})</span></a></li>
						<li><a href="https://github.com/jdlee77/buzzit/releases" target="_blank" rel="noreferrer">v{{ version }}<span class="lecteur-ecran"> ({{ $t('nouvelOnglet') }})</span></a></li>
					</ul>
				</footer>
			</div>
		</div>

		<div class="conteneur-modale" v-if="modale === 'creer'">
			<div id="creer" class="modale" role="dialog" aria-modal="true" :aria-label="$t('creerSalleJeu')">
				<header>
					<h2 class="titre">{{ $t('creerSalleJeu') }}</h2>
					<button type="button" class="fermer" :disabled="disabledModale" :title="$t('fermer')" :aria-label="$t('fermer')" @click="fermerModaleCreer"><i class="material-icons" aria-hidden="true">close</i></button>
				</header>
				<div class="conteneur">
					<div class="contenu">
						<label for="champ-titre">{{ $t('titre') }}</label>
						<input id="champ-titre" type="text" v-model="titre" @keydown.enter="creer" :disabled="disabledModale">
						<div class="actions">
							<button type="button" class="bouton" :disabled="disabledModale" @click="creer" v-if="!chargementModale">{{ $t('creer') }}</button>
							<div class="conteneur-chargement" v-else>
								<div class="chargement" />
							</div>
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
</template>

<script>
import ChargementPage from '#root/components/chargement-page.vue'
import Chargement from '#root/components/chargement.vue'
import Message from '#root/components/message.vue'
import Notification from '#root/components/notification.vue'

export default {
	name: 'BuzzItAccueil',
	components: {
		ChargementPage,
		Chargement,
		Message,
		Notification
	},
	data () {
		return {
			chargementPage: true,
			chargement: false,
			message: '',
			notification: '',
			modale: '',
			titre: '',
			chargementModale: false,
			elementPrecedent: null,
			hub: false,
			hote: this.$pageContext.pageProps.hote,
			langues: this.$pageContext.pageProps.langues,
			nomsLangues: { fr: 'Français', es: 'Español', it: 'Italiano', eu: 'Euskaraz', de: 'Deutsch', en: 'English' },
			langue: this.$pageContext.pageProps.langue,
			version: app_version,
			mentionsLegales: import.meta.env.VITE_LEGAL_TERMS_LINK || ''
		}
	},
	computed : {
		disabled () {
			return this.modale === '' && !this.hub ? false : true
		},
		disabledModale () {
			return this.message === '' ? false : true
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
		if (this.langue !== this.$pageContext.pageProps.langue) {
			this.$socket.emit('modifierlangue', this.langue)
		}
	},
	mounted () {
		document.getElementsByTagName('html')[0].setAttribute('lang', this.langue)
		this.chargementPage = false
		document.addEventListener('keydown', this.gererClavier, false)
		window.addEventListener('message', this.gererMessageHub, false)
	},
	beforeUnmount () {
		document.removeEventListener('keydown', this.gererClavier, false)
		window.removeEventListener('message', this.gererMessageHub, false)
	},
	methods: {
		allerAuContenu () {
			document.querySelector('#contenu')?.focus()
		},
		ouvrirModaleCreer () {
			this.elementPrecedent = (document.activeElement || document.body)
			this.modale = 'creer'
			this.$nextTick(() => {
				document.querySelector('#creer input')?.focus()
			})
		},
		fermerModaleCreer () {
			this.modale = ''
			this.titre = ''
			this.gererFocus()
		},
		creer () {
			if (this.titre !== '') {
				this.chargementModale = true
				this.$api.post('creer-salle', {
					titre: this.titre
				}).then((reponse) => {
					window.location.hash = '/c/' + reponse.data.salle
				}).catch(() => {
					this.chargementModale = false
					this.fermerModaleCreer()
					this.message = this.$t('erreurCommunicationServeur')
				})
			} else {
				this.message = this.$t('completerChampTitre')
			}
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
		fermerMessage () {
			this.message = ''
			this.gererFocus()
		},
		definirElementPrecedent (element) {
			this.elementPrecedent = element
		},
		gererClavier (event) {
			if (event.key === 'Escape' && this.message !== '') {
				this.fermerMessage()
			} else if (event.key === 'Escape' && this.modale === 'creer') {
				this.fermerModaleCreer()
			} else if (event.key === 'Escape' && this.hub) {
				this.hub = false
				this.gererFocus()
			} else if (event.key === 'Tab') {
				if (this.message !== '') {
					const modale = document.querySelector('#message')
					this.piegerFocus(event, modale)
				} else if (this.modale !== '') {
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
			const elementsFocalisables = Array.from(conteneur.querySelectorAll('a[href], button, textarea, input, select, [tabindex]:not([tabindex="-1"])')).filter(elementFocalisable)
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
		ouvrirHub () {
			this.elementPrecedent = (document.activeElement || document.body)
			this.hub = true
			this.$nextTick(() => {
				document.querySelector('#hub button')?.focus()
			})
		},
		gererMessageHub (event) {
			if (event.origin !== 'https://ladigitale.dev') return
			if (typeof event.data !== 'object' || event.data === null) return
			if (event.data.message === 'fermer-hub') {
				this.fermerHub()
			}
		},
		fermerHub () {
			this.hub = false
			this.gererFocus()
		}
	}
}
</script>

<style scoped>
#page,
#accueil {
	width: 100%;
	height: 100%;
	background: var(--bg);
}

#langues {
	list-style: none;
	position: fixed;
	display: flex;
	gap: 4px;
	top: 16px;
	right: 16px;
	z-index: 10;
}

#langues button {
	width: 40px;
	height: 32px;
	padding: 0;
	border: 1px solid transparent;
	border-radius: 8px;
	background: none;
	color: var(--muted);
	font-size: 13px;
	cursor: pointer;
}

#langues button:hover {
	color: var(--text);
}

#langues button.selectionne {
	background: var(--raised);
	border-color: var(--line-strong);
	color: var(--text);
	cursor: default;
}

#conteneur {
	position: absolute;
	inset: 0;
	display: flex;
	flex-direction: column;
	overflow: auto;
}

#hero {
	flex: 1;
	display: grid;
	grid-template-columns: minmax(0, 1fr) auto;
	align-items: center;
	gap: 48px;
	width: min(1200px, 100% - 32px);
	margin: 0 auto;
	padding: 96px 0 64px;
}

#contenu {
	padding: 0 8px;
}

h1 {
	font-size: clamp(56px, 11vw, 112px);
	font-weight: 560;
	line-height: 1;
	letter-spacing: -0.045em;
}

.slogan {
	max-width: 32ch;
	margin-top: 20px;
	color: var(--muted);
	font-size: clamp(18px, 2.2vw, 22px);
	line-height: 1.5;
}

.slogan :deep(strong) {
	color: var(--text);
	font-weight: 500;
}

#actions {
	display: flex;
	flex-wrap: wrap;
	gap: 10px;
	margin-top: 28px;
}

#actions .bouton {
	display: inline-flex;
	align-items: center;
	height: 44px;
	padding: 0 18px;
	border: 1px solid var(--line-strong);
	border-radius: 8px;
	background: var(--raised);
	color: var(--text);
	font-size: 15px;
	font-weight: 500;
	cursor: pointer;
	transition: background-color 0.1s ease-in;
}

#actions .bouton:hover {
	background: var(--raised-hover);
}

#actions .bouton--principal {
	border-color: var(--text);
	background: var(--text);
	color: var(--bg);
}

#actions .bouton--principal:hover {
	background: #fff;
}

/* The arcade buzzer, drawn like the one on the player page. */
#illustration {
	--taille: clamp(220px, 30vw, 380px);
	padding: 24px;
}

#illustration .boitier {
	display: flex;
	justify-content: center;
	align-items: center;
	width: var(--taille);
	height: var(--taille);
	border-radius: 50%;
	background: #252525;
	box-shadow: inset 0 2px 0 #585858, 0 0 0 1px var(--line), 0 30px 60px rgb(0 0 0 / 0.6);
}

#illustration .socle {
	display: flex;
	justify-content: center;
	align-items: center;
	width: 86%;
	height: 86%;
	border-radius: 50%;
	background: #151515;
	box-shadow: 1px 1px 0 #5d5d5d;
}

#illustration .dome {
	width: 92%;
	height: 92%;
	margin-top: -4%;
	border-radius: 50%;
	background-image: linear-gradient(to top, #ff2d55 0%, red 57%);
	box-shadow: inset 0 2px 0 #a8a8a8, 0 4px 0 #2a2a2a, 0 8px 0 #2a2a2a, 0 10px 0 #2a2a2a, 10px 20px 10px #000;
}

@media (prefers-reduced-motion: no-preference) {
	#illustration .dome {
		animation: pression 4s ease-in-out infinite;
	}
}

@keyframes pression {
	0%, 86%, 100% { transform: translateY(0); box-shadow: inset 0 2px 0 #a8a8a8, 0 4px 0 #2a2a2a, 0 8px 0 #2a2a2a, 0 10px 0 #2a2a2a, 10px 20px 10px #000; }
	90%, 94% { transform: translateY(8px); box-shadow: inset 0 2px 0 #a8a8a8, 0 2px 0 #2a2a2a, 0 0 40px rgb(255 45 85 / 0.45); }
}

#credits {
	width: min(1200px, 100% - 32px);
	margin: 0 auto;
	padding: 20px 8px 24px;
	border-top: 1px solid var(--line);
	color: var(--muted);
	font-size: 14px;
}

#credits ul {
	list-style: none;
	display: flex;
	flex-wrap: wrap;
	gap: 6px 18px;
}

#credits ul + ul {
	margin-top: 8px;
}

#credits a {
	color: var(--muted);
	text-decoration: underline;
	text-underline-offset: 0.2em;
}

#credits a:hover {
	color: var(--text);
}

.modale p.connexion {
	font-size: 14px;
	text-decoration: underline;
	text-align: center;
	margin-top: 20px;
	margin-bottom: 0;
	cursor: pointer;
}

.modale .actions .conteneur-chargement {
	margin-bottom: 0;
}

@media screen and (max-width: 799px) {
	#hero {
		grid-template-columns: minmax(0, 1fr);
		gap: 16px;
		padding: 80px 0 40px;
	}

	#illustration {
		--taille: 200px;
		justify-self: center;
		order: -1;
		padding: 0;
	}
}
</style>
