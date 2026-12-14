// Build de producción con controles: solo desde main, sin cambios sin commitear y al día con GitHub.
// Uso: npm run build:apk   (APK para instalar)   ·   npm run build:play   (AAB para Google Play)
import { execSync, spawnSync } from 'node:child_process';

const profile = process.argv[2] === 'play' ? 'production' : 'apk';
const git = (cmd) => execSync(`git ${cmd}`, { encoding: 'utf8' }).trim();
const fail = (msg) => { console.error(`\n✖ ${msg}\n`); process.exit(1); };

const branch = git('rev-parse --abbrev-ref HEAD');
if (branch !== 'main') fail(`Estás en "${branch}". Los builds de producción salen solo de main:\n  git checkout main && git pull`);
const dirty = git('status --porcelain');
if (dirty) {
  const lockOnly = dirty.split('\n').every((l) => l.trim().endsWith('package-lock.json'));
  fail(lockOnly
    ? 'npm install modificó package-lock.json. Descartalo y usá npm ci (no toca el lock):\n  git checkout -- package-lock.json\n  npm ci\n  npm run build:apk'
    : `Hay cambios sin commitear:\n${dirty}\nCommitealos en Develop y pasalos a main, o descartalos con: git checkout -- <archivo>`);
}
git('fetch origin main');
if (git('rev-parse HEAD') !== git('rev-parse origin/main')) fail('Tu main no coincide con GitHub. Hacé git pull (o git push) primero.');

console.log(`✔ main al día. Build "${profile}" contra el Supabase de PRODUCCIÓN (variables de EAS, no tu .env).\n`);
const r = spawnSync('eas', ['build', '--platform', 'android', '--profile', profile], { stdio: 'inherit', shell: true });
process.exit(r.status ?? 1);
