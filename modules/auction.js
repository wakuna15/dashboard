/* 경매 — 직접 적는 두 표. 낙찰가율은 낙찰가 ÷ 감정가. 사이트를 긁어오지 않아요. */
(function () {
  function parseNum(s) {
    var t = String(s == null ? '' : s).replace(/[^\d.]/g, '');
    if (!t) return null;
    var n = Number(t);
    return isFinite(n) ? n : null;
  }
  function formatNum(n) {
    if (n == null || n === '') return '';
    return Number(n).toLocaleString('ko-KR');
  }
  function ratio(appraisal, winning) {
    if (!appraisal || !winning) return null;
    return Math.round(winning / appraisal * 1000) / 10;
  }
  function dirty(row) {
    return !!(row.caseNo || row.item || row.memo || row.court || row.appraisal || row.winning || row.bidders || row.minPrice || row.bidPrice);
  }

  Dashboard.registerModule({
    id: 'auction',
    title: '경매',
    icon: 'auction',
    size: 'full',
    description: '전날 낙찰과 오늘 입찰을 직접 적는 표. 낙찰가율은 자동으로 계산돼요.',
    defaults: function () {
      return {
        won: [{
          id: 1, example: true, caseNo: '2026타경10000', item: '아파트 (예시)',
          appraisal: 500000000, winning: 410000000, bidders: 8,
          memo: '예시 행입니다. 실제 사건이 아니에요.'
        }],
        bids: [{
          id: 1, example: true, court: '○○지방법원 (예시)', caseNo: '2026타경20000',
          item: '오피스텔 (예시)', minPrice: 280000000, bidPrice: 300000000,
          checks: { deposit: false, idCard: false, stamp: false }
        }]
      };
    },
    render: function (el, ctx) {
      var h = ctx.h, d = ctx.data;
      d.won = d.won || [];
      d.bids = d.bids || [];
      function rateText(row) {
        var r = ratio(row.appraisal, row.winning);
        return r == null ? '—' : r.toFixed(1) + '%';
      }
      function wonRows() {
        return d.won.map(function (row) {
          return '<tr data-table="won" data-id="' + row.id + '">' +
            '<td data-label="사건번호"><input type="text" data-k="caseNo" value="' + h(row.caseNo || '') + '" aria-label="사건번호">' + (row.example ? ' <span class="chip gray" data-example>예시</span>' : '') + '</td>' +
            '<td data-label="물건"><input type="text" data-k="item" value="' + h(row.item || '') + '" aria-label="물건"></td>' +
            '<td data-label="감정가"><input type="text" inputmode="numeric" data-k="appraisal" data-num="1" value="' + h(formatNum(row.appraisal)) + '" aria-label="감정가"></td>' +
            '<td data-label="낙찰가"><input type="text" inputmode="numeric" data-k="winning" data-num="1" value="' + h(formatNum(row.winning)) + '" aria-label="낙찰가"></td>' +
            '<td data-label="낙찰가율"><strong data-rate>' + rateText(row) + '</strong></td>' +
            '<td data-label="응찰자 수"><input type="text" inputmode="numeric" data-k="bidders" data-num="1" value="' + h(formatNum(row.bidders)) + '" aria-label="응찰자 수"></td>' +
            '<td data-label="메모"><input type="text" data-k="memo" value="' + h(row.memo || '') + '" aria-label="메모"></td>' +
            '<td data-label=""><button type="button" class="icon-btn" data-del aria-label="행 삭제">' + ctx.icon('trash') + '</button></td></tr>';
        }).join('');
      }
      function checks(row) {
        var c = row.checks || {};
        return '<div class="check-pills">' +
          '<label><input type="checkbox" data-check="deposit"' + (c.deposit ? ' checked' : '') + '>보증금</label>' +
          '<label><input type="checkbox" data-check="idCard"' + (c.idCard ? ' checked' : '') + '>신분증</label>' +
          '<label><input type="checkbox" data-check="stamp"' + (c.stamp ? ' checked' : '') + '>도장</label></div>';
      }
      function bidRows() {
        return d.bids.map(function (row) {
          return '<tr data-table="bids" data-id="' + row.id + '">' +
            '<td data-label="법원"><input type="text" data-k="court" value="' + h(row.court || '') + '" aria-label="법원">' + (row.example ? ' <span class="chip gray" data-example>예시</span>' : '') + '</td>' +
            '<td data-label="사건번호"><input type="text" data-k="caseNo" value="' + h(row.caseNo || '') + '" aria-label="사건번호"></td>' +
            '<td data-label="물건"><input type="text" data-k="item" value="' + h(row.item || '') + '" aria-label="물건"></td>' +
            '<td data-label="최저가"><input type="text" inputmode="numeric" data-k="minPrice" data-num="1" value="' + h(formatNum(row.minPrice)) + '" aria-label="최저가"></td>' +
            '<td data-label="입찰 예정가"><input type="text" inputmode="numeric" data-k="bidPrice" data-num="1" value="' + h(formatNum(row.bidPrice)) + '" aria-label="입찰 예정가"></td>' +
            '<td data-label="준비물">' + checks(row) + '</td>' +
            '<td data-label=""><button type="button" class="icon-btn" data-del aria-label="행 삭제">' + ctx.icon('trash') + '</button></td></tr>';
        }).join('');
      }
      el.innerHTML =
        '<h3 class="cal-h">전날 낙찰 정리</h3><div class="table-scroll"><table class="sum-table edit-table"><thead><tr>' +
        '<th>사건번호</th><th>물건</th><th>감정가</th><th>낙찰가</th><th title="낙찰가 ÷ 감정가">낙찰가율</th><th>응찰자 수</th><th>메모</th><th></th>' +
        '</tr></thead><tbody>' + (wonRows() || '<tr><td colspan="8" class="muted">행이 없어요.</td></tr>') + '</tbody></table></div>' +
        '<button type="button" class="btn small section-gap" data-add="won">' + ctx.icon('plus') + '낙찰 행 추가</button>' +
        '<h3 class="cal-h">오늘 입찰 물건 정리</h3><div class="table-scroll"><table class="sum-table edit-table"><thead><tr>' +
        '<th>법원</th><th>사건번호</th><th>물건</th><th>최저가</th><th>입찰 예정가</th><th>보증금·신분증·도장</th><th></th>' +
        '</tr></thead><tbody>' + (bidRows() || '<tr><td colspan="7" class="muted">행이 없어요.</td></tr>') + '</tbody></table></div>' +
        '<button type="button" class="btn small section-gap" data-add="bids">' + ctx.icon('plus') + '입찰 행 추가</button>' +
        '<p class="data-note">직접 적는 표예요. 경매 사이트를 긁어오지 않아요. 낙찰가율은 낙찰가 ÷ 감정가로 바로 계산돼요. (예시) 행은 가짜 숫자예요.</p>';

      function findRow(table, id) {
        return (d[table] || []).find(function (r) { return String(r.id) === String(id); });
      }
      var timer = null;
      function write(input, format) {
        var tr = input.closest('tr');
        if (!tr) return;
        var row = findRow(tr.dataset.table, tr.dataset.id);
        if (!row) return;
        if (input.dataset.check) {
          row.checks = row.checks || {};
          row.checks[input.dataset.check] = input.checked;
        } else if (input.dataset.num) {
          row[input.dataset.k] = parseNum(input.value);
          if (format) input.value = formatNum(row[input.dataset.k]);
        } else if (input.dataset.k) row[input.dataset.k] = input.value;
        row.example = false;
        var chip = tr.querySelector('[data-example]');
        if (chip) chip.remove();
        var rateEl = tr.querySelector('[data-rate]');
        if (rateEl) {
          var r = ratio(row.appraisal, row.winning);
          rateEl.textContent = r == null ? '—' : r.toFixed(1) + '%';
        }
      }
      function flush() { ctx.saveQuiet(d); }
      el.addEventListener('input', function (e) {
        var input = e.target.closest('[data-k]');
        if (!input) return;
        write(input, false);
        clearTimeout(timer);
        timer = setTimeout(flush, 250);
      });
      el.addEventListener('change', function (e) {
        var input = e.target.closest('[data-k], [data-check]');
        if (!input) return;
        write(input, true);
        flush();
      });
      ctx.onCleanup(function () { clearTimeout(timer); });
      el.addEventListener('click', function (e) {
        var add = e.target.closest('[data-add]');
        var del = e.target.closest('[data-del]');
        if (add) {
          if (add.dataset.add === 'won') d.won.push({ id: Date.now(), example: false, caseNo: '', item: '', appraisal: null, winning: null, bidders: null, memo: '' });
          else d.bids.push({ id: Date.now(), example: false, court: '', caseNo: '', item: '', minPrice: null, bidPrice: null, checks: { deposit: false, idCard: false, stamp: false } });
          ctx.save(d);
        } else if (del) {
          var tr = del.closest('tr');
          var row = findRow(tr.dataset.table, tr.dataset.id);
          if (row && dirty(row) && !confirm('이 행을 지울까요?')) return;
          d[tr.dataset.table] = d[tr.dataset.table].filter(function (r) { return String(r.id) !== tr.dataset.id; });
          ctx.save(d);
        }
      });
    }
  });
})();
