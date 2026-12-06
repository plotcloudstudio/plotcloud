// The homepage pairs the study wall with a saved study comparison.
import {SIMS} from '../data.js';
import {simulationPresentation} from '../simulation-presentation.js';
import {mountDriftWall} from '../drift-wall.js';
import {publicNav,bindPublicNav,publicBrand} from '../public-chrome.js';
import {featureMarkup, mountFeatures, comparisonMarkup} from '../home-feature-demos.js?v=3';

export function render(app) {
  document.body.classList.add('lp-full');
  app.innerHTML = `<div class="lp">
  ${publicNav()}

  <header class="lp-hero lp-hero-drift lp-hero-full" aria-labelledby="lpHeroTitle">
    <div class="lp-hero-lead" data-enter>
      <div><span class="lp-hero-eyebrow">Building simulation for early design</span>
        <h1 id="lpHeroTitle">Simulate your site<br><span>and building.</span></h1></div>
      <div class="lp-hero-summary"><p>Study sun, daylight, wind and circulation on one model. Compare design versions and export the results for review.</p>
        <div class="lp-hero-cta"><a class="lp-btn lp-big" href="#/new-project">Start a project <span aria-hidden="true">↗</span></a><a class="lp-hero-alt" href="#/start-study">Try an example <span aria-hidden="true">→</span></a></div></div>
    </div>
    <div class="lp-wall">
      <div class="lp-drift-controls">
        <div class="lp-drift-caption" id="lpDriftCaption"><b>Explore the studies</b><span>Illustrations of each study, not computed results</span></div>
        <button type="button" id="lpDriftPause" aria-pressed="false">Pause wall</button>
      </div>
      <div class="lp-drift-stage"><div id="lpDriftWall"></div></div>
    </div>
    <ol class="lp-flow" aria-label="The workflow">${[['Site analysis', 'Site, terrain and context'], ['Plan Studio', 'Draw or import the building'], ['Simulation', 'Run studies on a version'], ['Reports', 'Figures and the report to export']].map(([t, d], i) => `<li><span>0${i + 1}</span><b>${t}</b><small>${d}</small></li>`).join('')}</ol>
  </header>

  ${featureMarkup}
  <section class="lp-compare-story lp-motion" aria-labelledby="lpMotionTitle">
    <div class="lp-compare-heading">
      <div><span class="lp-hero-eyebrow">Results in motion</span><h2 id="lpMotionTitle">Watch a study<br><span>play out.</span></h2>
      <p>Recorded in SimuSite from real runs on the example models, with the motion clip every result can export. The motion is illustrative; the values on screen are those of the run.</p></div>
    </div>
    <div class="lp-motion-grid" id="lpMotion"></div>
  </section>
  <section class="lp-compare-story" aria-labelledby="lpCompareTitle">
    <div class="lp-compare-heading">
      <div><span class="lp-hero-eyebrow">Version comparison</span><h2 id="lpCompareTitle">Compare two layouts<br><span>on the same site.</span></h2>
      <p>Compare baseline glazing with larger south windows in the Courtyard Studio model. Both plans use the same site, view and daylight study settings.</p></div>
      <a class="lp-btn lp-big" href="#/new-project">Start a project <span aria-hidden="true">↗</span></a>
    </div>
    <div id="lpReportDemo"></div>
  </section>
  <footer class="lp-foot">${publicBrand()}<a href="#/pricing">Pricing</a><a href="#/resources">Resources</a><a href="#/legal">Legal</a></footer>
</div>`;
  const wallStudies = SIMS.filter((sim) => sim.status !== 'planned').map(sim => {   // only studies that run (2026-11-16: no "Coming soon" on the wall)
    const study = simulationPresentation(sim);
    if (study.id === 'watersound') return { ...study, image: 'img/fallingwater-cover.jpg' };
    // the wall's tiles are small: a 480-pixel thumbnail of the picture (tools/make-home-thumbs.py), not the 1672-pixel original (2026-12-05)
    const m = /^img\/home\/([a-z0-9-]+)\.(?:webp|jpg)/.exec(study.image || '');
    return m ? { ...study, image: `img/home/thumbs/${m[1]}.webp?v=thumb-20261205-1` } : study;
  });
  const stops = [mountFeatures(app),mountDriftWall(app.querySelector('#lpDriftWall'),wallStudies,{pauseButton:app.querySelector('#lpDriftPause'),onActive:item=>{const caption=app.querySelector('#lpDriftCaption');caption.querySelector('b').textContent=item?item.title+(item.status==='planned'?' · Coming soon':''):'Explore the studies';caption.querySelector('span').textContent=item?item.question+' · illustration':'Illustrations of each study, not computed results';}}), drawings(app), motion(app)];
  const nav=bindPublicNav(app),onScroll=()=>nav.classList.toggle('is-scrolled',scrollY>40);onScroll();addEventListener('scroll',onScroll,{passive:true});
  return () => { removeEventListener('scroll',onScroll);stops.forEach((f) => f?.()); document.body.classList.remove('lp-full'); };
}

