// Release-Text aus den Commits seit dem letzten Release: Überschrift je Änderung, darunter die
// Stichpunkte aus der Commit-Beschreibung. Technisches (Build, Tests, CI) steht gesammelt am Ende.
//
//   node scripts/release-notes.mjs v0.5.40   → Text für alles nach v0.5.40
//   node scripts/release-notes.mjs           → Text für den letzten Commit
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const TECH = /^(build|ci|tests?|doku|docs|chore|refactor)\s*:/i;
const TRAILER = /^(co-authored-by|claude-session|signed-off-by|reviewed-by)\s*:/i;

// commits: [{ subject, body }] (neueste zuerst, wie git log) → Markdown
export function notesFrom(commits) {
  const app = [];
  const tech = [];
  for (const c of [...commits].reverse()) {
    const subject = String(c.subject || '').trim();
    if (!subject || /^merge\b/i.test(subject)) continue;
    if (TECH.test(subject)) {
      tech.push(`- ${subject.replace(TECH, '').trim()}`);
      continue;
    }
    // Stichpunkte („- …“ samt eingerückter Fortsetzung) übernehmen, Versionszeile und Signaturen nicht
    const points = [];
    for (const line of String(c.body || '').split(/\r?\n/)) {
      if (TRAILER.test(line.trim())) continue;
      if (/^- /.test(line)) {
        if (/^- Version \d/.test(line)) continue;
        points.push(line.trimEnd());
      } else if (/^\s{2,}\S/.test(line) && points.length) points[points.length - 1] += ` ${line.trim()}`;
    }
    app.push([`### ${subject}`, ...points].join('\n'));
  }
  const parts = [...app];
  if (tech.length) parts.push(app.length ? `<details><summary>Technisches</summary>\n\n${tech.join('\n')}\n</details>` : `### Technisches\n${tech.join('\n')}`);
  return parts.length ? parts.join('\n\n') : 'Kleine Verbesserungen.';
}

function commitsSince(prev) {
  const range = prev ? `${prev}..HEAD` : '-1';
  const out = execSync(`git log --no-merges --format=%s%x1f%b%x1e ${range}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
  return out.split('\x1e').map((r) => r.trim()).filter(Boolean).map((r) => {
    const [subject, body = ''] = r.split('\x1f');
    return { subject, body };
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const prev = process.argv[2] || '';
  if (prev && !/^[\w.\-/]+$/.test(prev)) throw new Error('Ungültiger Tag');
  console.log(notesFrom(commitsSince(prev)));
}
