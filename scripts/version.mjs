// Versionsnummer der App: <Basis aus package.json>.<Zahl der Commits>, z. B. 0.5.41.
// Jeder Merge auf main erhöht die Zahl, also ist jeder Merge eine neue Version (und ein Release).
// Die Zahl ist zugleich der versionCode für Android: steigt immer, Updates lassen sich darüber installieren.
//
//   node scripts/version.mjs              → 0.5.41 41
//   node scripts/version.mjs --github-env → TERMINUS_VERSION_NAME=… und TERMINUS_VERSION_CODE=… (für $GITHUB_ENV)
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

// Vorgegeben (z. B. vom Workflow) oder aus git berechnet.
// Nicht auf main gebaut: „-vorschau“; außerhalb der CI gebaut: „-lokal“.
export function appVersion(env = process.env) {
  if (env.TERMINUS_VERSION_NAME && env.TERMINUS_VERSION_CODE) return { name: env.TERMINUS_VERSION_NAME, code: +env.TERMINUS_VERSION_CODE };
  const base = pkg.version.split('.').slice(0, 2).join('.');
  let code = 0;
  try {
    code = +execSync('git rev-list --count HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    // ohne git (z. B. aus einem ZIP gebaut)
  }
  if (!code) return { name: `${pkg.version}-lokal`, code: 0 };
  const ref = env.GITHUB_REF || '';
  const suffix = !env.CI ? '-lokal' : ref && ref !== 'refs/heads/main' && !ref.startsWith('refs/tags/') ? '-vorschau' : '';
  return { name: `${base}.${code}${suffix}`, code };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const v = appVersion();
  if (process.argv.includes('--github-env')) console.log(`TERMINUS_VERSION_NAME=${v.name}\nTERMINUS_VERSION_CODE=${v.code}`);
  else console.log(`${v.name} ${v.code}`);
}
