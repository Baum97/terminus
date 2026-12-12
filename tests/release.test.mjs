import { test } from 'node:test';
import assert from 'node:assert/strict';
import { notesFrom } from '../scripts/release-notes.mjs';
import { appVersion } from '../scripts/version.mjs';
import { buildOf, checkUpdate, releasePage } from '../www/js/update.js';

test('Release-Text: Stichpunkte aus den Commits, Technisches am Ende, ohne Signaturen', () => {
  const notes = notesFrom([
    { subject: 'Build: Release bei jedem Merge', body: 'Details\n\nCo-Authored-By: X <x@y>' },
    { subject: 'Aufgaben mit Unterpunkten', body: '- Abhakliste je Aufgabe:\n  aufklappen, abhaken\n- Version 0.4.1\n\nCo-Authored-By: X <x@y>\nClaude-Session: https://example.org' },
    { subject: 'Merge branch x', body: '' },
  ]);
  assert.equal(notes, '### Aufgaben mit Unterpunkten\n- Abhakliste je Aufgabe: aufklappen, abhaken\n\n<details><summary>Technisches</summary>\n\n- Release bei jedem Merge\n</details>');
  assert.equal(notesFrom([{ subject: 'Tests: mehr Fälle', body: '' }]), '### Technisches\n- mehr Fälle');
  assert.equal(notesFrom([]), 'Kleine Verbesserungen.');
});

test('Versionsnummer: Basis.Commitzahl, Vorschau auf anderen Zweigen, vorgegeben vom Workflow', () => {
  const main = appVersion({ CI: 'true', GITHUB_REF: 'refs/heads/main' });
  assert.match(main.name, /^0\.5\.\d+$/);
  assert.equal(+main.name.split('.')[2], main.code);
  assert.match(appVersion({ CI: 'true', GITHUB_REF: 'refs/heads/neu' }).name, /^0\.5\.\d+-vorschau$/);
  assert.match(appVersion({}).name, /-lokal$/);
  assert.deepEqual(appVersion({ TERMINUS_VERSION_NAME: '0.5.77', TERMINUS_VERSION_CODE: '77' }), { name: '0.5.77', code: 77 });
});

test('Update-Prüfung: neuere Version am Build erkennen, APK-Link', async () => {
  assert.equal(buildOf('v0.5.41'), 41);
  assert.equal(buildOf('v0.4.1'), 1);
  assert.equal(buildOf('irgendwas'), 0);
  const rel = { tag_name: 'v0.5.41', html_url: 'https://github.com/Baum97/terminus/releases/tag/v0.5.41', assets: [{ name: 'terminus.apk', browser_download_url: 'https://github.com/x/terminus.apk' }] };
  const fetchFn = async (url) => ({ ok: url.endsWith('/releases/latest'), status: 200, json: async () => rel });
  assert.deepEqual(await checkUpdate({ current: { name: '0.5.40', code: 40 }, fetchFn }), { newer: true, name: '0.5.41', code: 41, apk: 'https://github.com/x/terminus.apk', page: rel.html_url });
  assert.equal((await checkUpdate({ current: { name: '0.5.41', code: 41 }, fetchFn })).newer, false);
  await assert.rejects(checkUpdate({ fetchFn: async () => ({ ok: false, status: 404 }) }), /Noch keine Version/);
  assert.equal(releasePage('0.5.41'), 'https://github.com/Baum97/terminus/releases/tag/v0.5.41');
});

test('Release-Seite nur für Versionen von main', async () => {
  const { isRelease } = await import('../www/js/update.js');
  assert.equal(isRelease('0.5.41'), true);
  assert.equal(isRelease('0.5.41-vorschau'), false);
  assert.equal(isRelease('0.5.33-lokal'), false);
  assert.equal(isRelease('Entwicklung'), false);
});

test('Fälligkeit für die Startseite: überfällig, heute, morgen, später', async () => {
  const { dueInfo } = await import('../www/js/listen.js');
  const today = '2026-12-12';
  assert.equal(dueInfo('2026-12-10', today).key, 'over');
  assert.equal(dueInfo('2026-12-12', today).label, 'heute');
  assert.equal(dueInfo('2026-12-13', today).label, 'morgen');
  assert.equal(dueInfo('2026-12-31', today).key, 'later');
  assert.equal(dueInfo(new Date(2026, 11, 12, 9, 30).getTime(), today).key, 'today');
  assert.equal(dueInfo(new Date('2027-01-01T00:00:00Z').getTime(), '2026-12-31').label, 'morgen');
  assert.equal(dueInfo('', today), null);
  assert.equal(dueInfo(undefined, today), null);
});
