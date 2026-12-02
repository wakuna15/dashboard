/* 오늘의 조언 — data/advice.json 한 건. 인물의 관점을 참고한 글입니다. */
(function () {
  var ADVISORS = [
    { name: '워런 버핏', field: '투자', key: 'buffett' },
    { name: '레이 달리오', field: '원칙·경제', key: 'dalio' },
    { name: '제프 베이조스', field: '사업·장기적 사고', key: 'bezos' },
    { name: '로버트 기요사키', field: '부동산', key: 'kiyosaki' },
    { name: '사이먼 사이넌', field: '브랜딩', key: 'sinek' },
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

  function pickEntry(json) {
    var list = [];
    if (json && json.advisor && json.advice) list = [json];
    else if (Array.isArray(json)) list = json;
    else if (json && Array.isArray(json.entries)) list = json.entries;
    list = list.filter(function (e) { return e && e.advice && e.advisor; });
    if (!list.length) return null;
    var today = Dashboard.today();
    for (var i = 0; i < list.length; i++) if (list[i].date === today) return list[i];
    return list[list.length - 1];
  }

  Dashboard.registerModule({
    id: 'advice',
    title: '오늘의 조언',
    icon: 'quote',
    size: 'full',
    description: 'data/advice.json 의 오늘 조언. 인물 이름, 분야, 본문, 오늘 해볼 것을 보여요.',
    defaults: function () { return {}; },
    render: function (el, ctx) {
      var h = ctx.h;
      el.innerHTML = '<p class="muted small">오늘의 조언을 불러오고 있어요…</p>';
      fetch('data/advice.json', { cache: 'no-cache' }).then(function (r) {
        if (!r.ok) throw new Error('status');
        return r.json();
      }).then(function (json) {
        if (!el.isConnected) return;
        var entry = pickEntry(json);
        if (!entry) {
          el.innerHTML = '<p class="empty">advice.json 에 조언이 없어요.</p>';
          return;
        }
        var key = advisorKey(entry.advisor);
        el.innerHTML =
          '<div class="advice-top">' +
          '<strong class="advice-name">' + h(entry.advisor) + '</strong>' +
          '<span class="chip advice-chip advice-' + key + '">' + h(entry.field || '') + '</span>' +
          (entry.date ? '<span class="small muted">' + h(entry.date) + '</span>' : '') +
          '</div>' +
          '<h3 class="advice-title">' + h(entry.title || '') + '</h3>' +
          '<p class="advice-body">' + h(entry.advice) + '</p>' +
          (entry.action ? '<p class="advice-action"><span>오늘 해볼 것</span>' + h(entry.action) + '</p>' : '') +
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
