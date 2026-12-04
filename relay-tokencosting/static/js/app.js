/* tokencosting 前端脚本：主题切换、站点图标回退、首页筛选/排序/无限加载、额度重置计时。
   与原站 React 组件行为保持一致，生成的卡片 HTML 与服务端模板一字不差。 */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- 主题切换 ---------- */
  var SUN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>';
  var MOON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>';
  $$('[data-theme-toggle]').forEach(function (btn) {
    function render() {
      var dark = document.documentElement.classList.contains('dark');
      btn.setAttribute('aria-label', dark ? '切换到亮色模式' : '切换到深色模式');
      btn.innerHTML = dark ? SUN : MOON;
    }
    render();
    btn.addEventListener('click', function () {
      var dark = !document.documentElement.classList.contains('dark');
      if (dark) { document.documentElement.classList.add('dark'); try { localStorage.setItem('theme', 'dark'); } catch (e) {} }
      else { document.documentElement.classList.remove('dark'); try { localStorage.setItem('theme', 'light'); } catch (e) {} }
      render();
    });
  });

  /* ---------- 移动端导航 ---------- */
  $$('.site-mobile-nav').forEach(function (menu) {
    var trigger = $('summary', menu);
    if (!trigger) return;

    function syncMenuLabel() {
      trigger.setAttribute('aria-label', menu.open ? '关闭导航菜单' : '打开导航菜单');
    }

    syncMenuLabel();
    menu.addEventListener('toggle', syncMenuLabel);
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape' || !menu.open) return;
      event.stopImmediatePropagation();
      menu.open = false;
      syncMenuLabel();
      trigger.focus();
    });
    menu.addEventListener('click', function (event) {
      if (!event.target.closest('a')) return;
      menu.open = false;
      syncMenuLabel();
    });
  });

  /* ---------- 当前导航与桌面分组菜单 ---------- */
  var currentPath = window.location.pathname.replace(/^\/relay-tokencosting(?=\/|$)/, '').replace(/\/+$/, '') || '/';
  $$('[data-nav-prefix]').forEach(function (link) {
    var prefixes = (link.getAttribute('data-nav-prefix') || '').split(',');
    var active = prefixes.some(function (raw) {
      var prefix = raw.trim();
      if (!prefix) return false;
      if (prefix === '/') return currentPath === '/';
      if (prefix.charAt(prefix.length - 1) === '/') return currentPath.indexOf(prefix) === 0;
      return currentPath === prefix || currentPath.indexOf(prefix + '/') === 0;
    });
    if (active) link.setAttribute('aria-current', 'page');
  });

  var desktopNavGroups = $$('.site-nav-group');
  desktopNavGroups.forEach(function (group) {
    var trigger = $('summary', group);
    group.classList.toggle('is-current', !!$('[aria-current="page"]', group));
    group.addEventListener('toggle', function () {
      if (!group.open) return;
      desktopNavGroups.forEach(function (other) {
        if (other !== group) other.open = false;
      });
    });
    group.addEventListener('click', function (event) {
      if (event.target.closest('a')) group.open = false;
    });
    group.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape' || !group.open) return;
      event.stopPropagation();
      group.open = false;
      if (trigger) trigger.focus();
    });
  });
  document.addEventListener('click', function (event) {
    if (event.target.closest('.site-nav-group')) return;
    desktopNavGroups.forEach(function (group) { group.open = false; });
  });

  var desktopNavQuery = window.matchMedia ? window.matchMedia('(min-width: 1120px)') : null;
  function syncResponsiveMenus(event) {
    var desktop = event ? event.matches : desktopNavQuery && desktopNavQuery.matches;
    if (desktop) {
      $$('.site-mobile-nav[open]').forEach(function (menu) { menu.open = false; });
      return;
    }
    desktopNavGroups.forEach(function (group) { group.open = false; });
  }
  if (desktopNavQuery) {
    syncResponsiveMenus();
    if (desktopNavQuery.addEventListener) desktopNavQuery.addEventListener('change', syncResponsiveMenus);
    else if (desktopNavQuery.addListener) desktopNavQuery.addListener(syncResponsiveMenus);
  }

  /* ---------- 页面语义与表单标签 ---------- */
  var pageMain = $('main');
  if (pageMain) {
    if (!pageMain.id) pageMain.id = 'main-content';
    if (!pageMain.hasAttribute('tabindex')) pageMain.setAttribute('tabindex', '-1');
  }
  $$('form').forEach(function (form, formIndex) {
    $$('label', form).forEach(function (label, labelIndex) {
      var parent = label.parentElement;
      var control = $('input:not([type="hidden"]), textarea, select', label);
      if (!control && parent) control = $('input:not([type="hidden"]), textarea, select', parent);
      if (control) {
        if (!control.id) control.id = 'ht-field-' + formIndex + '-' + labelIndex;
        if (!label.contains(control)) label.htmlFor = control.id;
        return;
      }
      if (!parent || !$('button[aria-pressed]', parent)) return;
      if (!label.id) label.id = 'ht-group-label-' + formIndex + '-' + labelIndex;
      parent.setAttribute('role', 'group');
      parent.setAttribute('aria-labelledby', label.id);
    });
  });
  $$('.page-content-shell table').forEach(function (table) {
    if (table.parentElement && table.parentElement.classList.contains('content-table-scroll')) return;
    var wrap = document.createElement('div');
    wrap.className = 'content-table-scroll';
    table.parentNode.insertBefore(wrap, table);
    wrap.appendChild(table);
  });

  /* ---------- 站点图标回退链 ---------- */
  function iconSources(domain) {
    return [
      '/station-icons/' + domain + '.png',
      'https://favicon.im/' + domain + '?larger=true',
      'https://' + domain + '/favicon.ico',
      'https://icons.duckduckgo.com/ip3/' + domain + '.ico'
    ];
  }
  function bindIconFallback(img) {
    if (img.__ht) return;
    img.__ht = true;
    var domain = img.getAttribute('data-icon-fallback');
    var initial = img.getAttribute('data-initial') || '?';
    var srcs = iconSources(domain);
    var i = 0;
    img.addEventListener('error', function onErr() {
      i++;
      if (i < srcs.length) { img.src = srcs[i]; return; }
      var div = document.createElement('div');
      div.className = 'station-icon-fallback flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-secondary text-sm font-semibold uppercase text-muted';
      div.textContent = initial;
      img.replaceWith(div);
    });
  }
  function bindAllIcons(root) { $$('img[data-icon-fallback]', root).forEach(bindIconFallback); }
  bindAllIcons(document);

  /* ---------- 卡片渲染（与 partials.html station_card 一致） ---------- */
  var MODEL_ICON = {
    OpenAI: { src: '/icons/GPT.svg', invert: true },
    Claude: { src: '/icons/claude.svg', invert: false },
    Gemini: { src: '/icons/gemini.svg', invert: false },
    Grok: { src: '/icons/grok.svg', invert: true }
  };
  var MODEL_LABEL = { OpenAI: 'OpenAI', Claude: 'Claude', Gemini: 'Gemini', Grok: 'Grok', '其他国产': '国产' };

  function modelBadge(m) {
    var ic = MODEL_ICON[m];
    var label = MODEL_LABEL[m] || m;
    return '<span class="inline-flex items-center gap-1 rounded-md border border-border bg-surface-secondary px-1.5 py-0.5 text-[11px] text-muted">' +
      (ic ? '<img src="' + ic.src + '" alt="' + esc(m) + '" class="h-3.5 w-3.5 shrink-0 ' + (ic.invert ? 'dark:invert' : '') + '"/>' : '') + esc(label) + '</span>';
  }
  function payBadge(p) {
    return '<span class="rounded-md border border-border bg-surface-secondary px-1.5 py-0.5 text-[11px] text-muted">' + esc(p) + '</span>';
  }
  function tagBadge(t) {
    var cls = t === '学生优惠'
      ? 'rounded-md border border-sky-400/40 bg-sky-50 px-1.5 py-0.5 text-[11px] font-medium text-sky-600 dark:bg-sky-400/10 dark:text-sky-400'
      : 'rounded-md border border-amber-400/40 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-600 dark:bg-amber-400/10 dark:text-amber-400';
    return '<span class="' + cls + '">' + esc(t) + '</span>';
  }
  function goPath(domain) { return '/go/' + domain.replace(/:/g, '-'); }
  var ARROW = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7"></path><path d="M7 7h10v10"></path></svg>';

  function stationCard(s) {
    var shown = s.models.slice(0, 3), extra = s.models.length - 3;
    var go = goPath(s.domain);
    var initial = (s.name || '?').trim().charAt(0).toUpperCase();
    var h = '<div class="station-card ' + (s.pinned ? 'station-card--pinned ' : '') + 'group flex flex-col gap-3 rounded-2xl border bg-surface p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card-hover ' +
      (s.pinned ? 'border-accent/60 ring-1 ring-accent/20' : 'border-border hover:border-accent/40') + '">';
    h += '<div class="flex items-start gap-3"><img src="/station-icons/' + esc(s.domain) + '.png" alt="" width="40" height="40" class="station-logo h-10 w-10 shrink-0 rounded-lg border border-border bg-white object-contain p-1" loading="lazy" data-icon-fallback="' + esc(s.domain) + '" data-initial="' + esc(initial) + '"/>' +
      '<div class="min-w-0 flex-1"><h3 class="truncate text-sm font-semibold text-foreground">' + esc(s.name) + '</h3><p class="truncate text-xs text-muted">' + esc(s.domain) + '</p></div>' +
      '<a href="' + esc(go) + '" target="_blank" rel="noopener noreferrer" class="mt-0.5 shrink-0 text-muted/60 transition-colors hover:text-accent-strong" aria-label="访问 ' + esc(s.name) + '">' + ARROW + '</a></div>';
    if (s.pinned && s.description) h += '<p class="text-xs leading-relaxed text-muted">' + esc(s.description) + '</p>';
    h += '<div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">' +
      (s.min_spend ? '<span>按量: ' + esc(s.min_spend) + '起充</span>' : '') +
      (s.min_spend && s.subscription ? '<span class="text-border">|</span>' : '') +
      (s.subscription ? '<span>订阅: ' + esc(s.subscription) + '</span>' : '') + '</div>';
    h += '<div class="flex flex-wrap gap-1.5">' + shown.map(modelBadge).join('') +
      (extra > 0 ? '<span class="cursor-help self-center text-[11px] text-muted/70" title="还有 ' + extra + ' 个模型: ' + esc(s.models.slice(3).join(', ')) + '">+' + extra + '</span>' : '') + '</div>';
    h += '<div class="flex flex-wrap gap-1.5">' + s.payment_methods.map(payBadge).join('') + '</div>';
    h += '<div class="mt-auto flex items-center gap-2 pt-1"><div class="flex flex-1 flex-wrap gap-1.5">' + s.tags.map(tagBadge).join('') + '</div>' +
      (s.detail ? '<a href="' + esc(s.detail) + '" class="site-button site-button--secondary shrink-0 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong">查看详情</a>' : '') +
      '<a href="' + esc(go) + '" target="_blank" rel="noopener noreferrer" class="site-button site-button--primary shrink-0 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-white shadow-card transition-colors hover:bg-accent-strong">访问官网</a></div></div>';
    return h;
  }

  /* ---------- 首页站点列表 ---------- */
  var root = $('[data-station-list]');
  var dataEl = $('#stations-data');
  if (root && dataEl) {
    var stations;
    try { stations = JSON.parse(dataEl.textContent); } catch (e) { stations = []; }
    var state = { q: '', model: '全部', payment: '全部', tag: '全部', sort: '默认', limit: 60 };
    var SORTS = ['默认', '起充从低到高', '起充从高到低'];
    var grid = $('[data-grid]', root);
    var countEl = $('[data-count]', root);
    var search = $('[data-search]', root);
    var observer = null;

    // 与原站一致：把一个文本节点改成新内容（不额外包 span）
    function setTextNode(el, text, index) {
      var n = 0;
      for (var i = 0; i < el.childNodes.length; i++) {
        var c = el.childNodes[i];
        if (c.nodeType === 3 && c.nodeValue.trim()) { if (n === (index || 0)) { c.nodeValue = text; return; } n++; }
      }
      el.insertBefore(document.createTextNode(text), el.firstChild);
    }
    // 列表尾部（哨兵 / 加载更多 / 空状态）直接跟在网格后面，用 data-foot 标记以便整体替换
    function setFooter(html) {
      var sib = grid.nextSibling;
      while (sib) { var nx = sib.nextSibling; if (sib.nodeType === 1 && sib.hasAttribute('data-foot')) sib.parentNode.removeChild(sib); sib = nx; }
      if (!html) return;
      var tpl = document.createElement('template');
      tpl.innerHTML = html;
      var nodes = Array.prototype.slice.call(tpl.content.childNodes);
      var after = grid;
      nodes.forEach(function (nd) { if (nd.nodeType === 1) nd.setAttribute('data-foot', ''); after.parentNode.insertBefore(nd, after.nextSibling); after = nd; });
    }
    function footSel(sel) { var sib = grid.nextSibling; while (sib) { if (sib.nodeType === 1 && sib.hasAttribute('data-foot')) { if (sib.matches(sel)) return sib; var f = sib.querySelector(sel); if (f) return f; } sib = sib.nextSibling; } return null; }

    function filtered() {
      var pinned = stations.filter(function (s) { return s.pinned; }).sort(function (a, b) { return (a.pinnedRank || 99) - (b.pinnedRank || 99); });
      var rest = stations.filter(function (s) { return !s.pinned; });
      if (state.q) {
        var q = state.q.toLowerCase();
        var norm = function (s) { return s.toLowerCase().replace(/[-_.\s]/g, ''); };
        var nq = norm(q);
        rest = rest.filter(function (s) {
          return s.name.toLowerCase().indexOf(q) >= 0 || s.domain.toLowerCase().indexOf(q) >= 0 ||
            (s.description && s.description.toLowerCase().indexOf(q) >= 0) || norm(s.name).indexOf(nq) >= 0 || norm(s.domain).indexOf(nq) >= 0;
        });
      }
      if (state.model !== '全部') rest = rest.filter(function (s) { return s.models.indexOf(state.model) >= 0; });
      if (state.payment !== '全部') rest = rest.filter(function (s) { return s.payment_methods.indexOf(state.payment) >= 0; });
      if (state.tag !== '全部') rest = rest.filter(function (s) { return s.tags.indexOf(state.tag) >= 0; });
      if (state.sort === '起充从低到高' || state.sort === '起充从高到低') {
        var v = function (s) { return s.min_spend_raw ? (s.currency === 'USD' ? 7.2 * s.min_spend_raw : s.min_spend_raw) : Infinity; };
        rest = rest.slice().sort(function (a, b) { return state.sort === '起充从低到高' ? v(a) - v(b) : v(b) - v(a); });
      }
      return pinned.concat(rest);
    }

    function render() {
      var list = filtered();
      var shown = list.slice(0, state.limit);
      var more = state.limit < list.length;
      grid.innerHTML = shown.map(stationCard).join('');
      bindAllIcons(grid);
      if (countEl) countEl.textContent = list.length + ' / ' + stations.length;
      var f = '';
      if (more) {
        f = '<div data-sentinel aria-hidden="true" class="h-px"></div><div class="mt-6 flex justify-center"><button type="button" data-load-more class="rounded-lg border border-border bg-surface px-4 py-2 text-xs font-medium text-muted shadow-card transition-colors hover:border-accent/40 hover:text-accent-strong">加载更多</button></div>';
      } else if (list.length > 0) {
        f = '<p class="mt-6 text-center text-xs text-muted/70">已显示全部 ' + list.length + ' 家</p>';
      } else {
        f = '<div class="py-20 text-center text-muted"><p>没有找到匹配的中转站</p><button type="button" data-reset-filters class="mt-4 rounded-lg border border-border bg-surface px-4 py-2 text-xs font-medium text-muted shadow-card transition-colors hover:border-accent/40 hover:text-accent-strong">重置所有筛选</button></div>';
      }
      setFooter(f);
      var lm = footSel('[data-load-more]');
      if (lm) lm.addEventListener('click', function () { state.limit += 40; render(); });
      var rs = footSel('[data-reset-filters]');
      if (rs) rs.addEventListener('click', function () {
        state.q = ''; state.model = state.payment = state.tag = '全部'; state.sort = '默认'; state.limit = 60;
        search.value = '';
        syncChips(); syncSort(); render();
      });
      if (observer) observer.disconnect();
      var sen = footSel('[data-sentinel]');
      if (more && sen && 'IntersectionObserver' in window) {
        observer = new IntersectionObserver(function (entries) {
          if (entries[0] && entries[0].isIntersecting) { state.limit += 40; render(); }
        }, { rootMargin: '400px' });
        observer.observe(sen);
      }
    }

    function resetLimit() { state.limit = 60; }

    // 搜索 + ⌘K
    if (search) {
      if (!search.getAttribute('aria-label') && !search.getAttribute('aria-labelledby')) {
        search.setAttribute('aria-label', '搜索中转站或模型');
      }
      search.addEventListener('input', function () { state.q = search.value; resetLimit(); render(); });
      window.addEventListener('keydown', function (e) {
        if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); search.focus(); }
      });
    }

    // 筛选 chips
    var GROUP_KEY = { model: 'model', payment: 'payment', tag: 'tag' };
    function syncChips() {
      $$('[data-filter-group]', root).forEach(function (g) {
        var key = GROUP_KEY[g.getAttribute('data-filter-group')];
        $$('button', g).forEach(function (b) {
          var on = b.getAttribute('data-value') === state[key];
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
          b.className = 'rounded-[6px] px-2.5 py-1.5 text-xs font-medium transition-all duration-150 ease-out ' +
            (on ? 'chip-selected-glow scale-[1.03] bg-accent text-white' : 'text-muted hover:bg-surface hover:text-foreground');
        });
      });
    }
    $$('[data-filter-group]', root).forEach(function (g) {
      var key = GROUP_KEY[g.getAttribute('data-filter-group')];
      g.addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b) return;
        state[key] = b.getAttribute('data-value');
        resetLimit(); syncChips(); render();
      });
    });

    // 移动端展开筛选
    var ft = $('[data-filter-toggle]', root), fp = $('[data-filter-panel]', root);
    if (ft && fp) {
      var open = false;
      if (!fp.id) {
        var filterPanelId = 'station-filter-panel', filterPanelSuffix = 1;
        while (document.getElementById(filterPanelId)) {
          filterPanelId = 'station-filter-panel-' + filterPanelSuffix++;
        }
        fp.id = filterPanelId;
      }
      ft.setAttribute('aria-controls', fp.id);
      ft.setAttribute('aria-expanded', 'false');
      ft.addEventListener('click', function () {
        open = !open;
        ft.setAttribute('aria-expanded', open ? 'true' : 'false');
        fp.className = 'flex-col gap-2 ' + (open ? 'flex' : 'hidden sm:flex');
        setTextNode(ft, open ? '收起筛选' : '展开筛选');
        $('[data-filter-chevron]', ft).setAttribute('class', 'transition-transform duration-200 ' + (open ? 'rotate-180' : ''));
      });
    }

    // 排序下拉
    // 与原站一致：菜单元素只在展开时存在
    var sortWrap = $('[data-sort]', root), sortBtn = $('[data-sort-toggle]', root);
    var sortOpen = false;
    function syncSort() {
      sortBtn.setAttribute('aria-expanded', sortOpen ? 'true' : 'false');
      setTextNode(sortBtn, '排序: ' + state.sort);
      $('[data-sort-chevron]', sortBtn).setAttribute('class', 'transition-transform duration-200 ' + (sortOpen ? 'rotate-180' : ''));
      var menu = $('[data-sort-menu]', sortWrap);
      if (!sortOpen) { if (menu) menu.parentNode.removeChild(menu); return; }
      if (!menu) { menu = document.createElement('div'); menu.setAttribute('data-sort-menu', ''); sortWrap.appendChild(menu); }
      menu.innerHTML = '<div class="fixed inset-0 z-10" data-sort-backdrop></div><div id="station-sort-menu" role="listbox" aria-label="排序方式" class="absolute right-0 top-full z-20 mt-1.5 min-w-[150px] overflow-hidden rounded-xl border border-border bg-surface p-1 shadow-card-hover">' +
        SORTS.map(function (o) {
          return '<button type="button" role="option" data-sort-option="' + o + '" aria-selected="' + (state.sort === o ? 'true' : 'false') + '" class="block w-full rounded-lg px-3 py-2 text-left text-xs transition-colors duration-150 ease-out ' +
            (state.sort === o ? 'bg-accent-soft text-accent-strong' : 'text-muted hover:bg-surface-secondary hover:text-foreground') + '">' + o + '</button>';
        }).join('') + '</div>';
      var activeOption = $('[data-sort-option][aria-selected="true"]', menu) || $('[data-sort-option]', menu);
      if (activeOption) activeOption.focus();
    }
    if (sortBtn && sortWrap) {
      sortBtn.setAttribute('aria-controls', 'station-sort-menu');
      sortBtn.setAttribute('aria-haspopup', 'listbox');
      sortBtn.setAttribute('aria-expanded', 'false');
      sortBtn.addEventListener('click', function () { sortOpen = !sortOpen; syncSort(); });
      sortWrap.addEventListener('click', function (e) {
        var opt = e.target.closest('[data-sort-option]');
        if (opt) { state.sort = opt.getAttribute('data-sort-option'); sortOpen = false; resetLimit(); syncSort(); render(); sortBtn.focus(); return; }
        if (e.target.hasAttribute('data-sort-backdrop')) { sortOpen = false; syncSort(); sortBtn.focus(); }
      });
      sortWrap.addEventListener('keydown', function (e) {
        if (!sortOpen || !e.target.closest('[data-sort-option]')) return;
        var options = $$('[data-sort-option]', sortWrap);
        var current = options.indexOf(e.target.closest('[data-sort-option]'));
        var next = current;
        if (e.key === 'ArrowDown') next = (current + 1) % options.length;
        else if (e.key === 'ArrowUp') next = (current - 1 + options.length) % options.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = options.length - 1;
        else return;
        e.preventDefault();
        options[next].focus();
      });
      document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape' || !sortOpen) return;
        sortOpen = false;
        syncSort();
        sortBtn.focus();
      });
    }

    // 初次：绑定 SSR 里的“加载更多”并接管
    syncChips();
    render();
  }

  /* ---------- 额度重置：距上次重置 ---------- */
  $$('[data-since-reset]').forEach(function (el) {
    var ts = el.getAttribute('data-last-ts'), date = el.getAttribute('data-last-date');
    if (!date) return;
    var t = ts ? Date.parse(ts) : Date.parse(date + 'T00:00:00Z');
    if (isNaN(t)) return;
    function tick() {
      var diff = Date.now() - t;
      var d = Math.floor(diff / 864e5), h = Math.floor((diff % 864e5) / 36e5);
      el.textContent = d > 0 ? d + ' 天 ' + h + ' 小时' : h + ' 小时';
    }
    tick();
    setInterval(tick, 6e4);
  });
})();
