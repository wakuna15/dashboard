/* 오늘의 요약 — 두 도시 기온, 루틴, 오늘 일정, 몰타·서울 시계 */
(function () {
  function href(type) {
    var m = Dashboard.findByType(type);
    return m ? '#/m/' + m.item.uid : '#/home';
  }
  function routineStat() {
    var found = Dashboard.findByType('routine');
    if (!found || !found.data || !found.data.templates) return { done: 0, total: 0 };
    var w = new Date().getDay();
    var set = (w === 0 || w === 6) ? 'weekend' : 'weekday';
    var items = found.data.templates[set] || [];
    var doneMap = (found.data.checks && found.data.checks[Dashboard.today()]) || {};
    var n = 0;
    items.forEach(function (_, i) { if (doneMap[i]) n++; });
    return { done: n, total: items.length };
  }
  function scheduleStat() {
    var t = Dashboard.today();
    var list = Dashboard.collectEvents().filter(function (e) { return e.date === t; });
    return { count: list.length, next: Dashboard.nextUp() };
  }
  function clockParts(tz) {
    var fmt = new Intl.DateTimeFormat('ko-KR', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
      month: 'long',
      day: 'numeric',
      weekday: 'short'
    });
    var map = {};
    fmt.formatToParts(new Date()).forEach(function (p) { if (p.type !== 'literal') map[p.type] = p.value; });
    return {
      time: (map.hour || '--') + ':' + (map.minute || '--') + ':' + (map.second || '--'),
      date: (map.month || '') + ' ' + (map.day || '') + ' (' + (map.weekday || '') + ')'
    };
  }
  function paintClocks(root) {
    [['Europe/Malta', 'a'], ['Asia/Seoul', 'b']].forEach(function (pair) {
      var node = root.querySelector('[data-clock="' + pair[1] + '"]');
      var sub = root.querySelector('[data-clock-date="' + pair[1] + '"]');
      if (!node) return;
      var parts = clockParts(pair[0]);
      node.textContent = parts.time;
      if (sub) sub.textContent = parts.date;
    });
  }
  function tile(hrefValue, label, valueHtml, noteHtml) {
    return '<a class="metric-tile" href="' + hrefValue + '"><span class="metric-label">' + label + '<span class="muted">›</span></span><span class="metric-value">' + valueHtml + '</span><span class="metric-note">' + noteHtml + '</span></a>';
  }

  Dashboard.registerModule({
    id: 'summary',
    title: '오늘의 요약',
    icon: 'tiles',
    size: 'full',
    description: '몰타·서울 기온, 오늘 루틴, 오늘 일정 수, 두 도시 시계.',
    render: function (el, ctx) {
      var h = ctx.h;
      var svc = window.WeatherService;
      var weather = Dashboard.findByType('weather');
      var settings = weather ? weather.settings : { placeA: 'valletta', placeB: 'seoul' };
      var placeA = svc ? svc.resolve(settings, 'A') : null;
      var placeB = svc ? svc.resolve(settings, 'B') : null;
      var routine = routineStat();
      var sched = scheduleStat();
      var pct = routine.total ? Math.round(routine.done / routine.total * 100) : 0;
      var nextNote = sched.next ? h((sched.next.time || '종일') + ' ' + sched.next.title) : '남은 일정 없음';
      var malta = clockParts('Europe/Malta');
      var seoul = clockParts('Asia/Seoul');
      el.innerHTML =
        '<div class="metric-strip">' +
          tile(href('weather'), h(placeA ? placeA.label : '첫 번째 지역'), '<span data-temp="a">—</span>', '<span data-note="a">' + (placeA ? '불러오는 중' : '지역을 설정해 주세요') + '</span>') +
          tile(href('weather'), h(placeB ? placeB.label : '두 번째 지역'), '<span data-temp="b">—</span>', '<span data-note="b">' + (placeB ? '불러오는 중' : '지역을 설정해 주세요') + '</span>') +
          tile(href('routine'), '오늘 루틴', h(routine.done + '/' + routine.total), h(routine.total ? pct + '% 완료' : '루틴을 적어 보세요')) +
          tile(href('calendar'), '오늘 일정', h(sched.count) + '<small>개</small>', nextNote) +
        '</div>' +
        '<div class="clock-row">' +
          '<div class="clock-card"><div class="clock-place"><span>몰타</span><span class="muted">Europe/Malta</span></div><div class="clock-time" data-clock="a">' + h(malta.time) + '</div><div class="clock-sub" data-clock-date="a">' + h(malta.date) + '</div></div>' +
          '<div class="clock-card"><div class="clock-place"><span>서울</span><span class="muted">Asia/Seoul</span></div><div class="clock-time" data-clock="b">' + h(seoul.time) + '</div><div class="clock-sub" data-clock-date="b">' + h(seoul.date) + '</div></div>' +
        '</div>' +
        '<p class="data-note">시계는 항상 몰타와 서울이에요. 기온은 날씨 모듈에 고른 지역이고, 일정 수는 캘린더의 오늘 일정이에요.</p>';

      paintClocks(el);
      ctx.every(1000, function () { if (el.isConnected) paintClocks(el); });

      function paintTemp(slot, place, pack, failed) {
        var value = el.querySelector('[data-temp="' + slot + '"]');
        var note = el.querySelector('[data-note="' + slot + '"]');
        if (!value || !note) return;
        if (!place) { value.textContent = '—'; note.textContent = '지역을 설정해 주세요'; return; }
        if (failed || !pack || !pack.weather || !pack.weather.current) { value.textContent = '—'; note.textContent = '날씨를 불러오지 못했어요'; return; }
        var cur = pack.weather.current;
        var wc = svc.code(cur.weather_code);
        value.textContent = Math.round(cur.temperature_2m) + '°';
        note.textContent = wc[0] + ' ' + wc[1];
      }
      if (!svc) return;
      var jobs = [];
      jobs.push(placeA ? svc.fetchPlace(placeA).then(function (v) { return { ok: true, v: v }; }, function () { return { ok: false }; }) : Promise.resolve(null));
      jobs.push(placeB ? svc.fetchPlace(placeB).then(function (v) { return { ok: true, v: v }; }, function () { return { ok: false }; }) : Promise.resolve(null));
      Promise.all(jobs).then(function (res) {
        if (!el.isConnected) return;
        if (res[0]) paintTemp('a', placeA, res[0].ok ? res[0].v : null, !res[0].ok);
        if (res[1]) paintTemp('b', placeB, res[1].ok ? res[1].v : null, !res[1].ok);
      });
      ctx.every(10 * 60 * 1000, function () {
        if (placeA) svc.fetchPlace(placeA, true).then(function (v) { if (el.isConnected) paintTemp('a', placeA, v, false); });
        if (placeB) svc.fetchPlace(placeB, true).then(function (v) { if (el.isConnected) paintTemp('b', placeB, v, false); });
      });
    }
  });
})();
