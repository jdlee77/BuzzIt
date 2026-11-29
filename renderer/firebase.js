import { initializeApp } from 'firebase/app'
import { getAuth, signInAnonymously, connectAuthEmulator } from 'firebase/auth'
import { getDatabase, connectDatabaseEmulator } from 'firebase/database'

// Firebase web config is public by design: access is controlled by database.rules.json.
// Values come from VITE_FIREBASE_* variables at build time (see .env.example).
const config = {
	apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
	authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
	databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
	projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
	appId: import.meta.env.VITE_FIREBASE_APP_ID
}

const emulateur = import.meta.env.VITE_FIREBASE_EMULATOR === '1'

if (emulateur) {
	// Always use the emulators' demo project, even if a real config is present in .env files.
	config.apiKey = 'demo-key'
	config.projectId = 'demo-buzzit'
	config.databaseURL = 'http://127.0.0.1:9000/?ns=demo-buzzit-default-rtdb'
}

const app = initializeApp(config)
const auth = getAuth(app)
const db = getDatabase(app)

if (emulateur) {
	const hoteEmulateur = import.meta.env.VITE_FIREBASE_EMULATOR_HOST || '127.0.0.1'
	connectAuthEmulator(auth, 'http://' + hoteEmulateur + ':9099', { disableWarnings: true })
	connectDatabaseEmulator(db, hoteEmulateur, 9000)
}

let promesseUtilisateur = null

// Resolves with the signed-in anonymous user, signing in on first use.
// The user persists in this browser, so a refresh keeps the same identity.
const obtenirUtilisateur = () => {
	if (!promesseUtilisateur) {
		promesseUtilisateur = (async () => {
			await auth.authStateReady()
			if (auth.currentUser) return auth.currentUser
			const resultat = await signInAnonymously(auth)
			return resultat.user
		})().catch((err) => {
			promesseUtilisateur = null
			throw err
		})
	}
	return promesseUtilisateur
}

export { db, auth, obtenirUtilisateur }
