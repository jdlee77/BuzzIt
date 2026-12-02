// Static entry point. Routes use the URL hash so GitHub Pages can serve every page from
// index.html with no server rewrites:
//   #/          home page
//   #/c/<room>  host page (only for the room's creator)
//   #/p/<room>  player page

import { createApp, h } from 'vue'
import { createI18n } from 'vue-i18n'
import PageShell from './PageShell.vue'
import messages from './lang'
import { SalleSocket } from './salle-socket'
import { api, recupererSalle, lireProfil, lireLangue, preparerAvatar } from './api'
import { langues } from './validation'
import { nettoyerSallesExpirees } from './nettoyage'

// Base URL of the app without a trailing slash, e.g. https://jdlee77.github.io/BuzzIt
const hote = (window.location.origin + window.location.pathname).replace(/\/index\.html$/, '').replace(/\/$/, '')

const lireRoute = () => {
	const correspondance = window.location.hash.match(/^#\/(c|p)\/([0-9a-f]{16})/)
	return correspondance ? { page: correspondance[1], salle: correspondance[2] } : { page: 'index', salle: '' }
}

const allerA = (chemin) => {
	window.location.hash = chemin
}

const urlAvatar = (avatar) => {
	if (typeof avatar !== 'string' || avatar === '') return ''
	return avatar.startsWith('data:') ? avatar : 'avatars/' + avatar
}

const monter = (Page, pageProps) => {
	let langue = pageProps.langue
	if (!messages.hasOwnProperty(langue)) langue = 'en'
	const i18n = createI18n({
		locale: langue,
		fallbackLocale: 'en',
		warnHtmlInMessage: 'off',
		messages
	})
	const app = createApp({
		render () {
			return h(PageShell, {}, { default: () => h(Page) })
		}
	})
	app.use(i18n)
	app.config.globalProperties.$socket = new SalleSocket()
	app.config.globalProperties.$api = api
	app.config.globalProperties.$preparerAvatar = preparerAvatar
	app.config.globalProperties.$urlAvatar = urlAvatar
	app.config.globalProperties.$pageContext = { pageProps }
	app.mount('#app')
}

const demarrer = async () => {
	const { page, salle } = lireRoute()
	const params = Object.fromEntries(new URLSearchParams(window.location.search))
	const communs = { params, hote, langues, langue: lireLangue() }

	if (page === 'index') {
		if (window.location.hash !== '' && window.location.hash !== '#/') {
			history.replaceState(null, '', window.location.pathname + window.location.search)
		}
		const { default: Page } = await import('../pages/index/+Page.vue')
		return monter(Page, communs)
	}

	let salleLue
	try {
		salleLue = await recupererSalle(salle)
	} catch (err) {
		console.error('[buzzit]', err)
		return allerA('/')
	}
	document.title = salleLue.titre + ' - BuzzIt'
	const donneesSalle = { salle, titre: salleLue.titre, statut: salleLue.statut, donnees: salleLue.donnees, identifiant: salleLue.identifiant, suppression: salleLue.suppression }

	if (page === 'c') {
		if (!salleLue.animateur) return allerA('/p/' + salle)
		const { default: Page } = await import('../pages/c/+Page.vue')
		return monter(Page, { ...communs, ...donneesSalle, nom: '', avatar: '', role: 'animateur', salles: [salle] })
	}

	// The room's host opening the player link is sent to the host page, as before.
	if (salleLue.animateur) return allerA('/c/' + salle)
	const profil = lireProfil(salle)
	const { default: Page } = await import('../pages/p/+Page.vue')
	monter(Page, { ...communs, ...donneesSalle, nom: profil.nom, avatar: profil.avatar, role: 'joueur', salles: [], sessionAnimateur: false })
}

// Pages expect a fresh load on navigation, as they had with the server.
window.addEventListener('hashchange', () => window.location.reload())

demarrer()

// Delete any Playrooms this browser knows about that are past their deletion time.
nettoyerSallesExpirees().catch(() => {})