function drawings(app) {
  const host=app.querySelector('#lpReportDemo');
  host.innerHTML=comparisonMarkup();
  const input=host.querySelector('input'),wipe=host.querySelector('.lp-report-wipe'),buttons=[...host.querySelectorAll('button')];
  const update=()=>{const value=Number(input.value),description=value===0?'Plan A · Baseline glazing':value===100?'Plan B · Larger south windows':'Plan A + Plan B · Split view';wipe.style.setProperty('--reveal',value+'%');wipe.querySelector('.lp-report-divider').hidden=value===0||value===100;host.querySelector('.label-a').hidden=value===100;host.querySelector('.label-b').hidden=value===0;buttons.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.reportView)===value)));input.setAttribute('aria-valuetext',description);host.querySelector('#lpReportState').textContent=description;};
  input.addEventListener('input',update);
  const drag=e=>{if(e.type==='pointermove'&&!wipe.hasPointerCapture(e.pointerId))return;const rect=wipe.getBoundingClientRect();input.value=Math.round(100-Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width))*100);update();};
  const grab=e=>{wipe.setPointerCapture(e.pointerId);drag(e);};
  wipe.addEventListener('pointerdown',grab);wipe.addEventListener('pointermove',drag);
  const select=e=>{input.value=e.currentTarget.dataset.reportView;update();};
  buttons.forEach(b=>b.addEventListener('click',select));
  return ()=>{wipe.removeEventListener('pointerdown',grab);wipe.removeEventListener('pointermove',drag);input.removeEventListener('input',update);buttons.forEach(b=>b.removeEventListener('click',select));};
}

// three short loops from the examples (2026-12-05, launch plan item 15), recorded by tools/demo-clips.cjs; each plays only while it is on
// screen, and with reduced motion it shows its first frame with controls instead of playing by itself
function motion(app){
  const host=app.querySelector('#lpMotion');if(!host)return null;let io=null,gone=false;
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches,esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  fetch('media/demo/clips.json').then(r=>r.ok?r.json():null).then(d=>{if(gone||!d||!d.clips)return;
    host.innerHTML=d.clips.map(c=>`<figure class="lp-motion-clip"><video muted loop playsinline preload="none" poster="${esc(c.poster)}"${still?' controls':''} aria-label="${esc(c.title)}"><source src="${esc(c.file)}" type="video/mp4"></video><figcaption><b>${esc(c.title)}</b><span class="lp-motion-tag">Illustrative animation</span> ${esc(c.note)}</figcaption></figure>`).join('');
    if(still||!('IntersectionObserver' in window))return;
    io=new IntersectionObserver(es=>es.forEach(e=>{const v=e.target;if(e.isIntersecting)v.play().catch(()=>{});else v.pause();}),{threshold:.35});
    host.querySelectorAll('video').forEach(v=>io.observe(v));}).catch(()=>{});
  return ()=>{gone=true;io?.disconnect();};
}
