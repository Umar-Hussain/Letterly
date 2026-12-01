// Light is the default. The app follows the phone's dark setting only when the person picks
// "Match device" on this device, so a phone that happens to be in dark mode doesn't turn the app dark.
const CHOSEN = 'letterly.theme.chosen';

export function themeChosen() {
  try { return localStorage.getItem(CHOSEN) === '1'; } catch { return false; }
}
export function markThemeChosen() {
  try { localStorage.setItem(CHOSEN, '1'); } catch { /* private mode: the default stays light */ }
}
/** What to actually show for a stored setting. */
export const resolveTheme = (t) => (!t || (t === 'system' && !themeChosen()) ? 'light' : t);
