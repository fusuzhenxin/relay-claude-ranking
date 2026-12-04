/* /verify 检测工具前端：表单、进度、结果报告、分享链接、实测通过率。 */
(function () {
  'use strict';
  var app = document.querySelector('[data-verify-app]');
  if (!app) return;
  var site = app.getAttribute('data-site') || 'tokencosting';
  var host = window.location.origin;
  var $ = function (s, r) { return (r || app).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  var CHECKS = [
    ['connectivity', '连通性'], ['model_echo', '模型名回显'], ['usage', '计费元数据'], ['schema', '响应结构'], ['identity', '模型自述身份'],
    ['math', '精确计算(动态题)'], ['context', '上下文完整性'], ['token_sanity', 'Token 计数合理性'], ['cutoff', '知识 cutoff 自述'], ['instruction', '指令遵循精度'], ['cache', '缓存命中行为']
  ];
  var ST = {
    pass: { label: '未见异常', cls: 'border-accent/40 bg-accent-soft text-accent-strong', dot: 'bg-accent' },
    suspect: { label: '存疑', cls: 'border-amber-400/40 bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-400', dot: 'bg-amber-500' },
    fail: { label: '未通过', cls: 'border-red-400/40 bg-red-50 text-red-700 dark:bg-red-400/10 dark:text-red-400', dot: 'bg-red-500' },
    unknown: { label: '信息不足', cls: 'border-border bg-surface-secondary text-muted', dot: 'bg-muted' }
  };
  var VERDICT = { pass: '通过检测', suspect: '存在存疑', fail: '未通过', unknown: '结果不明确' };
  var MARK = { pass: '✓', suspect: '!', fail: '✕', unknown: '–' };
  var MARK_CLS = { pass: 'text-accent-strong', suspect: 'text-amber-600 dark:text-amber-400', fail: 'text-red-600 dark:text-red-400', unknown: 'text-muted/60' };

  try { var q = new URLSearchParams(window.location.search).get('url'); if (q) { var bu = app.querySelector('input[name=baseUrl]'); if (bu && !bu.value) bu.value = q; } } catch (e) {}
  var form = $('[data-verify-form]'), errBox = $('[data-verify-error]'), progress = $('[data-verify-progress]'), resultBox = $('[data-verify-result]'), submitBtn = $('[data-submit]');
  errBox.setAttribute('role', 'alert');
  errBox.setAttribute('aria-live', 'assertive');
  resultBox.setAttribute('role', 'region');
  resultBox.setAttribute('aria-label', '检测结果');
  resultBox.setAttribute('aria-live', 'polite');
  resultBox.setAttribute('tabindex', '-1');
  var model = null;
  var modelBtns = Array.prototype.slice.call(app.querySelectorAll('[data-model]'));
  modelBtns.forEach(function (b) {
    if (b.getAttribute('aria-pressed') === 'true') model = b.getAttribute('data-model');
    b.addEventListener('click', function () {
      model = b.getAttribute('data-model');
      modelBtns.forEach(function (x) {
        var on = x === b;
        x.setAttribute('aria-pressed', on ? 'true' : 'false');
        x.className = 'rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ' + (on ? 'border-accent bg-accent text-white' : 'border-border bg-background text-foreground hover:border-accent/50 hover:text-accent-strong');
      });
    });
  });

  var timer = null, step = -1, toastTimer = null;
  function renderProgress() {
    var pct = Math.round(((Math.max(step, 0) + 1) / CHECKS.length) * 92);
    progress.innerHTML = '<div role="progressbar" aria-label="检测进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '" class="h-1.5 w-full overflow-hidden rounded-full bg-surface-secondary"><div class="h-full rounded-full bg-accent transition-all duration-500 ease-out" style="width:' + pct + '%"></div></div>' +
      '<div class="mt-4 overflow-hidden rounded-2xl border border-border bg-surface">' + CHECKS.map(function (c, i) {
        var active = i <= step;
        return '<div class="flex items-center gap-3 p-4 ' + (i > 0 ? 'border-t border-border' : '') + '">' +
          (active ? '<span class="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-accent/25 border-t-accent"></span>' : '<span class="shrink-0 text-sm text-muted/50">○</span>') +
          '<p class="text-sm font-medium text-foreground">' + c[1] + '</p><span class="ml-auto text-xs text-muted">' + (active ? '检测中…' : '待检测') + '</span></div>';
      }).join('') + '</div>';
  }

  var result = null, meta = null;
  function pad(n) { return String(n).padStart(2, '0'); }
  function hostOf(u) { try { return new URL(/^[a-z]+:\/\//i.test(u) ? u : 'https://' + u).hostname || u; } catch (e) { return u; } }

  function shareURL() {
    if (!result || !meta) return '';
    var payload = JSON.stringify({ v: 1, d: meta.domain, m: meta.model, t: meta.time, r: result.verdict, s: result.summary, c: result.checks.map(function (c) { return [c.key, c.label, c.status, c.detail]; }) });
    var b64 = btoa(String.fromCharCode.apply(null, new TextEncoder().encode(payload))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return host + '/r#' + b64;
  }
  function toast(msg) {
    var el = $('[data-toast]');
    if (!el) return;
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.setAttribute('aria-atomic', 'true');
    el.textContent = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.textContent = ''; }, 2200);
  }
  function copyText(t, ok, fail) { navigator.clipboard.writeText(t).then(function () { toast(ok); }, function () { toast(fail); }); }

  function renderResult() {
    var r = result, m = meta, v = ST[r.verdict] || ST.unknown;
    var h = '<details class="mt-4 rounded-xl border border-border bg-surface px-4 py-3"><summary class="cursor-pointer text-xs font-medium text-muted transition-colors hover:text-accent-strong">展开过程明细</summary><ul class="mt-3 space-y-1.5">' +
      r.checks.map(function (c) { return '<li class="flex gap-2 text-xs"><span class="' + MARK_CLS[c.status] + '">' + MARK[c.status] + '</span><span class="text-muted">' + esc(c.label) + '</span></li>'; }).join('') + '</ul></details>';
    h += '<section class="mt-6"><div class="rounded-2xl border p-5 ' + v.cls + '"><div class="flex flex-wrap items-center gap-2"><span class="h-2.5 w-2.5 rounded-full ' + v.dot + '"></span><span class="font-display text-lg font-bold">检测结论：' + v.label + '</span><span class="ml-auto text-xs opacity-70">耗时 ' + (r.elapsedMs / 1e3).toFixed(1) + 's</span></div><p class="mt-2 text-sm leading-relaxed">' + esc(r.summary) + '</p></div>';
    h += '<div class="mt-4 rounded-2xl border border-border bg-surface p-6 shadow-card"><h3 class="font-display text-base font-bold text-foreground">模型检测报告</h3><div class="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">' +
      '<p><span class="text-muted">被检方</span><span class="ml-2 break-all font-medium text-foreground">' + esc(m.domain) + '</span></p>' +
      '<p><span class="text-muted">检测方</span><span class="ml-2 font-medium text-foreground">' + esc(window.location.hostname) + '</span></p>' +
      '<p><span class="text-muted">检测模型</span><span class="ml-2 break-all font-medium text-foreground">' + esc(m.model) + '</span></p>' +
      '<p><span class="text-muted">检测时间</span><span class="ml-2 font-medium text-foreground">' + esc(m.time) + '</span></p></div>' +
      '<div class="mt-5 flex justify-center"><div class="flex h-24 w-24 -rotate-6 flex-col items-center justify-center rounded-full border-[3px] text-center ' + v.cls + '"><span class="text-2xl font-bold leading-none">' + MARK[r.verdict] + '</span><span class="mt-1.5 text-[11px] font-bold leading-tight">' + VERDICT[r.verdict] + '</span></div></div>' +
      '<div class="mt-5 overflow-x-auto rounded-xl border border-border"><table class="w-full min-w-[440px] text-left text-sm"><thead class="bg-surface-secondary text-xs text-muted"><tr><th class="p-2.5 font-medium">检测项</th><th class="p-2.5 font-medium">结果</th><th class="p-2.5 font-medium">说明</th></tr></thead><tbody>' +
      r.checks.map(function (c) {
        var s = ST[c.status] || ST.unknown;
        return '<tr class="border-t border-border align-top"><td class="p-2.5 font-medium text-foreground">' + esc(c.label) + '</td><td class="p-2.5 font-bold ' + MARK_CLS[c.status] + '">' + MARK[c.status] + ' ' + s.label + '</td><td class="p-2.5 text-xs leading-relaxed text-muted">' + esc(c.detail) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="mt-5 flex flex-wrap items-center gap-3"><button type="button" data-share class="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white shadow-card transition-colors hover:bg-accent-strong">分享</button><button type="button" data-copy-link class="rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-accent/50 hover:text-accent-strong">复制报告地址</button><button type="button" data-copy-text class="rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-accent/50 hover:text-accent-strong">复制文字版</button><span data-toast role="status" aria-live="polite" aria-atomic="true" class="text-xs text-accent-strong"></span></div>' +
      '<p class="mt-2 text-[11px] leading-relaxed text-muted/70">报告数据编码在链接里，我们的服务器不存储任何检测结果；链接失效后报告即不可再打开。</p></div>' +
      '<p class="mt-3 text-xs leading-relaxed text-muted/80">单次检测存在噪声：「存疑」「未通过」只代表这一次调用的指标不理想，不等于该站点一定有问题； 「未见异常」也只说明本次调用正常。建议换时段多测几次看趋势，并在大额充值前谨慎判断。</p></section>';
    resultBox.innerHTML = h;
    $('[data-copy-link]').addEventListener('click', function () { copyText(shareURL(), '报告地址已复制', '复制失败，请手动复制地址栏链接'); });
    $('[data-share]').addEventListener('click', function () {
      var url = shareURL();
      if (navigator.share) { navigator.share({ title: m.domain + ' 的模型检测报告', text: m.model + ' 检测结论：' + VERDICT[r.verdict], url: url }).catch(function () {}); return; }
      copyText(url, '报告地址已复制', '复制失败，请手动复制地址栏链接');
    });
    $('[data-copy-text]').addEventListener('click', function () {
      var lines = ['模型检测报告 - ' + site, '被检方：' + m.domain, '检测方：' + window.location.hostname, '检测模型：' + m.model, '检测时间：' + m.time, '检测结论：' + VERDICT[r.verdict], '', '检测项：']
        .concat(r.checks.map(function (c) { return '- ' + c.label + '：' + (ST[c.status] || ST.unknown).label + '（' + c.detail + '）'; }))
        .concat(['', '单次检测存在噪声，「存疑」「未通过」不等于该站点一定有问题，建议换时段多测几次看趋势。', host + '/verify']);
      copyText(lines.join('\n'), '已复制到剪贴板', '复制失败，请手动选择文本复制');
    });
    resultBox.focus();
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var baseUrl = form.baseUrl.value.trim(), apiKey = form.apiKey.value.trim();
    errBox.hidden = true; errBox.textContent = '';
    resultBox.innerHTML = '';
    result = meta = null;
    form.setAttribute('aria-busy', 'true');
    submitBtn.disabled = true; submitBtn.textContent = '检测中…（约 10–45 秒）';
    step = 0; progress.hidden = false; renderProgress();
    clearInterval(timer);
    timer = setInterval(function () { step = Math.min(step + 1, CHECKS.length - 1); renderProgress(); }, 600);
    fetch('/api/verify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ baseUrl: baseUrl, apiKey: apiKey, model: model }) })
      .then(function (res) { return res.json().then(function (j) { return { ok: res.ok, j: j }; }); })
      .then(function (x) {
        if (!x.ok || x.j.error) { errBox.textContent = x.j.error || '检测失败，请稍后重试'; errBox.hidden = false; return; }
        var d = new Date();
        result = x.j;
        meta = { domain: hostOf(baseUrl), model: model, time: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) };
        renderResult();
      })
      .catch(function () { errBox.textContent = '网络异常，检测未能完成'; errBox.hidden = false; })
      .then(function () {
        clearInterval(timer); timer = null;
        progress.hidden = true; progress.innerHTML = '';
        submitBtn.disabled = false; submitBtn.textContent = '开始检测 →';
        form.setAttribute('aria-busy', 'false');
      });
  });

  /* 实测通过率 */
  var statsBox = document.querySelector('[data-verify-stats]');
  var LABELS = { 'claude-opus-5': 'Claude Opus 5', 'claude-sonnet-5': 'Claude Sonnet 5', 'claude-opus-4-8': 'Claude Opus 4.8', 'claude-sonnet-4-6': 'Claude Sonnet 4.6', 'gpt-5.5': 'GPT-5.5', 'gpt-5.6-sol': 'GPT-5.6 Sol', 'gemini-3.1-pro-preview': 'Gemini 3.1 Pro', 'grok-4.5': 'Grok 4.5' };
  if (statsBox) {
    fetch('/api/stats').then(function (r) { return r.ok ? r.json() : Promise.reject(); }).then(function (d) {
      var rows = (d.models || []).filter(function (m) { return LABELS[m.model] && m.total > 0; }).sort(function (a, b) { return b.total - a.total; });
      var total = d.total || 0;
      if (!rows.length || total < 1000) return; // 样本不足时保留演示数据
      var pct = function (a, b) { return b <= 0 ? 0 : Math.round(a / b * 100); };
      var small = rows.some(function (m) { return m.total < 20; });
      statsBox.innerHTML = '<div class="mb-4 flex flex-wrap items-baseline justify-between gap-2"><h2 class="font-display text-lg font-bold text-foreground">网友实测通过率<span class="ml-2 text-xs font-normal text-muted">实时累计 · 本站独家</span></h2><span class="text-xs text-muted">基于 <span class="font-semibold text-accent-strong">' + total.toLocaleString() + '</span> 次真实检测</span></div><div class="space-y-3">' +
        rows.map(function (m) {
          var p = pct(m.pass, m.total), s = pct(m.suspect, m.total), f = Math.max(0, 100 - p - s), ok = m.total >= 20;
          return '<div class="rounded-xl border border-border bg-surface p-4"><div class="mb-2 flex items-baseline justify-between gap-3"><span class="text-sm font-semibold text-foreground">' + LABELS[m.model] + '</span>' +
            (ok ? '<span class="text-sm"><span class="font-bold text-accent-strong">' + p + '%</span><span class="ml-1 text-xs text-muted">通过</span><span class="ml-2 text-xs text-muted/70">n=' + m.total.toLocaleString() + '</span></span>' : '<span class="text-xs text-muted/70">样本积累中（n=' + m.total + '）</span>') + '</div>' +
            (ok ? '<div class="flex h-4 w-full overflow-hidden rounded-full bg-surface-secondary text-[10px] font-medium leading-4 text-white">' +
              (p > 0 ? '<div class="flex items-center justify-center bg-accent" style="width:' + p + '%" title="通过 ' + p + '%">' + (p >= 12 ? p + '%' : '') + '</div>' : '') +
              (s > 0 ? '<div class="flex items-center justify-center bg-amber-500" style="width:' + s + '%" title="存疑 ' + s + '%">' + (s >= 12 ? s + '%' : '') + '</div>' : '') +
              (f > 0 ? '<div class="flex items-center justify-center bg-red-500" style="width:' + f + '%" title="未通过 ' + f + '%">' + (f >= 12 ? f + '%' : '') + '</div>' : '') + '</div>' : '') + '</div>';
        }).join('') +
        '<div class="flex flex-wrap items-center gap-4 pt-1 text-xs text-muted"><span class="flex items-center gap-1.5"><span class="inline-block h-2.5 w-2.5 rounded-sm bg-accent"></span>通过</span><span class="flex items-center gap-1.5"><span class="inline-block h-2.5 w-2.5 rounded-sm bg-amber-500"></span>存疑</span><span class="flex items-center gap-1.5"><span class="inline-block h-2.5 w-2.5 rounded-sm bg-red-500"></span>未通过</span></div>' +
        (small ? '<p class="text-xs leading-relaxed text-muted/70">样本量还小，比例仅供参考。随着更多网友检测，数据会越来越可信。</p>' : '') + '</div>' +
        '<p class="mt-4 text-xs leading-relaxed text-muted/70">以上为 ' + esc(window.location.hostname) + ' 检测工具的真实累计数据（匿名聚合，只统计「模型 → 结论」计数，不记录任何 Key 或站点明细）。单次检测存在噪声，比例反映的是大样本下的整体趋势，不针对任何具体站点。</p>';
    }).catch(function () {});
  }
})();
