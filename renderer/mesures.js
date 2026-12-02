// Nerd View calculations (see CONTEXT.md, "Diagnostics"). Plain functions with no Firebase,
// so they can be unit-tested. All times are milliseconds on the Shared clock.

import { incertitudeInstable, fenetreCollecte } from './buzz.js'
import { analyserJSON } from './validation.js'

// Taps from one phone closer together than this are one drop; so are taps from different
// phones, when grouping them into drops.
export const fenetreTap = 300
// Book drops the Tap test asks for.
export const chutesDemandees = 5
// The Sync flash fires this long after the host presses the button.
export const avanceFlash = 3000

export const mediane = (valeurs) => {
	if (valeurs.length === 0) return NaN
	const tries = [...valeurs].sort((a, b) => a - b)
	const milieu = Math.floor(tries.length / 2)
	return tries.length % 2 ? tries[milieu] : (tries[milieu - 1] + tries[milieu]) / 2
}

export const moyenne = (valeurs) => (valeurs.length === 0 ? NaN : valeurs.reduce((a, b) => a + b, 0) / valeurs.length)

// Sample standard deviation; 0 for a single value.
export const dispersion = (valeurs) => {
	if (valeurs.length < 2) return 0
	const m = moyenne(valeurs)
	return Math.sqrt(valeurs.reduce((a, v) => a + (v - m) ** 2, 0) / (valeurs.length - 1))
}

const nombre = (valeur) => (Number.isFinite(Number(valeur)) && valeur !== null && valeur !== '' ? Number(valeur) : null)

// ---- Rounds ----

// Rounds as stored under salles/$salle/manches: one per Buzzer opening, keyed by the opening
// time. Returns them oldest first, with buzzes and light-ups parsed.
export const lireManches = (brut) => {
	const manches = []
	for (const [cle, valeur] of Object.entries(brut || {})) {
		const ouverture = Number(cle)
		if (!Number.isFinite(ouverture) || !valeur || typeof valeur !== 'object') continue
		const buzzs = Object.entries(valeur.buzzs || {})
			.sort(([a], [b]) => (a < b ? -1 : 1))
			.map(([, texte]) => analyserJSON(texte, null))
			.filter((b) => b && typeof b.repondant === 'string')
		const allumages = {}
		for (const [uid, texte] of Object.entries(valeur.allumages || {})) {
			const a = analyserJSON(texte, null)
			if (a && nombre(a.allume) !== null) allumages[uid] = a
		}
		manches.push({
			ouverture,
			question: Number.isInteger(valeur.question) ? valeur.question : -1,
			gagnant: typeof valeur.gagnant === 'string' ? valeur.gagnant : '',
			buzzs,
			allumages
		})
	}
	return manches.sort((a, b) => a.ouverture - b.ouverture)
}

// One lane per phone for a round's timeline, with times relative to the opening.
// The Collection window runs from the first counted arrival for fenetreCollecte.
export const chronologie = (manche) => {
	const couloirs = new Map()
	const couloir = (uid) => {
		if (!couloirs.has(uid)) couloirs.set(uid, { uid, allume: null, pression: null, recu: null, tardif: false, instable: false, statut: '' })
		return couloirs.get(uid)
	}
	const relatif = (t) => (nombre(t) === null ? null : Math.round(Number(t) - manche.ouverture))
	for (const [uid, a] of Object.entries(manche.allumages)) {
		const c = couloir(uid)
		c.allume = relatif(a.allume)
		c.tardif = c.tardif || a.tardif === true
		c.instable = c.instable || Number(a.incertitude) > incertitudeInstable
	}
	let premiereArrivee = null
	for (const b of manche.buzzs) {
		const c = couloir(b.repondant)
		// A phone's earliest press is the one that counts; keep it.
		const pression = relatif(b.pression)
		if (c.pression !== null && pression !== null && pression >= c.pression) continue
		c.pression = pression
		c.recu = relatif(b.recu)
		c.tardif = c.tardif || b.tardif === true
		c.instable = c.instable || Number(b.incertitude) > incertitudeInstable
		c.statut = b.statut || ''
		if (b.statut === 'compte' && c.recu !== null && (premiereArrivee === null || c.recu < premiereArrivee)) premiereArrivee = c.recu
	}
	const liste = [...couloirs.values()].sort((a, b) => {
		const pa = a.pression === null ? Infinity : a.pression
		const pb = b.pression === null ? Infinity : b.pression
		return pa - pb || (a.allume ?? 0) - (b.allume ?? 0)
	})
	const temps = [0]
	liste.forEach((c) => [c.allume, c.pression, c.recu].forEach((t) => t !== null && temps.push(t)))
	const fenetre = premiereArrivee === null ? null : { debut: premiereArrivee, fin: premiereArrivee + fenetreCollecte }
	if (fenetre) temps.push(fenetre.fin)
	return { ouverture: manche.ouverture, question: manche.question, gagnant: manche.gagnant, couloirs: liste, fenetre, min: Math.min(...temps), max: Math.max(...temps) }
}

