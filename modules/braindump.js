/* 브레인덤프 — 떠오른 생각을 스티커로. 이 브라우저(localStorage)에만 저장돼요. */
(function () {
  var PRESETS = ['아이디어', '할일', '블로그', '메모'];
  var COLORS = ['#EAF3FF', '#E6F4EE', '#FFF4E0', '#FDEDEC', '#F3E8FD'];

  function stamp(iso, ctx) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var day = d.getFullYear() + '-' + ctx.pad(d.getMonth() + 1) + '-' + ctx.pad(d.getDate());
    var hm = ctx.pad(d.getHours()) + ':' + ctx.pad(d.getMinutes());
    if (day === ctx.today()) return hm;
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hm;
  }
  function tagsIn(text) {
    var found = [];
    String(text || '').replace(/#([^\s#]+)/g, function (_, tag) {
      if (found.indexOf(tag) < 0) found.push(tag);
      return '';
    });
    return found;
  }
  function plain(text) {
    return String(text || '').replace(/#([^\s#]+)/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function colorFor(id) {
    var n = 0, s = String(id || ''), i;
    for (i = 0; i < s.length; i++) n = (n + s.charCodeAt(i)) % COLORS.length;
    return COLORS[n];
  }
  function routineSet() {
    var w = new Date().getDay();
    return (w === 0 || w === 6) ? 'weekend' : 'weekday';
  }
  function nowHM(ctx) {
    var n = new Date();
    return ctx.pad(n.getHours()) + ':' + ctx.pad(n.getMinutes());
  }

  Dashboard.registerModule({
    id: 'braindump',
    title: '브레인덤프',
    icon: 'note',
    size: 'full',
    description: '떠오른 생각을 바로 붙이는 보드. Enter로 추가하고, 루틴으로 보낼 수 있어요.',
    defaults: function () {
      var now = new Date();
      var ago = new Date(now.getTime() - 50 * 60000);
      return {
        notes: [
          { id: 'ex-dump-1', text: '몰타 아침을 한 문장으로 적어두기 (예시)', tags: ['아이디어'], pinned: true, created: now.toISOString(), example: true },
          { id: 'ex-dump-2', text: '서울·몰타 시계 이야기로 블로그 초고 (예시)', tags: ['블로그'], pinned: false, created: ago.toISOString(), example: true }
        ],
        filter: '',
        composeTags: []
      };
    },
    render: function (el, ctx) {
      var h = ctx.h, d = ctx.data;
      if (!Array.isArray(d.notes)) d.notes = [];
      if (!Array.isArray(d.composeTags)) d.composeTags = [];
      var known = PRESETS.slice();
      d.notes.forEach(function (n) {
        (n.tags || []).forEach(function (t) { if (known.indexOf(t) < 0) known.push(t); });
      });
      var notes = d.notes.slice().sort(function (a, b) {
        if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
        return String(b.created) < String(a.created) ? -1 : 1;
      });
      var shown = notes.filter(function (n) { return !d.filter || (n.tags || []).indexOf(d.filter) >= 0; });

      el.innerHTML =
        '<form class="dump-capture" data-dump-add>' +
        '<label class="side-search dump-search">' + ctx.icon('edit') +
        '<input type="text" name="text" maxlength="280" value="' + h(d.draft || '') + '" placeholder="떠오른 생각을 적고 Enter (예: 아침 문장 #아이디어)" aria-label="생각 적기" autocomplete="off"></label>' +
        '<button class="btn small primary" type="submit">추가</button></form>' +
        '<div class="dump-chips" role="group" aria-label="붙일 태그">' +
        PRESETS.map(function (t) {
          var on = d.composeTags.indexOf(t) >= 0;
          return '<button type="button" class="hub-chip' + (on ? ' on' : '') + '" data-compose="' + h(t) + '">#' + h(t) + '</button>';
        }).join('') + '</div>' +
        '<div class="dump-chips" role="tablist" aria-label="태그 필터">' +
        '<button type="button" class="hub-chip' + (!d.filter ? ' on' : '') + '" data-filter="">전체 <small>' + notes.length + '</small></button>' +
        known.map(function (t) {
          var n = d.notes.filter(function (note) { return (note.tags || []).indexOf(t) >= 0; }).length;
          if (!n && PRESETS.indexOf(t) < 0) return '';
          return '<button type="button" class="hub-chip' + (d.filter === t ? ' on' : '') + '" data-filter="' + h(t) + '">#' + h(t) + ' <small>' + n + '</small></button>';
        }).join('') + '</div>' +
        (shown.length
          ? '<div class="dump-board">' + shown.map(function (n) {
            var editing = d.editingId === n.id;
            return '<article class="dump-note' + (n.pinned ? ' is-pinned' : '') + '" style="background:' + colorFor(n.id) + '" data-id="' + h(n.id) + '">' +
              '<div class="dump-meta"><time datetime="' + h(n.created || '') + '">' + h(stamp(n.created, ctx)) + '</time>' +
              (n.pinned ? '<span class="chip">고정</span>' : '') +
              (n.example ? '<span class="chip gray">예시</span>' : '') +
              (n.sent ? '<span class="chip green">루틴</span>' : '') + '</div>' +
              (editing
                ? '<textarea class="dump-edit" data-edit-text aria-label="생각 고치기">' + h(n.text) + '</textarea>'
                : '<p>' + h(n.text) + '</p>') +
              ((n.tags && n.tags.length) ? '<p class="dump-tags">' + n.tags.map(function (t) { return '<span class="chip gray">#' + h(t) + '</span>'; }).join(' ') + '</p>' : '') +
              '<div class="dump-actions">' +
              '<button type="button" class="icon-btn" data-act="edit" data-id="' + h(n.id) + '" aria-label="고치기" title="고치기">' + ctx.icon('edit') + '</button>' +
              '<button type="button" class="icon-btn' + (n.pinned ? ' on' : '') + '" data-act="pin" data-id="' + h(n.id) + '" aria-label="' + (n.pinned ? '고정 해제' : '고정') + '" title="고정">' + ctx.icon('pin') + '</button>' +
              '<button type="button" class="icon-btn" data-act="send" data-id="' + h(n.id) + '" aria-label="하루 루틴으로 보내기" title="하루 루틴·할 일로">' + ctx.icon('check') + '</button>' +
              '<button type="button" class="icon-btn" data-act="del" data-id="' + h(n.id) + '" aria-label="지우기" title="지우기">' + ctx.icon('trash') + '</button>' +
              '</div></article>';
          }).join('') + '</div>'
          : '<p class="empty">' + (d.filter ? '이 태그의 생각이 없어요.' : '아직 생각이 없어요. 위에 적고 Enter를 누르세요.') + '</p>') +
        '<p class="data-note">고정한 생각이 위로 가고, 나머지는 최근 것부터예요. #태그나 위의 칩으로 묶을 수 있어요. 체크 버튼은 오늘 루틴에 한 줄로 넣어요. 이 보드는 이 브라우저에만 저장돼요.</p>';

      function noteBy(id) {
        for (var i = 0; i < d.notes.length; i++) if (String(d.notes[i].id) === String(id)) return d.notes[i];
        return null;
      }
      var form = el.querySelector('[data-dump-add]');
      var field = form.querySelector('[name=text]');
      field.addEventListener('input', function () { d.draft = field.value; ctx.saveQuiet(d); });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var raw = field.value.trim();
        if (!raw) return;
        var tags = d.composeTags.slice();
        tagsIn(raw).forEach(function (t) { if (tags.indexOf(t) < 0) tags.push(t); });
        var text = plain(raw);
        if (!text) text = raw.replace(/#/g, '').trim();
        if (!text) return;
        d.notes.push({ id: 'dump-' + Date.now(), text: text, tags: tags, pinned: false, created: new Date().toISOString(), example: false });
        d.editingId = '';
        d.draft = '';
        ctx.save(d);
        ctx.toast('붙였어요');
      });
      el.onclick = function (e) {
        var chip = e.target.closest('[data-compose]');
        if (chip) {
          var t = chip.getAttribute('data-compose');
          var i = d.composeTags.indexOf(t);
          if (i >= 0) d.composeTags.splice(i, 1);
          else d.composeTags.push(t);
          ctx.save(d);
          return;
        }
        var filt = e.target.closest('[data-filter]');
        if (filt) { d.filter = filt.getAttribute('data-filter') || ''; ctx.save(d); return; }
        var btn = e.target.closest('[data-act]');
        if (!btn) return;
        var note = noteBy(btn.getAttribute('data-id'));
        if (!note) return;
        var act = btn.getAttribute('data-act');
        if (act === 'del') {
          d.notes = d.notes.filter(function (n) { return n !== note; });
          ctx.save(d);
          ctx.toast('생각을 지웠어요');
        } else if (act === 'pin') {
          note.pinned = !note.pinned;
          ctx.save(d);
        } else if (act === 'edit') {
          if (d.editingId === note.id) {
            var box = el.querySelector('[data-edit-text]');
            if (box) note.text = box.value.trim() || note.text;
            d.editingId = '';
          } else d.editingId = note.id;
          ctx.save(d);
        } else if (act === 'send') sendToRoutine(note);
      };
      var editor = el.querySelector('[data-edit-text]');
      if (editor) {
        editor.focus();
        editor.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            var note = noteBy(d.editingId);
            if (note) note.text = editor.value.trim() || note.text;
            d.editingId = '';
            ctx.save(d);
          }
        });
      }

      function sendToRoutine(note) {
        var found = Dashboard.findByType('routine');
        if (!found) { ctx.toast('하루 루틴 모듈을 추가하면 보낼 수 있어요'); return; }
        var set = routineSet();
        var data = found.data;
        data.templates = data.templates || { weekday: [], weekend: [] };
        data.templates[set] = data.templates[set] || [];
        data.templates[set].push([nowHM(ctx), note.text, 30]);
        data.templates[set].sort(function (a, b) { return a[0] < b[0] ? -1 : 1; });
        note.sent = true;
        Dashboard.commit(found.item.uid);
        ctx.save(d);
        ctx.toast('하루 루틴·할 일에 넣었어요');
      }
    }
  });
})();
