// Sign in, create account, reset password.
import { esc } from '../../lib/util.js';
import { field, icon } from '../components.js';

function shell(inner, title) {
  return {
    title,
    shell: 'auth',
    html: `
    <div class="auth">
      <aside class="auth-side" aria-hidden="true">
        <div class="auth-side-inner">
          <div class="envelope"><div class="envelope-flap"></div><div class="envelope-stamp">${icon('done')}</div></div>
          <p class="auth-pitch">Every letter, every deadline, and a clear answer to “should I follow up?”</p>
        </div>
      </aside>
      <main id="main" class="auth-main" tabindex="-1">
        <div class="auth-card">
          <p class="wordmark"><span class="wordmark-dot" aria-hidden="true"></span>Letterly</p>
          ${inner}
        </div>
      </main>
    </div>`,
  };
}

const googleButton = (label) =>
  `<button type="button" class="btn btn-google" data-action="google">${icon('google')}<span>${esc(label)}</span></button>`;

const passwordToggle = (id) =>
  `<button type="button" class="pw-toggle" data-action="toggle-password" data-target="${id}" aria-pressed="false" aria-label="Show password">Show</button>`;

export function signInView(params, notice) {
  return shell(`
    <h1 id="page-title" tabindex="-1">Welcome back</h1>
    <p class="auth-sub">Sign in to see who to follow up with today.</p>
    ${notice ? `<div class="form-note" role="status"><p>${esc(notice)}</p></div>` : ''}
    <form data-form="signin" novalidate>
      ${field({ id: 'email', label: 'Email', type: 'email', autocomplete: 'email', inputmode: 'email', value: params.email || '', spellcheck: false })}
      ${field({ id: 'password', label: 'Password', type: 'password', autocomplete: 'current-password', trailing: passwordToggle('password') })}
      <p class="auth-forgot"><a href="#/reset">Forgot your password?</a></p>
      <button type="submit" class="btn btn-primary btn-block">Sign in</button>
    </form>
    <div class="or" role="separator"><span>or</span></div>
    ${googleButton('Continue with Google')}
    <p class="auth-switch">New here? <a href="#/signup">Create an account</a></p>`, 'Welcome back');
}

export function signUpView() {
  return shell(`
    <h1 id="page-title" tabindex="-1">Create your account</h1>
    <p class="auth-sub">It takes a minute. Your requests stay private to you.</p>
    <form data-form="signup" novalidate>
      ${field({ id: 'name', label: 'Your name', autocomplete: 'name', hint: 'We use it to sign your email drafts.' })}
      ${field({ id: 'email', label: 'Email', type: 'email', autocomplete: 'email', inputmode: 'email', spellcheck: false })}
      ${field({ id: 'password', label: 'Password', type: 'password', autocomplete: 'new-password', hint: 'At least 8 characters.', trailing: passwordToggle('password') })}
      <button type="submit" class="btn btn-primary btn-block">Create my account</button>
    </form>
    <div class="or" role="separator"><span>or</span></div>
    ${googleButton('Continue with Google')}
    <p class="auth-switch">Already have an account? <a href="#/signin">Sign in</a></p>`, 'Create your account');
}

export function resetView(params) {
  if (params.sent) {
    return shell(`
      <h1 id="page-title" tabindex="-1">Check your inbox</h1>
      <p class="auth-sub">If <strong>${esc(params.sent)}</strong> has an account, a reset link is on its way. It can take a minute, and it sometimes lands in spam.</p>
      <a class="btn btn-primary btn-block" href="#/signin?email=${encodeURIComponent(params.sent)}">Back to sign in</a>
      <p class="auth-switch">Nothing arrived? <a href="#/reset?email=${encodeURIComponent(params.sent)}">Send it again</a></p>`, 'Check your inbox');
  }
  return shell(`
    <h1 id="page-title" tabindex="-1">Reset your password</h1>
    <p class="auth-sub">Enter the email you signed up with and we’ll send you a link to choose a new password.</p>
    <form data-form="reset" novalidate>
      ${field({ id: 'email', label: 'Email', type: 'email', autocomplete: 'email', inputmode: 'email', value: params.email || '', spellcheck: false })}
      <button type="submit" class="btn btn-primary btn-block">Send reset link</button>
    </form>
    <p class="auth-switch"><a href="#/signin">Back to sign in</a></p>`, 'Reset your password');
}
