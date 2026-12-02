// Unit tests for Nerd View's calculations (renderer/mesures.js). Run with: npm run test:unitaires
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mediane, dedoublonnerTaps, regrouperChutes, analyserTaps, lireManches, chronologie, lignesAppareils, lireEssais, csvDiagnostics } from '../renderer/mesures.js'

const O = 1_700_000_000_000

test('median of odd and even lists', () => {
	assert.equal(mediane([3, 1, 2]), 2)
	assert.equal(mediane([4, 1, 2, 3]), 2.5)
	assert.ok(Number.isNaN(mediane([])))
})

test('taps from one phone within 0.3 s are one drop', () => {
	assert.deepEqual(dedoublonnerTaps([1000, 1100, 1250, 1400, 2000]), [1000, 1400, 2000])
})

test('drops group every phone, one tap each', () => {
	const chutes = regrouperChutes({ a: [1000, 5000], b: [1040, 5030], c: [990] })
	assert.equal(chutes.length, 2)
	assert.deepEqual(chutes[0].appuis, { c: 990, a: 1000, b: 1040 })
	assert.deepEqual(chutes[1].appuis, { b: 5030, a: 5000 })
})

test('tap test: lead or lag against the middle phone, with spread', () => {
	// Bob is consistently 40 ms behind Alice and Carol is 10 ms ahead of Alice.
	const taps = { alice: [], bob: [], carol: [] }
	const bruit = [0, 4, -4, 2, -2]
	for (let i = 0; i < 5; i++) {
		const t = 10000 + i * 2000
		taps.alice.push(t)
		taps.bob.push(t + 40 + bruit[i])
		taps.carol.push(t - 10)
	}
	const r = analyserTaps(taps)
	assert.equal(r.chutes, 5)
	assert.equal(r.appareils.alice.ecart, 0)
	assert.equal(r.appareils.bob.ecart, 40)
	assert.equal(r.appareils.carol.ecart, -10)
	assert.ok(r.appareils.bob.dispersion > 0 && r.appareils.bob.dispersion < 5)
	assert.equal(r.appareils.alice.dispersion, 0)
})

test('a drop only one phone caught is ignored', () => {
	const r = analyserTaps({ a: [1000, 5000], b: [1010] })
	assert.equal(r.chutes, 1)
	assert.equal(r.appareils.a.chutes, 1)
})

const manchesBrutes = {
	[O]: {
		question: 0,
		gagnant: 'alice',
		allumages: {
			alice: JSON.stringify({ allume: O + 2, tardif: false, incertitude: 12 }),
			bob: JSON.stringify({ allume: O + 300, tardif: true, incertitude: 80 })
		},
		buzzs: {
			k1: JSON.stringify({ repondant: 'bob', identifiant: 'bob', pression: O + 420, recu: O + 600, tardif: true, incertitude: 80, statut: 'compte' }),
			k2: JSON.stringify({ repondant: 'alice', identifiant: 'alice', pression: O + 400, recu: O + 700, tardif: false, incertitude: 12, statut: 'compte' }),
			k3: 'not json'
		}
	},
	nope: { question: 1 }
}

test('rounds are parsed, oldest first, skipping bad entries', () => {
	const manches = lireManches({ ...manchesBrutes, [O - 5000]: { question: 0 } })
	assert.equal(manches.length, 2)
	assert.equal(manches[1].ouverture, O)
	assert.equal(manches[1].buzzs.length, 2)
	assert.equal(Object.keys(manches[1].allumages).length, 2)
})

test('timeline lanes are relative to the opening, earliest press first', () => {
	const c = chronologie(lireManches(manchesBrutes)[0])
	assert.deepEqual(c.couloirs.map((l) => l.uid), ['alice', 'bob'])
	assert.deepEqual([c.couloirs[0].allume, c.couloirs[0].pression, c.couloirs[0].recu], [2, 400, 700])
	assert.equal(c.couloirs[1].tardif, true)
	assert.equal(c.couloirs[1].instable, true)
	assert.deepEqual(c.fenetre, { debut: 600, fin: 1100 })
	assert.equal(c.min, 0)
	assert.equal(c.max, 1100)
})

test('room table counts late openings per device', () => {
	const lignes = lignesAppareils({
		hote: { nom: '', animateur: true, allerRetour: 30, incertitude: 15, decalage: 2, t: O },
		bob: { nom: 'Bob', allerRetour: 160, incertitude: 80, decalage: -3000, t: O }
	}, lireManches(manchesBrutes))
	assert.equal(lignes[0].uid, 'hote')
	assert.equal(lignes[1].tardifs, 1)
	assert.equal(lignes[1].instable, true)
	assert.equal(lignes[0].instable, false)
})

test('diagnostics CSV has a row per light-up, buzz and test result', () => {
	const essais = lireEssais({
		e1: { type: 'flash', debut: O, moment: O + 3000, resultats: { alice: JSON.stringify({ ecart: 4, incertitude: 12 }) } },
		e2: { type: 'autre' }
	})
	const csv = csvDiagnostics({ manches: lireManches(manchesBrutes), essais, nomDe: (uid) => uid === 'alice' ? '=Alice, "A"' : uid })
	const lignes = csv.trim().split('\n')
	assert.equal(lignes.length, 1 + 2 + 2 + 1)
	assert.ok(lignes.some((l) => l.startsWith('buzz,1,') && l.includes('compte (winner)')))
	assert.ok(lignes.some((l) => l.startsWith('sync-flash,')))
	assert.ok(csv.includes('"=Alice, ""A"""'), 'names are quoted and escaped')
})
