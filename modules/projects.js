/* 블로그·프로젝트 — 이름, 마감, 다음 단계, 메모, 진행률 */
(function () {
  function plus(days) { var d = new Date(); d.setDate(d.getDate() + days); return Dashboard.today(d); }
  function dday(due, today) {
    if (!due) return '';
    var n = Math.round((new Date(due + 'T00:00:00') - new Date(today + 'T00:00:00')) / 864e5);
    return n === 0 ? 'D-day' : n > 0 ? 'D-' + n : 'D+' + (-n);
  }
  Dashboard.registerModule({
    id: 'projects',
    title: '블로그·프로젝트 진행상황',
    icon: 'flag',
    size: 'full',
    description: '이름, 마감, 다음 단계, 메모, 진행률을 적는 카드. 더브리치와 동유럽 여행 페이지가 예시로 들어 있어요.',
    defaults: function () {
      return {
        projects: [
          { id: 1, name: '더브리치', due: plus(21), next: '12/28 07:06 수도권 전철 증편 첫 글 포함 4편 발행 예정 (종신보험 불완전판매·청년 전월세 대출·종이팩 분리배출 의무화)', memo: '12/27에 아고다 숙소 취소 환불 논란, 연말 자동차보험 임시운전자 특약, 제주 폭설 결항 시 숙박비, 건강기능식품 원료 재평가까지 총 4편을 07:42~19:34 KST에 모두 발행했어요. 최신 글은 건강기능식품 기능성 원료 9종 재평가예요. 12/28은 수도권 전철 증편, 종신보험 불완전판매, 2027 청년 전월세 대출 확대(부동산), 종이팩 분리배출 의무화까지 4편을 07:06~19:12 분산 일정으로 발행할 예정이에요.', progress: 50 },
          { id: 2, example: true, name: '동유럽 여행 페이지', due: plus(50), next: '도시 목록 초안 적기 (예시)', memo: '여행 페이지 진행 카드예요. 내용은 자리표시자입니다. (예시)', progress: 15 }
        ]
      };
    },
    render: function (el, ctx) {
      var h = ctx.h, d = ctx.data, t = ctx.today();
      d.projects = d.projects || [];
      el.innerHTML = (d.projects.length ? d.projects.map(function (p) {
        var pct = Math.max(0, Math.min(100, Number(p.progress) || 0));
        var dd = dday(p.due, t);
        var late = p.due && p.due < t && pct < 100;
        return '<article class="proj" data-id="' + p.id + '"><div class="proj-head">' +
          '<input class="plain-input" type="text" data-k="name" value="' + h(p.name) + '" maxlength="60" aria-label="프로젝트 이름">' +
          '<span style="display:flex;gap:6px;align-items:center;flex:none">' +
          (p.example ? '<span class="chip gray" data-example>예시</span>' : '') +
          (pct === 100 ? '<span class="chip green">완료</span>' : late ? '<span class="chip red">마감 지남 ' + h(dd) + '</span>' : dd ? '<span class="chip">' + h(dd) + '</span>' : '') +
          '<button type="button" class="icon-btn" data-del aria-label="프로젝트 삭제">' + ctx.icon('trash') + '</button></span></div>' +
          '<div class="range-row"><span class="small muted">진행률</span><input type="range" min="0" max="100" step="5" data-k="progress" value="' + pct + '" aria-label="진행률"><b data-pct>' + pct + '%</b></div>' +
          '<div class="progress"><i data-bar style="width:' + pct + '%"></i></div>' +
          '<div class="proj-grid"><label class="small" for="due-' + p.id + '">마감</label><input id="due-' + p.id + '" type="date" data-k="due" value="' + h(p.due || '') + '" aria-label="마감">' +
          '<label class="small" for="next-' + p.id + '">다음 단계</label><input id="next-' + p.id + '" type="text" data-k="next" value="' + h(p.next || '') + '" maxlength="120" aria-label="다음 단계">' +
          '<label class="small" for="memo-' + p.id + '">메모</label><textarea id="memo-' + p.id + '" data-k="memo" maxlength="500" aria-label="메모">' + h(p.memo || '') + '</textarea></div></article>';
      }).join('') : '<p class="empty">프로젝트가 없어요. 아래에서 추가해 보세요.</p>') +
        '<form class="field section-gap" data-addp><input type="text" name="name" maxlength="60" placeholder="새 프로젝트 이름" aria-label="새 프로젝트 이름"><input type="date" name="due" style="max-width:160px" aria-label="마감"><button class="btn primary small" type="submit">프로젝트 추가</button></form>' +
        '<p class="data-note">(예시) 칩이 있는 카드는 자리표시자예요. 글을 고치면 칩이 사라지고, 이 브라우저에 저장돼요.</p>';

      function find(id) { return d.projects.find(function (p) { return String(p.id) === String(id); }); }
      var timer = null;
      function commitCard(art) {
        if (!art) return;
        var p = find(art.dataset.id);
        if (!p) return;
        art.querySelectorAll('[data-k]').forEach(function (input) {
          if (input.dataset.k === 'progress') p.progress = Number(input.value) || 0;
          else p[input.dataset.k] = input.value;
        });
        p.example = false;
        var chip = art.querySelector('[data-example]');
        if (chip) chip.remove();
        var pct = Math.max(0, Math.min(100, Number(p.progress) || 0));
        var label = art.querySelector('[data-pct]');
        var bar = art.querySelector('[data-bar]');
        if (label) label.textContent = pct + '%';
        if (bar) bar.style.width = pct + '%';
        ctx.saveQuiet(d);
      }
      el.addEventListener('input', function (e) {
        var input = e.target.closest('[data-k]');
        if (!input) return;
        var art = input.closest('[data-id]');
        if (input.dataset.k === 'progress') commitCard(art);
        else { clearTimeout(timer); timer = setTimeout(function () { commitCard(art); }, 250); }
      });
      el.addEventListener('change', function (e) {
        var input = e.target.closest('[data-k]');
        if (input) commitCard(input.closest('[data-id]'));
      });
      ctx.onCleanup(function () { clearTimeout(timer); });
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-del]');
        if (!b) return;
        var art = b.closest('[data-id]');
        var p = find(art.dataset.id);
        if (p && (p.name || p.memo || p.next) && !confirm('이 프로젝트를 지울까요?')) return;
        d.projects = d.projects.filter(function (x) { return String(x.id) !== art.dataset.id; });
        ctx.save(d);
      });
      el.querySelector('[data-addp]').addEventListener('submit', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var name = e.target.elements.namedItem('name').value.trim();
        if (!name) return;
        d.projects.push({ id: Date.now(), example: false, name: name, due: e.target.due.value, next: '', memo: '', progress: 0 });
        ctx.save(d);
      });
    }
  });
})();
