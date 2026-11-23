// Loading, error and not-found states shared by every screen.
import { esc } from '../../lib/util.js';
import { icon } from '../components.js';

export function loadingView(label = 'Getting your requests…') {
  return {
    title: 'Loading',
    loading: true,
    html: `<h1 id="page-title" class="sr-only" tabindex="-1">Loading</h1>
    <div class="loading" role="status" aria-live="polite">
      <span class="sr-only">${esc(label)}</span>
      <div class="sk sk-h1"></div><div class="sk sk-line"></div>
      <div class="sk sk-block"></div>
      ${[1, 2, 3].map(() => '<div class="sk-row"><div class="sk sk-date"></div><div class="sk-col"><div class="sk sk-line"></div><div class="sk sk-line short"></div></div></div>').join('')}
    </div>`,
  };
}

export function errorView(err) {
  const code = err?.code || '';
  const offline = code === 'unavailable' || /offline|network/i.test(err?.message || '');
  const denied = code === 'permission-denied';
  const text = offline
    ? 'You seem to be offline, and this device has no saved copy yet. Connect once and Letterly will keep a copy for next time.'
    : denied
      ? 'Your session no longer has access. Sign out and back in to refresh it.'
      : 'Something on our side didn’t respond. Your requests are safe, so let’s try again.';
  const heading = offline ? 'Can’t reach Letterly' : 'We couldn’t load your requests';
  return {
    title: heading,
    html: `<section class="state-card" role="alert">
      ${icon(offline ? 'offline' : 'declined', 'state-ico')}
      <h1 id="page-title" tabindex="-1">${heading}</h1>
      <p>${text}</p>
      <div class="row-actions"><button type="button" class="btn btn-primary" data-action="retry">Try again</button>
      ${denied ? '<button type="button" class="btn btn-secondary" data-action="signout">Sign out</button>' : ''}</div>
    </section>`,
  };
}

export function notFound(message) {
  return {
    title: 'Nothing here',
    html: `<section class="state-card">
      <h1 id="page-title" tabindex="-1">Nothing here</h1>
      <p>${esc(message || 'This page doesn’t exist.')}</p>
      <a class="btn btn-primary" href="#/">Back to My requests</a></section>`,
  };
}

/** Shown only if the app was built without Firebase keys (a build mistake, never seen by students). */
export function notConfiguredView() {
  return {
    title: 'Letterly',
    shell: 'bare',
    html: `<main id="main" class="bare" tabindex="-1"><section class="state-card" role="alert">
      <h1 id="page-title" tabindex="-1">Letterly can’t start</h1>
      <p>This copy of the app is missing its connection settings. Please install the latest version.</p></section></main>`,
  };
}
