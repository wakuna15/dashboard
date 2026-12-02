/* 오늘의 조언 — 하루 주제 하나와, 여러 인물의 관점. 인용은 아닙니다. */
(function () {
  var ADVISORS = [
    { name: '워런 버핏', field: '투자', key: 'buffett' },
    { name: '레이 달리오', field: '원칙·경제', key: 'dalio' },
    { name: '제프 베이조스', field: '사업·장기적 사고', key: 'bezos' },
    { name: '로버트 기요사키', field: '부동산', key: 'kiyosaki' },
    { name: '사이먼 사이넥', field: '브랜딩', key: 'sinek' },
    { name: '게리 바이너척', field: '콘텐츠', key: 'gary' },
    { name: '법륜스님', field: '마음', key: 'pomnyun' },
    { name: '브레네 브라운', field: '용기', key: 'brene' }
  ];

  function advisorKey(name) {
    for (var i = 0; i < ADVISORS.length; i++) {
      if (ADVISORS[i].name === name) return ADVISORS[i].key;
    }
    return 'buffett';
  }

  function asDays(json) {
    if (json && json.topic && Array.isArray(json.advisors)) return [json];
    if (Array.isArray(json)) return json.filter(function (d) { return d && d.topic && Array.isArray(d.advisors); });
    if (json && Array.isArray(json.entries)) return json.entries.filter(function (d) { return d && d.topic && Array.isArray(d.advisors); });
    return [];
  }

  function pickDay(json) {
    var list = asDays(json);
    if (!list.length) return null;
    var today = Dashboard.today();
    for (var i = 0; i < list.length; i++) if (list[i].date === today) return list[i];
    return list[list.length - 1];
  }

  function ordered(advisors) {
    var used = {};
    var out = [];
    ADVISORS.forEach(function (meta) {
      for (var i = 0; i < advisors.length; i++) {
        if (advisors[i] && advisors[i].name === meta.name) {
          out.push(advisors[i]);
          used[i] = true;
          break;
        }
      }
    });
    advisors.forEach(function (a, i) { if (!used[i] && a && a.name) out.push(a); });
    return out;
  }

  Dashboard.registerModule({
    id: 'advice',
    title: '오늘의 조언',
    icon: 'quote',
    size: 'full',
    description: '하루의 주제 하나와, 여러 인물이 그 상황을 보는 조언. data/advice.json.',
    defaults: function () { return {}; },
    render: function (el, ctx) {
      var h = ctx.h;
      el.innerHTML = '<p class="muted small">오늘의 조언을 불러오고 있어요…</p>';
      fetch('data/advice.json', { cache: 'no-cache' }).then(function (r) {
        if (!r.ok) throw new Error('status');
        return r.json();
      }).then(function (json) {
        if (!el.isConnected) return;
        var day = pickDay(json);
        if (!day) {
          el.innerHTML = '<p class="empty">advice.json 에 오늘의 주제가 없어요.</p>';
          return;
        }
        var tiles = ordered(day.advisors).map(function (a) {
          var key = advisorKey(a.name);
          return '<article class="advice-tile">' +
            '<div class="advice-top"><strong class="advice-name">' + h(a.name) + '</strong>' +
            '<span class="chip advice-chip advice-' + key + '">' + h(a.field || '') + '</span></div>' +
            '<p class="advice-body">' + h(a.advice || '') + '</p>' +
            (a.action ? '<p class="advice-action"><span>오늘 해볼 것</span>' + h(a.action) + '</p>' : '') +
            '</article>';
        }).join('');
        el.innerHTML =
          '<div class="advice-head">' +
          (day.date ? '<p class="small muted">' + h(day.date) + '</p>' : '') +
          '<h3 class="advice-title">' + h(day.topic || '') + '</h3>' +
          (day.situation ? '<p class="advice-situation">' + h(day.situation) + '</p>' : '') +
          '</div>' +
          '<div class="advice-grid">' + tiles + '</div>' +
          '<p class="data-note">해당 인물의 관점을 참고한 AI 조언</p>';
      }).catch(function () {
        if (!el.isConnected) return;
        el.innerHTML = '<p class="empty">조언 파일(data/advice.json)을 불러오지 못했어요.</p><button type="button" class="btn small" data-advice-retry>다시 불러오기</button>';
        var b = el.querySelector('[data-advice-retry]');
        if (b) b.addEventListener('click', function () { ctx.rerender(); });
      });
    }
  });
})();
