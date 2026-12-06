// Standalone study pages (2026-12-05), one per simulation, as plain HTML that search engines can index (the app's own pages are
// #/… addresses on one page). Nothing on them is written by hand: the name, question, inputs and outputs come from the app's study
// list (mvp/js/data.js, SIMS); what the study computes, its sources and how it was checked come from its method and data report
// (mvp/research/reports/<id>.md, front matter); the figure is a real run on the Fallingwater example with the caption the
// Fallingwater article gives it (mvp/research/fallingwater-model-article.js). The pages link to the full report and the study.
// Run: node tools/build-study-pages.mjs   (writes simulations/<id>/index.html, simulations/index.html and sitemap.xml)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const STUDY_PAGES = ['daylight', 'sunhours', 'views', 'wind', 'utci', 'radiation', 'evac', 'acoustics'];
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), SITE = 'https://simusites.com';
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// as the reports themselves say (tools/build-simulation-reports.py): drafted with AI assistance, human review pending
const REVIEW_NOTE = 'The reports were drafted with AI assistance from the engine source and the test results they name; human subject-matter review is pending.';
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

// the report's front matter: "key: value" lines and "- item" lists
export function frontMatter(md) {
  const m = /^---\n([\s\S]*?)\n---/.exec(md); if (!m) throw Error('no front matter');
  const out = {}; let list = null;
  for (const line of m[1].split('\n')) {
    const item = /^- (.*)$/.exec(line), kv = /^([A-Za-z]+):\s*(.*)$/.exec(line);
    if (item && list) out[list].push(item[1]);
    else if (kv) { if (kv[2] === '') { list = kv[1]; out[list] = []; } else { list = null; out[kv[1]] = kv[2]; } }
  }
  return out;
}

// the Fallingwater article's figure for a study: its image and caption (the run's own numbers)
export function figureOf(article, id) {
  const m = new RegExp(`!\\[(Fig\\. \\d+\\. [^\\]]*)\\]\\((img/research/fallingwater/${id}\\.jpg)(?:\\?v=[a-z]+-(\\d{4})(\\d{2})(\\d{2})[^)]*)?\\)`).exec(article);
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return m ? { src: '/mvp/' + m[2], caption: m[1].replace(/^Fig\. \d+\. /, ''), ran: m[3] ? `${+m[5]} ${MON[+m[4] - 1]} ${m[3]}` : '' } : null;
}

const CSS = `:root{--ink:#16202b;--muted:#5b6672;--line:#dfe3e8;--bg:#f6f7f9;--card:#fff;--accent:#1f5fd1}
*{box-sizing:border-box}html,body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 Inter,system-ui,-apple-system,"Segoe UI",sans-serif}
a{color:var(--accent)}header,main,footer{max-width:1040px;margin:0 auto;padding:0 16px}
header{display:flex;align-items:center;justify-content:space-between;gap:16px;padding-top:20px;padding-bottom:20px}
header img{height:26px;display:block}header nav{display:flex;gap:18px;flex-wrap:wrap;font-size:15px}header nav a{color:var(--ink);text-decoration:none}
.eyebrow{display:block;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
h1{font-size:clamp(30px,5vw,46px);line-height:1.1;letter-spacing:-.02em;margin:10px 0 14px}h2{font-size:22px;margin:40px 0 12px}
.lede{font-size:19px;color:var(--muted);max-width:720px;margin:0}.cta{display:flex;gap:12px;flex-wrap:wrap;margin:24px 0 8px}
.btn{display:inline-block;padding:11px 18px;border-radius:999px;text-decoration:none;font-weight:600;border:1px solid var(--accent)}
.btn.primary{background:var(--accent);color:#fff}.btn.ghost{background:#fff;color:var(--accent)}
figure{margin:32px 0 0;background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden}
figure img{width:100%;height:auto;display:block}figcaption{padding:12px 16px;font-size:14px;color:var(--muted)}
.clip video{display:block;width:min(100%,560px);height:auto;border-radius:10px;background:#e9eef2}.tag.illus{background:#fff4d6;color:#7a5300;border-color:#f0d690}
.tag{display:inline-block;font-size:12px;padding:2px 8px;border:1px solid var(--line);border-radius:999px;margin-right:6px;color:var(--muted);background:#fff}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:18px 20px}
.card h3{margin:0 0 8px;font-size:16px}.card ul{margin:0;padding-left:18px}ul.facts li{margin:0 0 10px}
.limits{border-left:3px solid #d9a441;padding:4px 0 4px 16px;color:var(--muted)}
footer{padding-top:40px;padding-bottom:48px;font-size:14px;color:var(--muted)}
.list a.card{display:block;text-decoration:none;color:var(--ink)}.list a.card img{width:100%;border-radius:8px;display:block;margin-bottom:10px}`;

