// Whether Nerd View is on, remembered per device (see CONTEXT.md, "Nerd View").
const cle = 'buzzit_nerd_view'

export const lireNerdView = () => {
	try {
		return localStorage.getItem(cle) === 'oui'
	} catch {
		return false
	}
}

export const ecrireNerdView = (actif) => {
	try {
		if (actif) localStorage.setItem(cle, 'oui')
		else localStorage.removeItem(cle)
	} catch {
		// Blocked storage: Nerd View stays on for this page only.
	}
}