// ---- Devices ----

// The room table: each device's latest clock figures, plus how many of its openings were late.
export const lignesAppareils = (diagnostics, manches) => {
	const tardifs = new Map()
	for (const manche of manches) {
		for (const [uid, a] of Object.entries(manche.allumages)) {
			if (a.tardif === true) tardifs.set(uid, (tardifs.get(uid) || 0) + 1)
		}
	}
	const lignes = []
	for (const [uid, d] of Object.entries(diagnostics || {})) {
		if (!d || typeof d !== 'object') continue
		const incertitude = nombre(d.incertitude)
		lignes.push({
			uid,
			nom: typeof d.nom === 'string' ? d.nom : '',
			animateur: d.animateur === true,
			allerRetour: nombre(d.allerRetour),
			incertitude,
			decalage: nombre(d.decalage),
			instable: incertitude === null || incertitude > incertitudeInstable,
			tardifs: tardifs.get(uid) || 0,
			t: nombre(d.t)
		})
	}
	return lignes.sort((a, b) => Number(b.animateur) - Number(a.animateur) || a.nom.localeCompare(b.nom))
}

// ---- Tap test ----

// One phone's taps, with taps closer than fenetreTap to the previous kept tap merged into it.
export const dedoublonnerTaps = (taps) => {
	const gardes = []
	for (const t of [...taps].filter(Number.isFinite).sort((a, b) => a - b)) {
		if (gardes.length === 0 || t - gardes[gardes.length - 1] > fenetreTap) gardes.push(t)
	}
	return gardes
}

// Groups every phone's taps into drops: a drop starts at a tap and takes in every tap within
// fenetreTap of it, at most one per phone.
export const regrouperChutes = (tapsParAppareil) => {
	const tous = []
	for (const [uid, taps] of Object.entries(tapsParAppareil || {})) {
		dedoublonnerTaps(Array.isArray(taps) ? taps : []).forEach((t) => tous.push({ uid, t }))
	}
	tous.sort((a, b) => a.t - b.t)
	const chutes = []
	let actuelle = null
	for (const tap of tous) {
		if (!actuelle || tap.t - actuelle.debut > fenetreTap) {
			actuelle = { debut: tap.t, appuis: {} }
			chutes.push(actuelle)
		}
		if (!(tap.uid in actuelle.appuis)) actuelle.appuis[tap.uid] = tap.t
	}
	return chutes
}

