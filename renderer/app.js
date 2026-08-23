import { createApp, h } from 'vue'
import PageShell from './PageShell.vue'
import { io } from 'socket.io-client'
import { createI18n } from 'vue-i18n'
import messages from './lang'

export { createPageApp }

const createPageApp = (pageContext) => {
	const { Page, pageProps } = pageContext
	const PageWithLayout = {
		render () {
			return h(
				PageShell,
				{},
				{
					default () {
						return h(Page, pageProps || {})
					}
				}
			)
		}
	}

	let langueParDefaut = import.meta.env.VITE_DEFAULT_LANGUAGE || 'fr'
	if (!messages.hasOwnProperty(langueParDefaut)) {
		langueParDefaut = 'fr'
	}
	let langue = pageProps.langue || langueParDefaut
	if (!messages.hasOwnProperty(langue)) {
		langue = langueParDefaut
	}
	const i18n = createI18n({
		locale: langue,
		fallbackLocale: 'fr',
		warnHtmlInMessage: 'off',
		messages
	})

	const app = createApp(PageWithLayout)
	app.use(i18n)

	app.config.globalProperties.$socket = io(pageProps.hote, {
		autoConnect: true,
		closeOnBeforeunload: false
	})
	app.config.globalProperties.$pageContext = pageContext
	
	return app
}
