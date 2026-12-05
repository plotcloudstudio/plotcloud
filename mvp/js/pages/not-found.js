// An address that is not a page (2026-12-05): say so, instead of quietly showing the home page, and offer the places people look for.
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function render(app) {
  const asked = decodeURIComponent(location.hash.replace(/^#/, '').split('?')[0]).slice(0, 120);
  app.innerHTML = `<div class="wrap resource-page not-found" data-not-found="1"><span class="eyebrow">Page not found</span>
    <h1 class="display md">There is no page at this address.</h1>
    <p class="lede">The link may be old or mistyped: <code>${esc(asked)}</code></p>
    <p>Your saved projects and results are not affected.</p>
    <ul class="not-found-links"><li><a href="#/">Home</a></li><li><a href="#/simulations">Simulations</a></li><li><a href="#/home">Dashboard</a></li><li><a href="#/resources">Resources</a></li><li><a href="#/blog">Blog</a></li><li><a href="#/pricing">Pricing</a></li></ul></div>`;
}
