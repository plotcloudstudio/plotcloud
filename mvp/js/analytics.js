// Page-view counting (2026-12-05, launch plan item 20; prepared, off until ANALYTICS_TOKEN is set in backend-config.js).
// Cloudflare Web Analytics' beacon, in its single-page mode so each #/ page counts. No cookies, nothing about the visitor is stored
// by SimuSite. With no token nothing is added to the page and no request is made.
import { ANALYTICS_TOKEN } from './backend-config.js?v=sims-20261121-1';
export const BEACON = 'https://static.cloudflareinsights.com/beacon.min.js';
export function startAnalytics(token = ANALYTICS_TOKEN, doc = document) {
  if (!token || typeof token !== 'string' || doc.querySelector('script[data-cf-beacon]')) return false;
  const s = doc.createElement('script'); s.defer = true; s.src = BEACON;
  s.setAttribute('data-cf-beacon', JSON.stringify({ token, spa: true })); doc.head.appendChild(s); return true;
}
