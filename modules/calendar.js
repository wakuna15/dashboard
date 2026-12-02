/* 캘린더 — 월요일 시작 월간, 오늘 파란 원, 구글 캘린더 삽입, .ics 가져오기 */
(function () {
  var viewYM = null;
  var selectedDate = null;
  var focusAdd = false;
  var WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'];

  function browserTz() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Seoul'; }
    catch (e) { return 'Asia/Seoul'; }
  }
  function forceMonth(url) {
    if (/[?&]mode=/i.test(url)) url = url.replace(/([?&])mode=[^&]*/i, '$1mode=MONTH');
    else url += (url.indexOf('?') >= 0 ? '&' : '?') + 'mode=MONTH';
    if (!/[?&]ctz=/.test(url)) url += '&ctz=' + encodeURIComponent(browserTz());
    if (!/[?&]hl=/.test(url)) url += '&hl=ko';
    return url;
  }
  function toEmbed(raw) {
    raw = String(raw || '').trim();
    if (!raw) return '';
    var m = raw.match(/src=["']([^"']+)["']/);
    if (m && /<iframe/i.test(raw)) raw = m[1];
    raw = raw.replace(/&amp;/g, '&');
    var id = null;
    if (/^https:\/\/calendar\.google\.com\/calendar\/(u\/\d+\/)?embed\?/.test(raw)) return forceMonth(raw);
    var ical = raw.match(/^https:\/\/calendar\.google\.com\/calendar\/ical\/([^/]+)\/(public|private-[^/]+)\/basic\.ics/);
    if (ical) id = decodeURIComponent(ical[1]);
    else if (/^[^\s@<>"'/]+@([\w-]+\.)+[a-z]{2,}$/i.test(raw)) id = raw;
    if (!id) return '';
    return forceMonth('https://calendar.google.com/calendar/embed?src=' + encodeURIComponent(id) + '&showTitle=0&showPrint=0');
  }
  function parseIcs(txt) {
    var lines = txt.replace(/\r/g, '').replace(/\n[ \t]/g, '').split('\n'), out = [], cur = null;
    lines.forEach(function (ln) {
      if (ln === 'BEGIN:VEVENT') cur = {};
      else if (ln === 'END:VEVENT') { if (cur && cur.date && cur.title) out.push(cur); cur = null; }
      else if (cur) {
        var k = ln.split(':')[0], v = ln.slice(ln.indexOf(':') + 1);
        if (/^SUMMARY/.test(k)) cur.title = v.replace(/\\,/g, ',').replace(/\\n/g, ' ').trim();
        else if (/^DTSTART/.test(k)) {
          var m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?)?(Z)?/);
          if (!m) return;
          var date = m[1] + '-' + m[2] + '-' + m[3], time = m[4] ? m[4] + ':' + m[5] : '';
          if (m[7] && m[4]) {
            var dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
            date = Dashboard.today(dt);
            time = ('0' + dt.getHours()).slice(-2) + ':' + ('0' + dt.getMinutes()).slice(-2);
          }
          cur.date = date;
          cur.time = time;
        }
      }
    });
    return out;
  }
  function plus(n) { var d = new Date(); d.setDate(d.getDate() + n); return Dashboard.today(d); }
  function allEvents(d, today) {
    var out = [];
    (d.events || []).forEach(function (e) { out.push({ id: e.id, date: e.date || today, time: e.time || '', title: e.title, src: 'manual' }); });
    (d.ics || []).forEach(function (e, i) { out.push({ id: 'ics-' + i, date: e.date, time: e.time || '', title: e.title, src: 'ics' }); });
    return out;
  }
  function monthCells(y, m) {
    var first = new Date(y, m, 1), startDow = (first.getDay() + 6) % 7;
    var start = new Date(y, m, 1 - startDow), days = [], i, dt;
    for (i = 0; i < 42; i++) { dt = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i); days.push(Dashboard.today(dt)); }
    if (days.slice(35).every(function (date) { return +date.slice(5, 7) !== m + 1; })) days = days.slice(0, 35);
    return days;
  }
  function ymKey(y, m) { return y + '-' + ('0' + (m + 1)).slice(-2); }

  var HELP = '<details class="help"><summary aria-label="삽입 주소 얻는 법">' + Dashboard.icon('info') + '</summary><div class="help-pop"><strong>구글 캘린더 삽입 주소 얻는 법 (PC)</strong><ol>' +
    '<li>calendar.google.com 접속 → 오른쪽 위 ⚙ <b>설정</b></li>' +
    '<li>왼쪽 <b>내 캘린더의 설정</b>에서 보여 줄 캘린더 선택</li>' +
    '<li><b>캘린더 통합</b> → <b>삽입 코드</b>의 &lt;iframe …&gt; 전체를 복사</li>' +
    '<li>이 카드의 입력칸에 붙여 넣고 <b>연결</b></li></ol>' +
    '<p style="margin-top:8px">삽입 화면은 <b>월간 보기</b>로 열려요.<br>· 캘린더 ID나 <b>공개 주소(iCal)</b>를 넣어도 돼요.<br>· <b>공개로 설정한 캘린더</b>는 누구에게나 보여요. 공개하지 않은 캘린더는 그 구글 계정으로 로그인한 브라우저에서만 보일 수 있어요.<br>· <b>비밀 주소(iCal)</b>는 비밀번호와 같아요. 다른 사람에게 보여 주지 마세요.</p></div></details>';

  Dashboard.registerModule({
    id: 'calendar',
    title: '캘린더',
    icon: 'calendar',
    size: 'half',
    description: '월요일에 시작하는 월간 달력. 날짜를 눌러 일정을 추가하고, 구글 캘린더와 .ics 도 붙일 수 있어요.',
    settings: [
      { key: 'embed', label: '구글 캘린더 삽입 주소', type: 'text', placeholder: 'https://calendar.google.com/calendar/embed?src=…', help: '삽입 코드 전체, embed 주소, 캘린더 ID, 공개 iCal 주소 중 하나를 넣으세요. 화면은 월간 보기로 열려요.' }
    ],
    defaults: function () {
      return {
        ics: [],
        events: [
          { id: 1, date: plus(0), time: '08:30', title: '오늘 일정 훑어보기 (예시)' },
          { id: 2, date: plus(0), time: '11:00', title: '더브리치 글감 정리 (예시)' },
          { id: 3, date: plus(0), time: '16:30', title: '경매 입찰 체크 (예시)' },
          { id: 4, date: plus(1), time: '09:00', title: '영어 공부 복습 (예시)' }
        ]
      };
    },
    render: function (el, ctx) {
      var h = ctx.h, d = ctx.data, today = ctx.today(), src = toEmbed(ctx.settings.embed);
      var now = new Date();
      if (!viewYM) viewYM = { y: now.getFullYear(), m: now.getMonth() };
      var cells = monthCells(viewYM.y, viewYM.m), evs = allEvents(d, today);
      var byDay = {};
      evs.forEach(function (e) { (byDay[e.date] = byDay[e.date] || []).push(e); });
      Object.keys(byDay).forEach(function (k) { byDay[k].sort(function (a, b) { return (a.time || '99') < (b.time || '99') ? -1 : 1; }); });
      var title = viewYM.y + '년 ' + (viewYM.m + 1) + '월';
      var monthKey = ymKey(viewYM.y, viewYM.m);
      var active = selectedDate || today;

      var split = !!document.querySelector('[data-type="schedule"]');
      function dayEvents(date) {
        return evs.filter(function (e) { return e.date === date; }).sort(function (a, b) { return (a.time || '99') < (b.time || '99') ? -1 : 1; });
      }
      function manualList(date, heading) {
        var list = dayEvents(date).filter(function (e) { return e.src === 'manual'; });
        return '<h3 class="cal-h">' + heading + '</h3>' +
          (list.length ? '<ul class="list">' + list.map(function (e) {
            return '<li><span class="routine-time" style="width:48px">' + h(e.time || '종일') + '</span><span class="grow">' + h(e.title) + '</span><button type="button" class="icon-btn" data-del="' + e.id + '" aria-label="일정 삭제">' + ctx.icon('trash') + '</button></li>';
          }).join('') + '</ul>' : '<p class="empty">이 날 직접 적은 일정이 없어요.</p>');
      }

      el.innerHTML =
        '<div class="cal-toolbar"><div class="cal-nav"><button type="button" class="btn small" data-cal="today">오늘</button>' +
        '<button type="button" class="icon-btn" data-cal="prev" aria-label="이전 달">' + ctx.icon('left') + '</button>' +
        '<button type="button" class="icon-btn" data-cal="next" aria-label="다음 달">' + ctx.icon('right') + '</button>' +
        '<strong class="cal-title" aria-live="polite">' + h(title) + '</strong></div></div>' +
        '<div class="cal-wrap"><section class="cal-month" aria-label="' + h(title) + ' 월간 달력">' +
        WEEKDAYS.map(function (w, i) { return '<div class="cal-weekday' + (i === 6 ? ' sun' : '') + '">' + w + '</div>'; }).join('') +
        cells.map(function (date) {
          var inMonth = date.slice(0, 7) === monthKey, isToday = date === today, isSel = date === active, list = byDay[date] || [];
          var compact = !!el.closest('.size-half');
          var showMax = compact ? 1 : 3;
          var more = list.length > showMax;
          var num = Number(date.slice(8, 10));
          var label = (date.slice(-2) === '01' ? (Number(date.slice(5, 7)) + '월 ') : '') + num;
          return '<div class="cal-day' + (isToday ? ' today' : '') + (isSel ? ' selected' : '') + (inMonth ? '' : ' outside') + '" data-day="' + h(date) + '" role="button" tabindex="0" aria-label="' + h(date) + ' 일정 ' + list.length + '개">' +
            '<div class="cal-day-head"><span class="cal-date">' + label + '</span>' +
            (list.length ? '<span class="cal-count">' + list.length + '</span>' : '') + '</div>' +
            list.slice(0, showMax).map(function (e) {
              return '<div class="cal-event ' + (e.src === 'ics' ? 'ics' : '') + '" title="' + h((e.time || '종일') + ' ' + e.title) + '"><span>' + (e.time ? h(e.time) + ' ' : '') + h(e.title) + '</span></div>';
            }).join('') +
            (more ? '<div class="cal-more">+' + (list.length - showMax) + '</div>' : '') +
            '</div>';
        }).join('') + '</section></div>' +
        '<p class="data-note">' + (split ? '날짜를 누르면 옆의 오늘 일정 카드가 그 날로 바뀌어요.' : '파란 동그라미는 오늘, 일요일 칸 이름은 빨강이에요. 날짜를 누르면 그 날에 일정을 추가할 수 있어요.') + ' (예시) 일정은 자리표시자예요.</p>' +
        (split ? '' : '<h3 class="cal-h">일정 추가</h3><form class="field" data-add><input type="date" name="date" value="' + h(active) + '" aria-label="날짜"><input type="time" name="time" value="09:00" style="max-width:120px" aria-label="시간"><input type="text" name="title" maxlength="80" placeholder="일정 이름 (예: 아침 점검)" aria-label="일정 이름"><button class="btn small primary" type="submit">추가</button></form>' +
          manualList(today, '오늘 일정 <span class="chip gray">직접 적는 목록</span>') +
          (active !== today ? manualList(active, '고른 날의 일정 <span class="chip gray">' + h(active) + '</span>') : '')) +
        (src
          ? '<h3 class="cal-h">구글 캘린더 <span class="chip gray">월간 보기</span></h3><iframe class="cal-frame cal-frame-month" src="' + h(src) + '" title="구글 캘린더 월간 보기" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe><div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px"><span class="small muted">구글 캘린더 삽입 화면 · 월간 보기</span><span>' + HELP + '</span></div>'
          : '<form class="stack" data-connect style="padding:12px;border:1px dashed var(--line);border-radius:10px;background:#FAFCFF;margin-top:14px"><div style="display:flex;justify-content:space-between;align-items:center"><strong class="small">구글 캘린더 연결 (월간 보기)</strong>' + HELP + '</div><div class="field"><input type="text" name="embed" placeholder="삽입 코드나 캘린더 주소를 붙여 넣기" aria-label="구글 캘린더 삽입 주소"><button class="btn primary small" type="submit">연결</button></div><p class="small muted">로그인 연동 없이, 캘린더의 삽입 코드만 있으면 돼요. 화면은 월간 보기로 열려요.</p></form>') +
        (function () {
          var up = (d.ics || []).filter(function (e) { return e.date >= today; }).sort(function (a, b) { return (a.date + (a.time || '')) < (b.date + (b.time || '')) ? -1 : 1; }).slice(0, 8);
          return '<h3 class="cal-h">ICS 파일 <span class="chip gray">가져오기</span></h3>' +
            (up.length ? '<ul class="list">' + up.map(function (e) { return '<li><span class="small muted" style="width:44px">' + h(e.date.slice(5).replace('-', '/')) + '</span><span class="routine-time" style="width:44px">' + h(e.time || '종일') + '</span><span class="grow small">' + h(e.title) + '</span></li>'; }).join('') + '</ul>' : '<p class="small muted">구글 캘린더에서 내려받은 .ics 파일을 가져오면 월간 달력과 상단 다음 일정에도 반영돼요. (반복 일정은 첫 일정만 읽어요)</p>') +
            '<label class="btn small" style="margin-top:6px">' + ctx.icon('upload') + 'ICS 파일 가져오기<input type="file" accept=".ics,text/calendar" hidden></label>' +
            (d.ics && d.ics.length ? ' <button type="button" class="btn small ghost" data-clear-ics>지우기</button>' : '');
        })();

      function shift(delta) {
        viewYM.m += delta;
        if (viewYM.m < 0) { viewYM.m = 11; viewYM.y--; }
        if (viewYM.m > 11) { viewYM.m = 0; viewYM.y++; }
        ctx.rerender();
      }
      el.querySelector('[data-cal="prev"]').addEventListener('click', function () { shift(-1); });
      el.querySelector('[data-cal="next"]').addEventListener('click', function () { shift(1); });
      el.querySelector('[data-cal="today"]').addEventListener('click', function () { viewYM = { y: now.getFullYear(), m: now.getMonth() }; selectedDate = today; ctx.rerender(); if (split) Dashboard.renderType('schedule'); });
      function pick(dayEl) {
        selectedDate = dayEl.dataset.day;
        focusAdd = true;
        ctx.rerender();
        if (split) Dashboard.renderType('schedule');
      }
      if (focusAdd && el.querySelector('[data-add]')) {
        focusAdd = false;
        var titleField = el.querySelector('[data-add] [name=title]');
        if (titleField) titleField.focus();
      }
      el.querySelectorAll('.cal-day[data-day]').forEach(function (dayEl) {
        dayEl.addEventListener('click', function () { pick(dayEl); });
        dayEl.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(dayEl); } });
      });
      var connect = el.querySelector('[data-connect]');
      if (connect) connect.addEventListener('submit', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var v = e.target.embed.value.trim();
        if (!toEmbed(v)) { ctx.toast('구글 캘린더 주소가 아니에요. ⓘ 안내를 확인해 주세요'); return; }
        var s = ctx.settings;
        s.embed = v;
        ctx.saveSettings(s);
        ctx.toast('캘린더를 연결했어요 · 월간 보기로 열려요');
      });
      var addForm = el.querySelector('[data-add]');
      if (addForm) addForm.addEventListener('submit', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var t = e.target.elements.namedItem('title').value.trim();
        if (!t) return;
        d.events.push({ id: Date.now(), date: e.target.elements.namedItem('date').value || today, time: e.target.elements.namedItem('time').value || '09:00', title: t });
        ctx.save(d);
      });
      el.onclick = function (e) {
        var b = e.target.closest('[data-del]');
        if (b) { d.events = d.events.filter(function (x) { return String(x.id) !== b.dataset.del; }); ctx.save(d); }
        else if (e.target.closest('[data-clear-ics]')) { d.ics = []; ctx.save(d); }
      };
      var file = el.querySelector('input[type=file]');
      if (file) file.addEventListener('change', function (e) {
        var f = e.target.files[0];
        if (!f) return;
        var r = new FileReader();
        r.onload = function () {
          var ev = parseIcs(String(r.result));
          if (!ev.length) { ctx.toast('일정을 찾지 못했어요. .ics 파일이 맞나요?'); return; }
          d.ics = ev.slice(0, 300);
          ctx.save(d);
          ctx.toast(ev.length + '개 일정을 가져왔어요');
        };
        r.readAsText(f);
      });
    }
  });

  function niceDay(date, todayStr) {
    if (!date || date === todayStr) return '오늘';
    var d = new Date();
    d.setDate(d.getDate() + 1);
    if (date === Dashboard.today(d)) return '내일';
    return Number(date.slice(5, 7)) + '월 ' + Number(date.slice(8, 10)) + '일';
  }

  Dashboard.registerModule({
    id: 'schedule',
    title: '오늘 일정',
    icon: 'clock',
    size: 'half',
    description: '캘린더에서 고른 날의 일정. 데스크톱에서는 달력 오른쪽 반 칸에 같은 높이로 붙어요.',
    defaults: function () { return {}; },
    render: function (el, ctx) {
      var h = ctx.h;
      var cal = Dashboard.findByType('calendar');
      if (!cal) {
        el.innerHTML = '<p class="empty">일정을 보려면 캘린더 모듈이 필요해요.</p><button type="button" class="btn small" data-action="add" data-type="calendar">캘린더 추가</button>';
        return;
      }
      var today = ctx.today();
      var active = selectedDate || today;
      var d = cal.data;
      if (!Array.isArray(d.events)) d.events = [];
      var evs = allEvents(d, today).filter(function (e) { return e.date === active; })
        .sort(function (a, b) { return (a.time || '99') < (b.time || '99') ? -1 : 1; });
      var label = niceDay(active, today);
      el.innerHTML =
        '<div class="sched-body">' +
        '<div class="sched-top"><strong>' + h(label) + '</strong>' +
        (active === today
          ? '<span class="chip">' + evs.length + '건</span>'
          : '<button type="button" class="btn small" data-sched-today>오늘로</button>') +
        '</div>' +
        '<form class="sched-add" data-add>' +
        '<input type="date" name="date" value="' + h(active) + '" aria-label="날짜">' +
        '<div class="field"><input type="time" name="time" value="09:00" aria-label="시간"><input type="text" name="title" maxlength="80" placeholder="일정 이름 (예: 아침 점검)" aria-label="일정 이름"><button class="btn small primary" type="submit">추가</button></div>' +
        '</form>' +
        '<div class="sched-list">' +
        (evs.length ? '<ul class="list">' + evs.map(function (e) {
          var manual = e.src === 'manual';
          return '<li><span class="routine-time">' + h(e.time || '종일') + '</span><span class="grow">' + h(e.title) + '</span>' +
            (manual ? '<button type="button" class="icon-btn" data-del="' + e.id + '" aria-label="일정 삭제">' + ctx.icon('trash') + '</button>' : '<span class="chip gray">ics</span>') +
            '</li>';
        }).join('') + '</ul>' : '<p class="empty">이 날 일정이 없어요. 위에서 추가하거나 달력에서 다른 날을 누르세요.</p>') +
        '</div>' +
        '<p class="data-note">달력의 날짜를 누르면 이 목록이 그 날로 바뀌어요.</p></div>';

      if (focusAdd) {
        focusAdd = false;
        var titleField = el.querySelector('[name=title]');
        if (titleField) titleField.focus();
      }
      var form = el.querySelector('[data-add]');
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var t = e.target.elements.namedItem('title').value.trim();
        if (!t) return;
        var date = e.target.elements.namedItem('date').value || today;
        selectedDate = date;
        d.events.push({ id: Date.now(), date: date, time: e.target.elements.namedItem('time').value || '09:00', title: t });
        Dashboard.commit(cal.item.uid);
        ctx.rerender();
      });
      el.onclick = function (e) {
        var b = e.target.closest('[data-del]');
        if (b) {
          d.events = d.events.filter(function (x) { return String(x.id) !== b.dataset.del; });
          Dashboard.commit(cal.item.uid);
          ctx.rerender();
        } else if (e.target.closest('[data-sched-today]')) {
          selectedDate = today;
          ctx.rerender();
          Dashboard.renderType('calendar');
        }
      };
    }
  });
})();
