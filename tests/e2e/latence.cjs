// Fairness under uneven networks (docs/adr/0001). Manual test, not run in CI.
// Needs Playwright with Chromium, the emulators (npm run emulateurs) and the app (npm run dev:emulateur).
// Usage: node tests/e2e/latence.cjs <screenshot folder>
const { chromium } = require('playwright')
const out = process.argv[2], BASE = 'http://localhost:3000/'
const errors = []
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (s) => console.log(s)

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
    // Skew this device's clock (what the app's clock is built on).
    const d = Object.getOwnPropertyDescriptor(Performance.prototype, 'timeOrigin')
    Object.defineProperty(Performance.prototype, 'timeOrigin', { get () { return d.get.call(this) + decalage } })
    // Record real times (Date.now is not skewed) when the buzzer lights up and when it is pressed.
    window.__reel = { allume: [], appui: [] }
    new MutationObserver(() => {
      const b = document.querySelector('#buzzer')
      const actif = b && !b.classList.contains('desactive')
      if (actif && !window.__actif) window.__reel.allume.push(Date.now())
      window.__actif = actif
    }).observe(document, { subtree: true, attributes: true, childList: true })
    document.addEventListener('pointerdown', (e) => { if (e.target.id === 'buzzer') window.__reel.appui.push(Date.now()) }, true)
  }, { decalage })
}

const rejoindre = async (browser, room, nom, avatar, latence, decalage) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 800 } })).newPage()
  await preparer(page, nom, latence, decalage)
  await page.goto(BASE + '#/p/' + room)
  await page.fill('#nom', nom, { timeout: 30000 })
  await page.locator('button.avatar').nth(avatar).click()
  await page.locator('.actions button.bouton').first().click()
  return page
}
const reel = (page) => page.evaluate(() => window.__reel)
const allume = (page) => page.locator('#buzzer:not(.desactive)').waitFor({ timeout: 20000 })
// Waits until this phone's buzzer lights up after real time `t`, i.e. for the new round.
const allumeApres = (page, t) => page.waitForFunction((t) => window.__reel.allume.some((x) => x > t), t, { timeout: 20000 })

;(async () => {
  const browser = await chromium.launch()
  const host = await (await browser.newContext({ viewport: { width: 1200, height: 860 } })).newPage()
  await preparer(host, 'host', 0, 0)
  await host.goto(BASE)
  await host.getByRole('button', { name: /create a playroom/i }).first().click({ timeout: 20000 })
  await host.fill('#champ-titre', 'Latency test')
  await host.getByRole('button', { name: /^create$/i }).click()
  await host.waitForURL(/#\/c\//)
  const room = host.url().split('#/c/')[1]

  const alice = await rejoindre(browser, room, 'Alice', 1, 300, +3000)
  const bob = await rejoindre(browser, room, 'Bob', 3, 20, -2000)
  const carol = await rejoindre(browser, room, 'Carol', 5, 600, +1500)
  for (const n of ['Alice', 'Bob', 'Carol']) await host.getByText(n).first().waitFor({ timeout: 30000 })
  await sleep(2500) // let every phone finish its first clock synchronization

  // ---- Round 1: Alice (slow network) presses 0.1 s before Bob (fast network). ----
  log('\nRound 1: Alice 300 ms each way, clock +3 s | Bob 20 ms, clock -2 s | Carol 600 ms, clock +1.5 s')
  await host.getByRole('button', { name: /^launch$/i }).click()
  await host.getByRole('button', { name: 'New question', exact: true }).click()
  await host.getByRole('button', { name: 'Let\'s go!', exact: true }).click({ timeout: 15000 })
  await Promise.all([allume(alice), allume(bob)])
  await alice.locator('#buzzer').click()
  await sleep(100)
  await bob.locator('#buzzer').click()
  await host.getByRole('button', { name: /good answer/i }).waitFor({ timeout: 15000 })
  await sleep(300)
  const [ra, rb] = [await reel(alice), await reel(bob)]
  log(`  buzzers lit up ${Math.abs(ra.allume[0] - rb.allume[0])} ms apart in real time (Alice ${ra.allume[0] - rb.allume[0] > 0 ? 'later' : 'earlier'})`)
  log(`  Alice pressed ${rb.appui[0] - ra.appui[0]} ms before Bob in real time`)
  log('  first to ARRIVE would have been: Bob (Alice\'s buzz has 280 ms more network delay)')
  const modale1 = (await host.locator('#modale-utilisateur').innerText()).replace(/\s+/g, ' ')
  log('  host pop-up: ' + modale1.slice(0, 140))
  log('  ✓ winner is Alice: ' + /^Alice/.test(modale1.trim()))
  await alice.getByText(/Buzzed! \d\.\d\d s/).first().waitFor({ timeout: 5000 }).then(() => log('  ✓ Alice saw "Buzzed!" with her time')).catch(() => log('  ✗ no "Buzzed!" toast for Alice'))
  await bob.locator('#ordre-buzz').waitFor({ timeout: 10000 })
  log('  Bob sees buzz order: ' + (await bob.locator('#ordre-buzz').innerText()).replace(/\s+/g, ' '))
  await host.screenshot({ path: out + '/latence-round1-host.png' })
  await bob.screenshot({ path: out + '/latence-round1-bob.png' })

  // ---- Round 2: wrong answer, buzzers reopen together. Carol (900 ms) hears of it late. ----
  log('\nRound 2: Alice is wrong; buzzers reopen. Bob reacts in 0.5 s; Carol (600 ms, opens late) in 0.1 s.')
  const tMauvaise = await host.evaluate(() => Date.now())
  await host.getByRole('button', { name: /bad answer/i }).click()
  await Promise.all([
    (async () => { await allumeApres(bob, tMauvaise); await sleep(500); await bob.locator('#buzzer').click() })(),
    (async () => { await allumeApres(carol, tMauvaise); await sleep(100); await carol.locator('#buzzer').click() })()
  ])
  await host.getByRole('button', { name: /good answer/i }).waitFor({ timeout: 15000 })
  await sleep(300)
  const [rb2, rc2] = [await reel(bob), await reel(carol)]
  log(`  Carol's buzzer lit up ${rc2.allume.at(-1) - rb2.allume.at(-1)} ms after Bob's (late opening)`)
  log(`  Carol's reaction counted from her own late start; real presses: Carol ${rc2.appui.at(-1) - rc2.allume.at(-1)} ms after her light, Bob ${rb2.appui.at(-1) - rb2.allume.at(-1)} ms after his`)
  const modale2 = (await host.locator('#modale-utilisateur').innerText()).replace(/\s+/g, ' ')
  log('  host pop-up: ' + modale2.slice(0, 170))
  log('  ✓ winner is Carol (fastest, counted from her own late start): ' + /^Carol/.test(modale2.trim()))
  log('  ✓ Carol marked "late start": ' + /late start/.test(modale2))
  await host.screenshot({ path: out + '/latence-round2-host.png' })
  console.log('\nerrors:', errors.length ? errors : 'none')
  await browser.close()
})().catch((e) => { console.error('FAIL', e.message.split('\n')[0]); console.error(errors); process.exit(1) })
