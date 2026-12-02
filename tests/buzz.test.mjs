// Unit tests for the Buzz judging rules (renderer/buzz.js). Run with: npm run test:unitaires
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buzzPlausible, classerBuzzs, appelSerre, prochaineOuverture, avanceOuverture, reactionMinimale } from '../renderer/buzz.js'

const O = 1_000_000

test('the opening is scheduled ahead, later still with the random delay', () => {
	assert.equal(prochaineOuverture(O, false), O + avanceOuverture)
	for (let i = 0; i < 50; i++) {
		const t = prochaineOuverture(O, true)
		assert.ok(t >= O + avanceOuverture + 100 && t <= O + avanceOuverture + 1500)
	}
})

test('presses too soon after the opening are rejected as guesses', () => {
	assert.equal(buzzPlausible({ pression: O + reactionMinimale - 1 }, O), false)
	assert.equal(buzzPlausible({ pression: O + reactionMinimale }, O), true)
	assert.equal(buzzPlausible({ pression: O - 500 }, O), false)
})

test('a press must agree with when the database received it', () => {
	assert.equal(buzzPlausible({ pression: O + 300, recu: O + 400 }, O), true)
	assert.equal(buzzPlausible({ pression: O + 900, recu: O + 400 }, O), false, 'pressed after it arrived')
	assert.equal(buzzPlausible({ pression: O + 300, recu: O + 9000 }, O), false, 'claims to be far older than any network delay')
})

test('no opening, no valid press', () => {
	assert.equal(buzzPlausible({ pression: O + 300 }, 0), false)
	assert.equal(buzzPlausible({ pression: NaN }, O), false)
})

test('the earliest Press time wins, whatever the arrival order', () => {
	const arrivees = [
		{ identifiant: 'bob', repondant: 'bob', pression: O + 420 },
		{ identifiant: 'alice', repondant: 'alice', pression: O + 300, incertitude: 300 },
		{ identifiant: 'carol', repondant: 'carol', pression: O + 610, tardif: true }
	]
	const ordre = classerBuzzs(arrivees, O)
	assert.deepEqual(ordre.map((e) => e.identifiant), ['alice', 'bob', 'carol'])
	assert.deepEqual(ordre.map((e) => e.ecart), [0, 120, 310])
	assert.deepEqual(ordre.map((e) => e.temps), [300, 420, 610])
	assert.equal(ordre[0].instable, true)
	assert.equal(ordre[2].tardif, true)
})

test('in group mode each group keeps only its fastest member', () => {
	const ordre = classerBuzzs([
		{ identifiant: 'g1', repondant: 'ann', pression: O + 500 },
		{ identifiant: 'g1', repondant: 'amy', pression: O + 200 },
		{ identifiant: 'g2', repondant: 'ben', pression: O + 300 }
	], O)
	assert.deepEqual(ordre.map((e) => e.repondant), ['amy', 'ben'])
})

test('close calls: within 30 ms, or 100 ms when a clock is unstable', () => {
	assert.equal(appelSerre(classerBuzzs([{ identifiant: 'a', repondant: 'a', pression: O + 300 }], O)), false)
	const ordre = (ecart, incertitude = 0) => classerBuzzs([
		{ identifiant: 'a', repondant: 'a', pression: O + 300 },
		{ identifiant: 'b', repondant: 'b', pression: O + 300 + ecart, incertitude }
	], O)
	assert.equal(appelSerre(ordre(12)), true)
	assert.equal(appelSerre(ordre(45)), false)
	assert.equal(appelSerre(ordre(45, 200)), true)
	assert.equal(appelSerre(ordre(150, 200)), false)
})
