// Automatic deletion after closing. Manual test, not run in CI.
// Needs Playwright with Chromium, the emulators (npm run emulateurs), and the app started with a
// 20-second delay: VITE_DELAI_SUPPRESSION=20000 npm run dev:emulateur
// Usage: node tests/e2e/suppression-auto.cjs <screenshot folder>
const { chromium } = require('playwright')
const out = process.argv[2], BASE = 'http://localhost:3000/'
const DB = 'http://127.0.0.1:9000', NS = '?ns=demo-buzzit-default-rtdb'
const DELAI = 20000
const errors = []
const watch = (page, who) => {
  page.on('pageerror', (e) => errors.push(who + ' pageerror: ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(who + ' console: ' + m.text()) })
}
const step = (s) => console.log('✓', s)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const lireAdmin = async (chemin) => (await fetch(`${DB}/${chemin}.json${NS}`, { headers: { Authorization: 'Bearer owner' } })).json()

const creerSalle = async (ctx, titre) => {
  const host = await ctx.newPage(); watch(host, 'host')
  await host.goto(BASE)
  await host.getByRole('button', { name: /create a playroom/i }).first().click({ timeout: 20000 })
  await host.fill('#champ-titre', titre)
  await host.getByRole('button', { name: /^create$/i }).click()
  await host.waitForURL(/#\/c\//)
  await host.getByRole('button', { name: /^launch$/i }).waitFor({ timeout: 15000 })
  return { host, room: host.url().split('#/c/')[1] }
}
const rejoindre = async (ctx, room, nom) => {
  const p = await ctx.newPage(); watch(p, nom)
  await p.goto(BASE + '#/p/' + room)
  await p.fill('#nom', nom, { timeout: 20000 })
  await p.locator('button.avatar').nth(2).click()
  await p.locator('.actions button.bouton').first().click()
  return p
}
const fermer = async (host) => {
  await host.getByRole('button', { name: /^launch$/i }).click()
  await host.getByRole('button', { name: 'Close', exact: true }).click()
  await host.getByRole('button', { name: 'Yes', exact: true }).click()
}

;(async () => {
  const browser = await chromium.launch()

  // A: host and player stay; the room deletes itself when the countdown ends.
  console.log('A: everyone stays on the closed room')
  const hostCtx = await browser.newContext({ viewport: { width: 1200, height: 760 }, acceptDownloads: true })
  const { host, room } = await creerSalle(hostCtx, 'Auto delete')
  const joueurCtx = await browser.newContext({ viewport: { width: 390, height: 780 } })
  const joueur = await rejoindre(joueurCtx, room, 'Eli')
  await host.getByText('Eli').first().waitFor({ timeout: 15000 })
  // Play one question so there are results to download.
  await host.getByRole('button', { name: /^launch$/i }).click()
  await host.getByRole('button', { name: 'New question', exact: true }).click()
  await host.getByRole('button', { name: 'Let\'s go!', exact: true }).click({ timeout: 15000 })
  await joueur.locator('#buzzer:not(.desactive)').waitFor({ timeout: 15000 })
  await joueur.locator('#buzzer').click()
  await host.getByRole('button', { name: /good answer/i }).click({ timeout: 15000 })
  await host.getByRole('button', { name: 'Close', exact: true }).click()
  await host.getByRole('button', { name: 'Yes', exact: true }).click()
  const debut = Date.now()
  const banniere = host.locator('.avertissement-suppression')
  await banniere.waitFor({ timeout: 10000 })
  step('host banner: ' + (await banniere.innerText()).replace(/\s+/g, ' '))
  const txtJoueur = joueur.locator('.suppression-joueur')
  await txtJoueur.waitFor({ timeout: 10000 })
  step('player sees: ' + (await txtJoueur.innerText()))
  await sleep(1500)
  await host.screenshot({ path: out + '/auto-host.png' }); await joueur.screenshot({ path: out + '/auto-player.png' })
  const [dl] = await Promise.all([host.waitForEvent('download'), host.locator('.informations button.icone').click()])
  step('results still downloadable during the countdown: ' + dl.suggestedFilename())
  const t1 = await banniere.innerText(); await sleep(2000); const t2 = await banniere.innerText()
  step('countdown ticks: "' + t1.match(/\d+:\d\d/)[0] + '" -> "' + t2.match(/\d+:\d\d/)[0] + '"')
  step('room still in database during countdown: ' + ((await lireAdmin('salles/' + room + '/statut')) === 'ferme'))
  await host.waitForURL((u) => !u.hash.includes('/c/'), { timeout: DELAI + 15000 })
  step(`host taken home ${((Date.now() - debut) / 1000).toFixed(1)} s after closing`)
  await joueur.getByText('The host has deleted this playroom.').waitFor({ timeout: 10000 })
  step('player told the room is gone')
  step('database empty for the room: ' + ((await lireAdmin('salles/' + room)) === null))

  // B: host closes and leaves at once; the host's browser cleans up on its next visit.
  console.log('B: host closes and leaves; host comes back later')
  const ctxB = await browser.newContext()
  const b = await creerSalle(ctxB, 'Left early (host)')
  await fermer(b.host); await b.host.locator('.avertissement-suppression').waitFor()
  await b.host.close()
  await sleep(DELAI + 1500)
  step('expired room still there while nobody is around: ' + ((await lireAdmin('salles/' + b.room + '/statut')) === 'ferme'))
  const retour = await ctxB.newPage(); await retour.goto(BASE)
  await retour.getByRole('button', { name: /create a playroom/i }).first().waitFor({ timeout: 15000 })
  await sleep(2500)
  step('host opening BuzzIt again deleted it: ' + ((await lireAdmin('salles/' + b.room)) === null))

  // C: same, but only a player ever comes back.
  console.log('C: everyone leaves; only a player comes back later')
  const ctxC = await browser.newContext(); const joueurCtxC = await browser.newContext()
  const c = await creerSalle(ctxC, 'Left early (player)')
  const jc = await rejoindre(joueurCtxC, c.room, 'Finn')
  await c.host.getByText('Finn').first().waitFor({ timeout: 15000 })
  await fermer(c.host); await jc.locator('.suppression-joueur').waitFor({ timeout: 10000 })
  await c.host.close(); await jc.close()
  await sleep(DELAI + 1500)
  const retourJ = await joueurCtxC.newPage(); await retourJ.goto(BASE)
  await retourJ.getByRole('button', { name: /create a playroom/i }).first().waitFor({ timeout: 15000 })
  await sleep(2500)
  step('player opening BuzzIt again deleted it: ' + ((await lireAdmin('salles/' + c.room)) === null))
  step('player browser forgot the room: ' + ((await retourJ.evaluate((r) => localStorage.getItem('buzzit_profil_' + r), c.room)) === null))

  console.log('errors:', errors.length ? errors : 'none')
  await browser.close()
})().catch((e) => { console.error('FAIL', e.message.split('\n')[0]); console.error(errors); process.exit(1) })
