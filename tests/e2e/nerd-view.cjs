// Nerd View end to end (see CONTEXT.md, "Diagnostics"). Manual test, not run in CI.
// Needs Playwright with Chromium, the emulators (npm run emulateurs) and the app (npm run dev:emulateur).
// Usage: node tests/e2e/nerd-view.cjs <screenshot folder>
const { chromium } = require('playwright')
const fs = require('fs')
const out = process.argv[2], BASE = 'http://localhost:3000/'
const errors = []
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (s) => console.log(s)
let echecs = 0
const verifier = (libelle, ok) => { if (!ok) echecs++; log((ok ? '  ✓ ' : '  ✗ ') + libelle) }

const preparer = async (page, nom, latence, decalage) => {
  page.on('pageerror', (e) => errors.push(nom + ' pageerror: ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(nom + ' console: ' + m.text()) })
  if (latence) {
    await page.routeWebSocket(/127\.0\.0\.1:9000/, (ws) => {
      const serveur = ws.connectToServer()
      ws.onMessage((m) => setTimeout(() => serveur.send(m), latence))
      serveur.onMessage((m) => setTimeout(() => ws.send(m), latence))
    })
  }
  await page.addInitScript(({ decalage }) => {
    const d = Object.getOwnPropertyDescriptor(Performance.prototype, 'timeOrigin')
    Object.defineProperty(Performance.prototype, 'timeOrigin', { get () { return d.get.call(this) + decalage } })
    // Real time (Date.now is not skewed) at which the sync flash appeared.
    window.__flashs = []
    new MutationObserver((mutations) => {
      for (const m of mutations) for (const n of m.addedNodes) if (n.classList && n.classList.contains('flash-synchro')) window.__flashs.push(Date.now())
    }).observe(document, { subtree: true, childList: true })
  }, { decalage })
}

const rejoindre = async (browser, room, nom, avatar, latence, decalage) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true })).newPage()
  await preparer(page, nom, latence, decalage)
  await page.goto(BASE + '#/p/' + room)
  await page.fill('#nom', nom, { timeout: 30000 })
  await page.locator('button.avatar').nth(avatar).click()
  await page.locator('.actions button.bouton').first().click()
  return page
}

