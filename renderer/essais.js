// Sync flash runtime (see CONTEXT.md, "Sync flash"): flash the screen white, and beep if this
// device's sound is on, at a scheduled Shared-clock moment, then report how far off it fired.

import { maintenant, incertitude } from './horloge'

let contexteAudio = null

const obtenirContexteAudio = () => {
	if (contexteAudio) return contexteAudio
	const Contexte = window.AudioContext || window.webkitAudioContext
	if (!Contexte) return null
	contexteAudio = new Contexte()
	return contexteAudio
}

// Call from a tap or click so browsers allow the beep later.
export const preparerAudio = () => {
	try {
		obtenirContexteAudio()?.resume()
	} catch {
		// No Web Audio: the flash still works.
	}
}

// The audio clock is scheduled directly, which is steadier than a timer.
const biper = (moment) => {
	const contexte = obtenirContexteAudio()
	if (!contexte) return
	contexte.resume?.()
	const debut = contexte.currentTime + Math.max(0, (moment - maintenant()) / 1000)
	const oscillateur = contexte.createOscillator()
	const volume = contexte.createGain()
	oscillateur.frequency.value = 1000
	volume.gain.setValueAtTime(0.0001, debut)
	volume.gain.exponentialRampToValueAtTime(0.4, debut + 0.005)
	volume.gain.exponentialRampToValueAtTime(0.0001, debut + 0.08)
	oscillateur.connect(volume).connect(contexte.destination)
	oscillateur.start(debut)
	oscillateur.stop(debut + 0.1)
}

// Resolves with { ecart, image, incertitude }: ms between the scheduled moment and when the
// timer fired, and when the next frame was drawn, plus this device's clock error.
export const executerFlash = (moment, son) => new Promise((resolve) => {
	if (son) {
		try {
			biper(moment)
		} catch {
			// Sound failed: flash only.
		}
	}
	setTimeout(() => {
		const voile = document.createElement('div')
		voile.className = 'flash-synchro'
		voile.setAttribute('aria-hidden', 'true')
		document.body.appendChild(voile)
		const declenche = maintenant()
		requestAnimationFrame(() => {
			const image = maintenant()
			setTimeout(() => voile.remove(), 150)
			resolve({ ecart: Math.round(declenche - moment), image: Math.round(image - moment), incertitude: incertitude() })
		})
	}, Math.max(0, moment - maintenant()))
})
