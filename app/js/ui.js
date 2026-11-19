/* Letterly - small UI building blocks: toasts, confirm dialog, chips, form fields, error summary. */
(function (g) {
  const LL = (g.LL = g.LL || {});
  const U = LL.util;
  const esc = U.esc;
  const UI = (LL.ui = {});

  /* ---------- Toast (announced to screen readers through role="status") ---------- */
  let toastTimer = null;
  UI.toast = function (message, opts) {
    opts = opts || {};
    const box = document.getElementById('toasts');
    if (!box) return;
    box.innerHTML = '';
    const el = document.createElement('div');
    el.className = 'toast' + (opts.kind ? ' toast-' + opts.kind : '');
    const text = document.createElement('span');
    text.className = 'toast-text';
    text.textContent = message;
    el.appendChild(text);
    if (opts.action) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn-small btn-toast';
      b.textContent = opts.action.label;
      b.addEventListener('click', function () { box.innerHTML = ''; opts.action.run(); });
      el.appendChild(b);
    }
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'btn btn-small btn-toast btn-icon';
    x.setAttribute('aria-label', 'Dismiss message');
    x.textContent = '×';
    x.addEventListener('click', function () { box.innerHTML = ''; });
    el.appendChild(x);
    box.appendChild(el);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { box.innerHTML = ''; }, opts.action ? 10000 : 6000);
  };

  /** Toast with an Undo button. undo is the function returned by the store. */
  UI.undoToast = function (message, undo) {
    UI.toast(message, { action: { label: 'Undo', run: function () { undo(); UI.toast('Undone.'); } } });
  };

  /* ---------- Confirm dialog (native <dialog>: focus is trapped, Escape cancels) ---------- */
  UI.confirm = function (o) {
    return new Promise(function (resolve) {
      const dlg = document.createElement('dialog');
      dlg.className = 'dialog';
      dlg.setAttribute('aria-labelledby', 'dlg-title');
      dlg.innerHTML =
        '<form method="dialog">' +
        '<h2 id="dlg-title">' + esc(o.title) + '</h2>' +
        '<p>' + esc(o.message) + '</p>' +
        '<div class="btn-row">' +
        '<button type="submit" value="cancel" class="btn btn-secondary" autofocus>' + esc(o.cancelLabel || 'Keep it') + '</button>' +
        '<button type="submit" value="ok" class="btn ' + (o.danger ? 'btn-danger' : 'btn-primary') + '">' + esc(o.confirmLabel || 'Continue') + '</button>' +
        '</div></form>';
      document.body.appendChild(dlg);
