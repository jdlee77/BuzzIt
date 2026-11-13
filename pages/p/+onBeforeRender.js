import axios from 'axios'

const onBeforeRender = async (pageContext) => {
	let pageProps, erreur
	const salle = pageContext.routeParams.salle
	const reponse = await axios.post(pageContext.hote + '/api/recuperer-donnees-salle', {
		salle: salle
	}, {
		headers: pageContext.cookie ? { 'Content-Type': 'application/json', Cookie: pageContext.cookie } : { 'Content-Type': 'application/json' }
	}).catch(() => {
		erreur = true
		pageProps = { erreur }
	})
	if (!reponse || !reponse.hasOwnProperty('data') || (reponse.data && reponse.data === 'erreur') || (reponse.data && reponse.data === 'salle_inexistante')) {
		erreur = true
		pageProps = { erreur }
	} else {
		const urlOriginal = pageContext.urlOriginal
		const params = pageContext.params
		const hote = pageContext.hote
		const langues = pageContext.langues
		const identifiant = pageContext.identifiant
		const nom = pageContext.nom
		const avatar = pageContext.avatar
		const langue = pageContext.langue
		const titre = reponse.data.titre
		const statut = reponse.data.statut
		const donnees = reponse.data.donnees
		const sessionAnimateur = pageContext.sessionAnimateur === true
		pageProps = { urlOriginal, params, hote, langues, identifiant, nom, avatar, langue, salle, titre, statut, donnees, sessionAnimateur }
	}
	return {
		pageContext: {
			pageProps
		}
	}
}

export { onBeforeRender }
