// Judging Buzzes by Press time (see CONTEXT.md and docs/adr/0001).
// All times are milliseconds on the Shared clock.

// Above this clock uncertainty, a device counts as an Unstable connection.
export const incertitudeInstable = 50

// The Buzzer opening is scheduled this far ahead, so every phone hears of it in time.
export const avanceOuverture = 500
// After the first Buzz arrives, later-arriving Buzzes can still win for this long.
export const fenetreCollecte = 500
// Presses sooner than this after the opening are guesses, not reactions.
export const reactionMinimale = 80
// A press cannot be later than the database's receive time, give or take clock error.
const avanceMaxSurReception = 250
// A press cannot be older than its receive time by more than a very slow connection would explain.
const retardMaxReception = 5000
// Margins smaller than this are Close calls; wider when a clock is unreliable.
const margeAppelSerre = 30
const margeAppelSerreInstable = 100

// Shared-clock time of the next Buzzer opening. The optional random delay keeps players
// from predicting the moment.
export const prochaineOuverture = (maintenant, delaiAleatoire) => {
	return Math.round(maintenant + avanceOuverture + (delaiAleatoire ? 100 + Math.random() * 1400 : 0))
}

// Whether a Buzz is plausible for the current opening. `recu` is when the database received it.
export const buzzPlausible = (buzz, ouverture) => {
	const pression = buzz.pression
	if (!Number.isFinite(pression) || !Number.isFinite(ouverture) || ouverture <= 0) return false
	if (pression < ouverture + reactionMinimale) return false
	if (Number.isFinite(buzz.recu)) {
		if (pression > buzz.recu + avanceMaxSurReception) return false
		if (buzz.recu - pression > retardMaxReception) return false
	}
	return true
}

// Buzz order: one entry per competitor (a Player, or a group in group mode), earliest Press
// time first, with each entry's Margin behind the first and its time since the opening.
export const classerBuzzs = (buzzs, ouverture) => {
	const meilleurs = new Map()
	for (const buzz of buzzs) {
		const actuel = meilleurs.get(buzz.identifiant)
		if (!actuel || buzz.pression < actuel.pression) meilleurs.set(buzz.identifiant, buzz)
	}
	const tries = [...meilleurs.values()].sort((a, b) => a.pression - b.pression)
	if (tries.length === 0) return []
	const premier = tries[0].pression
	return tries.map((buzz) => ({
		identifiant: buzz.identifiant,
		repondant: buzz.repondant,
		ecart: Math.round(buzz.pression - premier),
		temps: Math.round(buzz.pression - ouverture),
		tardif: buzz.tardif === true,
		instable: Number(buzz.incertitude) > incertitudeInstable
	}))
}

// A Close call: the runner-up is within what the clocks can tell apart.
export const appelSerre = (ordre) => {
	if (!Array.isArray(ordre) || ordre.length < 2) return false
	const [premier, second] = ordre
	const marge = premier.instable || second.instable ? margeAppelSerreInstable : margeAppelSerre
	return second.ecart < marge
}

// Seconds with two decimals, for display.
export const formaterSecondes = (ms) => (Math.max(0, ms) / 1000).toFixed(2)
