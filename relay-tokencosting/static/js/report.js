/* /r 分享报告页：从 URL hash 解码报告数据并渲染。 */
(function () {
  'use strict';
  var box = document.querySelector('[data-report]');
  if (!box) return;
  box.setAttribute('role', 'region');
  box.setAttribute('aria-label', '模型检测报告');
  box.setAttribute('aria-live', 'polite');
  box.setAttribute('aria-busy', 'true');
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var VERDICT = { pass: '通过检测', suspect: '存在存疑', fail: '未通过', unknown: '结果不明确' };
  var CLS = { pass: 'border-accent/40 bg-accent-soft text-accent-strong', suspect: 'border-amber-400/40 bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-400', fail: 'border-red-400/40 bg-red-50 text-red-700 dark:bg-red-400/10 dark:text-red-400', unknown: 'border-border bg-surface-secondary text-muted' };
  var MARK = { pass: '✓', suspect: '!', fail: '✕', unknown: '–' };
  var STATUS = { pass: '未见异常', suspect: '存疑', fail: '未通过', unknown: '信息不足' };
  var MARK_CLS = { pass: 'text-accent-strong', suspect: 'text-amber-600 dark:text-amber-400', fail: 'text-red-600 dark:text-red-400', unknown: 'text-muted/60' };
  function parse(hash) {
    var t = hash.replace(/^#/, '').trim();
    if (!t) return null;
    try {
      var e = t.replace(/-/g, '+').replace(/_/g, '/');
      var r = e + '='.repeat((4 - (e.length % 4)) % 4);
      var bytes = Uint8Array.from(atob(r), function (c) { return c.charCodeAt(0); });
      var n = JSON.parse(new TextDecoder().decode(bytes));
      if (!n || typeof n !== 'object' || !Array.isArray(n.c) || n.c.length > 64) return null;
      if (typeof n.d !== 'string' || typeof n.m !== 'string' || typeof n.t !== 'string') return null;
      if (!n.c.every(function (c) { return Array.isArray(c) && c.length >= 4 && typeof c[1] === 'string' && typeof c[2] === 'string' && typeof c[3] === 'string'; })) return null;
      return n;
    } catch (err) { return null; }
  }
  var d = parse(window.location.hash);
  if (!d) {
    box.innerHTML = '<div class="rounded-2xl border border-border bg-surface p-8 text-center"><p class="text-sm text-muted">没有读取到有效的报告数据。分享链接可能不完整或已被截断。</p><a href="/verify" class="mt-4 inline-block rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-strong">自己测一次 →</a></div>';
    box.setAttribute('aria-busy', 'false');
    return;
  }
  var rows = [['被检方', d.d], ['检测方', window.location.hostname], ['检测模型', d.m], ['检测时间', d.t]];
  box.innerHTML = '<div><div class="rounded-2xl border border-border bg-surface p-6 shadow-card"><h2 class="text-center font-display text-lg font-bold text-foreground">检测详情</h2><dl class="mx-auto mt-5 max-w-sm space-y-1.5 text-sm">' +
    rows.map(function (r) { return '<div class="flex gap-3"><dt class="w-20 shrink-0 text-muted">' + r[0] + '</dt><dd class="break-all font-medium text-foreground">' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>' +
    '<div class="mt-6 flex justify-center"><span class="rounded-xl border-2 px-6 py-2.5 font-display text-base font-bold ' + (CLS[d.r] || CLS.unknown) + '">' + (VERDICT[d.r] || VERDICT.unknown) + '</span></div>' +
    (d.s ? '<p class="mx-auto mt-4 max-w-xl text-center text-xs leading-relaxed text-muted">' + esc(d.s) + '</p>' : '') +
    '<div class="mt-6 overflow-x-auto"><table class="w-full min-w-[420px] text-left text-xs"><thead><tr class="border-b border-border text-muted"><th class="py-2 pr-3 font-medium">检测项</th><th class="py-2 pr-3 font-medium">结果</th><th class="py-2 font-medium">说明</th></tr></thead><tbody>' +
    d.c.map(function (c) { var status = STATUS[c[2]] || STATUS.unknown; return '<tr class="border-b border-border/60 last:border-0"><td class="py-2 pr-3 font-medium text-foreground">' + esc(c[1]) + '</td><td class="py-2 pr-3 ' + (MARK_CLS[c[2]] || '') + '">' + (MARK[c[2]] || '–') + ' ' + status + '</td><td class="py-2 leading-relaxed text-muted">' + esc(c[3]) + '</td></tr>'; }).join('') +
    '</tbody></table></div></div>' +
    '<p class="mt-4 text-xs leading-relaxed text-muted/80">本报告由分享链接自带的数据渲染，' + esc(window.location.hostname) + ' 不存储任何检测结果。单次检测存在噪声： 「存疑」「未通过」只代表那一次调用的指标不理想，不等于该站点一定有问题；「通过检测」也只说明当次调用正常。 建议换时段多测几次看趋势。</p>' +
    '<div class="mt-6 flex flex-wrap gap-3"><a href="/verify" class="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-strong">用我自己的 Key 测一次 →</a><a href="/verify/methodology" class="rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-accent/40 hover:text-accent-strong">我们怎么判真假</a></div></div>';
  box.setAttribute('aria-busy', 'false');
})();


