// Security rules test: signs in as a host and two players against the Firebase emulators
// and checks every read and write a cheating player might try. Run with: npm run test:regles
const R = (m) => require('firebase/' + m)
const { initializeApp, deleteApp } = R('app')
const { getAuth, signInAnonymously, connectAuthEmulator } = R('auth')
const { getDatabase, connectDatabaseEmulator, ref, set, get, push, remove, serverTimestamp, goOffline } = R('database')
const URL = 'http://127.0.0.1:9000/?ns=demo-buzzit-default-rtdb'
const client = async (name) => {
  const app = initializeApp({ apiKey: 'demo-key', projectId: 'demo-buzzit', databaseURL: URL }, name)
  const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  const db = getDatabase(app); connectDatabaseEmulator(db, '127.0.0.1', 9000)
  const { user } = await signInAnonymously(auth)
  return { app, db, uid: user.uid }
}
let pass = 0, fail = 0
const expect = async (label, shouldSucceed, fn) => {
  let ok
  try { await fn(); ok = true } catch { ok = false }
  if (ok === shouldSucceed) { pass++; console.log('  ok  ', label) } else { fail++; console.log('  FAIL', label, '(expected', shouldSucceed ? 'allowed' : 'denied', ')') }
}
;(async () => {
  const h = await client('host'), p = await client('player'), q = await client('other')
  const salle = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('')
  const S = (c, path) => ref(c.db, `salles/${salle}/${path}`)
  const room = { proprietaire: h.uid, titre: 'T', statut: '', date: new Date().toISOString(), donnees: '{}', prive: '{"textes":[]}' }
  console.log('Room creation')
  await expect('host creates room', true, () => set(ref(h.db, `salles/${salle}`), room))
  await expect('player cannot take over existing room', false, () => set(ref(p.db, `salles/${salle}`), { ...room, proprietaire: p.uid }))
  await expect('player cannot create room owned by someone else', false, () => set(ref(p.db, 'salles/aaaaaaaaaaaaaaaa'), { ...room, proprietaire: h.uid }))
  await expect('bad room id rejected', false, () => set(ref(p.db, 'salles/NOTHEX'), { ...room, proprietaire: p.uid }))
  console.log('Host-only data')
  await expect('player cannot write room state', false, () => set(S(p, 'donnees'), '{"hack":1}'))
  await expect('player cannot change title', false, () => set(S(p, 'titre'), 'pwned'))
  await expect('player cannot change status', false, () => set(S(p, 'statut'), 'ferme'))
  await expect('host cannot change owner', false, () => set(S(h, 'proprietaire'), p.uid))
  await expect('player can read room state', true, () => get(S(p, 'donnees')))
  await expect('player cannot read written answers', false, () => get(S(p, 'prive')))
  await expect('host can read written answers', true, () => get(S(h, 'prive')))
  await expect('host writes room state', true, () => set(S(h, 'donnees'), '{"ok":1}'))
  console.log('Events')
  const evt = (c, type, de) => ({ type, args: '[]', de: de || c.uid, exclure: true, t: serverTimestamp() })
  await expect('player cannot broadcast host events', false, () => push(S(p, 'evenements'), evt(p, 'question')))
  await expect('player cannot impersonate host in events', false, () => push(S(p, 'evenements'), evt(p, 'question', h.uid)))
  await expect('player may announce own informations', true, () => push(S(p, 'evenements'), evt(p, 'informations')))
  await expect('player cannot announce informations as someone else', false, () => push(S(p, 'evenements'), evt(p, 'informations', q.uid)))
  await expect('host broadcasts events', true, () => push(S(h, 'evenements'), evt(h, 'question')))
  console.log('Host inbox (buzzes)')
  await expect('player buzzes', true, () => push(S(p, 'animateur'), { type: 'reponse', args: '{}', de: p.uid, t: serverTimestamp() }))
  await expect('player cannot buzz as another player', false, () => push(S(p, 'animateur'), { type: 'reponse', args: '{}', de: q.uid, t: serverTimestamp() }))
  await expect('player cannot send other inbox types', false, () => push(S(p, 'animateur'), { type: 'question', args: '{}', de: p.uid, t: serverTimestamp() }))
  await expect('player cannot read host inbox', false, () => get(S(p, 'animateur')))
  await expect('host reads inbox', true, () => get(S(h, 'animateur')))
  console.log('Presence and own answers')
  await expect('player sets own presence', true, () => set(S(p, `presence/${p.uid}/c1`), { nom: 'A', avatar: 'avatar1.png', t: serverTimestamp() }))
  await expect('player cannot set presence for another user', false, () => set(S(p, `presence/${q.uid}/c1`), { nom: 'X', avatar: '', t: serverTimestamp() }))
  await expect('presence rejects extra fields', false, () => set(S(p, `presence/${p.uid}/c2`), { nom: 'A', avatar: '', t: serverTimestamp(), admin: true }))
  await expect('presence rejects huge avatar', false, () => set(S(p, `presence/${p.uid}/c3`), { nom: 'A', avatar: 'x'.repeat(40000), t: serverTimestamp() }))
  await expect('host records a player answer', true, () => set(S(h, `textesJoueurs/${p.uid}`), '{"0":"Paris"}'))
  await expect('player reads own answers', true, () => get(S(p, `textesJoueurs/${p.uid}`)))
  await expect('other player cannot read them', false, () => get(S(q, `textesJoueurs/${p.uid}`)))
  await expect('player cannot write own recorded answers', false, () => set(S(p, `textesJoueurs/${p.uid}`), '{"0":"cheat"}'))
  console.log('Shared clock')
  await expect('player stamps own clock with server time', true, () => set(ref(p.db, `horloges/${p.uid}`), serverTimestamp()))
  await expect('player reads own clock', true, () => get(ref(p.db, `horloges/${p.uid}`)))
  await expect('clock rejects a made-up time', false, () => set(ref(p.db, `horloges/${p.uid}`), 12345))
  await expect('player cannot stamp another user clock', false, () => set(ref(p.db, `horloges/${q.uid}`), serverTimestamp()))
  await expect('player cannot read another user clock', false, () => get(ref(q.db, `horloges/${p.uid}`)))
  console.log('Cleanup')
  await expect('player cannot delete room', false, () => remove(ref(p.db, `salles/${salle}`)))
  await expect('host deletes room', true, () => remove(ref(h.db, `salles/${salle}`)))
  console.log(`\n${pass} passed, ${fail} failed`)
  for (const c of [h, p, q]) { goOffline(c.db); await deleteApp(c.app) }
  process.exit(fail ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
