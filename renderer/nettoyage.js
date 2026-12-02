// Automatic Deleting (see CONTEXT.md): when the Host closes a Playroom, it is scheduled for
// deletion a few minutes later. There is no server to run a timer, so:
//   - any device still showing the closed Playroom deletes it when the time comes, and
//   - every device remembers the Playrooms it took part in, and deletes any that are past
//     their time the next time BuzzIt opens (in case everyone had left).
// database.rules.json lets anyone delete a Playroom only once it is closed and past its time.

import { ref, get, remove } from 'firebase/database'
import { db, obtenirUtilisateur } from './firebase'
import { maintenant } from './horloge'

// Five minutes. VITE_DELAI_SUPPRESSION (milliseconds) can shorten it when testing locally.
export const delaiSuppression = Number(import.meta.env.VITE_DELAI_SUPPRESSION) || 5 * 60 * 1000

const cleSalles = 'buzzit_salles'
const prefixeProfil = 'buzzit_profil_'
const salleValide = (salle) => typeof salle === 'string' && /^[0-9a-f]{16}$/.test(salle)

const lireListe = () => {
	try {
		const liste = JSON.parse(localStorage.getItem(cleSalles) || '[]')
		return Array.isArray(liste) ? liste.filter(salleValide) : []
	} catch {
		return []
	}
}

const ecrireListe = (liste) => {
	try {
		localStorage.setItem(cleSalles, JSON.stringify(liste))
	} catch {
		// Storage unavailable: the sweep simply won't know about this Playroom.
	}
}

// Remembers a Playroom this browser created, so it can be swept later.
export const memoriserSalle = (salle) => {
	const liste = lireListe()
	if (!liste.includes(salle)) ecrireListe([...liste, salle].slice(-200))
}

// Forgets everything this browser kept about a Playroom.
export const oublierSalle = (salle) => {
	ecrireListe(lireListe().filter((s) => s !== salle))
	try {
		localStorage.removeItem(prefixeProfil + salle)
	} catch {
		// Nothing to forget.
	}
}

const sallesConnues = () => {
	const salles = new Set(lireListe())
	try {
		for (let i = 0; i < localStorage.length; i++) {
			const cle = localStorage.key(i)
			if (cle && cle.startsWith(prefixeProfil)) {
				const salle = cle.slice(prefixeProfil.length)
				if (salleValide(salle)) salles.add(salle)
			}
		}
	} catch {
		// Storage unavailable.
	}
	return [...salles]
}

// Deletes a closed Playroom whose time has come. The rules refuse it before then.
export const supprimerSalleExpiree = async (salle) => {
	await obtenirUtilisateur()
	await remove(ref(db, 'salles/' + salle))
	oublierSalle(salle)
}

// Startup sweep over the Playrooms this browser knows about.
export const nettoyerSallesExpirees = async () => {
	await obtenirUtilisateur()
	for (const salle of sallesConnues()) {
		try {
			const statut = (await get(ref(db, 'salles/' + salle + '/statut'))).val()
			if (statut === null) {
				oublierSalle(salle)
				continue
			}
			if (statut !== 'ferme') continue
			const suppression = (await get(ref(db, 'salles/' + salle + '/suppression'))).val()
			if (typeof suppression === 'number' && suppression <= maintenant()) {
				await supprimerSalleExpiree(salle)
			}
		} catch {
			// Not allowed yet, or offline: try again next time.
		}
	}
}

// "m:ss" for a countdown.
export const formaterCompteARebours = (ms) => {
	const secondes = Math.max(0, Math.ceil(ms / 1000))
	return Math.floor(secondes / 60) + ':' + String(secondes % 60).padStart(2, '0')
}
