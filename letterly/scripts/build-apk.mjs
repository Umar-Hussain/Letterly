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