const head = ({ title, description, url, image, imageAlt }) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}"><link rel="icon" href="/mvp/img/brand/simusite-icon.svg" type="image/svg+xml">
<meta property="og:type" content="article"><meta property="og:site_name" content="SimuSite"><meta property="og:url" content="${esc(url)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${esc(image)}"><meta property="og:image:alt" content="${esc(imageAlt)}"><meta name="twitter:card" content="summary_large_image">
<!-- Built by tools/build-study-pages.mjs; edit the sources it names, not this file. -->
<style>${CSS}</style></head><body>
<header><a href="/mvp/"><img src="/mvp/img/brand/simusite.svg" alt="SimuSite"></a><nav><a href="/simulations/">Simulations</a><a href="/guides/bring-your-model/">Import guide</a><a href="/guides/students/">Students</a><a href="/mvp/#/blog">Blog</a><a href="/mvp/#/pricing">Pricing</a><a href="/mvp/#/login?signup">Get started</a></nav></header>`;
const foot = (extra = '') => `<footer>${extra}<p>SimuSite results are design-stage analyses for comparing options: each says whether it matches a reference tool, is verified against known answers, or is a screening estimate. None is a certification or a code-compliance result.</p><p><a href="/mvp/">SimuSite</a> · <a href="/mvp/#/legal">Terms and privacy</a></p></footer></body></html>\n`;

export function studyPage(sim, rep, fig, clip = null) {
  const url = `${SITE}/simulations/${sim.id}/`, question = sim.question || sim.blurb, outputs = (sim.metrics || []).map((m) => m[1] + (m[2] ? ` (${m[2]})` : ''));
  const report = `/mvp/#/blog/${encodeURIComponent(rep.id)}`, open = `/mvp/#/simulations/${sim.id}`;
  return head({ title: `${sim.name} simulation for architects · SimuSite`, description: rep.summary, url, image: SITE + fig.src, imageAlt: `${sim.name} on the Fallingwater example, a SimuSite result` }) + `
<main><span class="eyebrow">${esc(sim.group || 'Simulation')} · ${esc(sim.scope || '')}</span>
<h1>${esc(sim.name)}</h1><p class="lede">${esc(question)}</p>
<div class="cta"><a class="btn primary" href="${open}">Open ${esc(sim.name)} in SimuSite</a><a class="btn ghost" href="${report}">Read the method and data report</a></div>
<figure><img src="${esc(fig.src)}" alt="${esc(sim.name)} result on the Fallingwater example model" width="1200" height="675" loading="eager">
<figcaption><span class="tag">Real run</span>${esc(fig.caption)} Fallingwater example model${fig.ran ? `, run of ${esc(fig.ran)}` : ''}, from the <a href="/mvp/#/blog/fallingwater-model-sources">Fallingwater model note</a>. The screen and the numbers are those of that run; changes to the method since then are listed in the report below.</figcaption></figure>
${clip ? `<figure class="clip"><video muted loop playsinline autoplay controls preload="metadata" poster="/mvp/${esc(clip.poster)}" width="720" height="720"><source src="/mvp/${esc(clip.file)}" type="video/mp4"></video>
<figcaption><span class="tag illus">Illustrative animation</span>${esc(clip.note)} Recorded with the motion clip in SimuSite from a run of the example; the motion is illustrative, the values on screen are the run's.</figcaption></figure>
` : ''}<h2>What it computes</h2><p>${esc(rep.summary)}</p>
<div class="grid"><div class="card"><h3>What you give it</h3><ul>${(sim.inputs || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
<div class="card"><h3>What you get</h3><ul>${outputs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div>
<h2>Method, sources and checks</h2><ul class="facts">${(rep.highlights || []).map((h) => `<li>${esc(h)}</li>`).join('')}</ul>
<p class="limits">From the method and data report “${esc(rep.title)}” (${esc(rep.type || 'report')}, published ${esc(rep.publishedText || rep.published)}${rep.auditText ? `, checked ${esc(rep.auditText)}` : ''}). The report gives every parameter's source, the verification cases and the limits; read it before relying on a number. ${esc(rep.reviewNote || REVIEW_NOTE)}</p>
<div class="cta"><a class="btn primary" href="${open}">Try it on an example project</a><a class="btn ghost" href="/simulations/">All simulations</a></div>
</main>` + foot();
}

