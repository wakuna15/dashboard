/* 뉴스 — 부동산 / 국장 / 미장. 공개 RSS를 브라우저에서 읽고, 실패하면 안내만 보여요. */
(function () {
  var TABS = [
    {
      id: 'realty',
      name: '부동산',
      feeds: [
        { name: '구글 뉴스 · 부동산', url: 'https://news.google.com/rss/search?q=' + encodeURIComponent('부동산 시장') + '&hl=ko&gl=KR&ceid=KR:ko' },
        { name: '매일경제 부동산', url: 'https://www.mk.co.kr/rss/50300009/' },
        { name: '한국경제 부동산', url: 'https://www.hankyung.com/feed/realestate' }
      ]
    },
    {
      id: 'krx',
      name: '국장',
      feeds: [
        { name: '구글 뉴스 · 코스피', url: 'https://news.google.com/rss/search?q=' + encodeURIComponent('코스피 증시') + '&hl=ko&gl=KR&ceid=KR:ko' },
        { name: '매일경제 증권', url: 'https://www.mk.co.kr/rss/30100041/' },
        { name: '한국경제 금융', url: 'https://www.hankyung.com/feed/finance' }
      ]
    },
    {
      id: 'us',
      name: '미장',
      feeds: [
        { name: '구글 뉴스 · 미국 증시', url: 'https://news.google.com/rss/search?q=' + encodeURIComponent('미국 증시 나스닥') + '&hl=ko&gl=KR&ceid=KR:ko' },
        { name: 'CNBC Finance', url: 'https://www.cnbc.com/id/10000664/device/rss/rss.html' }
      ]
    }
  ];
  var cache = {};

  function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { reject(new Error('timeout')); }, ms);
      promise.then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
    });
  }
  function decodeEntities(s) {
    return String(s || '')
      .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(+n); })
      .replace(/&#x([0-9a-f]+);/gi, function (_, n) { return String.fromCharCode(parseInt(n, 16)); })
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'");
  }
  function cleanTitle(s) {
    var t = decodeEntities(s).replace(/<[^>]+>/g, ' ');
    t = decodeEntities(t);
    return t.replace(/\s+/g, ' ').trim();
  }
  function childText(node, names) {
    var kids = node.children || [];
    for (var i = 0; i < kids.length; i++) {
      var local = (kids[i].localName || kids[i].tagName || '').toLowerCase();
      if (names.indexOf(local) >= 0) return (kids[i].textContent || '').trim();
    }
    return '';
  }
  function parseFeedXml(text) {
    var doc = new DOMParser().parseFromString(text, 'text/xml');
    if (!doc || doc.querySelector('parsererror')) return [];
    var items = [];
    Array.prototype.forEach.call(doc.getElementsByTagName('item'), function (node) {
      var title = cleanTitle(childText(node, ['title']));
      var link = childText(node, ['link']);
      var date = childText(node, ['pubdate', 'date']);
      if (title) items.push({ title: title, link: link, date: date });
    });
    if (!items.length) {
      Array.prototype.forEach.call(doc.getElementsByTagName('entry'), function (node) {
        var title = cleanTitle(childText(node, ['title']));
        var linkEl = node.getElementsByTagName('link')[0];
        var link = linkEl ? (linkEl.getAttribute('href') || linkEl.textContent || '') : '';
        var date = childText(node, ['updated', 'published']);
        if (title) items.push({ title: title, link: link, date: date });
      });
    }
    return items;
  }
  function fetchRss2Json(url) {
    var api = 'https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(url);
    return withTimeout(fetch(api), 8000).then(function (r) {
      if (!r.ok) throw new Error('http');
      return r.json();
    }).then(function (j) {
      if (!j || j.status !== 'ok' || !j.items || !j.items.length) throw new Error('empty');
      return j.items.map(function (it) {
        return { title: cleanTitle(it.title), link: it.link || '', date: it.pubDate || '' };
      }).filter(function (it) { return it.title; });
    });
  }
  function fetchProxy(url) {
    var proxies = [
      'https://api.allorigins.win/raw?url=' + encodeURIComponent(url),
      'https://corsproxy.io/?' + encodeURIComponent(url)
    ];
    function attempt(i) {
      if (i >= proxies.length) return Promise.reject(new Error('proxy'));
      return withTimeout(fetch(proxies[i]), 8000).then(function (r) {
        if (!r.ok) throw new Error('http');
        return r.text();
      }).then(function (text) {
        var items = parseFeedXml(text);
        if (!items.length) throw new Error('empty');
        return items;
      }).catch(function () { return attempt(i + 1); });
    }
    return attempt(0);
  }
  function loadTab(tab) {
    function tryFeeds(fetcher, i) {
      if (i >= tab.feeds.length) return Promise.reject(new Error('all'));
      var f = tab.feeds[i];
      return fetcher(f.url).then(function (items) {
        if (!items || !items.length) throw new Error('empty');
        return { source: f.name, items: items.slice(0, 8), at: new Date().toISOString() };
      }).catch(function () { return tryFeeds(fetcher, i + 1); });
    }
    return tryFeeds(fetchRss2Json, 0).catch(function () { return tryFeeds(fetchProxy, 0); });
  }
  function ago(iso) {
    if (!iso) return '';
    var t = new Date(iso).getTime();
    if (isNaN(t)) return '';
    var m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return '방금';
    if (m < 60) return m + '분 전';
    if (m < 1440) return Math.floor(m / 60) + '시간 전';
    var d = new Date(t);
    return (d.getMonth() + 1) + '/' + d.getDate();
  }
  function tabById(id) {
    for (var i = 0; i < TABS.length; i++) if (TABS[i].id === id) return TABS[i];
    return TABS[0];
  }

  Dashboard.registerModule({
    id: 'news',
    title: '뉴스',
    icon: 'news',
    size: 'half',
    description: '부동산, 국장, 미장 헤드라인과 링크. 공개 RSS를 그때그때 불러와요.',
    defaults: function () { return { tab: 'realty' }; },
    render: function (el, ctx) {
      var h = ctx.h;
      var d = ctx.data;
      var tab = tabById(d.tab || 'realty');
      el.innerHTML = '<div class="segmented" role="tablist" aria-label="뉴스 분야">' + TABS.map(function (t) {
        var on = t.id === tab.id;
        return '<button type="button" role="tab" data-tab="' + t.id + '" class="' + (on ? 'active' : '') + '" aria-selected="' + on + '">' + t.name + '</button>';
      }).join('') + '</div><div data-list style="margin-top:8px"><p class="muted small">헤드라인을 불러오고 있어요…</p></div><p class="data-note" data-note></p>';

      function showError() {
        var list = el.querySelector('[data-list]');
        var note = el.querySelector('[data-note]');
        if (!list) return;
        list.innerHTML = '<p class="empty">헤드라인을 불러오지 못했어요. 연결을 확인한 뒤 다시 시도해 주세요.</p><button type="button" class="btn small" data-retry>다시 불러오기</button>';
        if (note) note.textContent = '가짜 헤드라인은 보여 주지 않아요. 공개 RSS가 응답하면 제목과 링크만 띄워요.';
        var retry = list.querySelector('[data-retry]');
        if (retry) retry.addEventListener('click', function () { delete cache[tab.id]; paint(true); });
      }
      function paint(force) {
        var list = el.querySelector('[data-list]');
        var note = el.querySelector('[data-note]');
        var hit = cache[tab.id];
        if (!force && hit && Date.now() - hit.at < 10 * 60 * 1000) return draw(hit.result);
        if (list) list.innerHTML = '<p class="muted small">헤드라인을 불러오고 있어요…</p>';
        loadTab(tab).then(function (result) {
          if (!el.isConnected) return;
          cache[tab.id] = { at: Date.now(), result: result };
          draw(result);
        }).catch(function () { if (el.isConnected) showError(); });
      }
      function draw(result) {
        var list = el.querySelector('[data-list]');
        var note = el.querySelector('[data-note]');
        if (!list) return;
        if (!result || !result.items || !result.items.length) { showError(); return; }
        list.innerHTML = '<ol class="list news-list">' + result.items.map(function (it, i) {
          var url = ctx.safeUrl(it.link);
          return '<li><span class="news-rank">' + (i + 1) + '</span><span class="grow">' +
            (url ? '<a href="' + h(url) + '" target="_blank" rel="noopener noreferrer">' + h(it.title) + '</a>' : h(it.title)) +
            '<small>' + h(result.source) + (it.date ? ' · ' + h(ago(it.date)) : '') + '</small></span></li>';
        }).join('') + '</ol>';
        if (note) note.textContent = '출처: ' + result.source + ' 공개 RSS · 제목과 링크만 · ' + ago(result.at) + ' 불러옴';
      }
      el.querySelector('[role="tablist"]').addEventListener('click', function (e) {
        var b = e.target.closest('[data-tab]');
        if (!b || b.dataset.tab === tab.id) return;
        d.tab = b.dataset.tab;
        ctx.save(d);
      });
      paint(false);
    }
  });

  window.NewsFeed = {
    count: function () {
      var n = 0, k;
      for (k in cache) if (cache[k] && cache[k].result && cache[k].result.items) n += cache[k].result.items.length;
      return n;
    },
    items: function () {
      var out = [], k;
      for (k in cache) {
        var hit = cache[k];
        if (!hit || !hit.result || !hit.result.items) continue;
        hit.result.items.forEach(function (it) {
          out.push({ title: it.title, link: it.link, source: hit.result.source });
        });
      }
      return out;
    },
    ensure: function () {
      return Promise.all(TABS.map(function (t) {
        return loadTab(t).then(function (res) {
          cache[t.id] = { at: Date.now(), result: res };
          return res;
        }).catch(function () { return null; });
      }));
    }
  };
})();
