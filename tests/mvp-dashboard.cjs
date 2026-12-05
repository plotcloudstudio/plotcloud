// The user's side, as the site has it since 2026-11-16 (the old Dashboard and Activity pages were removed; #/home is the project
// list and works signed out): log in from the project list, the avatar menu, tabbed Account settings, backup and restore, profile,
// notifications, log out. Rewritten 2026-12-05 from the 2026-10-25 Dashboard test (docs/retired-tests.md).
// Run with a static server on 8765 (python3 -m http.server 8765 --bind 127.0.0.1); TEST_BASE overrides it.
const { chromium } = require('playwright');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const B = (process.env.TEST_BASE || 'http://127.0.0.1:8765') + '/mvp/';
let b;
(async () => {
  b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined }); const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept(d.type() === 'prompt' ? d.defaultValue() : undefined));
  const db = () => p.evaluate(() => JSON.parse(localStorage.getItem('pc-mvp-v1')));
  await p.goto(B); await p.evaluate(() => localStorage.clear()); await p.goto(B + '#/'); await p.waitForTimeout(600);
  // signed out: the project list works, from this browser, with a way to log in; the removed Dashboard address lands here too
  await p.goto(B + '#/activity'); await p.waitForTimeout(1200);
  ok(/#\/home$/.test(p.url()), 'the removed Dashboard address (#/activity) lands on the project list');
  ok(/Projects saved in this browser/.test(await p.textContent('.ph-who')), 'signed out, the project list says projects are kept in this browser');
  await p.click('.ph-who a[href="#/login?next=home"]'); await p.waitForSelector('input[name=email]');
  ok(/#\/login\?next=home/.test(p.url()), 'Log in opens the login form and will come back to the project list');
  // the cloud sign-in itself is covered by tests/auth-forms.cjs and tests/mvp-cloud.cjs; here the signed-in person is a local profile
  await p.evaluate(async () => { const S = await import('./js/store.js'); S.account().user = { name: 'jun', email: 'jun@studio.com', plan: 'free', since: new Date().toISOString() }; S.save(); });
  await p.goto(B + '#/'); await p.goto(B + '#/home'); await p.waitForSelector('.ph-who'); await p.waitForTimeout(600);
  ok(/Logged in as jun/i.test(await p.textContent('.ph-who')), 'it greets you by name');
  ok(await p.evaluate(() => !!document.querySelector('#nav [data-nav="home"]')), 'the main menu has your projects once logged in');
  await p.click('#whoBtn'); ok(await p.evaluate(() => !document.getElementById('whoMenu').hidden && /Account settings/.test(document.getElementById('whoMenu').textContent)), 'the avatar opens a menu with Account settings and Log out');
  await p.mouse.click(700, 600); ok(await p.evaluate(() => document.getElementById('whoMenu').hidden), '…and closes on a click outside');
  // a project of one's own, so the backup has something of the person's in it
  await p.evaluate(async () => { const S = await import('./js/store.js'); S.createProject('Library test'); S.save(); });
  const nProjects = (await db()).projects.length; ok(nProjects >= 1 && (await db()).projects.some((x) => x.name === 'Library test'), `a project of your own is saved (${nProjects} in this browser)`);
  // Account settings: tabs, backup, restore
  await p.goto(B + '#/account'); await p.waitForTimeout(800);
  ok(/tab=profile/.test(p.url()) && await p.evaluate(() => !document.querySelector('[data-pane="profile"]').hidden && [...document.querySelectorAll('[data-pane]')].filter((e) => !e.hidden).length === 1), 'Account opens on Profile, one tab at a time');
  await p.click('[data-tab="data"]'); ok(/tab=data/.test(p.url()) && await p.evaluate(() => !document.getElementById('data').hidden), 'the Backup & data tab, with the address following');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#exp')]); const file = await dl.path(); const txt = require('fs').readFileSync(file, 'utf8');
  ok(/plotcloud-backup/.test(txt) && JSON.parse(txt).projects.length === nProjects, `Download backup (${dl.suggestedFilename()}) holds the projects`);
  await p.evaluate(async () => { const S = await import('./js/store.js'); S.deleteProject(S.projects().find((x) => x.name === 'Library test')); });
  ok(!(await db()).projects.some((x) => x.name === 'Library test'), 'the project is deleted');
  await p.setInputFiles('#impFile', file); await p.waitForTimeout(800);
  ok((await db()).projects.some((x) => x.name === 'Library test') && new RegExp(`Restored ${nProjects} project`).test(await p.textContent('#impMsg')), 'Restore brings the deleted project back');
  await p.click('[data-tab="profile"]'); await p.fill('#prof input[name=name]', 'Jun Chen'); await p.click('#prof button'); await p.waitForTimeout(300);
  ok((await db()).account.user.name === 'Jun Chen' && /Jun/.test(await p.textContent('#who')), 'Profile: the name is saved and shown in the header');
  await p.click('[data-tab="notify"]'); await p.click('[data-n="stale"]'); await p.waitForTimeout(200); ok((await db()).account.notify.stale === false, 'Notifications: a switch is kept');
  await p.goto(B + '#/home'); await p.waitForTimeout(600);
  await p.click('#whoBtn'); await p.click('#whoOut'); await p.waitForTimeout(600);
  ok(!(await db()).account.user && /Log in/.test(await p.textContent('#who')) && !(await p.$('#nav [data-nav="home"]')), 'Log out from the avatar menu');
  ok((await db()).projects.some((x) => x.name === 'Library test'), '…and the projects stay in this browser');
  if (errs.length) { console.log('page errors:', errs); process.exitCode = 1; }
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => b && b.close());
