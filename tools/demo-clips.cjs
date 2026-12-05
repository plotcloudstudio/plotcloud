// Demo clips for the home page and the study pages (2026-12-05, launch plan item 15): three short loops recorded with the Workspace's own
// motion clip (the button under a result), from real runs on the examples: Sun hours (Play the day) and Wind flow (trails) on Fallingwater,
// Fire Evacuation on the hospital example. The motion is illustrative; the values on screen are the run's. Re-encoded by ffmpeg into a
// small muted H.264 loop and a poster frame, into mvp/media/demo/, with clips.json recording when, from which commit, and what each shows.
//   TEST_BASE=http://127.0.0.1:8765 node tools/demo-clips.cjs        (needs ffmpeg)
const { chromium } = require('playwright'), fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const OUT = path.join(__dirname, '../mvp/media/demo'), base = process.env.TEST_BASE || 'http://127.0.0.1:8765', tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'clips-'));
const CLIPS = [
  { id: 'sunhours', example: 'fallingwater', title: 'Sun hours, played through the day', note: 'Sun hours on the Fallingwater example: the ground fills with the hours of sun as the day is played.' },
  { id: 'wind', example: 'fallingwater', title: 'Wind flow with particle trails', note: 'Wind flow on the Fallingwater example: particles follow the computed wind field.' },
  { id: 'fire-evacuation', example: 'hospital', title: 'Fire evacuation, people leaving the building', note: 'Fire Evacuation on the hospital example: occupants move to the exits on the computed routes, with the clock and the count of people out.' },
];
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); const only = process.argv[2], made = [];
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    for (const c of CLIPS.filter((x) => !only || x.id === only)) {
      const p = await b.newPage({ viewport: { width: 1600, height: 900 }, acceptDownloads: true }); p.on('pageerror', (e) => console.error('pageerror', e.message));
      await p.goto(base + '/mvp/'); await p.waitForFunction(() => document.querySelector('#app h1'));
      if (c.example === 'fallingwater') {
        const pid = await p.evaluate(async () => { const S = await import('./js/store.js'); S.reset(); S.account().user = { name: 'Demo', email: 'demo@x.test' }; S.save(); const m = await import('./js/fallingwater-dashboard.js'), q = m.openCase(); try { localStorage.setItem('pc-mvp-current', q.id); } catch { } return q.id; });
        await p.goto(base + '/mvp/#/workspace/' + pid);
      } else { await p.evaluate(async () => { const S = await import('./js/store.js'); S.reset(); S.account().user = { name: 'Demo', email: 'demo@x.test' }; S.save(); }); await p.goto(base + '/mvp/#/home'); await p.waitForSelector('[data-hospital]'); await p.click('.ph-thumb[data-hospital]'); }
      await p.waitForFunction(() => location.hash.startsWith('#/workspace') && window.__ws2?.inst.persp.ready && window.__ws2?.inst.plan.ready, null, { timeout: 400000 });
      await p.evaluate(() => document.querySelector('.pc-start .x')?.click()); await p.waitForTimeout(1500);
      await p.evaluate((i) => window.__wsStudy.open(i), c.id); await p.waitForTimeout(1000);
      await p.evaluate(() => document.querySelector('.sp-studycard [data-st=run]').click());
      await p.waitForFunction(() => { const s = window.__wsStudy.state(); return !s.busy && (s.res || s.err); }, null, { timeout: 900000 });
      const err = await p.evaluate(() => window.__wsStudy.state().err); if (err) throw new Error(c.id + ': ' + err);
      await p.waitForTimeout(2500);
      const kpis = await p.evaluate(() => { const r = window.__wsStudy.state().res; return (r && (r.kpis || (r.views && r.views[r.view] && r.views[r.view].kpis))) || []; });
      await p.evaluate(() => document.querySelector('.sp-studycard [data-st=exp]')?.click()); await p.waitForTimeout(300);
      const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 300000 }), p.click('.sp-studycard [data-st=vid][data-v="1:1"]')]);
      const raw = path.join(tmp, c.id + path.extname(dl.suggestedFilename())); await dl.saveAs(raw);
      const mp4 = path.join(OUT, c.id + '.mp4'), jpg = path.join(OUT, c.id + '.jpg');
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-an', '-vf', 'scale=720:720:flags=lanczos,fps=24', '-c:v', 'libx264', '-profile:v', 'main', '-pix_fmt', 'yuv420p', '-crf', '26', '-movflags', '+faststart', mp4]);
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '6', '-i', mp4, '-frames:v', '1', '-q:v', '4', jpg]);
      made.push({ ...c, file: 'media/demo/' + c.id + '.mp4', poster: 'media/demo/' + c.id + '.jpg', recorded: new Date().toISOString(), kpis: kpis.slice(0, 4), bytes: fs.statSync(mp4).size });
      console.log('made', c.id, Math.round(fs.statSync(mp4).size / 1024) + ' kB', JSON.stringify(kpis.slice(0, 3))); await p.close();
    }
  } finally { await b.close(); }
  const f = path.join(OUT, 'clips.json'), old = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).clips : [];
  let commit = ''; try { commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: __dirname }).toString().trim(); } catch { }
  const clips = CLIPS.map((c) => made.find((m) => m.id === c.id) || old.find((m) => m.id === c.id)).filter(Boolean);
  fs.writeFileSync(f, JSON.stringify({ about: 'Illustrative animations of real runs on the SimuSite examples, recorded with the Workspace motion clip by tools/demo-clips.cjs. The motion is illustrative; the values on screen are the runs\'.', commit, script: 'tools/demo-clips.cjs', clips }, null, 2) + '\n');
})().catch((e) => { console.error(e); process.exit(1); });
