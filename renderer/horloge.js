// Shared clock (see CONTEXT.md and docs/adr/0001): every device estimates the offset between
// its own clock and the database server's clock, so Press times from different phones can be
// compared.
//
// Each sample writes the server's timestamp and times the round trip (Cristian's algorithm):
// the server stamped its time at roughly the midpoint of the round trip, so
//   offset ≈ serverTime - (sendTime + ackTime) / 2,  uncertainty ≈ roundTrip / 2.
// Long round trips are usually lopsided, so the sample with the shortest round trip wins.

import { ref, set, get, serverTimestamp } from 'firebase/database'
import { db, obtenirUtilisateur } from './firebase'
import { incertitudeInstable } from './buzz'

const echantillonsInitiaux = 5
const intervalleResynchronisation = 20000
const echantillonsConserves = 12
// While Nerd View is open the clock is measured more often, to draw a live chart.
const intervalleRapide = 3000
const historiqueConserve = 60
export { incertitudeInstable }

// Local clock that never jumps backwards (unlike Date.now when the device adjusts its time).
const maintenantLocal = () => performance.timeOrigin + performance.now()

let echantillons = []
let meilleur = null
let demarrage = null
let minuteur = null
let chemin = ''
let rapide = false
// Every measurement, kept for Nerd View's chart and formulas.
const historique = []
const abonnes = new Set()

const mesurer = async (chemin) => {
	const reference = ref(db, chemin)
	const envoi = maintenantLocal()
	await set(reference, serverTimestamp())
	const accuse = maintenantLocal()
	const serveur = (await get(reference)).val()
	if (typeof serveur !== 'number') return null
	const allerRetour = accuse - envoi
	return { decalage: serveur - (envoi + accuse) / 2, incertitude: allerRetour / 2, allerRetour, envoi, accuse, serveur }
}

const ajouter = (echantillon) => {
	if (!echantillon) return
	echantillons.push(echantillon)
	if (echantillons.length > echantillonsConserves) echantillons.shift()
	meilleur = echantillons.reduce((a, b) => (b.incertitude < a.incertitude ? b : a))
	historique.push({ ...echantillon, retenu: meilleur.decalage })
	if (historique.length > historiqueConserve) historique.shift()
	for (const abonne of abonnes) {
		try {
			abonne(etatHorloge())
		} catch (err) {
			console.error('[buzzit] horloge', err)
		}
	}
}

const programmer = () => {
	clearInterval(minuteur)
	minuteur = setInterval(() => {
		mesurer(chemin).then(ajouter).catch(() => {})
	}, rapide ? intervalleRapide : intervalleResynchronisation)
}

// Starts synchronizing (once) and resolves when a first estimate exists.
export const demarrerHorloge = () => {
	if (!demarrage) {
		demarrage = (async () => {
			const utilisateur = await obtenirUtilisateur()
			chemin = 'horloges/' + utilisateur.uid
			for (let i = 0; i < echantillonsInitiaux; i++) {
				ajouter(await mesurer(chemin).catch(() => null))
			}
			programmer()
		})().catch((err) => {
			console.error('[buzzit] horloge', err)
			demarrage = null
		})
	}
	return demarrage
}

// Current time on the Shared clock, in milliseconds since 1970.
// Before the first estimate, falls back to this device's own clock.
export const maintenant = () => maintenantLocal() + (meilleur ? meilleur.decalage : 0)

// How far off maintenant() may be, in milliseconds.
export const incertitude = () => (meilleur ? Math.round(meilleur.incertitude) : 1000)

// Everything Nerd View shows about this device's clock. `meilleur` is the sample in use.
export const etatHorloge = () => ({
	meilleur: meilleur ? { ...meilleur } : null,
	dernier: historique.length > 0 ? { ...historique[historique.length - 1] } : null,
	historique: historique.map((e) => ({ ...e })),
	incertitude: incertitude(),
	rapide
})

// Calls `rappel(etat)` after every measurement. Returns a function that stops it.
export const abonnerHorloge = (rappel) => {
	abonnes.add(rappel)
	return () => abonnes.delete(rappel)
}

// Measure every 3 s instead of every 20 s (while Nerd View is open).
export const mesurerSouvent = (actif) => {
	if (rapide === actif) return
	rapide = actif
	if (!minuteur) return
	programmer()
	// Opening Nerd View: take a fresh measurement now rather than after the first interval.
	if (actif) mesurer(chemin).then(ajouter).catch(() => {})
}

export const maintenantAppareil = maintenantLocal

export const arreterHorloge = () => {
	clearInterval(minuteur)
	minuteur = null
}