;(async () => {
  const browser = await chromium.launch()
  const host = await (await browser.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true })).newPage()
  await preparer(host, 'host', 0, 0)
  await host.goto(BASE)
  await host.getByRole('button', { name: /create a playroom/i }).first().click({ timeout: 20000 })
  await host.fill('#champ-titre', 'Nerd View test')
  await host.getByRole('button', { name: /^create$/i }).click()
  await host.waitForURL(/#\/c\//)
  const room = host.url().split('#/c/')[1]
  await host.getByRole('button', { name: /^launch$/i }).click()

  const alice = await rejoindre(browser, room, 'Alice', 1, 150, +2000)
  const bob = await rejoindre(browser, room, 'Bob', 3, 20, -1000)
  for (const n of ['Alice', 'Bob']) await host.getByText(n).first().waitFor({ timeout: 30000 })
  await sleep(2500)

  log('\nToggle')
  await host.locator('footer .nerd-view').click()
  await host.locator('#nerd-view').waitFor()
  verifier('host panel opens beside the game', await host.locator('#nerd-view.cote').isVisible())
  verifier('header shows ±ms', /±\d+ ms/.test(await host.locator('.erreur-horloge').innerText()))
  await alice.locator('footer .nerd-view').click()
  await alice.locator('#nerd-view.dessous').waitFor()
  verifier('player panel opens below the buzzer', true)
  verifier('remembered on this device', await alice.evaluate(() => localStorage.getItem('buzzit_nerd_view') === 'oui'))
  const lignes = host.locator('#nerd-view tbody tr')
  await host.waitForFunction(() => document.querySelectorAll('#nerd-view tbody tr').length >= 3, null, { timeout: 30000 })
  log('  room table: ' + (await lignes.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).join(' | '))
  const synchro1 = await alice.locator('#nerd-view .graphique circle').count()
  await sleep(6500)
  const synchro2 = await alice.locator('#nerd-view .graphique circle').count()
  verifier(`clock re-measured every 3 s while open (${synchro1} → ${synchro2} points)`, synchro2 >= synchro1 + 2)

  log('\nSync flash')
  await host.getByRole('button', { name: 'Sync flash' }).click()
  await host.waitForFunction(() => document.querySelectorAll('#nerd-view .resultat-essai li').length >= 3, null, { timeout: 15000 })
  const [fa, fb, fh] = [await alice.evaluate(() => window.__flashs), await bob.evaluate(() => window.__flashs), await host.evaluate(() => window.__flashs)]
  verifier('every screen flashed once', fa.length === 1 && fb.length === 1 && fh.length === 1)
  log(`  real-time spread: Alice ${fa[0] - fh[0]} ms, Bob ${fb[0] - fh[0]} ms vs host (clocks skewed +2 s and −1 s)`)
  verifier('flashes within 40 ms of each other in real time', Math.max(...[fa[0], fb[0], fh[0]]) - Math.min(...[fa[0], fb[0], fh[0]]) < 40)
  log('  reported: ' + (await host.locator('#nerd-view .resultat-essai').first().innerText()).replace(/\s+/g, ' '))

  log('\nTap test')
  await host.getByRole('button', { name: 'Tap test' }).click()
  await alice.locator('.essai-tap').waitFor({ timeout: 10000 })
  await bob.locator('.essai-tap').waitFor({ timeout: 10000 })
  verifier('buzzer switches to test mode', await alice.locator('#buzzer.test').isVisible())
  for (let i = 0; i < 5; i++) {
    await Promise.all([
      alice.locator('#buzzer').click(),
      (async () => { await sleep(40); await bob.locator('#buzzer').click() })()
    ])
    await sleep(700)
  }
  await alice.getByText('Tap test done').waitFor({ timeout: 5000 })
  verifier('phone says done after 5 drops', true)
  await host.waitForFunction(() => /5 drops/.test(document.querySelector('#nerd-view').innerText), null, { timeout: 15000 })
  const resultatTap = (await host.locator('#nerd-view .resultat-essai').nth(1).innerText()).replace(/\s+/g, ' ')
  log('  host sees: ' + resultatTap)
  verifier('Bob lags the middle by about 20 ms, Alice leads by about 20', /Bob \+\d+ ms/.test(resultatTap) && /Alice[^+]*−\d+ ms/.test(resultatTap))
  await host.screenshot({ path: out + '/nerd-host-tests.png' })
  await host.getByRole('button', { name: 'End tap test' }).click()
  await alice.locator('.essai-tap').waitFor({ state: 'detached', timeout: 10000 })
  verifier('test ends on every phone', true)

  log('\nRound timeline')
  await host.getByRole('button', { name: 'New question', exact: true }).click()
  await host.getByRole('button', { name: 'Let\'s go!', exact: true }).click({ timeout: 15000 })
  verifier('tests disabled during a question', await host.waitForFunction(() => [...document.querySelectorAll('#nerd-view .actions-essais button')].every((b) => b.disabled), null, { timeout: 5000 }).then(() => true, () => false))
  await Promise.all([alice.locator('#buzzer:not(.desactive)').waitFor(), bob.locator('#buzzer:not(.desactive)').waitFor()])
  await sleep(300)
  await alice.locator('#buzzer').click()
  await sleep(120)
  await bob.locator('#buzzer').click()
  await host.getByRole('button', { name: /good answer/i }).waitFor({ timeout: 15000 })
  const modale = (await host.locator('#modale-utilisateur').innerText()).replace(/\s+/g, ' ')
  verifier('buzz order shows raw ms: ' + modale.slice(0, 110), /\(\+?\d+ ms\)/.test(modale))
  await host.waitForFunction(() => document.querySelectorAll('#nerd-view .chronologie .m-appui').length >= 2 && document.querySelectorAll('#nerd-view .chronologie .m-allumage').length >= 2 && document.querySelectorAll('#nerd-view .chronologie .m-arrivee').length >= 2, null, { timeout: 15000 })
  verifier('timeline has light-up, press and arrival for both phones', true)
  verifier('collection window shaded', await host.locator('#nerd-view .chronologie rect.fenetre').count() === 1)
  await host.screenshot({ path: out + '/nerd-host-round.png' })
  await host.getByRole('button', { name: /good answer/i }).click()
  await alice.locator('#nerd-view .chronologie .m-appui').nth(1).waitFor({ timeout: 10000 })
  await alice.locator('#nerd-view').scrollIntoViewIfNeeded()
  await alice.screenshot({ path: out + '/nerd-player.png', fullPage: false })
  await alice.evaluate(() => document.querySelector('#conteneur').scrollTo(0, 99999))
  await sleep(200)
  await alice.screenshot({ path: out + '/nerd-player-bottom.png' })

  log('\nDownload')
  const [telechargement] = await Promise.all([host.waitForEvent('download'), host.getByRole('button', { name: 'Download diagnostics' }).click()])
  const chemin = out + '/diagnostics.csv'
  await telechargement.saveAs(chemin)
  const csv = fs.readFileSync(chemin, 'utf8')
  const types = csv.split('\n').slice(1).filter(Boolean).map((l) => l.split(',')[0])
  log('  rows: ' + JSON.stringify(types.reduce((a, t) => ({ ...a, [t]: (a[t] || 0) + 1 }), {})))
  verifier('CSV has light-ups, buzzes, flash and tap rows', ['light-up', 'buzz', 'sync-flash', 'tap-test'].every((t) => types.includes(t)))

  console.log('\nerrors:', errors.length ? errors : 'none')
  await browser.close()
  process.exit(echecs || errors.length ? 1 : 0)
})().catch((e) => { console.error('FAIL', e.message.split('\n')[0]); console.error(errors); process.exit(1) })
