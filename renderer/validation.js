// Validation ported from the former Express server (server/app.js).
// The client runs these before writing; database.rules.json enforces who may write what.

export const longueurMaxTitre = 300
export const longueurMaxNom = 100
export const longueurMaxTexte = 5000
export const longueurMaxNomGroupe = 50
export const longueurMaxIdentifiant = 50
export const longueurMaxAvatar = 30000
export const nombreMaxGroupes = 50
export const nombreMaxMembres = 500
export const nombreMaxUtilisateurs = 1000
export const valeurMaxPoints = 1000000

export const langues = ['fr', 'es', 'it', 'eu', 'de', 'en']

export const sons = {
	sonBuzzer: ['classique', 'sonnette', 'bip', 'jeu', 'klaxon', 'arcade', 'gong', 'sifflet', 'laser', 'piece', 'alarme', 'xylophone', 'aucun'],
	sonBonneReponse: ['defaut', 'carillon', 'fanfare', 'ding', 'victoire', 'aucun'],
	sonMauvaiseReponse: ['defaut', 'trombone', 'buzz', 'bip', 'erreur', 'aucun']
}

export const verifierChaine = (valeur, longueurMax) => {
	return typeof valeur === 'string' && valeur.length <= longueurMax
}

export const verifierIdentifiant = (identifiant) => {
	return verifierChaine(identifiant, longueurMaxIdentifiant) && identifiant !== ''
}

export const verifierIdentifiants = (identifiants) => {
	return Array.isArray(identifiants) && identifiants.length <= nombreMaxUtilisateurs && identifiants.every((identifiant) => verifierIdentifiant(identifiant))
}

export const verifierPoints = (points) => {
	return Number.isInteger(points) && Math.abs(points) <= valeurMaxPoints
}

// A built-in avatar file name, or a custom avatar resized in the browser to a small data URL.
export const verifierAvatar = (avatar) => {
	if (typeof avatar !== 'string') return false
	if (avatar === '') return true
	if (/^avatar[1-8]\.png$/.test(avatar)) return true
	return avatar.length <= longueurMaxAvatar && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(avatar)
}

export const verifierInformations = (nom, avatar) => {
	return verifierChaine(nom, longueurMaxNom) && verifierAvatar(avatar)
}

export const verifierGroupes = (groupes) => {
	if (!Array.isArray(groupes) || groupes.length > nombreMaxGroupes) return false
	const identifiants = new Set()
	const membres = new Set()
	for (const groupe of groupes) {
		if (!groupe || typeof groupe !== 'object') return false
		if (typeof groupe.identifiant !== 'string' || !/^g[0-9a-z]{1,20}$/.test(groupe.identifiant) || identifiants.has(groupe.identifiant)) return false
		identifiants.add(groupe.identifiant)
		if (!verifierChaine(groupe.nom, longueurMaxNomGroupe) || groupe.nom.trim() === '') return false
		if (!Array.isArray(groupe.membres) || groupe.membres.length > nombreMaxMembres) return false
		for (const membre of groupe.membres) {
			if (!verifierChaine(membre, longueurMaxIdentifiant) || membre === '' || membres.has(membre)) return false
			membres.add(membre)
		}
	}
	return true
}

export const verifierGroupesAvecMembres = (groupes) => {
	return Array.isArray(groupes) && groupes.some((groupe) => groupe && Array.isArray(groupe.membres) && groupe.membres.length > 0)
}

export const verifierMembresGroupes = (groupes) => {
	return Array.isArray(groupes) && groupes.length > 0 && groupes.every((groupe) => groupe && Array.isArray(groupe.membres) && groupe.membres.length > 0)
}

export const normaliserOptions = (options) => {
	if (!options || typeof options !== 'object' || Array.isArray(options)) return null
	const points = parseInt(options.points)
	const pointsRetranches = parseInt(options.pointsRetranches)
	if (!['orales', 'ecrites'].includes(options.reponses) || !['immediate', 'delai'].includes(options.buzzer)) return null
	return {
		reponses: options.reponses,
		buzzer: options.buzzer,
		points: verifierPoints(points) ? points : 1000,
		pointsRetranchesActives: options.pointsRetranchesActives === true,
		pointsRetranches: verifierPoints(pointsRetranches) ? pointsRetranches : 500,
		scoreNegatif: options.scoreNegatif === true,
		sonBuzzer: sons.sonBuzzer.includes(options.sonBuzzer) ? options.sonBuzzer : 'classique',
		sonBonneReponse: sons.sonBonneReponse.includes(options.sonBonneReponse) ? options.sonBonneReponse : 'defaut',
		sonMauvaiseReponse: sons.sonMauvaiseReponse.includes(options.sonMauvaiseReponse) ? options.sonMauvaiseReponse : 'defaut'
	}
}

export const normaliserUtilisateurs = (utilisateurs) => {
	if (!Array.isArray(utilisateurs) || utilisateurs.length > nombreMaxUtilisateurs) return null
	return utilisateurs.filter((utilisateur) => utilisateur && verifierIdentifiant(utilisateur.identifiant)).map((utilisateur) => {
		const nom = verifierChaine(utilisateur.nom, longueurMaxNom) ? utilisateur.nom : ''
		const avatar = verifierAvatar(utilisateur.avatar) ? utilisateur.avatar : ''
		return { identifiant: utilisateur.identifiant, nom: nom, avatar: avatar, banni: utilisateur.banni === true }
	})
}

export const donneesInitiales = () => ({
	indexQuestion: -1,
	statutQuestion: '',
	premiereReponse: '',
	reponses: [],
	textes: [],
	resultats: [],
	utilisateurs: [],
	bonus: [],
	modeGroupes: false,
	groupes: []
})

export const analyserJSON = (texte, valeurParDefaut) => {
	try {
		const valeur = JSON.parse(texte)
		return valeur === null ? valeurParDefaut : valeur
	} catch {
		return valeurParDefaut
	}
}

// A Buzzer opening must be a Shared-clock time close to now (it is scheduled a moment ahead).
export const verifierOuverture = (ouverture, maintenant) => {
	return Number.isFinite(ouverture) && Math.abs(ouverture - maintenant) <= 60000
}

// Buzz order: the question's Buzzes by Press time, as judged by the Host.
export const normaliserOrdre = (ordre) => {
	if (!Array.isArray(ordre) || ordre.length > nombreMaxUtilisateurs) return null
	const resultat = []
	for (const entree of ordre) {
		if (!entree || !verifierIdentifiant(entree.identifiant) || !verifierChaine(entree.repondant, longueurMaxIdentifiant)) return null
		const ecart = Math.round(Number(entree.ecart))
		const temps = Math.round(Number(entree.temps))
		if (!Number.isFinite(ecart) || !Number.isFinite(temps) || ecart < 0 || Math.abs(temps) > 600000) return null
		resultat.push({
			identifiant: entree.identifiant,
			repondant: entree.repondant,
			ecart: ecart,
			temps: temps,
			tardif: entree.tardif === true,
			instable: entree.instable === true
		})
	}
	return resultat
}
