// Nach neuer Version suchen: fragt nur auf Knopfdruck bei GitHub nach dem neuesten Release.
// Jeder Merge auf main ist ein Release v<Basis>.<Build>; der Build (letzte Zahl) steigt immer.
import { CONFIG } from './config.js';
import { VERSION } from './version.js';

// "v0.5.41" → 41; alte Schreibweise "v0.4.1" → 1 (älter als jede neue Version)
export function buildOf(tag) {
  const m = String(tag || '').match(/^v?\d+\.\d+\.(\d+)/);
  return m ? +m[1] : 0;
}

export const releasePage = (name) => `https://github.com/${CONFIG.repo}/releases/tag/v${name}`;

// Nur Versionen von main haben eine Release-Seite (keine Vorschau- oder lokalen Builds)
export const isRelease = (name) => /^\d+\.\d+\.\d+$/.test(String(name || ''));

// → { newer, name, code, apk, page } oder Fehler
export async function checkUpdate({ current = VERSION, fetchFn = fetch, signal } = {}) {
  const r = await fetchFn(`https://api.github.com/repos/${CONFIG.repo}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' }, signal });
  if (!r.ok) throw new Error(r.status === 404 ? 'Noch keine Version veröffentlicht.' : `GitHub antwortet nicht (${r.status}).`);
  const rel = await r.json();
  const code = buildOf(rel.tag_name);
  const apk = (rel.assets || []).find((a) => /\.apk$/i.test(a.name))?.browser_download_url || '';
  return {
    newer: code > (current.code || 0),
    name: String(rel.tag_name || '').replace(/^v/, ''),
    code,
    apk,
    page: rel.html_url || '',
  };
}
