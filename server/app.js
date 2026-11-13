import 'dotenv/config'
import path from 'path'
import fs from 'fs-extra'
import express from 'express'
import { createServer } from 'http'
import { Server } from 'socket.io'
import { createAdapter } from '@socket.io/cluster-adapter'
import eiows from 'eiows'
import compression from 'compression'
import cors from 'cors'
import { createClient } from 'redis'
import helmet from 'helmet'
import multer from 'multer'
import sharp from 'sharp'
import dayjs from 'dayjs'
import cron from 'node-cron'
import { fileURLToPath } from 'url'
import { RedisStore } from 'connect-redis'
import session from 'express-session'
import rateLimit from 'express-rate-limit'
import { RedisStore as RateLimitRedisStore } from 'rate-limit-redis'
import { randomBytes } from 'crypto'
import { renderPage, createDevMiddleware } from 'vike/server'

const production = process.env.NODE_ENV === 'production'
let cluster = false
if (production) {
	cluster = parseInt(process.env.NODE_CLUSTER) === 1
}
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = `${__dirname}/..`

demarrerServeur().catch((err) => {
	console.error('Démarrage du serveur impossible :', err && err.stack ? err.stack : err)
	process.exit(1)
})

async function demarrerServeur () {
	const app = express()
	app.use(compression())
	const httpServer = createServer(app)

	let hote = 'http://localhost:3000'
	if (production) {
		hote = process.env.DOMAIN
	} else if (process.env.PORT) {
		hote = 'http://localhost:' + process.env.PORT
	}
	let origineAutorisee
	try {
		origineAutorisee = new URL(hote).origin
	} catch {
		throw new Error('DOMAIN manquante ou invalide dans les variables d\'environnement (ex. : https://digibuzzer.app). Arrêt du serveur.')
	}
	const hoteWs = hote.replace(/^https:\/\//, 'wss://').replace(/^http:\/\//, 'ws://')
	const langues = ['fr', 'en', 'it', 'de', 'es', 'eu']
	const longueurMaxTitre = 300
	const longueurMaxNom = 100
	const longueurMaxTexte = 5000
	const longueurMaxNomGroupe = 50
	const longueurMaxIdentifiant = 50
	const nombreMaxGroupes = 50
	const nombreMaxMembres = 500
	const nombreMaxUtilisateurs = 1000
	const valeurMaxPoints = 1000000
	const dureeVerrouSalle = 2000
	const prefixeSalonAnimateur = 'animateur-'
	const sons = {
		sonBuzzer: ['classique', 'sonnette', 'bip', 'jeu', 'klaxon', 'arcade', 'gong', 'sifflet', 'laser', 'piece', 'alarme', 'xylophone', 'aucun'],
		sonBonneReponse: ['defaut', 'carillon', 'fanfare', 'ding', 'victoire', 'aucun'],
		sonMauvaiseReponse: ['defaut', 'trombone', 'buzz', 'bip', 'erreur', 'aucun']
	}
	let langueParDefaut = 'fr'
	if (process.env.VITE_DEFAULT_LANGUAGE && langues.includes(process.env.VITE_DEFAULT_LANGUAGE)) {
		langueParDefaut = process.env.VITE_DEFAULT_LANGUAGE
	}
	let db
	const db_port = parseInt(process.env.DB_PORT) || 6379
	if (production) {
		db = await createClient({
			url: 'redis://default:' + encodeURIComponent(process.env.DB_PWD)  + '@' + process.env.DB_HOST + ':' + db_port
		}).on('error', (err) => {
			console.error('Erreur Redis : ' + err)
		}).on('ready', () => {
			console.log('Redis prêt')
		}).connect()
	} else {
		db = await createClient({
			url: 'redis://localhost:' + db_port
		}).on('error', (err) => {
			console.error('Erreur Redis : ' + err)
		}).on('ready', () => {
			console.log('Redis prêt')
		}).connect()
	}
	const cookieSecurise = parseInt(process.env.COOKIE_SECURE) !== 0
	let storeOptions, cookie, dureeSession
	if (production) {
		storeOptions = {
			host: process.env.DB_HOST,
			port: db_port,
			pass: process.env.DB_PWD,
			client: db,
			prefix: 'sessions:'
		}
		cookie = cookieSecurise ? { sameSite: 'None', secure: true } : { sameSite: 'Lax', secure: false }
	} else {
		storeOptions = {
			host: 'localhost',
			port: db_port,
			client: db,
			prefix: 'sessions:'
		}
		cookie = {
			secure: false
		}
	}
	if (production && !process.env.SESSION_KEY) {
		throw new Error('SESSION_KEY manquante dans les variables d\'environnement. Arrêt du serveur.')
	}
	const redisStore = new RedisStore(storeOptions)
	const sessionOptions = {
		secret: process.env.SESSION_KEY || 'cle-par-defaut-dev',
		store: redisStore,
		name: 'digibuzzer',
		resave: false,
		rolling: true,
		saveUninitialized: false,
		cookie: cookie
	}
	if (process.env.SESSION_DURATION) {
		dureeSession = parseInt(process.env.SESSION_DURATION)
	} else {
		dureeSession = 864000000 //3600 * 24 * 10 * 1000
	}
	const sessionMiddleware = session(sessionOptions)

	let earlyHints103 = false
	if (process.env.EARLY_HINTS && parseInt(process.env.EARLY_HINTS) === 1) {
		earlyHints103 = true
	}

	cron.schedule('59 23 * * Saturday', async () => {
		try {
			const salles = []
			for await (const cles of db.scanIterator({ MATCH: 'salles:*', COUNT: 100 })) {
				salles.push(...cles)
			}
			const promesses = salles.map(async (salle) => {
				try {
					const salleExiste = await db.EXISTS(salle)
					if (salleExiste !== 1) return 0
					let donneesSalle = await db.HGETALL(salle)
					donneesSalle = donneesSalle ? { ...donneesSalle } : {}
					if (!donneesSalle.hasOwnProperty('date')) return 0
					if (dayjs(new Date(donneesSalle.date)).isBefore(dayjs().subtract(14, 'days'))) {
						await db.DEL(salle)
						return 1
					}
					return 0
				} catch (err) {
					console.error('Erreur cron : ', err)
					return 0
				}
			})
			await Promise.all(promesses)
		} catch (err) {
			console.error('Erreur cron : ', err.message)
		}
		try {
			await nettoyerAvatars()
		} catch (err) {
			console.error('Erreur cron avatars : ', err.message)
		}
	})

	const limiteApi = rateLimit({
		windowMs: 15 * 60 * 1000,
		limit: 100,
		standardHeaders: 'draft-7',
		legacyHeaders: false,
		store: new RateLimitRedisStore({
			sendCommand: (...args) => db.sendCommand(args),
			prefix: 'rl-api:'
		}),
		skipSuccessfulRequests: true
	})

	const creerLimite = (prefixe) => rateLimit({
		windowMs: 15 * 60 * 1000,
		limit: 100,
		standardHeaders: 'draft-7',
		legacyHeaders: false,
		store: new RateLimitRedisStore({
			sendCommand: (...args) => db.sendCommand(args),
			prefix: prefixe
		})
	})
	const limiteCreation = creerLimite('rl-creation:')
	const limiteTeleversement = creerLimite('rl-televersement:')

	let scriptSrc
	let domaineUmami = null
	if (process.env.UMAMI_SCRIPT_URL && process.env.UMAMI_SCRIPT_URL !== '') {
		const umamiScriptUrl = new URL(process.env.UMAMI_SCRIPT_URL)
		domaineUmami = umamiScriptUrl.protocol + '//' + umamiScriptUrl.hostname
		scriptSrc = ['\'self\'', domaineUmami]
	} else {
		scriptSrc = ['\'self\'']
	}
	if (!production) {
		scriptSrc.push('\'unsafe-inline\'')
	}
	let hoteVite = 'ws://localhost:24678'
	if (production) {
		hoteVite = ''
	}
	let trustProxy = process.env.TRUST_PROXY
	if (trustProxy === undefined || trustProxy.trim() === '') {
		trustProxy = 1
	} else if (trustProxy.trim() === 'true') {
		trustProxy = true
	} else if (trustProxy.trim() === 'false') {
		trustProxy = false
	} else if (/^\d+$/.test(trustProxy.trim())) {
		trustProxy = parseInt(trustProxy.trim())
	} else {
		trustProxy = trustProxy.trim()
	}
	app.set('trust proxy', trustProxy)
	app.use(
		helmet.contentSecurityPolicy({
			directives: {
				'default-src': ['\'self\'', 'https:'],
				'connect-src': ['\'self\'', hoteWs, hoteVite, ...(domaineUmami ? [domaineUmami] : [])],
				'script-src': scriptSrc,
				'media-src': ['\'self\'', 'data:'],
				'frame-ancestors': ['\'self\'', 'https://ladigitale.dev', 'https://digipad.app', 'https://digiwall.app']
			}
		})
	)
	app.use(express.json({ limit: '100kb' }))
	app.use(sessionMiddleware)
	app.use(cors({ origin: origineAutorisee }))
	app.use('/api/', limiteApi)
	if (parseInt(process.env.REVERSE_PROXY) !== 1 || !production) {
		app.use('/avatars', express.static('avatars'))
	}

	if (!production) {
		const { devMiddleware } = await createDevMiddleware({ root })
		app.use(devMiddleware)
	} else if (production && parseInt(process.env.REVERSE_PROXY) !== 1) {
		const sirv = (await import('sirv')).default
		app.use(sirv(`${root}/dist/client`))
	}
	
	app.get('/', async (req, res, next) => {
		let langue = langueParDefaut
		if (req.session.hasOwnProperty('langue') && req.session.langue !== '') {
			langue = req.session.langue
		}
		const pageContextInit = {
			urlOriginal: req.originalUrl,
			params: req.query,
			hote: hote,
			langues: langues,
			langue: langue
		}
		const pageContext = await renderPage(pageContextInit)
		if (pageContext.errorWhileRendering) {
			if (!pageContext.httpResponse) throw pageContext.errorWhileRendering
		}
		const { httpResponse } = pageContext
		if (!httpResponse) return next()
		const { body, statusCode, headers, earlyHints } = httpResponse
		if (earlyHints103 === true && res.writeEarlyHints) {
			res.writeEarlyHints({ link: earlyHints.map((e) => e.earlyHintLink) })
		}
		if (headers) {
			headers.forEach(([name, value]) => res.setHeader(name, value))
		}
		res.status(statusCode).send(body)
	})

	app.get('/c/:salle', async (req, res, next) => {
		if (!req.session.identifiant) return res.redirect('/')
		let langue = langueParDefaut
		if (req.session.hasOwnProperty('langue') && req.session.langue !== '') {
			langue = req.session.langue
		}
		const pageContextInit = {
			urlOriginal: req.originalUrl,
			params: req.query,
			hote: hote,
			langues: langues,
			identifiant: req.session.identifiant,
			nom: req.session.nom,
			avatar: req.session.avatar,
			langue: langue,
			role: req.session.role,
			salles: req.session.salles,
			cookie: req.headers.cookie || ''
		}
		const pageContext = await renderPage(pageContextInit)
		if (pageContext.errorWhileRendering) {
			if (!pageContext.httpResponse) throw pageContext.errorWhileRendering
		}
		const { httpResponse } = pageContext
		if (!httpResponse) return next()
		const { body, statusCode, headers, earlyHints } = httpResponse
		if (earlyHints103 === true && res.writeEarlyHints) {
			res.writeEarlyHints({ link: earlyHints.map((e) => e.earlyHintLink) })
		}
		if (headers) {
			headers.forEach(([name, value]) => res.setHeader(name, value))
		}
		res.status(statusCode).send(body)
	})

	app.get('/p/:salle', async (req, res, next) => {
		const salle = req.params.salle
		if (verifierAdmin(req, salle)) return res.redirect('/c/' + salle)
		const sessionAnimateur = req.session.role === 'animateur' && Array.isArray(req.session.salles) && req.session.salles.length > 0
		if (!sessionAnimateur && (!req.session.identifiant || !req.session.hasOwnProperty('salle') || req.session.salle !== salle)) {
			const identifiant = 'u' + Math.random().toString(16).slice(3)
			req.session.identifiant = identifiant
			req.session.nom = ''
			req.session.avatar = 'avatar1.png'
			req.session.langue = langueParDefaut
			req.session.role = 'joueur'
			req.session.salle = salle
			req.session.salles = []
			req.session.cookie.expires = new Date(Date.now() + dureeSession)
		}
		if (!req.session.hasOwnProperty('salles')) {
			req.session.salles = []
		}
		const pageContextInit = {
			urlOriginal: req.originalUrl,
			params: req.query,
			hote: hote,
			langues: langues,
			identifiant: req.session.identifiant,
			nom: req.session.nom,
			avatar: req.session.avatar,
			langue: req.session.langue,
			role: req.session.role,
			sessionAnimateur: sessionAnimateur,
			cookie: req.headers.cookie || ''
		}
		const pageContext = await renderPage(pageContextInit)
		if (pageContext.errorWhileRendering) {
			if (!pageContext.httpResponse) throw pageContext.errorWhileRendering
		}
		const { httpResponse } = pageContext
		if (!httpResponse) return next()
		const { body, statusCode, headers, earlyHints } = httpResponse
		if (earlyHints103 === true && res.writeEarlyHints) {
			res.writeEarlyHints({ link: earlyHints.map((e) => e.earlyHintLink) })
		}
		if (headers) {
			headers.forEach(([name, value]) => res.setHeader(name, value))
		}
		res.status(statusCode).send(body)
	})

	app.post('/api/creer-salle', limiteCreation, async (req, res) => {
		if (!req.session.identifiant) {
			const identifiant = 'u' + Math.random().toString(16).slice(3)
			req.session.identifiant = identifiant
		}
		if (!req.session.hasOwnProperty('salles')) {
			req.session.salles = []
		}
		const titre = req.body.titre
		if (!verifierChaine(titre, longueurMaxTitre)) return res.status(400).send('erreur')
		const salle = randomBytes(8).toString('hex')
		const date = dayjs().format()
		try {
			const salleExiste = await db.EXISTS('salles:' + salle)
			if (salleExiste === 1) return res.status(409).send('existe_deja')
			const donnees = {}
			donnees.indexQuestion = -1
			donnees.statutQuestion = ''
			donnees.premiereReponse = ''
			donnees.reponses = []
			donnees.textes = []
			donnees.resultats = []
			donnees.utilisateurs = []
			donnees.bonus = []
			donnees.modeGroupes = false
			donnees.groupes = []
			await db.HSET('salles:' + salle, ['identifiant', req.session.identifiant, 'titre', titre, 'statut', '', 'donnees', JSON.stringify(donnees), 'date', date])
			req.session.nom = ''
			req.session.avatar = ''
			if (!req.session.langue || req.session.langue === '') {
				req.session.langue = langueParDefaut
			}
			req.session.role = 'animateur'
			req.session.salle = ''
			req.session.salles.push(salle)
			req.session.cookie.expires = new Date(Date.now() + dureeSession)
			res.status(200).json({ salle: salle })
		} catch (err) {
			console.error(err.stack)
			res.status(500).send('erreur')
		}
	})

	app.post('/api/modifier-titre-salle', async (req, res) => {
		const identifiant = req.body.identifiant
		if (!req.session.identifiant || req.session.identifiant !== identifiant) return res.status(403).send('non_autorise')
		const salle = req.body.salle
		if (!verifierAdmin(req, salle)) return res.status(403).send('non_autorise')
		try {
			const salleExiste = await db.EXISTS('salles:' + salle)
			if (salleExiste === 0) return res.status(404).send('erreur')
			const titre = req.body.titre
			if (!verifierChaine(titre, longueurMaxTitre)) return res.status(400).send('erreur')
			await db.HSET('salles:' + salle, 'titre', titre)
			res.status(200).send('titre_modifie')
		} catch (err) {
			console.error(err.stack)
			res.status(500).send('erreur')
		}
	})

	app.post('/api/modifier-statut-salle', async (req, res) => {
		const identifiant = req.body.identifiant
		if (!req.session.identifiant || req.session.identifiant !== identifiant) return res.status(403).send('non_autorise')
		const salle = req.body.salle
		if (!verifierAdmin(req, salle)) return res.status(403).send('non_autorise')
		try {
			const salleExiste = await db.EXISTS('salles:' + salle)
			if (salleExiste === 0) return res.status(404).send('erreur')
			const statut = req.body.statut
			if (!['', 'ouvert', 'ferme'].includes(statut)) return res.status(400).send('non_autorise')
			await db.HSET('salles:' + salle, 'statut', statut)
			res.status(200).send('statut_modifie')
		} catch (err) {
			console.error(err.stack)
			res.status(500).send('erreur')
		}
	})

	app.post('/api/recuperer-donnees-salle', async (req, res) => {
		const salle = req.body.salle
		try {
			const salleExiste = await db.EXISTS('salles:' + salle)
			if (salleExiste === 0) return res.status(404).send('salle_inexistante')
			let donneesSalle = await db.HGETALL('salles:' + salle)
			donneesSalle = donneesSalle ? { ...donneesSalle } : {}
			const titre = donneesSalle.titre
			const statut = donneesSalle.statut
			const donnees = analyserJSON(donneesSalle.donnees, {})
			if (!verifierAdmin(req, salle)) {
				filtrerDonneesParticipant(donnees, req.session?.identifiant || '')
			}
			res.status(200).json({ titre: titre, statut: statut, donnees: donnees })
		} catch (err) {
			console.error(err.stack)
			res.status(500).send('erreur')
		}
	})
	
	app.post('/api/modifier-informations', (req, res) => {
		const nom = req.body.nom
		const avatar = req.body.avatar
		if (!verifierInformations(nom, avatar)) {
			return res.status(400).send('erreur')
		}
		req.session.nom = nom
		req.session.avatar = avatar
		req.session.save(() => {
			res.status(200).send('informations_modifiees')
		})
	})

	app.post('/api/modifier-langue', (req, res) => {
		const langue = req.body.langue
		if (!langues.includes(langue)) return res.status(400).send('non_autorise')
		req.session.langue = langue
		req.session.save(() => {
			res.status(200).send('langue_modifiee')
		})
	})

	app.post('/api/televerser-avatar', limiteTeleversement, (req, res) => {
		const identifiant = req.session.identifiant
		if (!identifiant) return res.status(403).send('non_autorise')
		televerser(req, res, async (erreur) => {
			if (erreur) return res.status(400).send('erreur')
			const fichier = req.file
			if (!fichier) return res.status(400).send('erreur')
			const info = path.parse(fichier.originalname)
			const extension = info.ext.toLowerCase()
			const chemin = path.join(__dirname, '..', '/avatars/' + fichier.filename)
			try {
				const metadata = await sharp(chemin).metadata()
				if (!['jpeg', 'png'].includes(metadata.format)) {
					await fs.unlink(chemin).catch(() => {})
					res.status(400).send('erreur')
					return
				}
			} catch {
				await fs.unlink(chemin).catch(() => {})
				res.status(500).send('erreur')
				return
			}
			if (extension === '.jpg' || extension === '.jpeg') {
				try {
					const bufferOptimise = await sharp(chemin, { failOnError: false })
						.rotate()
						.jpeg({
							quality: 90,
							progressive: true
						})
						.resize(300, 320)
						.toBuffer()
					if (!bufferOptimise) return res.status(500).send('erreur')
					await fs.writeFile(chemin, bufferOptimise)
					res.status(200).send(fichier.filename)
				} catch {
					await fs.unlink(chemin).catch(() => {})
					res.status(500).send('erreur')
				}
			} else if (extension === '.png') {
				try {
					const bufferOptimise = await sharp(chemin, { failOnError: false })
						.rotate()
						.resize(300, 320)
						.toBuffer()
					if (!bufferOptimise) return res.status(500).send('erreur')
					await fs.writeFile(chemin, bufferOptimise)
					res.status(200).send(fichier.filename)
				} catch {
					await fs.unlink(chemin).catch(() => {})
					res.status(500).send('erreur')
				}
			} else {
				await fs.unlink(chemin).catch(() => {})
				res.status(400).send('erreur')
			}
		})
	})

	app.use((req, res) => {
		res.redirect('/')
	})

	const port = process.env.PORT || 3000

	const io = new Server(httpServer, {
		wsEngine: eiows.Server,
		cors: {
			origin: origineAutorisee
		},
		pingInterval: 120000,
		pingTimeout: 100000,
		maxHttpBufferSize: 1e6,
		allowRequest: (req, callback) => {
			const origine = req.headers.origin
			callback(null, !origine || origine === origineAutorisee)
		},
		cookie: false,
		perMessageDeflate: false
	})
	if (cluster === true) {
		if (typeof process.send !== 'function') {
			console.error('NODE_CLUSTER=1 mais le processus n\'a pas de canal IPC : adaptateur cluster ignoré.')
		} else {
			try {
				io.adapter(createAdapter())
			} catch (err) {
				console.error('Adaptateur cluster non installé : ' + err.message)
			}
		}
	}
	const envelopper = middleware => (socket, next) => middleware(socket.request, {}, next)
	io.use(envelopper(sessionMiddleware))
	// Rate limit pour les sockets : 100 actions par seconde par worker
	const compteurSocket = new Map()
	io.use((socket, next) => {
		const identifiant = socket.request.session?.identifiant || socket.handshake.address
		if (!compteurSocket.has(identifiant)) {
			compteurSocket.set(identifiant, { n: 0, intervalle: setInterval(() => {
				compteurSocket.get(identifiant).n = 0
			}, 1000) })
		}
		socket.use((paquet, suivant) => {
			let etat = compteurSocket.get(identifiant)
			if (!etat) {
				etat = { n: 0, intervalle: setInterval(() => {
					const e = compteurSocket.get(identifiant)
					if (e) e.n = 0
				}, 1000) }
				compteurSocket.set(identifiant, etat)
			}
			etat.n++
			if (etat.n > 100) {
				return suivant(new Error('connexions_trop_nombreuses'))
			}
			suivant()
		})
		socket.on('disconnect', () => {
			const io_sockets = [...io.sockets.sockets.values()]
			const autreSockets = io_sockets.filter((s)  => {
				return s.id !== socket.id && (s.request.session?.identifiant || s.handshake.address) === identifiant
			})
			if (autreSockets.length === 0) {
				const etat = compteurSocket.get(identifiant)
				if (etat) {
					clearInterval(etat.intervalle)
					compteurSocket.delete(identifiant)
				}
			}
		})
		next()
	})
	
	io.on('connection', (socket) => {
		const req = socket.request
		socket.use((__, next) => {
			req.session.reload((err) => {
				if (err) return socket.disconnect()
				next()
			})
		})

		socket.on('connexion', async (donnees) => {
			try {
				const salle = donnees.salle
				const identifiant = req.session.identifiant
				const nom = donnees.nom
				const avatar = donnees.avatar
				if (!identifiant || typeof salle !== 'string' || salle === '') return socket.emit('erreur')
				if (!verifierInformations(nom, avatar)) return socket.emit('erreur')
				socket.data.identifiant = identifiant
				socket.data.nom = nom
				socket.data.avatar = avatar
				socket.data.salle = salle
				socket.join(salle)
				if (verifierAdmin(req, salle)) {
					socket.join(definirSalonAnimateur(salle))
				}
				const clients = await io.to(salle).fetchSockets()
				const utilisateurs = []
				for (let i = 0; i < clients.length; i++) {
					utilisateurs.push({ identifiant: clients[i].data.identifiant, nom: clients[i].data.nom, avatar: clients[i].data.avatar })
				}
				const utilisateursConnectes = utilisateurs.filter((valeur, index, self) =>
					index === self.findIndex((t) => (
						t.identifiant === valeur.identifiant && t.nom === valeur.nom && t.avatar === valeur.avatar
					))
				)
				io.to(salle).emit('connexion', { utilisateurs: utilisateursConnectes, utilisateur: { identifiant: identifiant, nom: nom, avatar: avatar } })
			} catch (err) {
				console.error(err.stack)
				socket.emit('erreur')
			}
		})
	
		socket.on('deconnexion', () => {
			const salle = socket.data.salle
			if (!salle) return
			socket.leave(salle)
			socket.leave(definirSalonAnimateur(salle))
			socket.to(salle).emit('deconnexion', req.session.identifiant)
			socket.data.salle = null
		})

		socket.on('disconnecting', () => {
			if (req.session.identifiant !== '') {
				socket.rooms.forEach((room) => {
					if (room.startsWith(prefixeSalonAnimateur)) return
					io.to(room).emit('deconnexion', req.session.identifiant)
				})
			}
		})
	
		socket.on('salleouverte', async (donnees) => {
			const salle = donnees?.salle
			if (!verifierAdmin(req, salle)) return socket.emit('erreur')
			if (!verifierChaine(donnees.titre, longueurMaxTitre)) return socket.emit('erreur')
			if (!donnees.hasOwnProperty('options')) return socket.to(salle).emit('salleouverte', { salle: salle, titre: donnees.titre })
			const options = normaliserOptions(donnees.options)
			if (!options) return socket.emit('erreur')
			const verrou = await acquerirVerrouSalle(salle)
			if (!verrou) return socket.emit('erreur')
			try {
				const salleExiste = await db.EXISTS('salles:' + salle)
				if (salleExiste !== 1) return socket.emit('erreur')
				let donneesSalle = await db.HGETALL('salles:' + salle)
				donneesSalle = donneesSalle ? { ...donneesSalle } : {}
				if (!donneesSalle.hasOwnProperty('donnees')) return socket.emit('erreur')
				const donneesServeur = analyserJSON(donneesSalle.donnees, {})
				donneesServeur.options = options
				await db.HSET('salles:' + salle, 'donnees', JSON.stringify(donneesServeur))
				socket.to(salle).emit('salleouverte', { salle: salle, titre: donnees.titre, options: options })
			} catch (err) {
				console.error(err.stack)
				socket.emit('erreur')
			} finally {
				await libererVerrouSalle(salle, verrou)
			}
		})
	
		socket.on('sallefermee', (salle) => {
			if (!verifierAdmin(req, salle)) return
			socket.to(salle).emit('sallefermee')
		})
	
		socket.on('utilisateurs', async (donnees) => {
			const salle = donnees?.salle
			if (!verifierAdmin(req, salle)) return socket.emit('erreur')
			const utilisateurs = normaliserUtilisateurs(donnees.utilisateurs)
			if (!utilisateurs) return socket.emit('erreur')
			const verrou = await acquerirVerrouSalle(salle)
			if (!verrou) return socket.emit('erreur')
			try {
				const salleExiste = await db.EXISTS('salles:' + salle)
				if (salleExiste === 0) return socket.emit('erreursalle')
				let donneesSalle = await db.HGETALL('salles:' + salle)
				donneesSalle = donneesSalle ? { ...donneesSalle } : {}
				if (!donneesSalle.hasOwnProperty('donnees')) return socket.emit('erreur')
				const donneesReponse = analyserJSON(donneesSalle.donnees, {})
				donneesReponse.utilisateurs = utilisateurs
				await db.HSET('salles:' + salle, 'donnees', JSON.stringify(donneesReponse))
			} catch (err) {
				console.error(err.stack)
				socket.emit('erreur')
			} finally {
				await libererVerrouSalle(salle, verrou)
			}
		})

		socket.on('utilisateursbannis', async (donnees) => {
			const salle = donnees?.salle
			if (!verifierAdmin(req, salle)) return socket.emit('erreur')
			const utilisateursBannis = donnees.utilisateursBannis
			const identifiant = donnees.identifiant
			const type = donnees.type
			if (!verifierIdentifiants(utilisateursBannis) || !verifierIdentifiant(identifiant) || !['banni', 'autorise'].includes(type)) return socket.emit('erreur')
			const verrou = await acquerirVerrouSalle(salle)
			if (!verrou) return socket.emit('erreur')
			try {
				const salleExiste = await db.EXISTS('salles:' + salle)
				if (salleExiste === 0) return socket.emit('erreursalle')
				let donneesSalle = await db.HGETALL('salles:' + salle)
				donneesSalle = donneesSalle ? { ...donneesSalle } : {}
				if (!donneesSalle.hasOwnProperty('donnees')) return socket.emit('erreur')
				const donneesReponse = analyserJSON(donneesSalle.donnees, {})
				donneesReponse.utilisateursBannis = utilisateursBannis
				let groupesModifies = false
				if (Array.isArray(donneesReponse.groupes)) {
					let groupesBannis = (Array.isArray(donneesReponse.groupesBannis) ? donneesReponse.groupesBannis : []).filter((entree) => entree && typeof entree.identifiant === 'string')
					if (type === 'banni') {
						donneesReponse.groupes.forEach((groupe) => {
							if (Array.isArray(groupe.membres) && groupe.membres.includes(identifiant)) {
								groupe.membres = groupe.membres.filter((membre) => membre !== identifiant)
								groupesBannis = groupesBannis.filter((entree) => entree.identifiant !== identifiant)
								groupesBannis.push({ identifiant: identifiant, groupe: groupe.identifiant })
								groupesModifies = true
							}
						})
					} else {
						const entree = groupesBannis.find((item) => item.identifiant === identifiant)
						groupesBannis = groupesBannis.filter((item) => item.identifiant !== identifiant)
						const groupe = entree ? donneesReponse.groupes.find((item) => item.identifiant === entree.groupe) : null
						const participantAffecte = donneesReponse.groupes.some((item) => Array.isArray(item.membres) && item.membres.includes(identifiant))
						if (groupe && Array.isArray(groupe.membres) && !participantAffecte && groupe.membres.length < nombreMaxMembres) {
							groupe.membres.push(identifiant)
							groupesModifies = true
						}
					}
					donneesReponse.groupesBannis = groupesBannis
				}
				await db.HSET('salles:' + salle, 'donnees', JSON.stringify(donneesReponse))
				if (groupesModifies) {
					envoyerGroupes(io.to(salle), donneesReponse)
				}
				if (type === 'banni') {
					socket.to(salle).emit('utilisateurbanni', identifiant)
				} else {
					socket.to(salle).emit('utilisateurautorise', identifiant)
				}
			} catch (err) {
				console.error(err.stack)
				socket.emit('erreur')
			} finally {
				await libererVerrouSalle(salle, verrou)
			}
		})
	
		socket.on('groupes', async (donnees) => {
			const salle = donnees?.salle
			if (!verifierAdmin(req, salle)) return socket.emit('erreur')
			const modeGroupes = donnees.modeGroupes
			const groupes = donnees.groupes
			const verrou = await acquerirVerrouSalle(salle)
			if (!verrou) return socket.emit('erreur')
			try {
				const salleExiste = await db.EXISTS('salles:' + salle)
				if (salleExiste === 0) return socket.emit('erreursalle')
				let donneesSalle = await db.HGETALL('salles:' + salle)
				donneesSalle = donneesSalle ? { ...donneesSalle } : {}
				if (!donneesSalle.hasOwnProperty('donnees')) return socket.emit('erreur')
				const donneesReponse = analyserJSON(donneesSalle.donnees, {})
				if (typeof modeGroupes !== 'boolean' || !verifierGroupes(groupes)) {
					envoyerGroupes(socket, donneesReponse)
					return socket.emit('erreur')
				}
				if (parseInt(donneesReponse.indexQuestion) > -1) {
					envoyerGroupes(socket, donneesReponse)
					return socket.emit('groupesverrouilles')
				}
				donneesReponse.modeGroupes = modeGroupes
				donneesReponse.groupes = groupes.map((groupe) => ({ identifiant: groupe.identifiant, nom: groupe.nom.trim(), membres: groupe.membres }))
				await db.HSET('salles:' + salle, 'donnees', JSON.stringify(donneesReponse))
				envoyerGroupes(io.to(salle), donneesReponse)
				await libererVerrouSalle(salle, verrou)
				req.session.cookie.expires = new Date(Date.now() + dureeSession)
				await sauvegarderSession(req)
			} catch (err) {
				console.error(err.stack)
				socket.emit('erreur')
			} finally {
				await libererVerrouSalle(salle, verrou)
			}
		})

		socket.on('affectergroupe', async (donnees) => {
			const salle = donnees?.salle
			if (!verifierAdmin(req, salle)) return socket.emit('erreur')
			const identifiant = donnees.identifiant
			const identifiantGroupe = donnees.groupe
			if (!verifierIdentifiant(identifiant) || typeof identifiantGroupe !== 'string') return socket.emit('erreur')
			const verrou = await acquerirVerrouSalle(salle)
			if (!verrou) return socket.emit('erreur')
			try {
				const salleExiste = await db.EXISTS('salles:' + salle)
				if (salleExiste === 0) return socket.emit('erreursalle')
				let donneesSalle = await db.HGETALL('salles:' + salle)
				donneesSalle = donneesSalle ? { ...donneesSalle } : {}
				if (!donneesSalle.hasOwnProperty('donnees')) return socket.emit('erreur')
				const donneesReponse = analyserJSON(donneesSalle.donnees, {})
				const groupes = Array.isArray(donneesReponse.groupes) ? donneesReponse.groupes : []
				const groupe = groupes.find((item) => item.identifiant === identifiantGroupe)
				const participantConnu = Array.isArray(donneesReponse.utilisateurs) && donneesReponse.utilisateurs.some((utilisateur) => utilisateur.identifiant === identifiant)
				const participantBanni = Array.isArray(donneesReponse.utilisateursBannis) && donneesReponse.utilisateursBannis.includes(identifiant)
				const participantAffecte = groupes.some((item) => Array.isArray(item.membres) && item.membres.includes(identifiant))
				if (donneesReponse.modeGroupes !== true || !groupe || !Array.isArray(groupe.membres) || !participantConnu || participantBanni || participantAffecte || groupe.membres.length >= nombreMaxMembres) {
					envoyerGroupes(socket, donneesReponse)
					return socket.emit('erreur')
				}
				groupe.membres.push(identifiant)
				await db.HSET('salles:' + salle, 'donnees', JSON.stringify(donneesReponse))
				envoyerGroupes(io.to(salle), donneesReponse)
				await libererVerrouSalle(salle, verrou)
				req.session.cookie.expires = new Date(Date.now() + dureeSession)
				await sauvegarderSession(req)
			} catch (err) {
				console.error(err.stack)
				socket.emit('erreur')
			} finally {
				await libererVerrouSalle(salle, verrou)
			}
		})

		socket.on('renommergroupe', async (donnees) => {
			const salle = donnees?.salle
			if (!verifierAdmin(req, salle)) return socket.emit('erreur')
			const identifiantGroupe = donnees.groupe
			const nom = typeof donnees.nom === 'string' ? donnees.nom.trim() : ''
			if (typeof identifiantGroupe !== 'string' || nom === '' || nom.length > longueurMaxNomGroupe) return socket.emit('erreur')
			const verrou = await acquerirVerrouSalle(salle)
			if (!verrou) return socket.emit('erreur')
			try {
				const salleExiste = await db.EXISTS('salles:' + salle)
				if (salleExiste === 0) return socket.emit('erreursalle')
				let donneesSalle = await db.HGETALL('salles:' + salle)
				donneesSalle = donneesSalle ? { ...donneesSalle } : {}
				if (!donneesSalle.hasOwnProperty('donnees')) return socket.emit('erreur')
				const donneesReponse = analyserJSON(donneesSalle.donnees, {})
				const groupe = Array.isArray(donneesReponse.groupes) ? donneesReponse.groupes.find((item) => item.identifiant === identifiantGroupe) : null
				if (!groupe) {
					envoyerGroupes(socket, donneesReponse)
					return socket.emit('erreur')
				}
				groupe.nom = nom
				await db.HSET('salles:' + salle, 'donnees', JSON.stringify(donneesReponse))
				envoyerGroupes(io.to(salle), donneesReponse)
				await libererVerrouSalle(salle, verrou)
				req.session.cookie.expires = new Date(Date.now() + dureeSession)
				await sauvegarderSession(req)
			} catch (err) {
				console.error(err.stack)
				socket.emit('erreur')
			} finally {
				await libererVerrouSalle(salle, verrou)
			}
		})

		socket.on('informations', async (donnees) => {
			const salle = donnees?.salle
			const identifiant = req.session.identifiant
			const nom = donnees?.nom
			const avatar = donnees?.avatar
			if (!identifiant || !salle || salle !== socket.data.salle) return socket.emit('erreur')
			if (!verifierInformations(nom, avatar)) return socket.emit('erreur')
			const verrou = await acquerirVerrouSalle(salle)
			if (!verrou) return socket.emit('erreur')
			try {
				const salleExiste = await db.EXISTS('salles:' + salle)
				if (salleExiste === 0) return socket.emit('erreursalle')
				let donneesSalle = await db.HGETALL('salles:' + salle)
				donneesSalle = donneesSalle ? { ...donneesSalle } : {}
				if (!donneesSalle.hasOwnProperty('donnees')) return socket.emit('erreur')
				const donneesReponse = analyserJSON(donneesSalle.donnees, {})
				if (!Array.isArray(donneesReponse.utilisateurs)) donneesReponse.utilisateurs = []
				donneesReponse.utilisateurs.forEach((utilisateur, indexUtilisateur) => {
					if (utilisateur.identifiant === identifiant) {
						donneesReponse.utilisateurs[indexUtilisateur].nom = nom
						donneesReponse.utilisateurs[indexUtilisateur].avatar = avatar
					}
				})
				await db.HSET('salles:' + salle, 'donnees', JSON.stringify(donneesReponse))
				socket.to(salle).emit('informations', { identifiant: identifiant, nom: nom, avatar: avatar })
				socket.data.identifiant = identifiant
				socket.data.nom = nom
				socket.data.avatar = avatar
				req.session.nom = nom
				req.session.avatar = avatar
				await libererVerrouSalle(salle, verrou)
				req.session.cookie.expires = new Date(Date.now() + dureeSession)
				await sauvegarderSession(req)
			} catch (err) {
				console.error(err.stack)
				socket.emit('erreur')
			} finally {
				await libererVerrouSalle(salle, verrou)
			}
		})
	
		socket.on('question', async (donnees) => {
			const salle = donnees?.salle
			const indexQuestion = donnees?.indexQuestion
			if (!verifierAdmin(req, salle)) return socket.emit('erreur')
			if (!Number.isInteger(indexQuestion) || indexQuestion < 0) return socket.emit('erreur')
			const verrou = await acquerirVerrouSalle(salle)
			if (!verrou) return socket.emit('erreur')
			try {
				const salleExiste = await db.EXISTS('salles:' + salle)
				if (salleExiste === 0) return socket.emit('erreursalle')
				let donneesSalle = await db.HGETALL('salles:' + salle)
				donneesSalle = donneesSalle ? { ...donneesSalle } : {}
				if (!donneesSalle.hasOwnProperty('donnees')) return socket.emit('erreur')
				const donneesReponse = analyserJSON(donneesSalle.donnees, {})
				if (!Array.isArray(donneesReponse.reponses) || !Array.isArray(donneesReponse.resultats) || indexQuestion !== parseInt(donneesReponse.indexQuestion) + 1) return socket.emit('erreur')
				if (donneesReponse.modeGroupes === true && donneesReponse.indexQuestion === -1 && !verifierMembresGroupes(donneesReponse.groupes)) return socket.emit('groupessansmembres')
				if (donneesReponse.modeGroupes === true && !verifierGroupesAvecMembres(donneesReponse.groupes)) return socket.emit('groupesvides')
				if (!Array.isArray(donneesReponse.textes)) donneesReponse.textes = []
				donneesReponse.indexQuestion = indexQuestion
				donneesReponse.statutQuestion = 'question'
				donneesReponse.premiereReponse = ''
				donneesReponse.repondant = ''
				donneesReponse.reponses.push([])
				donneesReponse.resultats.push([])
				if (donneesReponse.hasOwnProperty('options') && donneesReponse.options.reponses === 'ecrites') {
					donneesReponse.textes.push([])
				}
				while (donneesReponse.reponses.length < (indexQuestion + 1)) {
					donneesReponse.reponses.push([])
				}
				while (donneesReponse.resultats.length < (indexQuestion + 1)) {
					donneesReponse.resultats.push([])
				}
				if (donneesReponse.hasOwnProperty('options') && donneesReponse.options.reponses === 'ecrites') {
					while (donneesReponse.textes.length < (indexQuestion + 1)) {
						donneesReponse.textes.push([])
					}
				}
				await db.HSET('salles:' + salle, 'donnees', JSON.stringify(donneesReponse))
				io.to(salle).emit('question', indexQuestion)
				await libererVerrouSalle(salle, verrou)
				req.session.cookie.expires = new Date(Date.now() + dureeSession)
				await sauvegarderSession(req)
			} catch (err) {
				console.error(err.stack)
				socket.emit('erreur')
			} finally {
				await libererVerrouSalle(salle, verrou)
			}
		})
	
		socket.on('reponses', async (salle) => {
			if (!verifierAdmin(req, salle)) return socket.emit('erreur')
			const verrou = await acquerirVerrouSalle(salle)
			if (!verrou) return socket.emit('erreur')
			try {
				const salleExiste = await db.EXISTS('salles:' + salle)
				if (salleExiste === 0) return socket.emit('erreursalle')
				let donneesSalle = await db.HGETALL('salles:' + salle)
				donneesSalle = donneesSalle ? { ...donneesSalle } : {}
				if (!donneesSalle.hasOwnProperty('donnees')) return socket.emit('erreur')
				const donneesReponse = analyserJSON(donneesSalle.donnees, {})
				donneesReponse.statutQuestion = 'reponses'
				await db.HSET('salles:' + salle, 'donnees', JSON.stringify(donneesReponse))
				io.to(salle).emit('reponses')
				await libererVerrouSalle(salle, verrou)
				req.session.cookie.expires = new Date(Date.now() + dureeSession)
				await sauvegarderSession(req)
			} catch (err) {
				console.error(err.stack)
				socket.emit('erreur')
			} finally {
				await libererVerrouSalle(salle, verrou)
			}
		})
	
		socket.on('reponse', (donnees) => {
			if (!donnees || donnees.identifiant !== req.session?.identifiant) return
			if (!donnees.salle || donnees.salle !== socket.data.salle) return
			io.to(definirSalonAnimateur(donnees.salle)).emit('reponse', { salle: donnees.salle, identifiant: donnees.identifiant, date: donnees.date })
			socket.emit('reponse')
		})

		socket.on('texte', (donnees) => {
			if (!donnees || donnees.identifiant !== req.session?.identifiant) return
			if (!verifierChaine(donnees.texte, longueurMaxTexte)) return
			if (!donnees.salle || donnees.salle !== socket.data.salle) return
			io.to(definirSalonAnimateur(donnees.salle)).emit('texte', { salle: donnees.salle, identifiant: donnees.identifiant, texte: donnees.texte })
			socket.emit('texte', { identifiant: donnees.identifiant })
		})
	
		socket.on('premierereponse', async (donnees) => {
			const salle = donnees?.salle
			const identifiant = donnees?.identifiant
			const repondant = donnees?.repondant === undefined ? '' : donnees?.repondant
			const indexQuestion = donnees?.indexQuestion
			if (!verifierAdmin(req, salle)) return socket.emit('erreur')
			if (!verifierIdentifiant(identifiant) || !verifierChaine(repondant, longueurMaxIdentifiant) || !Number.isInteger(indexQuestion)) return socket.emit('erreur')
			const verrou = await acquerirVerrouSalle(salle)
			if (!verrou) return socket.emit('erreur')
			try {
				const salleExiste = await db.EXISTS('salles:' + salle)
				if (salleExiste === 0) return socket.emit('erreursalle')
				let donneesSalle = await db.HGETALL('salles:' + salle)
				donneesSalle = donneesSalle ? { ...donneesSalle } : {}
				if (!donneesSalle.hasOwnProperty('donnees')) return socket.emit('erreur')
				const donneesReponse = analyserJSON(donneesSalle.donnees, {})
				const premiereReponse = typeof donneesReponse.premiereReponse === 'string' ? donneesReponse.premiereReponse : ''
				const repondantActuel = typeof donneesReponse.repondant === 'string' ? donneesReponse.repondant : ''
				if (premiereReponse === identifiant && repondantActuel === repondant) return
				const participant = repondant !== '' ? repondant : identifiant
				const participantBanni = Array.isArray(donneesReponse.utilisateursBannis) && donneesReponse.utilisateursBannis.includes(participant)
				let reponseValide = premiereReponse === '' && donneesReponse.statutQuestion === 'reponses' && parseInt(donneesReponse.indexQuestion) === indexQuestion && Array.isArray(donneesReponse.reponses) && Array.isArray(donneesReponse.reponses[indexQuestion]) && !donneesReponse.reponses[indexQuestion].includes(identifiant) && !participantBanni
				if (donneesReponse.modeGroupes === true) {
					const groupe = Array.isArray(donneesReponse.groupes) ? donneesReponse.groupes.find((item) => item.identifiant === identifiant) : null
					reponseValide = reponseValide && groupe && Array.isArray(groupe.membres) && groupe.membres.includes(repondant)
				} else {
					reponseValide = reponseValide && (repondant === '' || repondant === identifiant)
				}
				if (!reponseValide) return socket.emit('reponserefusee', { premiereReponse: premiereReponse, repondant: repondantActuel })
				donneesReponse.premiereReponse = identifiant
				donneesReponse.repondant = repondant
				donneesReponse.reponses[indexQuestion].push(identifiant)
				await db.HSET('salles:' + salle, 'donnees', JSON.stringify(donneesReponse))
				io.to(salle).emit('premierereponse', identifiant, repondant)
				await libererVerrouSalle(salle, verrou)
				req.session.cookie.expires = new Date(Date.now() + dureeSession)
				await sauvegarderSession(req)
			} catch (err) {
				console.error(err.stack)
				socket.emit('erreur')
			} finally {
				await libererVerrouSalle(salle, verrou)
			}
		})

		socket.on('texteenvoye', async (donnees) => {
			const salle = donnees?.salle
			const identifiant = donnees?.identifiant
			const indexQuestion = donnees?.indexQuestion
			const texte = donnees?.texte
			if (!verifierAdmin(req, salle)) return socket.emit('erreur')
			if (!verifierIdentifiant(identifiant) || !Number.isInteger(indexQuestion) || !verifierChaine(texte, longueurMaxTexte)) return socket.emit('erreur')
			const verrou = await acquerirVerrouSalle(salle)
			if (!verrou) return socket.emit('erreur')
			try {
				const salleExiste = await db.EXISTS('salles:' + salle)
				if (salleExiste === 0) return socket.emit('erreursalle')
				let donneesSalle = await db.HGETALL('salles:' + salle)
				donneesSalle = donneesSalle ? { ...donneesSalle } : {}
				if (!donneesSalle.hasOwnProperty('donnees')) return socket.emit('erreur')
				const donneesReponse = analyserJSON(donneesSalle.donnees, {})
				if (donneesReponse.hasOwnProperty('textes') && Array.isArray(donneesReponse.textes[indexQuestion])) {
					donneesReponse.textes[indexQuestion].push({ identifiant: identifiant, texte: texte })
					await db.HSET('salles:' + salle, 'donnees', JSON.stringify(donneesReponse))
					io.to(definirSalonAnimateur(salle)).emit('texteenvoye', { identifiant: identifiant, texte: texte })
					await libererVerrouSalle(salle, verrou)
					req.session.cookie.expires = new Date(Date.now() + dureeSession)
					await sauvegarderSession(req)
				}
			} catch (err) {
				console.error(err.stack)
				socket.emit('erreur')
			} finally {
				await libererVerrouSalle(salle, verrou)
			}
		})
	
		socket.on('reponseannulee', async (donnees) => {
			const salle = donnees?.salle
			const identifiant = donnees?.identifiant
			if (!verifierAdmin(req, salle)) return socket.emit('erreur')
			if (!verifierIdentifiant(identifiant)) return socket.emit('erreur')
			const verrou = await acquerirVerrouSalle(salle)
			if (!verrou) return socket.emit('erreur')
			try {
				const salleExiste = await db.EXISTS('salles:' + salle)
				if (salleExiste === 0) return socket.emit('erreursalle')
				let donneesSalle = await db.HGETALL('salles:' + salle)
				donneesSalle = donneesSalle ? { ...donneesSalle } : {}
				if (!donneesSalle.hasOwnProperty('donnees')) return socket.emit('erreur')
				const donneesReponse = analyserJSON(donneesSalle.donnees, {})
				donneesReponse.premiereReponse = ''
				donneesReponse.repondant = ''
				await db.HSET('salles:' + salle, 'donnees', JSON.stringify(donneesReponse))
				io.to(salle).emit('reponseannulee', identifiant)
				await libererVerrouSalle(salle, verrou)
				req.session.cookie.expires = new Date(Date.now() + dureeSession)
				await sauvegarderSession(req)
			} catch (err) {
				console.error(err.stack)
				socket.emit('erreur')
			} finally {
				await libererVerrouSalle(salle, verrou)
			}
		})
	
		socket.on('reponsecomptabilisee', async (donnees) => {
			const salle = donnees?.salle
			const identifiant = donnees?.identifiant
			const type = donnees?.type
			const points = parseInt(donnees?.points)
			const indexQuestion = donnees?.indexQuestion
			if (!verifierAdmin(req, salle)) return socket.emit('erreur')
			if (!verifierIdentifiant(identifiant) || !['bonne-reponse', 'mauvaise-reponse'].includes(type) || !verifierPoints(points) || !Number.isInteger(indexQuestion)) return socket.emit('erreur')
			const verrou = await acquerirVerrouSalle(salle)
			if (!verrou) return socket.emit('erreur')
			try {
				const salleExiste = await db.EXISTS('salles:' + salle)
				if (salleExiste === 0) return socket.emit('erreursalle')
				let donneesSalle = await db.HGETALL('salles:' + salle)
				donneesSalle = donneesSalle ? { ...donneesSalle } : {}
				if (!donneesSalle.hasOwnProperty('donnees')) return socket.emit('erreur')
				const donneesReponse = analyserJSON(donneesSalle.donnees, {})
				const repondant = typeof donneesReponse.repondant === 'string' && donneesReponse.repondant !== '' ? donneesReponse.repondant : identifiant
				if (type === 'bonne-reponse') {
					donneesReponse.statutQuestion = ''
				} else {
					donneesReponse.premiereReponse = ''
					donneesReponse.repondant = ''
				}
				if (donneesReponse.hasOwnProperty('resultats') && Array.isArray(donneesReponse.resultats[indexQuestion])) {
					donneesReponse.resultats[indexQuestion].push({ identifiant: identifiant, points: points, repondant: repondant })
					await db.HSET('salles:' + salle, 'donnees', JSON.stringify(donneesReponse))
					io.to(salle).emit('reponsecomptabilisee', { identifiant: identifiant, type: type, points: points, repondant: repondant, indexQuestion: indexQuestion })
					await libererVerrouSalle(salle, verrou)
					req.session.cookie.expires = new Date(Date.now() + dureeSession)
					await sauvegarderSession(req)
				}
			} catch (err) {
				console.error(err.stack)
				socket.emit('erreur')
			} finally {
				await libererVerrouSalle(salle, verrou)
			}
		})
	
		socket.on('score', async (donnees) => {
			const salle = donnees?.salle
			const identifiant = donnees?.identifiant
			const bonus = parseInt(donnees?.bonus)
			if (!verifierAdmin(req, salle)) return socket.emit('erreur')
			if (!verifierIdentifiant(identifiant) || !verifierPoints(bonus)) return socket.emit('erreur')
			const verrou = await acquerirVerrouSalle(salle)
			if (!verrou) return socket.emit('erreur')
			try {
				const salleExiste = await db.EXISTS('salles:' + salle)
				if (salleExiste === 0) return socket.emit('erreursalle')
				let donneesSalle = await db.HGETALL('salles:' + salle)
				donneesSalle = donneesSalle ? { ...donneesSalle } : {}
				if (!donneesSalle.hasOwnProperty('donnees')) return socket.emit('erreur')
				const donneesReponse = analyserJSON(donneesSalle.donnees, {})
				if (!Array.isArray(donneesReponse.bonus)) donneesReponse.bonus = []
				if (donneesReponse.bonus.map((e) => e.identifiant).includes(identifiant) === true) {
					donneesReponse.bonus.forEach((u, index) => {
						if (u.identifiant === identifiant) {
							donneesReponse.bonus[index].points = bonus
						}
					})
				} else {
					donneesReponse.bonus.push({ identifiant: identifiant, points: bonus })
				}
				await db.HSET('salles:' + salle, 'donnees', JSON.stringify(donneesReponse))
				io.to(salle).emit('score', { identifiant: identifiant, bonus: bonus })
				await libererVerrouSalle(salle, verrou)
				req.session.cookie.expires = new Date(Date.now() + dureeSession)
				await sauvegarderSession(req)
			} catch (err) {
				console.error(err.stack)
				socket.emit('erreur')
			} finally {
				await libererVerrouSalle(salle, verrou)
			}
		})
	
		socket.on('modifierlangue', async (langue) => {
			if (!langues.includes(langue)) return
			req.session.langue = langue
			await sauvegarderSession(req)
		})
	})

	httpServer.listen(port)

	const verifierAdmin = (req, salle) => {
		const session = req.session
		return session && session.role === 'animateur' && Array.isArray(session.salles) && session.salles.includes(salle)
	}

	const verifierChaine = (valeur, longueurMax) => {
		return typeof valeur === 'string' && valeur.length <= longueurMax
	}

	const verifierGroupes = (groupes) => {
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

	const verifierGroupesAvecMembres = (groupes) => {
		return Array.isArray(groupes) && groupes.some((groupe) => groupe && Array.isArray(groupe.membres) && groupe.membres.length > 0)
	}

	const verifierMembresGroupes = (groupes) => {
		return Array.isArray(groupes) && groupes.length > 0 && groupes.every((groupe) => groupe && Array.isArray(groupe.membres) && groupe.membres.length > 0)
	}

	const verifierIdentifiant = (identifiant) => {
		return verifierChaine(identifiant, longueurMaxIdentifiant) && identifiant !== ''
	}

	const verifierIdentifiants = (identifiants) => {
		return Array.isArray(identifiants) && identifiants.length <= nombreMaxUtilisateurs && identifiants.every((identifiant) => verifierIdentifiant(identifiant))
	}

	const verifierPoints = (points) => {
		return Number.isInteger(points) && Math.abs(points) <= valeurMaxPoints
	}

	const normaliserOptions = (options) => {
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

	const normaliserUtilisateurs = (utilisateurs) => {
		if (!Array.isArray(utilisateurs) || utilisateurs.length > nombreMaxUtilisateurs) return null
		return utilisateurs.filter((utilisateur) => utilisateur && verifierIdentifiant(utilisateur.identifiant)).map((utilisateur) => {
			const nom = verifierChaine(utilisateur.nom, longueurMaxNom) ? utilisateur.nom : ''
			const avatar = verifierInformations(nom, utilisateur.avatar) ? utilisateur.avatar : ''
			return { identifiant: utilisateur.identifiant, nom: nom, avatar: avatar, banni: utilisateur.banni === true }
		})
	}

	const filtrerDonneesParticipant = (donnees, identifiant) => {
		donnees.textes = Array.isArray(donnees.textes) ? donnees.textes.map((textesQuestion) => Array.isArray(textesQuestion) ? textesQuestion.filter((item) => item && item.identifiant === identifiant) : []) : []
		delete donnees.groupesBannis
	}

	const definirSalonAnimateur = (salle) => {
		return prefixeSalonAnimateur + salle
	}

	const scriptProlongerVerrou = 'if redis.call("get", KEYS[1]) == ARGV[1] then return redis.call("pexpire", KEYS[1], ARGV[2]) else return 0 end'

	const scriptLibererVerrou = 'if redis.call("get", KEYS[1]) == ARGV[1] then return redis.call("del", KEYS[1]) else return 0 end'

	const acquerirVerrouSalle = async (salle) => {
		if (typeof salle !== 'string' || salle === '') return null
		const cle = 'verrou-salle:' + salle
		const jeton = randomBytes(16).toString('hex')
		for (let tentative = 0; tentative < 40; tentative++) {
			const verrouAcquis = await db.SET(cle, jeton, { NX: true, PX: dureeVerrouSalle })
			if (verrouAcquis) {
				const minuteur = setInterval(() => {
					db.EVAL(scriptProlongerVerrou, { keys: [cle], arguments: [jeton, String(dureeVerrouSalle)] }).catch(() => {})
				}, Math.round(dureeVerrouSalle / 2))
				minuteur.unref()
				return { jeton, minuteur }
			}
			await new Promise((resolve) => setTimeout(resolve, 25))
		}
		return null
	}

	const libererVerrouSalle = async (salle, verrou) => {
		if (!verrou || verrou.libere) return
		verrou.libere = true
		clearInterval(verrou.minuteur)
		try {
			await db.EVAL(scriptLibererVerrou, { keys: ['verrou-salle:' + salle], arguments: [verrou.jeton] })
		} catch (err) {
			console.error(err.stack)
		}
	}

	const envoyerGroupes = (destination, donnees) => {
		destination.emit('groupes', { modeGroupes: donnees.modeGroupes === true, groupes: Array.isArray(donnees.groupes) ? donnees.groupes : [] })
	}

	const verifierInformations = (nom, avatar) => {
		if (!verifierChaine(nom, longueurMaxNom) || typeof avatar !== 'string') return false
		return avatar === '' || /^[\w-]+\.(png|jpe?g)$/i.test(avatar)
	}

	const sauvegarderSession = (req) => {
		return new Promise((resolve, reject) => {
			req.session.save((err) => {
				if (err) reject(err)
				else resolve()
			})
		})
	}

	const analyserJSON = (str, fallback) => {
		try {
			return JSON.parse(str)
		} catch {
			return fallback
		}
	}

	const nettoyerAvatars = async () => {
		const dossier = path.join(__dirname, '..', 'avatars')
		const limite = Date.now() - 7 * 24 * 3600 * 1000
		const fichiers = (await fs.readdir(dossier)).filter((fichier) => fichier.startsWith('avatar_'))
		const orphelins = new Set()
		for (const fichier of fichiers) {
			const stats = await fs.stat(path.join(dossier, fichier)).catch(() => null)
			if (stats && stats.mtimeMs < limite) orphelins.add(fichier)
		}
		if (orphelins.size === 0) return 0
		const retirerReferences = (valeur) => {
			if (typeof valeur !== 'string') return
			orphelins.forEach((fichier) => {
				if (valeur.includes(fichier)) orphelins.delete(fichier)
			})
		}
		for await (const cles of db.scanIterator({ MATCH: 'salles:*', COUNT: 100 })) {
			for (const cle of cles) {
				retirerReferences(await db.HGET(cle, 'donnees'))
			}
		}
		for await (const cles of db.scanIterator({ MATCH: 'sessions:*', COUNT: 100 })) {
			for (const cle of cles) {
				retirerReferences(await db.GET(cle))
			}
		}
		for (const fichier of orphelins) {
			await fs.unlink(path.join(dossier, fichier)).catch(() => {})
		}
		return orphelins.size
	}

	const extensionsAvatar = ['.jpg', '.jpeg', '.png']

	const televerser = multer({
		limits: { fileSize: 2 * 1024 * 1024, files: 1 },
		storage: multer.diskStorage({
			destination: (req, fichier, callback) => {
				const chemin = path.join(__dirname, '..', '/avatars/')
				callback(null, chemin)
			},
			filename: (req, fichier, callback) => {
				const info = path.parse(fichier.originalname)
				const extension = info.ext.toLowerCase()
				const nom = 'avatar_' + Math.random().toString(36).substring(2) + extension
				callback(null, nom)
			}
		}),
		fileFilter: (req, fichier, callback) => {
			const extension = path.extname(fichier.originalname).toLowerCase()
			if (!extensionsAvatar.includes(extension)) return callback(new Error('format_non_autorise'))
			callback(null, true)
		}
	}).single('fichier')
}
