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
      dlg.addEventListener('close', function () {
        const ok = dlg.returnValue === 'ok';
        dlg.remove();
        resolve(ok);
      });
      if (dlg.showModal) dlg.showModal(); else { dlg.setAttribute('open', ''); }
    });
  };

  /* ---------- Chips: always symbol + words, never colour alone ---------- */
  UI.statusChip = function (status) {
    const s = LL.engine.STATUS[status];
    return '<span class="chip chip-status chip-' + status + '"><span aria-hidden="true">' + s.symbol + '</span> <span class="sr-only">Status: </span>' + esc(s.label) + '</span>';
  };
  UI.riskChip = function (level) {
    return '<span class="chip chip-risk chip-' + level.key + '"><span aria-hidden="true">' + level.symbol + '</span> <span class="sr-only">Risk: </span>' + esc(level.label) + (level.key === 'done' ? '' : ' risk') + '</span>';
  };

  /* ---------- Form fields ---------- */
  /** Text-like input with label above, optional hint, and an empty error slot. */
  UI.field = function (o) {
    const id = o.id;
    const hintId = o.hint ? id + '-hint' : '';
    return '<div class="field" data-field="' + id + '">' +
      '<label for="' + id + '">' + esc(o.label) + (o.required ? ' <span class="req">(required)</span>' : ' <span class="opt">(optional)</span>') + '</label>' +
      (o.hint ? '<p class="hint" id="' + hintId + '">' + esc(o.hint) + '</p>' : '') +
      (o.multiline
        ? '<textarea id="' + id + '" name="' + id + '" rows="3"' + (hintId ? ' aria-describedby="' + hintId + '"' : '') + '>' + esc(o.value || '') + '</textarea>'
        : '<input id="' + id + '" name="' + id + '" type="' + (o.type || 'text') + '" value="' + esc(o.value || '') + '"' +
          (o.inputmode ? ' inputmode="' + o.inputmode + '"' : '') + (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : '') +
          (o.autocomplete ? ' autocomplete="' + o.autocomplete + '"' : ' autocomplete="off"') +
          (o.required ? ' aria-required="true"' : '') + (hintId ? ' aria-describedby="' + hintId + '"' : '') + '>') +
      '<p class="error" id="' + id + '-error" hidden></p></div>';
  };

  UI.select = function (o) {
    const hintId = o.hint ? o.id + '-hint' : '';
    const opts = o.options.map(function (op) {
      return '<option value="' + esc(op.value) + '"' + (String(op.value) === String(o.value) ? ' selected' : '') + '>' + esc(op.label) + '</option>';
    }).join('');
    return '<div class="field" data-field="' + o.id + '">' +
      '<label for="' + o.id + '">' + esc(o.label) + (o.required ? ' <span class="req">(required)</span>' : '') + '</label>' +
      (o.hint ? '<p class="hint" id="' + hintId + '">' + esc(o.hint) + '</p>' : '') +
      '<select id="' + o.id + '" name="' + o.id + '"' + (o.required ? ' aria-required="true"' : '') + (hintId ? ' aria-describedby="' + hintId + '"' : '') + '>' + opts + '</select>' +
      '<p class="error" id="' + o.id + '-error" hidden></p></div>';
  };

  /** Clear old errors, then show an error summary plus a message under each bad field. Focus goes to the summary. */
  UI.showErrors = function (form, errors) {
    UI.clearErrors(form);
    const keys = Object.keys(errors);
    if (!keys.length) return;
    const items = [];
    keys.forEach(function (k) {
      const input = form.querySelector('#' + k);
      const slot = form.querySelector('#' + k + '-error');
      if (slot) { slot.textContent = errors[k]; slot.hidden = false; }
      if (input) {
        input.setAttribute('aria-invalid', 'true');
        const d = (input.getAttribute('aria-describedby') || '').split(' ').filter(Boolean);
        if (!d.includes(k + '-error')) d.push(k + '-error');
        input.setAttribute('aria-describedby', d.join(' '));
      }
      items.push('<li><a href="#" data-focus-field="' + k + '">' + esc(errors[k]) + '</a></li>');
    });
    const sum = document.createElement('div');
    sum.className = 'error-summary';
    sum.setAttribute('role', 'alert');
    sum.tabIndex = -1;
    sum.innerHTML = '<h2>' + (keys.length === 1 ? 'There is 1 problem to fix' : 'There are ' + keys.length + ' problems to fix') + '</h2><ul>' + items.join('') + '</ul>';
    form.insertBefore(sum, form.firstChild);
    sum.focus();
    sum.scrollIntoView({ block: 'nearest' });
  };

  UI.clearErrors = function (form) {
    const old = form.querySelector('.error-summary');
    if (old) old.remove();
    form.querySelectorAll('.error').forEach(function (e) { e.hidden = true; e.textContent = ''; });
    form.querySelectorAll('[aria-invalid]').forEach(function (i) {
      i.removeAttribute('aria-invalid');
      const d = (i.getAttribute('aria-describedby') || '').split(' ').filter(function (x) { return x && !/-error$/.test(x); });
      if (d.length) i.setAttribute('aria-describedby', d.join(' ')); else i.removeAttribute('aria-describedby');
    });
  };

  /** Read all named fields of a form into a plain object. */
  UI.readForm = function (form) {
    const out = {};
    new FormData(form).forEach(function (v, k) { out[k] = typeof v === 'string' ? v : ''; });
    return out;
  };

  /* ---------- Download / copy helpers ---------- */
  UI.download = function (filename, text, mime) {
    const blob = new Blob([text], { type: mime || 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  };

  UI.copyText = function (text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  };
  function legacyCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.left = '-9999px';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }
})(window);
