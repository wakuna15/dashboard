/* 하루 루틴·할 일 — 시간 블록 체크. 지금 시간대는 #F5F9FF */
(function () {
  var DAY = ['일', '월', '화', '수', '목', '금', '토'];
  function setFor() { var w = new Date().getDay(); return (w === 0 || w === 6) ? 'weekend' : 'weekday'; }
  function hours(m) { return m >= 60 ? (Math.round(m / 6) / 10) + '시간' : m + '분'; }
  function nowHM() { var n = new Date(); return ('0' + n.getHours()).slice(-2) + ':' + ('0' + n.getMinutes()).slice(-2); }

  Dashboard.registerModule({
    id: 'routine',
    title: '하루 루틴·할 일',
    icon: 'routine',
    size: 'half',
    description: '시간 있는 체크리스트. 지금 시간 블록은 파란 배경이에요. 체크는 날짜별로 저장돼요.',
    defaults: function () {
      return {
        templates: {
          weekday: [
            ['07:00', '일어나서 물 한 잔 (예시)', 10],
            ['07:15', '몰타·서울 날씨와 오늘 일정 확인 (예시)', 10],
            ['07:30', '가벼운 스트레칭 (예시)', 15],
            ['08:00', '영어 공부 30분 (예시)', 30],
            ['09:00', '블로그·프로젝트 다음 단계 (예시)', 90],
            ['12:30', '점심 (예시)', 60],
            ['15:00', '경매 물건 메모 정리 (예시)', 30],
            ['21:30', '하루 회고 · 내일 준비 (예시)', 15]
          ],
          weekend: [
            ['09:00', '느긋한 아침 · 날씨 확인 (예시)', 20],
            ['10:30', '이번 주 일정 정리 (예시)', 30],
            ['15:00', '여행 페이지 또는 블로그 한 조각 (예시)', 60],
            ['20:00', '다음 주 준비 (예시)', 20]
          ]
        },
        checks: {},
        editing: false,
        editSet: 'weekday',
        open: true
      };
    },
    render: function (el, ctx) {
      var h = ctx.h, d = ctx.data, date = ctx.today(), set = setFor(), items = d.templates[set] || [], done = d.checks[date] || {};
      Object.keys(d.checks || {}).forEach(function (k) { if ((new Date(date) - new Date(k)) / 864e5 > 30) delete d.checks[k]; });
      if (d.editing) return renderEdit(el, ctx);
      var count = items.filter(function (_, i) { return done[i]; }).length;
      var mins = items.reduce(function (a, x) { return a + (Number(x[2]) || 0); }, 0);
      var next = null;
      items.forEach(function (x, i) { if (!next && !done[i]) next = x; });
      var now = nowHM();
      var curIdx = -1;
      items.forEach(function (x, i) { if (x[0] <= now) curIdx = i; });
      el.innerHTML = '<div class="routine-head"><div><p>' + DAY[new Date().getDay()] + '요일 · ' + (set === 'weekday' ? '평일 루틴' : '주말 루틴') + ' · 약 ' + hours(mins) + '</p></div><strong class="routine-count" aria-live="polite">' + count + ' / ' + items.length + '</strong></div>' +
        '<div class="progress" style="margin-top:8px"><i style="width:' + (items.length ? count / items.length * 100 : 0) + '%"></i></div>' +
        '<p class="routine-next">다음: <strong>' + h(next ? next[0] + ' ' + next[1] : '오늘 루틴 완료') + '</strong></p>' +
        '<details class="fold" ' + (d.open !== false ? 'open' : '') + ' data-fold><summary>전체 루틴 펼치기</summary><ol class="routine-list">' +
        items.map(function (x, i) {
          return '<li' + (i === curIdx ? ' class="now"' : '') + '><label><input type="checkbox" data-item="' + i + '"' + (done[i] ? ' checked' : '') + '><span class="routine-time">' + h(x[0]) + '</span><span class="routine-task">' + h(x[1]) + '</span><small>' + h(x[2]) + '분</small></label></li>';
        }).join('') +
        '</ol></details><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><button type="button" class="btn small" data-edit>' + ctx.icon('edit') + '루틴 고치기</button><button type="button" class="btn small ghost" data-reset>오늘 체크 지우기</button></div>' +
        '<p class="data-note">파란 배경(#F5F9FF)은 이 기기 시각의 지금 시간대예요. (예시)가 붙은 줄은 자리표시자이고, 고치면 이 브라우저에 저장돼요.</p>';
      el.addEventListener('change', function (e) {
        var b = e.target.closest('[data-item]');
        if (!b) return;
        var c = d.checks[date] = d.checks[date] || {};
        c[b.dataset.item] = b.checked;
        ctx.save(d);
      });
      var fold = el.querySelector('[data-fold]');
      if (fold) fold.addEventListener('toggle', function (e) { d.open = e.target.open; ctx.saveQuiet(d); });
      el.querySelector('[data-edit]').addEventListener('click', function () { d.editing = true; d.editSet = set; ctx.save(d); });
      el.querySelector('[data-reset]').addEventListener('click', function () { delete d.checks[date]; ctx.save(d); ctx.toast('오늘 체크를 지웠어요'); });
      ctx.every(60000, function () { if (nowHM() !== now) ctx.rerender(); });
    }
  });

  function renderEdit(el, ctx) {
    var h = ctx.h, d = ctx.data, s = d.editSet || 'weekday', items = d.templates[s] || [];
    el.innerHTML = '<div class="segmented" role="group" aria-label="루틴 종류">' + [['weekday', '평일 (월~금)'], ['weekend', '주말 (토·일)']].map(function (x) {
      return '<button type="button" data-set="' + x[0] + '" class="' + (s === x[0] ? 'active' : '') + '">' + x[1] + '</button>';
    }).join('') + '</div>' +
      '<form data-routine-form><ul class="list" style="margin-top:8px">' + items.map(function (x, i) {
        return '<li style="flex-wrap:wrap"><input type="time" name="t' + i + '" value="' + h(x[0]) + '" style="max-width:110px" aria-label="시간"><input type="text" name="k' + i + '" value="' + h(x[1]) + '" style="flex:1;min-width:140px" aria-label="할 일"><input type="number" name="m' + i + '" value="' + h(x[2]) + '" min="5" max="600" step="5" style="max-width:80px" aria-label="분"><button type="button" class="icon-btn" data-del="' + i + '" aria-label="삭제">' + ctx.icon('trash') + '</button></li>';
      }).join('') + '</ul><div class="btn-row" style="justify-content:space-between;margin-top:8px"><button type="button" class="btn small" data-addrow>' + ctx.icon('plus') + '블록 추가</button><span><button type="button" class="btn small ghost" data-cancel>취소</button> <button class="btn small primary" type="submit">저장</button></span></div></form>' +
      '<p class="data-note">적은 내용은 저장을 누르기 전에도 이 브라우저에 남겨 두어요. (예시) 문구는 지우고 내 루틴으로 바꾸세요.</p>';
    function collect() {
      var f = el.querySelector('[data-routine-form]');
      return items.map(function (_, i) {
        return [f['t' + i].value || '09:00', (f['k' + i].value || '').trim() || '할 일', Number(f['m' + i].value) || 30];
      });
    }
    var timer = null;
    function quietSave() { d.templates[s] = collect(); ctx.saveQuiet(d); }
    el.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(quietSave, 250); });
    ctx.onCleanup(function () { clearTimeout(timer); });
    el.addEventListener('click', function (e) {
      var b;
      if ((b = e.target.closest('[data-set]'))) { d.templates[s] = collect(); d.editSet = b.dataset.set; ctx.save(d); }
      else if ((b = e.target.closest('[data-del]'))) { var c = collect(); c.splice(Number(b.dataset.del), 1); d.templates[s] = c.length ? c : [['09:00', '할 일', 30]]; ctx.save(d); }
      else if (e.target.closest('[data-addrow]')) { var c2 = collect(); c2.push(['18:00', '새 블록', 30]); d.templates[s] = c2; ctx.save(d); }
      else if (e.target.closest('[data-cancel]')) { d.editing = false; ctx.save(d); }
    });
    el.querySelector('[data-routine-form]').addEventListener('submit', function (e) {
      e.preventDefault();
      e.stopPropagation();
      d.templates[s] = collect().sort(function (a, b) { return a[0] < b[0] ? -1 : 1; });
      d.editing = false;
      ctx.save(d);
      ctx.toast('루틴을 저장했어요');
    });
  }
})();