export function indexPage(rows) {
  return head({ title: 'Building simulations for architects · SimuSite', description: 'Sun, daylight, views, wind, comfort, radiation, evacuation and acoustics, computed in the browser from one model; each with its method report.', url: `${SITE}/simulations/`, image: `${SITE}/mvp/img/og/simusite-og.png`, imageAlt: 'Daylight autonomy plan of the example hospital, a SimuSite screening estimate' }) + `
<main><span class="eyebrow">Simulations</span><h1>Building simulations for architects.</h1>
<p class="lede">Each study runs in your browser on one model of the site and building. Every page shows a real run on the Fallingwater example and links to the study's method and data report.</p>
<div class="grid list" style="margin-top:28px">${rows.map(({ sim, fig }) => `<a class="card" href="/simulations/${sim.id}/"><img src="${esc(fig.src)}" alt="" loading="lazy"><h3>${esc(sim.name)}</h3><span>${esc(sim.question || sim.blurb)}</span></a>`).join('')}</div>
<div class="cta"><a class="btn primary" href="/mvp/#/simulations">See every simulation in SimuSite</a></div></main>` + foot();
}


// "Bring your model" (2026-12-05, plan item 11): only what the code reads and writes today. Sources, checked when this was written:
// mvp/js/viewport.js importModel (.obj .stl .glb .gltf .3dm; .3dm meshes and the render meshes of surfaces, its units and layers;
// "SketchUp and IFC files are not read"), the 500,000-triangle / 100 MiB limit, mvp/js/import-review.js (units, floors, ground,
// optional simplification), mvp/js/dxf-import-ui.js (DXF plan as a level's underlay; walls from double lines), emb/modeler.html
// export menu (OBJ, IFC 2x3, DXF per level; Rhino, SketchUp and Revit through IFC). tests/study-pages.test.mjs checks the page
// against those files.
export const GUIDE = {
  path: 'guides/bring-your-model',
  title: 'Bring your model from CAD, Rhino or Revit · SimuSite',
  lede: 'SimuSite reads the model you already have, so you do not redraw it. Here is what it reads, what it writes back, and the limits.',
  sections: [
    ['Rhino', ['Open the .3dm file directly: meshes come in, surfaces, polysurfaces and extrusions come in through the render meshes saved in the file, and the file’s units and layers are kept.', 'Or export OBJ, STL or glTF (.glb/.gltf) from Rhino and import that.']],
    ['AutoCAD and other CAD plans', ['Import a DXF plan in Plan Studio: it lies on the current level as thin blue lines you trace and snap to.', 'Before anything changes you see its units (from the file, or guessed and said so, and settable), its layers, and the walls found from double lines; the walls found can become Plan Studio walls. Each step can be undone.', 'Save DWG drawings as DXF first; DWG is not read.']],
    ['Revit, SketchUp, ArchiCAD and other BIM tools', ['IFC and SketchUp files are not read. Export a mesh SimuSite reads (OBJ, STL or glTF) from your tool, or a DXF plan of each level for Plan Studio.']],
    ['When the model comes in', ['A review shows the units and dimensions before anything is saved, finds the floors, and lets you set the ground; you can simplify a heavy model there.', 'A model is read in the browser up to 500,000 triangles and 100 MiB; over that, the import stops before anything changes and says by how much.', 'The model is saved as the project’s first version, so every result stays tied to the model it ran on.']],
    ['Which studies run on an imported model', ['Sun hours, solar radiation, outdoor thermal comfort, wind and stormwater run on the imported mesh as it is.', 'Indoor studies (daylight, views, privacy, acoustics, natural ventilation, the plan and movement studies, wayfinding) need rooms drawn as Plan Studio walls and windows: SimuSite does not yet find rooms and openings in an arbitrary mesh. Trace the rooms over your model with Draw room, or import each level’s plan as DXF and turn its walls into Plan Studio walls.', 'Structure needs a frame of members, supports and loads, which a mesh does not carry.']],
    ['Back to your tools', ['From Plan Studio: OBJ (every level, mm), IFC 2x3 with walls, slabs, doors, windows and furniture, and DXF of a level’s plan (mm).', 'Revit and SketchUp Pro import the IFC; Rhino opens the OBJ.']],
  ],
};

