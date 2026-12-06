// One computer at a time (2026-12-06): signing in on a second computer signs the first one out, which says why and keeps its projects.
// Two browser contexts are the two computers; a stand-in for Supabase (intercepted, no real project touched) keeps the auth sessions:
// pc_claim_session deletes the account's other sessions and pc_session_ok answers whether the caller's session still exists, as the
// SQL functions in supabase/migrations/20261206000000_single_session.sql do.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  const base = process.env.TEST_BASE || 'http://127.0.0.1:8765', errs = [], sessions = new Map(), calls = [];   // token → session id; live session ids
  const live = new Set(); let n = 0;
  const tokenOf = (r) => String(r.request().headers()['authorization'] || '').replace(/^Bearer /, '');
  const jwt = (o) => 'h.' + Buffer.from(JSON.stringify(o)).toString('base64url') + '.s';
  async function computer(name) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } }), p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    await ctx.route('https://auth.test.invalid/**', async (r) => {
      const u = new URL(r.request().url()), t = tokenOf(r), sid = sessions.get(t); calls.push([name, r.request().method(), u.pathname, sid]);
      if (u.pathname === '/auth/v1/token') { const id = 's' + (++n), now = Math.floor(Date.now() / 1000), at = jwt({ sub: 'u1', email: 'qa@x.test', session_id: id, exp: now + 3600 }); sessions.set(at, id); live.add(id);
        return r.fulfill({ json: { access_token: at, refresh_token: 'r' + id, expires_in: 3600, expires_at: now + 3600, user: { id: 'u1', email: 'qa@x.test', user_metadata: { name: 'Q A' } } } }); }
      if (u.pathname === '/rest/v1/rpc/pc_claim_session') { let k = 0; for (const s of [...live]) if (s !== sid) { live.delete(s); k++; } return r.fulfill({ json: k }); }
      if (u.pathname === '/rest/v1/rpc/pc_session_ok') return r.fulfill({ json: live.has(sid) });
      if (u.pathname === '/rest/v1/rpc/pc_is_admin') return r.fulfill({ json: false });
      if (/^\/rest\/v1\//.test(u.pathname) && sid && !live.has(sid) && r.request().method() !== 'GET') return r.fulfill({ status: 401, json: { message: 'JWT expired' } });
      if (/cloud_(accounts|projects)/.test(u.pathname) && r.request().method() === 'POST') return r.fulfill({ json: [{ server_updated: new Date().toISOString(), data: {} }] });
      return r.fulfill({ json: [] });
    });
    await p.goto(base + '/mvp/'); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('pc-cloud-config', JSON.stringify({ url: 'https://auth.test.invalid', key: 'anon-test' })); });
    await p.goto(base + '/mvp/#/login'); await p.reload(); await p.waitForSelector('#f input[name=password]'); return p;
  }
  const logIn = async (p) => { await p.goto(p.url().replace(/#.*/, '#/login')); await p.waitForSelector('#f input[name=password]');
    await p.fill('#f input[name=email]', 'qa@x.test'); await p.fill('#f input[name=password]', 'tr0mbone-lantern'); await p.click('#go');
    await p.waitForFunction(() => /#\/home/.test(location.hash), null, { timeout: 15000 }); await p.waitForTimeout(400); };
  const signedIn = (p) => p.evaluate(async () => { const C = await import('./js/cloud.js'); return !!C.user(); });
  try {
    const A = await computer('A');
    assert.match(await A.locator('#f').innerText(), /signed in on one computer at a time/, 'the log-in page says so');
    await logIn(A); assert.ok(await signedIn(A), 'A is signed in');
    assert.equal(calls.filter((c) => c[0] === 'A' && /pc_claim_session/.test(c[2])).length, 1, 'signing in on A claims the account');
    // A has a project of its own in this browser
    await A.evaluate(async () => { const S = await import('./js/store.js'); S.createProject('Kept on A', S.projects()[0].draft); });
    const B = await computer('B'); await logIn(B); assert.ok(await signedIn(B), 'B is signed in');
    assert.equal(live.size, 1, 'signing in on B ended A’s session on the server');
    console.log('PASS signing in claims the account; a second computer ends the first one’s session');
    // A finds out when it comes back into focus (after the 10 s throttle) and signs out here, saying why
    await A.waitForTimeout(10500); const before = calls.length;
    await A.evaluate(() => dispatchEvent(new Event('focus')));
    await A.waitForSelector('#pcElsewhere', { timeout: 8000 }).catch((e) => { console.log(calls.slice(-12)); throw e; });
    const note = await A.locator('#pcElsewhere').innerText();
    assert.match(note, /signed in on another computer/); assert.match(note, /Log in again/);
    assert.equal(await signedIn(A), false, 'A is signed out');
    assert.match(await A.locator('#who').innerText(), /Log in/, 'A’s header shows Log in');
    assert.ok(await A.evaluate(async () => { const S = await import('./js/store.js'); return S.projects().some((p) => p.name === 'Kept on A'); }), 'A keeps its projects in the browser');
    assert.equal(calls.slice(before).filter((c) => c[0] === 'A' && /cloud_/.test(c[2])).length, 0, 'A sends nothing more with the ended session');
    assert.ok(await signedIn(B), 'B stays signed in');
    console.log('PASS the first computer signs out on its next check, says why, keeps its projects and sends nothing more');
    // a sync on B checks first and goes on (its session is current)
    const r = await B.evaluate(async () => { const C = await import('./js/cloud.js'); return (await C.current({ force: true })); }); assert.equal(r, true);
    // and the other way round: A signs in again; B is signed out on its 30 s check
    await A.locator('#pcElsewhere a').click(); await logIn(A); assert.ok(await signedIn(A));
    await B.waitForSelector('#pcElsewhere', { timeout: 40000 }); assert.equal(await signedIn(B), false, 'B signed out by the 30 s check');
    console.log('PASS signing in again on A signs B out within 30 s');
    assert.deepEqual(errs, []);
  } finally { await b.close(); }
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