// Each phone's average lead (negative) or lag (positive) against the room's middle phone,
// over the drops at least two phones caught, with the spread of those differences.
export const analyserTaps = (tapsParAppareil) => {
	const chutes = regrouperChutes(tapsParAppareil).filter((c) => Object.keys(c.appuis).length >= 2)
	const ecarts = {}
	for (const chute of chutes) {
		const milieu = mediane(Object.values(chute.appuis))
		for (const [uid, t] of Object.entries(chute.appuis)) {
			if (!ecarts[uid]) ecarts[uid] = []
			ecarts[uid].push(t - milieu)
		}
	}
	const appareils = {}
	for (const [uid, liste] of Object.entries(ecarts)) {
		appareils[uid] = { ecart: Math.round(moyenne(liste)), dispersion: Math.round(dispersion(liste)), chutes: liste.length }
	}
	return { chutes: chutes.length, appareils }
}

// ---- Tests (Sync flash and Tap test) ----

// Tests as stored under salles/$salle/essais, newest first.
export const lireEssais = (brut) => {
	const essais = []
	for (const [id, e] of Object.entries(brut || {})) {
		if (!e || (e.type !== 'flash' && e.type !== 'tape')) continue
		const resultats = {}
		for (const [uid, texte] of Object.entries(e.resultats || {})) {
			const r = analyserJSON(texte, null)
			if (r && typeof r === 'object') resultats[uid] = r
		}
		essais.push({ id, type: e.type, debut: nombre(e.debut) || 0, moment: nombre(e.moment), fin: nombre(e.fin), resultats })
	}
	return essais.sort((a, b) => b.debut - a.debut)
}

export const tapsDeTest = (essai) => {
	const taps = {}
	for (const [uid, r] of Object.entries(essai.resultats)) {
		if (Array.isArray(r.taps)) taps[uid] = r.taps.map(Number).filter(Number.isFinite)
	}
	return taps
}

// ---- Download ----

const cellule = (valeur) => {
	if (valeur === null || valeur === undefined) return ''
	const texte = String(valeur)
	return /[",\n\r]/.test(texte) || /^[=+\-@]/.test(texte) ? '"' + texte.replace(/"/g, '""') + '"' : texte
}

// "Download diagnostics": one row per light-up and per buzz, then one per test result.
// Times are milliseconds after the opening (or after the scheduled flash).
export const csvDiagnostics = ({ manches, essais, nomDe }) => {
	const lignes = [['type', 'question', 'opening_shared_clock_ms', 'device', 'name', 'light_up_ms', 'press_ms', 'arrival_ms', 'late_start', 'clock_error_ms', 'status', 'result_ms', 'spread_ms']]
	for (const manche of manches) {
		const q = manche.question >= 0 ? manche.question + 1 : ''
		for (const [uid, a] of Object.entries(manche.allumages)) {
			lignes.push(['light-up', q, manche.ouverture, uid, nomDe(uid), Math.round(a.allume - manche.ouverture), '', '', a.tardif === true, nombre(a.incertitude), '', '', ''])
		}
		for (const b of manche.buzzs) {
			const rel = (t) => (nombre(t) === null ? '' : Math.round(t - manche.ouverture))
			lignes.push(['buzz', q, manche.ouverture, b.repondant, nomDe(b.repondant), '', rel(b.pression), rel(b.recu), b.tardif === true, nombre(b.incertitude), (b.statut || '') + (manche.gagnant === b.repondant && b.statut === 'compte' ? ' (winner)' : ''), '', ''])
		}
	}
	for (const essai of [...essais].reverse()) {
		if (essai.type === 'flash') {
			for (const [uid, r] of Object.entries(essai.resultats)) {
				lignes.push(['sync-flash', '', essai.moment, uid, nomDe(uid), '', '', '', '', nombre(r.incertitude), '', nombre(r.ecart), ''])
			}
		} else {
			const analyse = analyserTaps(tapsDeTest(essai))
			for (const [uid, r] of Object.entries(analyse.appareils)) {
				lignes.push(['tap-test', '', essai.debut, uid, nomDe(uid), '', '', '', '', '', r.chutes + ' drops', r.ecart, r.dispersion])
			}
		}
	}
	return lignes.map((ligne) => ligne.map(cellule).join(',')).join('\n') + '\n'
}
