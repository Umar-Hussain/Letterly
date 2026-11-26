// Builds the debug APK: vite build -> cap sync android -> gradlew assembleDebug, with JDK 21.
//   npm run android:apk            (add -- --skip-web to reuse the current dist/ and skip vite + cap sync)
// Capacitor 8 compiles with Java 21. A global ~/.gradle/gradle.properties that pins
// org.gradle.java.home to an older JDK would win over JAVA_HOME, so we also pass
// -Dorg.gradle.java.home on the command line, which takes precedence over gradle.properties.
// JDK search order: $LETTERLY_JDK, $JAVA21_HOME, $JAVA_HOME (if it is 21+), then common install folders.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const android = join(root, 'android');
const win = process.platform === 'win32';
const skipWeb = process.argv.includes('--skip-web');

function majorOf(home) {
  try {
    const m = readFileSync(join(home, 'release'), 'utf8').match(/JAVA_VERSION="(\d+)/);
    return m ? Number(m[1]) : 0;
  } catch { return 0; }
}
const javaBin = (home) => join(home, 'bin', win ? 'java.exe' : 'java');
const ok = (home) => home && existsSync(javaBin(home)) && majorOf(home) >= 21;

function candidates() {
  const list = [process.env.LETTERLY_JDK, process.env.JAVA21_HOME, process.env.JAVA_HOME];
  const parents = win
    ? ['C:\\Program Files\\Microsoft', 'C:\\Program Files\\Eclipse Adoptium', 'C:\\Program Files\\Java',
       'C:\\Program Files\\Zulu', 'C:\\Program Files\\Amazon Corretto']
    : ['/usr/lib/jvm', '/Library/Java/JavaVirtualMachines'];
  for (const p of parents) {
    try {
      for (const d of readdirSync(p).filter((n) => /21/.test(n)).sort().reverse()) {
        list.push(join(p, d), join(p, d, 'Contents', 'Home'));
      }
    } catch { /* folder not there */ }
  }
  // Android Studio's bundled runtime is JDK 21 in current versions.
  list.push(win ? 'C:\\Program Files\\Android\\Android Studio\\jbr' : '/Applications/Android Studio.app/Contents/jbr/Contents/Home');
  return list.filter(Boolean);
}

// A trailing slash would escape the closing quote when the command line is built on Windows.
const jdk = candidates().find(ok)?.replace(/[\\/]+$/, '');
if (!jdk) {
  console.error('No JDK 21 found. Install one (for example Microsoft Build of OpenJDK 21) or set LETTERLY_JDK to its folder.');
  process.exit(1);
}
console.log(`Using JDK ${majorOf(jdk)} at ${jdk}`);

if (!existsSync(join(android, 'app', 'google-services.json'))) {
  console.warn('Warning: android/app/google-services.json is missing. The APK builds, but Google sign-in will not work (see SETUP.md step 4).');
}

const env = { ...process.env, JAVA_HOME: jdk };
function run(cmd, args, cwd) {
  console.log(`\n> ${cmd} ${args.join(' ')}`);
  // .bat/.cmd files need a shell on Windows; quote anything with spaces.
  const q = (s) => (/\s/.test(s) ? `"${s}"` : s);
  const r = spawnSync(win ? [cmd, ...args].map(q).join(' ') : cmd, win ? [] : args, { cwd, env, stdio: 'inherit', shell: win });
  if (r.status !== 0) { console.error(`\nFailed: ${cmd} (exit ${r.status ?? r.error?.message})`); process.exit(r.status || 1); }
}

if (!skipWeb) {
  run('npx', ['vite', 'build'], root);
  run('npx', ['cap', 'sync', 'android'], root);
}
run(win ? '.\\gradlew.bat' : './gradlew', [`-Dorg.gradle.java.home=${jdk}`, 'assembleDebug'], android);
console.log(`\nAPK: ${join(android, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk')}`);
