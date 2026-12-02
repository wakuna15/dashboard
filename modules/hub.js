/* 내 봇 허브 — 사이드바 목록과 봇별 날짜 보기. 원본 대화는 hub-raw 를 그때 불러요. */
(function () {
  var cache = null;
  var failed = false;
  var job = null;
  var rawCache = {};
  var rawJob = {};
  var modes = {};
  var datePick = {};
  var BOT_ORDER = ['자니', '경매', '영어공부', '주식', '맛집', '몰타 뉴스', '부동산 시황', '여행', '블로그', '한국 뉴스', '김숏츠'];
  var BOT_TONE = { '자니': 'blue', '경매': 'green', '영어공부': 'orange', '주식': 'purple', '맛집': 'red', '몰타 뉴스': 'teal', '부동산 시황': 'blue', '여행': 'green', '블로그': 'pink', '한국 뉴스': 'orange', '김숏츠': 'purple' };
  var BOT_ICON = { '자니': 'calendar', '경매': 'auction', '영어공부': 'note', '주식': 'flag', '맛집': 'sun', '몰타 뉴스': 'news', '부동산 시황': 'grid', '여행': 'external', '블로그': 'edit', '한국 뉴스': 'news', '김숏츠': 'clock' };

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
    }).catch(function () {
      job = null;
      failed = true;
      throw new Error('hub');
    });
    return job;
  }

  function botsOf(hub) {
    var bots = hub && hub.bots;
    var list = [];
    if (bots && typeof bots === 'object' && !Array.isArray(bots)) {
      Object.keys(bots).forEach(function (name) {
        var b = bots[name] || {};
        list.push({ id: name, name: name, summary: b.summary || '', count: Number(b.count) || 0, latest: b.latest || '' });
      });
    }
    var order = {};
    BOT_ORDER.forEach(function (name, i) { order[name] = i; });
    list.sort(function (a, b) {
      var ia = order[a.name], ib = order[b.name];
      if (ia == null && ib == null) return a.name < b.name ? -1 : 1;
      if (ia == null) return 1;
      if (ib == null) return -1;
      return ia - ib;
    });
    return list;
  }

  function entriesOf(hub) {
    return (hub && Array.isArray(hub.entries) ? hub.entries : []).filter(function (e) { return e && e.title && e.bot; })
      .slice().sort(function (a, b) {
        if (String(b.date || '') !== String(a.date || '')) return String(b.date || '') < String(a.date || '') ? -1 : 1;
        return String(b.id || '') < String(a.id || '') ? -1 : 1;
      });
  }

  function normBot(id) { return !id || id === 'all' ? 'all' : id; }

  function parseRaw(raw) {
    if (!raw || typeof raw !== 'string') return null;
    var i = raw.indexOf('#');
    if (i < 0) return { path: raw, id: '' };
    return { path: raw.slice(0, i), id: decodeURIComponent(raw.slice(i + 1)) };
  }

  function loadRawFile(path) {
    if (rawCache[path]) return Promise.resolve(rawCache[path]);
    if (rawJob[path]) return rawJob[path];
    rawJob[path] = fetch(path, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('raw');
      return r.json();
    }).then(function (j) {
      rawCache[path] = j;
      delete rawJob[path];
      return j;
    }).catch(function (e) {
      delete rawJob[path];
      throw e;
    });
    return rawJob[path];
  }

  function chatHtml(messages) {
    if (!messages || !messages.length) return '<p class="empty">원본 대화를 찾지 못했어요.</p>';
    return '<div class="chat-log">' + messages.map(function (m) {
      var role = m && m.role === 'user' ? 'user' : 'bot';
      return '<div class="chat-msg chat-' + role + '"><span class="chat-time">' + h(m && m.time || '') + '</span><p>' + h(m && m.text || '') + '</p></div>';
    }).join('') + '</div>';
  }

  function sidebarHtml(activeId) {
    var active = normBot(activeId);
    var head = '<div class="side-section"><span>내 봇</span></div>';
    if (!cache) {
      return '<div class="hub-side" data-hub-side>' + head +
        '<p class="small muted" style="padding:4px 10px">' + (failed ? '허브를 불러오지 못했어요.' : '기록을 불러오고 있어요…') + '</p></div>';
    }
    var bots = botsOf(cache);
    var total = 0;
    bots.forEach(function (b) { total += b.count || 0; });
    var fav = [], rest = [];
    bots.forEach(function (b) {
      (window.Dashboard && Dashboard.sideFav && Dashboard.sideFav('bots', b.id) ? fav : rest).push(b);
    });
    function row(b) {
      var on = active === b.id;
      var starred = window.Dashboard && Dashboard.sideFav && Dashboard.sideFav('bots', b.id);
      return '<div class="side-row' + (on ? ' active' : '') + '" data-menu-label="' + h(b.name) + '">' +
        '<a class="side-link" draggable="false" href="#/hub/' + encodeURIComponent(b.id) + '"' + (on ? ' aria-current="page"' : '') + '>' +
        '<span class="tone tone-' + (BOT_TONE[b.name] || 'slate') + '">' + icon(BOT_ICON[b.name] || 'bot') + '</span><span class="nav-text">' + h(b.name) + '</span></a>' +
        '<span class="side-count">' + (b.count || 0) + '</span>' +
        '<button type="button" class="star-btn' + (starred ? ' on' : '') + '" data-action="fav-bot" data-id="' + h(b.id) + '" aria-pressed="' + (starred ? 'true' : 'false') + '" aria-label="즐겨찾기">' + icon('star') + '</button></div>';
    }
    var allOn = active === 'all';
    var allRow = '<div class="side-row' + (allOn ? ' active' : '') + '" data-menu-label="전체 봇">' +
      '<a class="side-link" draggable="false" href="#/hub"' + (allOn ? ' aria-current="page"' : '') + '>' +
      '<span class="tone tone-blue">' + icon('grid') + '</span><span class="nav-text">전체 봇</span></a>' +
      '<span class="side-count">' + total + '</span></div>';
    return '<div class="hub-side" data-hub-side>' + head + allRow + fav.concat(rest).map(row).join('') + '</div>';
  }

  function renderMain(el, botId) {
    if (!el) return;
    var id = normBot(botId);
    if (!cache) {
      el.innerHTML = '<div class="heading"><div><a class="text-link" href="#/home">← 대시보드 홈</a><h1>내 봇</h1></div></div>' +
        (failed
          ? '<p class="empty">허브 파일(data/hub.json)을 불러오지 못했어요.</p><button type="button" class="btn small" data-hub-retry>다시 불러오기</button>'
          : '<p class="muted small">기록을 불러오고 있어요…</p>');
      var retry = el.querySelector('[data-hub-retry]');
      if (retry) retry.addEventListener('click', function () {
        cache = null;
        failed = false;
        loadHub(true).then(function () { Dashboard.refresh(); }).catch(function () { Dashboard.refresh(); });
      });
      return;
    }
    var bots = botsOf(cache);
    var bot = null;
    bots.forEach(function (b) { if (b.id === id) bot = b; });
    var entries = entriesOf(cache).filter(function (e) { return id === 'all' || e.bot === id; });
    var dates = [];
    var byDate = {};
    entries.forEach(function (e) {
      var d = e.date || '날짜 없음';
      if (!byDate[d]) { byDate[d] = []; dates.push(d); }
      byDate[d].push(e);
    });
    dates.sort(function (a, b) { return a < b ? 1 : a > b ? -1 : 0; });
    if (datePick[id] && dates.indexOf(datePick[id]) < 0) datePick[id] = '';
    var picked = datePick[id] || '';
    var title = id === 'all' ? '전체 봇' : (bot ? bot.name : id);
    var summary = id === 'all' ? '모든 봇의 기록을 날짜순으로 봐요.' : (bot && bot.summary ? bot.summary : '');
    var count = id === 'all' ? entries.length : (bot ? bot.count : entries.length);

    el.innerHTML =
      '<div class="hub-head"><a class="text-link" href="#/home">← 대시보드 홈</a>' +
      '<h1 class="advice-title">' + h(title) + '</h1>' +
      (summary ? '<p class="hub-lead">' + h(summary) + '</p>' : '') +
      '<p class="small muted" style="margin-top:4px">기록 ' + count + '건' + (bot && bot.latest ? ' · 최근 ' + h(bot.latest) : '') + '</p></div>' +
      '<div class="hub-dates">' +
      '<button type="button" class="btn small" data-date-nav="prev" aria-label="이전 날짜">이전</button>' +
      '<button type="button" class="btn small" data-date-nav="next" aria-label="다음 날짜">다음</button>' +
      '<input class="hub-date-input" type="date" data-date-input value="' + h(picked && picked !== '날짜 없음' ? picked : '') + '" aria-label="날짜 필터">' +
      '<div class="hub-date-list" role="tablist" aria-label="날짜">' +
      '<button type="button" class="hub-date' + (!picked ? ' on' : '') + '" data-date="">전체</button>' +
      dates.map(function (d) {
        return '<button type="button" class="hub-date' + (picked === d ? ' on' : '') + '" data-date="' + h(d) + '">' + h(d) + ' <small>' + byDate[d].length + '</small></button>';
      }).join('') +
      '</div></div>' +
      '<div data-hub-list></div>';

    function shown() {
      if (!picked) return dates.map(function (d) { return { date: d, items: byDate[d] }; });
      return byDate[picked] ? [{ date: picked, items: byDate[picked] }] : [];
    }

    function draw() {
      var groups = shown();
      var box = el.querySelector('[data-hub-list]');
      if (!groups.length) {
        box.innerHTML = '<p class="empty">이 날짜의 기록이 없어요.</p>';
        return;
      }
      box.innerHTML = groups.map(function (g) {
        return '<h2 class="hub-day">' + h(g.date) + '</h2>' + g.items.map(function (e) {
          var mode = modes[e.id] === 'raw' ? 'raw' : 'sum';
          var takes = Array.isArray(e.takeaways) ? e.takeaways : [];
          return '<article class="hub-card" data-id="' + h(e.id) + '">' +
            '<div class="hub-card-top"><h3>' + h(e.title) + '</h3><span class="small muted">' + h(e.date || '') +
            (id === 'all' ? ' · ' + h(e.bot) : '') + '</span></div>' +
            '<div class="hub-mode" role="group" aria-label="보기">' +
            '<button type="button" class="' + (mode === 'sum' ? 'on' : '') + '" data-mode="sum" data-id="' + h(e.id) + '">요약</button>' +
            '<button type="button" class="' + (mode === 'raw' ? 'on' : '') + '" data-mode="raw" data-id="' + h(e.id) + '">원본</button></div>' +
            '<div class="hub-sum"' + (mode === 'raw' ? ' hidden' : '') + '>' +
            (e.summary ? '<p>' + h(e.summary) + '</p>' : '<p class="muted">요약이 없어요.</p>') +
            (takes.length ? '<ul class="takeaways">' + takes.map(function (t) { return '<li>' + h(t) + '</li>'; }).join('') + '</ul>' : '') +
            '</div><div class="hub-raw"' + (mode === 'raw' ? '' : ' hidden') + ' data-raw-for="' + h(e.id) + '"></div></article>';
        }).join('');
      }).join('');
      if (picked) box.querySelectorAll('.hub-card').forEach(function (card) {
        if (modes[card.getAttribute('data-id')] === 'raw') fillRaw(card.getAttribute('data-id'));
      });
    }

    function fillRaw(eid) {
      var entry = null;
      entries.forEach(function (e) { if (e.id === eid) entry = e; });
      var box = el.querySelector('[data-raw-for="' + eid + '"]');
      if (!box || !entry) return;
      if (!entry.raw) {
        box.innerHTML = '<p class="empty">개인 정보 보호를 위해 원본은 올리지 않았어요</p>';
        return;
      }
      var ref = parseRaw(entry.raw);
      box.innerHTML = '<p class="muted small">원본을 불러오고 있어요…</p>';
      loadRawFile(ref.path).then(function (file) {
        if (!el.isConnected) return;
        var live = el.querySelector('[data-raw-for="' + eid + '"]');
        if (!live || modes[eid] !== 'raw') return;
        var msgs = file && ref.id ? file[ref.id] : null;
        live.innerHTML = chatHtml(msgs);
      }).catch(function () {
        var live = el.querySelector('[data-raw-for="' + eid + '"]');
        if (live) live.innerHTML = '<p class="empty">원본을 불러오지 못했어요.</p><button type="button" class="btn small" data-raw-retry="' + h(eid) + '">다시 불러오기</button>';
      });
    }

    draw();
    el.onclick = function (e) {
      var dateBtn = e.target.closest('[data-date]');
      if (dateBtn && el.contains(dateBtn)) {
        datePick[id] = dateBtn.getAttribute('data-date') || '';
        renderMain(el, botId);
        return;
      }
      var nav = e.target.closest('[data-date-nav]');
      if (nav) {
        var idx = picked ? dates.indexOf(picked) : -1;
        if (nav.getAttribute('data-date-nav') === 'prev') {
          datePick[id] = dates[idx < 0 ? 0 : Math.min(dates.length - 1, idx + 1)] || '';
        } else {
          datePick[id] = idx <= 0 ? '' : dates[idx - 1];
        }
        renderMain(el, botId);
        return;
      }
      var retry = e.target.closest('[data-raw-retry]');
      if (retry) { fillRaw(retry.getAttribute('data-raw-retry')); return; }
      var modeBtn = e.target.closest('[data-mode]');
      if (!modeBtn) return;
      var eid = modeBtn.getAttribute('data-id');
      modes[eid] = modeBtn.getAttribute('data-mode') === 'raw' ? 'raw' : 'sum';
      var card = modeBtn.closest('.hub-card');
      card.querySelectorAll('[data-mode]').forEach(function (b) { b.classList.toggle('on', b === modeBtn); });
      var sum = card.querySelector('.hub-sum');
      var raw = card.querySelector('.hub-raw');
      var showRaw = modes[eid] === 'raw';
      if (sum) sum.hidden = showRaw;
      if (raw) raw.hidden = !showRaw;
      if (showRaw) fillRaw(eid);
    };
    var dateInput = el.querySelector('[data-date-input]');
    if (dateInput) dateInput.addEventListener('change', function () {
      datePick[id] = dateInput.value || '';
      renderMain(el, botId);
    });
  }

  window.Hub = {
    sidebarHtml: sidebarHtml,
    renderMain: renderMain,
    searchEntries: function () {
      if (!cache) return [];
      return entriesOf(cache).map(function (e) {
        var takes = Array.isArray(e.takeaways) ? e.takeaways.join(' ') : '';
        return { bot: e.bot, name: e.bot, title: e.title || '', summary: (e.summary || '') + ' ' + takes, date: e.date || '' };
      });
    },
    prefetch: function () {
      return loadHub(false).then(function () { return cache; }).catch(function () { return null; });
    }
  };
})();
