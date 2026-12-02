/* 봇 11개를 각각 모듈로. 홈은 요약+최근 3건, 크게 보기는 날짜별 요약/원본. */
(function () {
  var BOTS = [
    { id: 'bot-jani', name: '자니', icon: 'calendar', tone: 'blue' },
    { id: 'bot-auction', name: '경매', icon: 'auction', tone: 'green' },
    { id: 'bot-english', name: '영어공부', icon: 'note', tone: 'orange' },
    { id: 'bot-stocks', name: '주식', icon: 'flag', tone: 'purple' },
    { id: 'bot-food', name: '맛집', icon: 'sun', tone: 'red' },
    { id: 'bot-malta', name: '몰타 뉴스', icon: 'news', tone: 'teal' },
    { id: 'bot-realty', name: '부동산 시황', icon: 'grid', tone: 'blue' },
    { id: 'bot-travel', name: '여행', icon: 'external', tone: 'green' },
    { id: 'bot-blog', name: '블로그', icon: 'edit', tone: 'pink' },
    { id: 'bot-korea', name: '한국 뉴스', icon: 'news', tone: 'orange' },
    { id: 'bot-shorts', name: '김숏츠', icon: 'clock', tone: 'purple' }
  ];
  var byId = {};
  var byName = {};
  BOTS.forEach(function (b) { byId[b.id] = b; byName[b.name] = b; });

  var cache = null;
  var failed = false;
  var job = null;
  var rawCache = {};
  var rawJob = {};
  var modes = {};
  var datePick = {};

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

  function metaOf(name) {
    var bots = cache && cache.bots;
    var b = bots && bots[name] ? bots[name] : {};
    return { summary: b.summary || '', count: Number(b.count) || 0, latest: b.latest || '' };
  }

  function entriesFor(name) {
    return (cache && Array.isArray(cache.entries) ? cache.entries : []).filter(function (e) {
      return e && e.title && e.bot === name;
    }).slice().sort(function (a, b) {
      if (String(b.date || '') !== String(a.date || '')) return String(b.date || '') < String(a.date || '') ? -1 : 1;
      return String(b.id || '') < String(a.id || '') ? -1 : 1;
    });
  }

  function parseRaw(raw) {
    if (!raw || typeof raw !== 'string') return null;
    var i = raw.indexOf('#');
    if (i < 0) return { path: raw, id: '' };
    var entryId = raw.slice(i + 1);
    try { entryId = decodeURIComponent(entryId); } catch (e) {}
    return { path: raw.slice(0, i), id: entryId };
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
    }).catch(function (err) {
      delete rawJob[path];
      throw err;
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

  function datesOf(entries) {
    var byDate = {};
    var dates = [];
    entries.forEach(function (e) {
      var d = e.date || '날짜 없음';
      if (!byDate[d]) { byDate[d] = []; dates.push(d); }
      byDate[d].push(e);
    });
    dates.sort(function (a, b) { return a < b ? 1 : a > b ? -1 : 0; });
    return { dates: dates, byDate: byDate };
  }

  function renderCompact(el, bot) {
    var meta = metaOf(bot.name);
    var latest = entriesFor(bot.name).slice(0, 3);
    el.innerHTML =
      '<p class="hub-lead">' + h(meta.summary || '요약이 아직 없어요.') + '</p>' +
      '<p class="small muted">기록 ' + (meta.count || 0) + '건' + (meta.latest ? ' · 최근 ' + h(meta.latest) : '') + '</p>' +
      (latest.length ? '<ul class="bot-mini">' + latest.map(function (e) {
        return '<li><span class="grow">' + h(e.title) + '</span><time>' + h(e.date || '') + '</time></li>';
      }).join('') + '</ul>' : '<p class="empty">기록이 없어요.</p>');
  }

  function renderFull(el, bot) {
    var meta = metaOf(bot.name);
    var entries = entriesFor(bot.name);
    var grouped = datesOf(entries);
    var dates = grouped.dates;
    var byDate = grouped.byDate;
    if (datePick[bot.id] && dates.indexOf(datePick[bot.id]) < 0) datePick[bot.id] = '';
    var picked = datePick[bot.id] || '';
    el.innerHTML =
      '<div class="hub-head"><p class="hub-lead">' + h(meta.summary || '') + '</p>' +
      '<p class="small muted">기록 ' + (meta.count || entries.length) + '건' + (meta.latest ? ' · 최근 ' + h(meta.latest) : '') + '</p></div>' +
      '<div class="hub-dates">' +
      '<button type="button" class="btn small" data-date-nav="prev" aria-label="이전 날짜">이전</button>' +
      '<button type="button" class="btn small" data-date-nav="next" aria-label="다음 날짜">다음</button>' +
      '<input class="hub-date-input" type="date" data-date-input value="' + h(picked && picked !== '날짜 없음' ? picked : '') + '" aria-label="날짜 필터">' +
      '<div class="hub-date-list" role="tablist" aria-label="날짜">' +
      '<button type="button" class="hub-date' + (!picked ? ' on' : '') + '" data-date="">전체</button>' +
      dates.map(function (d) {
        return '<button type="button" class="hub-date' + (picked === d ? ' on' : '') + '" data-date="' + h(d) + '">' + h(d) + ' <small>' + byDate[d].length + '</small></button>';
      }).join('') + '</div></div><div data-hub-list></div>';

    function draw() {
      var groups = !picked ? dates.map(function (d) { return { date: d, items: byDate[d] }; }) : (byDate[picked] ? [{ date: picked, items: byDate[picked] }] : []);
      var box = el.querySelector('[data-hub-list]');
      if (!groups.length) { box.innerHTML = '<p class="empty">이 날짜의 기록이 없어요.</p>'; return; }
      box.innerHTML = groups.map(function (g) {
        return '<h2 class="hub-day">' + h(g.date) + '</h2>' + g.items.map(function (e) {
          var mode = modes[e.id] === 'raw' ? 'raw' : 'sum';
          var takes = Array.isArray(e.takeaways) ? e.takeaways : [];
          return '<article class="hub-card" data-id="' + h(e.id) + '">' +
            '<div class="hub-card-top"><h3>' + h(e.title) + '</h3><span class="small muted">' + h(e.date || '') + '</span></div>' +
            '<div class="hub-mode" role="group" aria-label="보기">' +
            '<button type="button" class="' + (mode === 'sum' ? 'on' : '') + '" data-mode="sum" data-id="' + h(e.id) + '">요약</button>' +
            '<button type="button" class="' + (mode === 'raw' ? 'on' : '') + '" data-mode="raw" data-id="' + h(e.id) + '">원본</button></div>' +
            '<div class="hub-sum"' + (mode === 'raw' ? ' hidden' : '') + '>' +
            (e.summary ? '<p>' + h(e.summary) + '</p>' : '<p class="muted">요약이 없어요.</p>') +
            (takes.length ? '<ul class="takeaways">' + takes.map(function (t) { return '<li>' + h(t) + '</li>'; }).join('') + '</ul>' : '') +
            '</div><div class="hub-raw"' + (mode === 'raw' ? '' : ' hidden') + ' data-raw-for="' + h(e.id) + '"></div></article>';
        }).join('');
      }).join('');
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
        if (!el.isConnected || modes[eid] !== 'raw') return;
        var live = el.querySelector('[data-raw-for="' + eid + '"]');
        if (!live) return;
        live.innerHTML = chatHtml(file && ref.id ? file[ref.id] : null);
      }).catch(function () {
        var live = el.querySelector('[data-raw-for="' + eid + '"]');
        if (live) live.innerHTML = '<p class="empty">원본을 불러오지 못했어요.</p>';
      });
    }

    draw();
    el.onclick = function (ev) {
      var dateBtn = ev.target.closest('[data-date]');
      if (dateBtn && el.contains(dateBtn) && !dateBtn.hasAttribute('data-date-nav')) {
        datePick[bot.id] = dateBtn.getAttribute('data-date') || '';
        renderFull(el, bot);
        return;
      }
      var nav = ev.target.closest('[data-date-nav]');
      if (nav) {
        var idx = picked ? dates.indexOf(picked) : -1;
        if (nav.getAttribute('data-date-nav') === 'prev') datePick[bot.id] = dates[idx < 0 ? 0 : Math.min(dates.length - 1, idx + 1)] || '';
        else datePick[bot.id] = idx <= 0 ? '' : dates[idx - 1];
        renderFull(el, bot);
        return;
      }
      var modeBtn = ev.target.closest('[data-mode]');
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
      datePick[bot.id] = dateInput.value || '';
      renderFull(el, bot);
    });
  }

  function renderBot(bot, el) {
    var single = false;
    var section = el.closest('section');
    if (section && section.getAttribute('data-single') === '1') single = true;
    el.innerHTML = '<p class="muted small">기록을 불러오고 있어요…</p>';
    loadHub(false).then(function () {
      if (!el.isConnected) return;
      if (single) renderFull(el, bot);
      else renderCompact(el, bot);
    }).catch(function () {
      if (!el.isConnected) return;
      el.innerHTML = '<p class="empty">허브 파일(data/hub.json)을 불러오지 못했어요.</p><button type="button" class="btn small" data-hub-retry>다시 불러오기</button>';
      var b = el.querySelector('[data-hub-retry]');
      if (b) b.addEventListener('click', function () { cache = null; failed = false; renderBot(bot, el); });
    });
  }

  BOTS.forEach(function (bot) {
    Dashboard.registerModule({
      id: bot.id,
      title: bot.name,
      icon: bot.icon,
      size: 'half',
      description: bot.name + ' 봇의 요약과 최근 기록. 크게 보면 날짜별 원본 대화가 나와요.',
      defaults: function () { return {}; },
      render: function (el) { renderBot(bot, el); }
    });
  });

  window.Hub = {
    toneFor: function (type) { return byId[type] ? byId[type].tone : ''; },
    countFor: function (type) {
      if (!byId[type] || !cache) return byId[type] ? 0 : null;
      return metaOf(byId[type].name).count;
    },
    hrefForName: function (name) {
      var bot = byName[name];
      return bot ? '#/m/' + bot.id : '#/home';
    },
    searchEntries: function () {
      if (!cache || !Array.isArray(cache.entries)) return [];
      return cache.entries.filter(function (e) { return e && e.title && e.bot; }).map(function (e) {
        var takes = Array.isArray(e.takeaways) ? e.takeaways.join(' ') : '';
        return { bot: e.bot, name: e.bot, title: e.title || '', summary: (e.summary || '') + ' ' + takes, date: e.date || '' };
      });
    },
    prefetch: function () {
      return loadHub(false).then(function () { return cache; }).catch(function () { return null; });
    }
  };
})();
