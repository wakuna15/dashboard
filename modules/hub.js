/* 내 봇 허브 — 왼쪽 사이드바 구역. 본문 카드 그리드에는 넣지 않아요. */
(function () {
  var cache = null;
  var failed = false;
  var job = null;
  var query = '';
  var openIds = {};
  var ALL_FALLBACK = '모든 봇의 기록을 한 목록으로 봐요. (예시)';

  function h(s) { return Dashboard.h(s); }
  function icon(name) { return Dashboard.icon(name); }

  function loadHub(force) {
    if (cache && !force) return Promise.resolve(cache);
    if (job && !force) return job;
    job = fetch('data/hub.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('status');
      return r.json();
    }).then(function (j) {
      cache = j;
      failed = false;
      job = null;
      return j;
    }).catch(function (e) {
      job = null;
      failed = true;
      throw e;
    });
    return job;
  }

  function botsOf(hub) {
    var bots = hub && hub.bots;
    if (Array.isArray(bots)) {
      return bots.filter(function (b) { return b && (b.id || b.name); }).map(function (b) {
        return { id: b.id || b.name, name: b.name || b.id, summary: b.summary || b.desc || '' };
      });
    }
    if (bots && typeof bots === 'object') {
      return Object.keys(bots).map(function (id) {
        var b = bots[id] || {};
        return { id: id, name: b.name || id, summary: b.summary || b.desc || '' };
      });
    }
    return [];
  }

  function entriesOf(hub) {
    return (hub && Array.isArray(hub.entries) ? hub.entries : []).filter(function (e) { return e && e.title && e.bot; })
      .slice().sort(function (a, b) { return String(b.date || '') < String(a.date || '') ? -1 : 1; });
  }

  function countMap(entries) {
    var counts = {};
    entries.forEach(function (e) {
      counts[e.bot] = (counts[e.bot] || 0) + 1;
    });
    return counts;
  }

  function normBot(id) { return !id || id === 'all' ? 'all' : id; }

  function overview(hub) {
    var o = hub && hub.overview;
    if (o && typeof o === 'object') return { name: o.name || '전체', summary: o.summary || ALL_FALLBACK };
    return { name: '전체', summary: ALL_FALLBACK };
  }

  function oneLine(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

  function entryId(e, i) { return e.id || (e.bot + '-' + (e.date || i)); }

  var BOT_TONE = { jani: 'blue', auction: 'green', english: 'orange', stock: 'purple', food: 'red', 'malta-news': 'teal', realty: 'blue', travel: 'green', blog: 'pink', 'kr-news': 'orange', 'kim-shorts': 'purple' };
  var BOT_ICON = { jani: 'calendar', auction: 'auction', english: 'note', stock: 'flag', food: 'sun', 'malta-news': 'news', realty: 'grid', travel: 'external', blog: 'edit', 'kr-news': 'news', 'kim-shorts': 'clock' };

  function sidebarHtml(activeId) {
    var active = normBot(activeId);
    var head = '<div class="side-section"><span>내 봇</span></div>';
    if (!cache) {
      return '<div class="hub-side" data-hub-side>' + head +
        '<p class="small muted" style="padding:4px 10px">' + (failed ? '허브를 불러오지 못했어요.' : '기록을 불러오고 있어요…') + '</p></div>';
    }
    var bots = botsOf(cache);
    var counts = countMap(entriesOf(cache));
    var fav = [], rest = [];
    bots.forEach(function (b) {
      (window.Dashboard && Dashboard.sideFav && Dashboard.sideFav('bots', b.id) ? fav : rest).push(b);
    });
    function row(b) {
      var on = active === b.id;
      var tone = BOT_TONE[b.id] || 'slate';
      var starred = window.Dashboard && Dashboard.sideFav && Dashboard.sideFav('bots', b.id);
      return '<div class="side-row' + (on ? ' active' : '') + '" data-menu-label="' + h(b.name) + '">' +
        '<a class="side-link" draggable="false" href="#/hub/' + encodeURIComponent(b.id) + '"' + (on ? ' aria-current="page"' : '') + '>' +
        '<span class="tone tone-' + tone + '">' + icon(BOT_ICON[b.id] || 'bot') + '</span><span class="nav-text">' + h(b.name) + '</span></a>' +
        '<span class="side-count">' + (counts[b.id] || 0) + '</span>' +
        '<button type="button" class="star-btn' + (starred ? ' on' : '') + '" data-action="fav-bot" data-id="' + h(b.id) + '" aria-pressed="' + (starred ? 'true' : 'false') + '" aria-label="즐겨찾기">' + icon('star') + '</button></div>';
    }
    return '<div class="hub-side" data-hub-side>' + head + fav.concat(rest).map(row).join('') + '</div>';
  }

  function renderMain(el, botId) {
    if (!el) return;
    var id = normBot(botId);
    if (!cache) {
      el.innerHTML = '<div class="heading"><div><a class="text-link" href="#/home">← 대시보드 홈</a><h1>내 봇 허브</h1></div></div>' +
        (failed
          ? '<p class="empty">허브 파일(data/hub.json)을 불러오지 못했어요.</p><button type="button" class="btn small" data-hub-retry>다시 불러오기</button>'
          : '<p class="muted small">봇 기록을 불러오고 있어요…</p>');
      var retry = el.querySelector('[data-hub-retry]');
      if (retry) retry.addEventListener('click', function () {
        cache = null;
        failed = false;
        loadHub(true).then(function () { Dashboard.refresh(); }).catch(function () { Dashboard.refresh(); });
      });
      return;
    }
    var bots = botsOf(cache);
    var names = {};
    bots.forEach(function (b) { names[b.id] = b.name; });
    var bot = null;
    if (id !== 'all') bots.some(function (b) { if (b.id === id) { bot = b; return true; } return false; });
    var all = overview(cache);
    var title = id === 'all' ? '내 봇 허브' : (bot ? bot.name : id);
    var lead = id === 'all' ? all.summary : (bot && bot.summary ? bot.summary : '이 봇의 한 줄 요약이 아직 없어요. (예시)');
    var entries = entriesOf(cache);
    var counts = countMap(entries);
    var total = id === 'all' ? entries.length : (counts[id] || 0);

    el.innerHTML =
      '<div class="heading"><div><a class="text-link" href="#/home">← 대시보드 홈</a><h1>' + h(title) + '</h1>' +
      '<p class="hub-lead">' + h(lead) + '</p><p class="small muted" style="margin-top:4px">기록 ' + total + '건</p></div></div>' +
      '<div class="hub-mobile-switch" role="tablist" aria-label="봇 선택">' +
      '<a href="#/hub" class="' + (id === 'all' ? 'active' : '') + '">전체 <span class="nav-badge">' + entries.length + '</span></a>' +
      bots.map(function (b) {
        return '<a href="#/hub/' + encodeURIComponent(b.id) + '" class="' + (id === b.id ? 'active' : '') + '">' + h(b.name) + ' <span class="nav-badge">' + (counts[b.id] || 0) + '</span></a>';
      }).join('') + '</div>' +
      '<label class="side-search hub-search">' + icon('search') +
      '<input type="search" data-hub-q value="' + h(query) + '" placeholder="제목, 요약 검색" aria-label="봇 기록 검색" autocomplete="off"></label>' +
      '<div class="hub-panel" data-hub-list></div>' +
      '<p class="data-note">항목은 data/hub.json 에 있어요. 항목을 누르면 전체 요약과 기억할 점이 펼쳐져요. 개인 정보는 이 파일에 넣지 마세요.</p>';

    function filtered() {
      var q = query.trim().toLowerCase();
      return entries.filter(function (e) {
        if (id !== 'all' && e.bot !== id) return false;
        if (!q) return true;
        var takes = Array.isArray(e.takeaways) ? e.takeaways.join(' ') : (e.takeaways || '');
        var blob = [names[e.bot] || e.bot, e.title, e.summary, takes].join(' ').toLowerCase();
        return blob.indexOf(q) >= 0;
      });
    }

    function draw() {
      var list = filtered();
      var box = el.querySelector('[data-hub-list]');
      if (!list.length) {
        box.innerHTML = '<p class="empty">' + (query.trim() || id !== 'all' ? '이 조건에 맞는 기록이 없어요.' : '아직 기록이 없어요. data/hub.json 에 항목을 추가해 보세요.') + '</p>';
        return;
      }
      box.innerHTML = list.map(function (e, i) {
        var eid = entryId(e, i);
        var expanded = !!openIds[eid];
        var takes = Array.isArray(e.takeaways) ? e.takeaways : (e.takeaways ? [String(e.takeaways)] : []);
        var example = e.example || /예시/.test(e.title || '');
        var preview = oneLine(e.summary || '');
        return '<article class="hub-entry' + (expanded ? ' open' : '') + '">' +
          '<button type="button" class="hub-entry-toggle" data-entry="' + h(eid) + '" aria-expanded="' + (expanded ? 'true' : 'false') + '">' +
          '<span class="hub-entry-date">' + h(e.date || '날짜 없음') + '</span>' +
          '<span class="hub-entry-title">' + h(e.title) + '</span>' +
          '<span class="hub-entry-meta">' +
          (example ? '<span class="chip gray">예시</span>' : '') +
          (id === 'all' ? '<span class="chip">' + h(names[e.bot] || e.bot) + '</span>' : '') +
          '</span>' +
          (preview ? '<span class="hub-entry-line">' + h(preview) + '</span>' : '<span class="hub-entry-line">요약 없음</span>') +
          '</button>' +
          '<div class="hub-entry-more"' + (expanded ? '' : ' hidden') + '>' +
          (e.summary ? '<p>' + h(e.summary) + '</p>' : '<p class="muted">요약이 없는 기록이에요.</p>') +
          (takes.length ? '<ul class="takeaways">' + takes.map(function (t) { return '<li>' + h(t) + '</li>'; }).join('') + '</ul>' : '') +
          '</div></article>';
      }).join('');
    }

    draw();
    var input = el.querySelector('[data-hub-q]');
    var timer = null;
    input.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { query = input.value; draw(); }, 120);
    });
    el.querySelector('[data-hub-list]').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-entry]');
      if (!btn) return;
      var eid = btn.getAttribute('data-entry');
      if (openIds[eid]) delete openIds[eid];
      else openIds[eid] = true;
      var art = btn.closest('.hub-entry');
      var more = art.querySelector('.hub-entry-more');
      var on = !!openIds[eid];
      btn.setAttribute('aria-expanded', on ? 'true' : 'false');
      art.classList.toggle('open', on);
      if (more) more.hidden = !on;
    });
  }

  window.Hub = {
    sidebarHtml: sidebarHtml,
    renderMain: renderMain,
    searchEntries: function () {
      if (!cache) return [];
      var names = {};
      botsOf(cache).forEach(function (b) { names[b.id] = b.name; });
      return entriesOf(cache).map(function (e) {
        return { bot: e.bot, name: names[e.bot] || e.bot, title: e.title || '', summary: e.summary || '', date: e.date || '' };
      });
    },
    prefetch: function () {
      return loadHub(false).then(function () { return cache; }).catch(function () { return null; });
    }
  };
})();
