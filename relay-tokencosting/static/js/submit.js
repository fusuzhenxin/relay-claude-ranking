/* /submit 在线投稿表单。 */
(function () {
  'use strict';
  var form = document.querySelector('[data-submit-form]');
  if (!form) return;
  var kind = 'new';
  var btns = Array.prototype.slice.call(form.querySelectorAll('[data-kind]'));
  btns.forEach(function (b) {
    b.addEventListener('click', function () {
      kind = b.getAttribute('data-kind');
      btns.forEach(function (x) {
        var on = x === b;
        x.setAttribute('aria-pressed', on ? 'true' : 'false');
        x.className = 'rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ' + (on ? 'border-accent bg-accent text-white' : 'border-border bg-background text-foreground hover:border-accent/50 hover:text-accent-strong');
      });
    });
  });
  var msg = form.querySelector('[data-submit-msg]');
  msg.setAttribute('role', 'status');
  msg.setAttribute('aria-live', 'polite');
  msg.setAttribute('aria-atomic', 'true');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var btn = form.querySelector('button[type=submit]');
    form.setAttribute('aria-busy', 'true');
    msg.setAttribute('role', 'status');
    btn.disabled = true; msg.textContent = '提交中…'; msg.className = 'text-xs text-muted';
    var body = { kind: kind, domain: form.domain.value, name: form.name.value, models: form.models.value, contact: form.contact.value, message: form.message.value, website: form.website.value };
    fetch('/api/submit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) {
        if (!x.ok || x.j.error) { msg.setAttribute('role', 'alert'); msg.textContent = x.j.error || '提交失败'; msg.className = 'text-xs text-red-600'; return; }
        msg.setAttribute('role', 'status');
        msg.textContent = x.j.message || '已收到'; msg.className = 'text-xs text-accent-strong';
        form.reset();
      })
      .catch(function () { msg.setAttribute('role', 'alert'); msg.textContent = '网络异常，请稍后再试'; msg.className = 'text-xs text-red-600'; })
      .then(function () { btn.disabled = false; form.setAttribute('aria-busy', 'false'); });
  });
})();
