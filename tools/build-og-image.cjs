// The link preview picture (og:image, 1200×630), 2026-12-05. Built from a real result: mvp/img/og/hospital-daylight-plan.svg is
// the vector figure SimuSite exported for the example hospital's daylight autonomy study (Level 1, draft grid 0.50 m, glass 0.6,
// computed 2026-12-05; tests/report-spaces.cjs makes the same figure). The picture says it is a screening estimate.
// Run: node tools/build-og-image.cjs   (writes mvp/img/og/simusite-og.png)
const { chromium } = require('playwright'), fs = require('node:fs'), path = require('node:path');
(async () => {
  const root = path.join(__dirname, '..'), svg = fs.readFileSync(path.join(root, 'mvp/img/og/hospital-daylight-plan.svg'), 'utf8');
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    body{margin:0;width:1200px;height:630px;background:#f6f7f9;font-family:Inter,'DejaVu Sans',Arial,sans-serif;color:#16202b;display:flex}
    .t{width:430px;padding:56px 0 48px 56px;display:flex;flex-direction:column}
    .b{font-size:30px;font-weight:700;letter-spacing:-.01em}.b span{color:#1f5fd1}
    h1{font-size:44px;line-height:1.12;margin:56px 0 18px;letter-spacing:-.02em}
    p{font-size:21px;line-height:1.45;color:#4b5563;margin:0}
    .n{margin-top:auto;font-size:15px;color:#6b7280;line-height:1.4}
    .f{flex:1;margin:40px 40px 40px 0;background:#fff;border:1px solid #dfe3e8;border-radius:14px;overflow:hidden;display:flex;align-items:center;justify-content:center}
    .f svg{width:100%;height:auto}
  </style></head><body><div class="t"><div class="b">Simu<span>Site</span></div><h1>Building simulation for architects.</h1>
    <p>Sun, daylight, wind, comfort, evacuation and more — computed in your browser from one model, with the report to hand in.</p>
    <div class="n">Figure: daylight autonomy, example hospital, Level 1. Screening estimate, not a compliance result.</div></div>
    <div class="f">${svg}</div></body></html>`;
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  try { const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 }); await p.setContent(html); await p.screenshot({ path: path.join(root, 'mvp/img/og/simusite-og.png') }); }
  finally { await b.close(); }
  console.log('wrote mvp/img/og/simusite-og.png');
})().catch((e) => { console.error(e); process.exit(1); });
