// Builds y actualizaciones de producción con controles: solo desde main, sin cambios sin commitear
// y al día con GitHub. Siempre contra el Supabase de PRODUCCIÓN (variables de EAS, no tu .env).
//   npm run build:apk   → APK para instalar en el teléfono
//   npm run build:play  → AAB para Google Play
//   npm run build:ios   → build de iPhone para App Store / TestFlight
//   npm run submit:play → sube el último AAB a Google Play (prueba interna, como borrador)
//   npm run submit:ios  → sube el último build de iPhone a App Store Connect (TestFlight)
//   npm run update      → actualización sin reinstalar (solo cambios de pantallas y lógica, no nativos)
import { execSync, spawnSync } from 'node:child_process';

const mode = process.argv[2] ?? 'apk';
const git = (cmd) => execSync(`git ${cmd}`, { encoding: 'utf8' }).trim();
const fail = (msg) => { console.error(`\n✖ ${msg}\n`); process.exit(1); };

const branch = git('rev-parse --abbrev-ref HEAD');
if (branch !== 'main') fail(`Estás en "${branch}". Lo de producción sale solo de main:\n  git checkout main && git pull`);
const dirty = git('status --porcelain');
if (dirty) {
  const lockOnly = dirty.split('\n').every((l) => l.trim().endsWith('package-lock.json'));
  fail(lockOnly
    ? 'npm install modificó package-lock.json. Descartalo y usá npm ci (no toca el lock):\n  git checkout -- package-lock.json\n  npm ci'
    : `Hay cambios sin commitear:\n${dirty}\nCommitealos en Develop y pasalos a main, o descartalos con: git checkout -- <archivo>`);
}
git('fetch origin main');
if (git('rev-parse HEAD') !== git('rev-parse origin/main')) fail('Tu main no coincide con GitHub. Hacé git pull (o git push) primero.');

const env = { ...process.env, EXPO_PUBLIC_APP_ENV: 'production' };
let args;
if (mode === 'update') {
  const message = git('log -1 --pretty=%s');
  console.log(`✔ main al día. Publicando actualización: "${message}"\n`);
  args = ['update', '--channel', 'production', '--environment', 'production', '--platform', 'all', '--message', JSON.stringify(message)];
} else if (mode === 'submit-play' || mode === 'submit-ios') {
  const platform = mode === 'submit-ios' ? 'ios' : 'android';
  console.log(`✔ main al día. Subiendo el último build de ${platform} a la tienda.\n`);
  args = ['submit', '--platform', platform, '--profile', 'production', '--latest'];
} else if (mode === 'ios') {
  console.log('✔ main al día. Build de iPhone "production".\n');
  args = ['build', '--platform', 'ios', '--profile', 'production'];
} else {
  const profile = mode === 'play' ? 'production' : 'apk';
  console.log(`✔ main al día. Build "${profile}".\n`);
  args = ['build', '--platform', 'android', '--profile', profile];
}
const r = spawnSync('eas', args, { stdio: 'inherit', shell: true, env });
process.exit(r.status ?? 1);
