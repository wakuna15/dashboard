/* 내 봇 허브 — data/hub.json 을 읽어 봇별로 보여요. 파일 안의 예시는 자리표시자예요. */
(function () {
  var cache = null;
  var job = null;
  function loadHub(force) {
    if (cache && !force) return Promise.resolve(cache);
    if (job && !force) return job;
    job = fetch('data/hub.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('status');
      return r.json();
    }).then(function (j) { cache = j; job = null; return j; }).catch(function (e) { job = null; throw e; });
    return job;
  }
  function shortDate(s) {
    if (!s || String(s).length < 10) return '';
    return Number(String(s).slice(5, 7)) + '/' + Number(String(s).slice(8, 10));
  }

  Dashboard.registerModule({
    id: 'hub',
    title: '내 봇 허브',
    icon: 'bot',
    size: 'full',
    description: '자니, 경매, 영어공부 등 봇별 메모. data/hub.json 에서 불러와요.',
    defaults: function () { return { bot: '', query: '' }; },
    render: function (el, ctx) {
      var h = ctx.h, d = ctx.data;
      el.innerHTML = '<p class="muted small">봇 기록을 불러오고 있어요…</p>';
      loadHub(false).then(function (hub) {
        if (!el.isConnected) return;
        draw(hub);
      }).catch(function () {
        if (!el.isConnected) return;
        el.innerHTML = '<p class="empty">허브 파일(data/hub.json)을 불러오지 못했어요. 파일로 직접 열었다면 로컬 서버로 열어 주세요.</p><button type="button" class="btn small" data-retry>다시 불러오기</button>';
        var b = el.querySelector('[data-retry]');
        if (b) b.addEventListener('click', function () { cache = null; ctx.rerender(); });
      });

      function draw(hub) {
        var bots = Array.isArray(hub.bots) ? hub.bots : [];
        var entries = (Array.isArray(hub.entries) ? hub.entries : []).filter(function (e) { return e && e.title && e.bot; });
        entries.sort(function (a, b) { return String(b.date || '') < String(a.date || '') ? -1 : 1; });
        var counts = {};
        entries.forEach(function (e) {
          if (!counts[e.bot]) counts[e.bot] = { n: 0, latest: '' };
          counts[e.bot].n++;
          if (String(e.date || '') > counts[e.bot].latest) counts[e.bot].latest = e.date;
        });
        var names = {};
        bots.forEach(function (b) { names[b.id] = b.name; });
        var allExample = entries.length && entries.every(function (e) { return e.example || /예시/.test(e.title || ''); });
        el.innerHTML =
          (allExample ? '<p class="weather-tip">지금 목록은 자리표시자(예시)예요. 실제 기록은 data/hub.json 을 교체해 넣어요. 개인 정보는 넣지 마세요.</p>' : '') +
          '<label class="side-search" style="margin-top:8px">' + ctx.icon('search') + '<input type="search" data-q value="' + h(d.query || '') + '" placeholder="제목, 요약, 봇 이름 검색" aria-label="봇 기록 검색" autocomplete="off"></label>' +
          '<div class="hub-chips" role="tablist" aria-label="봇 필터">' +
          '<button type="button" class="hub-chip' + (!d.bot ? ' on' : '') + '" data-bot="">전체 <small>' + entries.length + '</small></button>' +
          bots.map(function (b) {
            var c = counts[b.id] || { n: 0, latest: '' };
            var on = d.bot === b.id;
            return '<button type="button" class="hub-chip' + (on ? ' on' : '') + '" data-bot="' + h(b.id) + '" title="' + h(b.desc || '') + '">' + h(b.name) + ' <small>' + c.n + (c.latest ? ' · ' + shortDate(c.latest) : '') + '</small></button>';
          }).join('') + '</div><div data-list></div>' +
          '<p class="data-note">항목은 data/hub.json 에 있어요. 이 브라우저에는 고른 봇과 검색어만 저장돼요. 봇마다 개수와 최근 날짜가 칩에 보여요.</p>';

        function apply() {
          var q = (d.query || '').trim().toLowerCase();
          var list = entries.filter(function (e) {
            if (d.bot && e.bot !== d.bot) return false;
            if (!q) return true;
            var blob = [names[e.bot] || e.bot, e.title, e.summary, (e.takeaways || []).join(' ')].join(' ').toLowerCase();
            return blob.indexOf(q) >= 0;
          });
          var box = el.querySelector('[data-list]');
          if (!list.length) {
            box.innerHTML = '<p class="empty">' + (d.bot || q ? '이 조건에 맞는 기록이 없어요.' : '아직 기록이 없어요. data/hub.json 에 항목을 추가해 보세요.') + '</p>';
            return;
          }
          box.innerHTML = list.map(function (e) {
            var takes = Array.isArray(e.takeaways) ? e.takeaways : (e.takeaways ? [String(e.takeaways)] : []);
            var example = e.example || /예시/.test(e.title || '');
            return '<article class="hub-entry"><div class="proj-head"><h3>' + h(e.title) + '</h3><span style="display:flex;gap:6px;align-items:center">' +
              (example ? '<span class="chip gray">예시</span>' : '') + '<span class="chip">' + h(names[e.bot] || e.bot) + '</span></span></div>' +
              '<p class="small muted">' + h(e.date || '날짜 없음') + (counts[e.bot] ? ' · 이 봇 ' + counts[e.bot].n + '건 · 최근 ' + h(shortDate(counts[e.bot].latest)) : '') + '</p>' +
              (e.summary ? '<p>' + h(e.summary) + '</p>' : '') +
              (takes.length ? '<ul class="takeaways">' + takes.map(function (t) { return '<li>' + h(t) + '</li>'; }).join('') + '</ul>' : '') +
              '</article>';
          }).join('');
        }
        apply();
        var input = el.querySelector('[data-q]');
        var timer = null;
        input.addEventListener('input', function () {
          clearTimeout(timer);
          timer = setTimeout(function () { d.query = input.value; ctx.saveQuiet(d); apply(); }, 150);
        });
        ctx.onCleanup(function () { clearTimeout(timer); });
        el.querySelector('.hub-chips').addEventListener('click', function (e) {
          var b = e.target.closest('[data-bot]');
          if (!b) return;
          d.bot = b.dataset.bot;
          ctx.saveQuiet(d);
          el.querySelectorAll('.hub-chip').forEach(function (chip) { chip.classList.toggle('on', chip === b); });
          apply();
        });
      }
    }
  });
})();