export function guidePage(G = GUIDE) {
  return head({ title: G.title, description: G.lede, url: `${SITE}/${G.path}/`, image: `${SITE}/mvp/img/og/simusite-og.png`, imageAlt: 'Daylight autonomy plan of the example hospital, a SimuSite screening estimate' }) + `
<main><span class="eyebrow">Guide</span><h1>Bring your model from CAD, Rhino or Revit.</h1><p class="lede">${esc(G.lede)}</p>
${G.sections.map(([h, items]) => `<h2>${esc(h)}</h2><ul class="facts">${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`).join('')}
<div class="cta"><a class="btn primary" href="/mvp/#/new-project">Start a project with your model</a><a class="btn ghost" href="/simulations/">What you can study</a></div></main>` + foot();
}


// "Getting started for students" (2026-12-05, plan item 13): only what the app does today. Sources: mvp/js/beta-access.js FREE_STUDIES
// (sunhours, daylight) and the example-project rule in beta-access.js (every study free on an unchanged example); the Dashboard
// example cards (pages/projects-home.js); export-list.js (report PDF on US Letter, PPTX slides, ZIP of pictures; plan results also as
// SVG); the motion recorder in workspace-chrome.js (MP4 or WebM, as the browser allows). Checked by tests/study-pages.test.mjs.
export const STUDENTS = {
  path: 'guides/students',
  title: 'Getting started for architecture students · SimuSite',
  lede: 'Test a studio design against sun, daylight, wind and comfort, and bring the evidence into your crit and portfolio. Free to start; nothing to install.',
  sections: [
    ['What is free', ['Sun hours and Daylight on every project, including your own.', 'Every study on the example projects (Fallingwater, the hospital and the courtyard sample) while the example is unchanged: a way to learn each study before you use it on your design.', 'Every tool under Resources.', 'The other studies on your own projects are part of monthly access (CAD 16.99 a month).']],
    ['Your first hour', ['Open an example from the Dashboard and run Sun hours, then Daylight: read the legend, the key numbers and the method note on each result.', 'Start your own project: set the site by address, then draw in Plan Studio or import your model (see the import guide).', 'Run the same study on your design, change the design, and run it again: each result keeps the model version it was computed from.']],
    ['For crits and portfolios', ['Add a view, a series of months or seasons, or a section to the export list, then export a report (PDF, US Letter), editable slides (PPTX) or every picture (ZIP); results on the plan also come as SVG drawings you can restyle in Illustrator or InDesign.', 'Record an animated result (for example sun hours building up over the day) as a video, as your browser allows (MP4 or WebM).', 'Keep the legend and the method note with every figure.']],
    ['Say what the result is', ['These are screening estimates from the stated method and inputs, for comparing design options; they are not a certification, a code-compliance check or an engineering sign-off.', 'Each study links to its method report with sources and limits; cite it when you show the result.']],
  ],
};

export function studentsPage(G = STUDENTS) {
  return head({ title: G.title, description: G.lede, url: `${SITE}/${G.path}/`, image: `${SITE}/mvp/img/og/simusite-og.png`, imageAlt: 'Daylight autonomy plan of the example hospital, a SimuSite screening estimate' }) + `
<main><span class="eyebrow">Guide</span><h1>Getting started for architecture students.</h1><p class="lede">${esc(G.lede)}</p>
${G.sections.map(([h, items]) => `<h2>${esc(h)}</h2><ul class="facts">${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`).join('')}
<div class="cta"><a class="btn primary" href="/mvp/#/home">Open the examples</a><a class="btn ghost" href="/guides/bring-your-model/">Import guide</a><a class="btn ghost" href="/simulations/">What you can study</a></div></main>` + foot();
}

export function sitemap(ids) {
  const urls = [`${SITE}/mvp/`, `${SITE}/simulations/`, ...ids.map((id) => `${SITE}/simulations/${id}/`), `${SITE}/${GUIDE.path}/`, `${SITE}/${STUDENTS.path}/`];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!-- Built by tools/build-study-pages.mjs. The app is one page with #/… addresses; the study pages are standalone. -->\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`;
}

export async function build() {
  globalThis.location ??= { href: SITE + '/mvp/' }; globalThis.localStorage ??= { getItem: () => null, setItem() { }, removeItem() { } };
  const clipsFile = path.join(ROOT, 'mvp/media/demo/clips.json'), clips = fs.existsSync(clipsFile) ? JSON.parse(fs.readFileSync(clipsFile, 'utf8')).clips : [];
  const { SIMS } = await import('../mvp/js/data.js'), article = read('mvp/research/fallingwater-model-article.js'), rows = [];
  for (const id of STUDY_PAGES) {
    const sim = SIMS.find((s) => s.id === id), rep = frontMatter(read(`mvp/research/reports/${id}.md`)), fig = figureOf(article, id);
    if (!sim || !fig || !rep.summary) throw Error('missing source for ' + id);
    if (!fs.existsSync(path.join(ROOT, fig.src.replace(/^\//, '')))) throw Error('missing figure ' + fig.src);
    fs.mkdirSync(path.join(ROOT, 'simulations', id), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'simulations', id, 'index.html'), studyPage(sim, rep, fig, clips.find((c) => c.id === id)));
    rows.push({ sim, rep, fig });
  }
  fs.writeFileSync(path.join(ROOT, 'simulations', 'index.html'), indexPage(rows));
  fs.mkdirSync(path.join(ROOT, GUIDE.path), { recursive: true }); fs.writeFileSync(path.join(ROOT, GUIDE.path, 'index.html'), guidePage());
  fs.mkdirSync(path.join(ROOT, STUDENTS.path), { recursive: true }); fs.writeFileSync(path.join(ROOT, STUDENTS.path, 'index.html'), studentsPage()); fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemap(STUDY_PAGES));
  return rows;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) build().then((r) => console.log('wrote', r.length, 'study pages, simulations/index.html and sitemap.xml'));
