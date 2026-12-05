// The public About page shows no sample people, quotes or logos (2026-12-05); the Founder workspace preview still shows them, labelled,
// as placeholders to fill in. Real entries appear on the public page; a section with only samples is left out.
import assert from 'node:assert/strict';
import test from 'node:test';
globalThis.location = { href: 'https://simusites.com/mvp/' };
const { aboutPageHTML, publicAbout, aboutDefault } = await import('../mvp/js/site-content.js');

test('the default About page has no samples and no empty sections', () => {
  const h = aboutPageHTML(null);
  assert.doesNotMatch(h, /Sample/); assert.doesNotMatch(h, /Founders\./); assert.doesNotMatch(h, /In their words\./); assert.doesNotMatch(h, /Studios, schools and partners\./);
  assert.match(h, /About SimuSite/);
});

test('the Founder preview keeps the samples, labelled and said to be editor-only', () => {
  const p = aboutPageHTML(null, { preview: true });
  assert.match(p, /class="sample-tag"/); assert.match(p, /shown only in this editor/); assert.match(p, /Founders\./);
});

test('real entries are public; samples beside them are dropped', () => {
  const content = { ...aboutDefault, team: [{ name: 'Jane Real', role: 'Founder', bio: 'Architect.' }, ...aboutDefault.team.slice(1)], testimonials: aboutDefault.testimonials, clients: [{ name: 'Real Studio', logo: '', url: 'https://example.com' }, ...aboutDefault.clients] };
  const h = aboutPageHTML(content);
  assert.match(h, /Jane Real/); assert.match(h, /Real Studio/); assert.doesNotMatch(h, /Sample/); assert.doesNotMatch(h, /In their words\./);
  const a = publicAbout(content); assert.equal(a.team.length, 1); assert.equal(a.clients.length, 1); assert.equal(a.testimonials.length, 0);
});
