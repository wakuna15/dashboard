/*
 * 소피의 대시보드 엔진
 * 모듈 등록, 화면 배치, localStorage 저장, 사이드바·카드 끌어서 정렬
 */
(function () {
  'use strict';
  var CFG = window.DASHBOARD_CONFIG || {};
  var STORE_KEY = 'sophie-dashboard:v1';
  var registry = {};
  var registryOrder = [];
  var state = null;
  var cleanups = {};
  var editing = false;
  var menuEdit = false;

  function h(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clone(o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); }
  function uid(type) { return type + '-' + Math.random().toString(36).slice(2, 8); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function safeUrl(u) {
    try { var x = new URL(u, location.href); return /^https?:$/.test(x.protocol) ? x.href : ''; }
    catch (e) { return ''; }
  }
  var ICONS = {
    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    grid: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect x="13" y="10" width="8" height="11" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/>',
    tiles: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
    news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2h-1M8 9h5M8 13h5M8 16h3"/>',
    check: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m7 12 3 3 7-7"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18M8 15h1m6 0h1m-8 3h1"/>',
    routine: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/><path d="M4 4l2 2M20 4l-2 2"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
    note: '<path d="M5 3h10l4 4v14H5zM14 3v5h5M8 12h8M8 16h6"/>',
    quote: '<path d="M8 17c-2-1-3-3-3-5a3 3 0 0 1 3-3V6c-3 0-5 2-5 5 0 3 2 5 5 6zm9 0c-2-1-3-3-3-5a3 3 0 0 1 3-3V6c-3 0-5 2-5 5 0 3 2 5 5 6z"/>',
    star: '<polygon points="12 3.2 14.6 8.8 20.6 9.4 16.1 13.5 17.5 19.4 12 16.3 6.5 19.4 7.9 13.5 3.4 9.4 9.4 8.8"/>',
    settings: '<path d="m9 3 1-1h4l1 1 .5 2 2 1.2 2.1-.6 1.4 2.4-.6 1.9v2.3l.6 1.8-1.4 2.5-2.1-.5-2 1.2-.5 2-1 1h-4l-1-1-.5-2-2-1.2-2.1.5L3 13.1l.6-1.8V9L3 7.1l1.4-2.4 2.1.6 2-1.2z"/><circle cx="12" cy="10.5" r="3"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    up: '<path d="m6 15 6-6 6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    left: '<path d="m15 6-6 6 6 6"/>',
    right: '<path d="m9 6 6 6-6 6"/>',
    expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    edit: '<path d="m16 3 5 5-12 12-6 1 1-6zM13 6l5 5"/>',
    trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>',
    refresh: '<path d="M20 7v5h-5M4 17v-5h5M6.1 6A8 8 0 0 1 20 12M4 12a8 8 0 0 0 13.9 6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
    upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5"/>',
    drag: '<path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01"/>',
    external: '<path d="M15 3h6v6M21 3l-9 9M9 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"/>',
    auction: '<path d="M14 4 4 14l2 2 10-10zM12 6l6 6M3 20h12"/><path d="m15 13 6 6"/>',
    bot: '<rect x="5" y="8" width="14" height="11" rx="2"/><path d="M12 8V5M9 4h6M9 13h.01M15 13h.01M9 16h6"/>',
    pin: '<path d="M9 3h6l-1 6 3 2v2H7v-2l3-2zM12 13v8"/>'
  };
  function icon(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.grid) + '</svg>';
  }
  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  function registerModule(def) {
    if (!def || !def.id || typeof def.render !== 'function') { console.error('모듈에는 id와 render가 필요해요', def); return; }
    if (registry[def.id]) { console.warn('같은 id의 모듈이 이미 있어요: ' + def.id); return; }
    def.title = def.title || def.id;
    def.icon = def.icon || 'grid';
    def.size = def.size || 'half';
    registry[def.id] = def;
    registryOrder.push(def.id);
  }

  function defaultState() {
    var prof = CFG.profile || { name: '소피', role: '몰타 · 서울' };
    var s = { version: 1, configVersion: CFG.version || 1, layout: [], data: {}, settings: {}, profile: { name: prof.name, role: prof.role } };
    (CFG.modules || []).forEach(function (m) {
      if (m.on === false || !registry[m.id]) return;
      var u = m.id;
      s.layout.push({ uid: u, type: m.id, size: m.size || registry[m.id].size });
      if (m.settings) s.settings[u] = JSON.parse(JSON.stringify(m.settings));
    });
    return s;
  }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(STORE_KEY));
      if (s && Array.isArray(s.layout)) {
        s = normalize(s);
        if ((s.configVersion || 1) !== (CFG.version || 1)) {
          var d = defaultState();
          s.layout = d.layout;
          s.configVersion = d.configVersion;
          Object.keys(d.settings).forEach(function (k) { s.settings[k] = d.settings[k]; });
        }
        return s;
      }
    } catch (e) {}
    return defaultState();
  }
  function normalize(s) {
    s.data = s.data || {};
    s.settings = s.settings || {};
    s.profile = s.profile || { name: '소피', role: '몰타 · 서울' };
    s.layout = (s.layout || []).filter(function (it) {
      if (!it || !it.uid || !it.type) return false;
      if (it.type === 'hub') {
        delete s.data[it.uid];
        delete s.settings[it.uid];
        return false;
      }
      return true;
    });
    if (!s.calendarHalfApplied) {
      s.layout.forEach(function (it) { if (it.type === 'calendar') it.size = 'half'; });
      s.calendarHalfApplied = true;
    }
    if (!s.scheduleBesideApplied) {
      var calAt = s.layout.findIndex(function (it) { return it.type === 'calendar'; });
      var schAt = s.layout.findIndex(function (it) { return it.type === 'schedule'; });
      if (schAt >= 0 && calAt >= 0 && schAt !== calAt + 1) {
        var moved = s.layout.splice(schAt, 1)[0];
        moved.size = 'half';
        calAt = s.layout.findIndex(function (it) { return it.type === 'calendar'; });
        s.layout.splice(calAt + 1, 0, moved);
      } else if (schAt < 0) {
        var card = { uid: 'schedule', type: 'schedule', size: 'half' };
        if (calAt >= 0) s.layout.splice(calAt + 1, 0, card);
        else s.layout.push(card);
      }
      s.scheduleBesideApplied = true;
    }
    if (!s.brainDumpApplied) {
      if (!s.layout.some(function (it) { return it.type === 'braindump'; })) {
        var after = s.layout.findIndex(function (it) { return it.type === 'schedule'; });
        if (after < 0) after = s.layout.findIndex(function (it) { return it.type === 'calendar'; });
        var dump = { uid: 'braindump', type: 'braindump', size: 'full' };
        if (after >= 0) s.layout.splice(after + 1, 0, dump);
        else s.layout.push(dump);
      }
      s.brainDumpApplied = true;
    }
    if (!s.adviceTopApplied) {
      var advAt = s.layout.findIndex(function (it) { return it.type === 'advice'; });
      var sumAt = s.layout.findIndex(function (it) { return it.type === 'summary'; });
      if (advAt < 0) {
        var adviceCard = { uid: 'advice', type: 'advice', size: 'full' };
        if (sumAt >= 0) s.layout.splice(sumAt + 1, 0, adviceCard);
        else s.layout.unshift(adviceCard);
      } else if (sumAt >= 0 && advAt !== sumAt + 1) {
        var adviceMoved = s.layout.splice(advAt, 1)[0];
        adviceMoved.size = 'full';
        sumAt = s.layout.findIndex(function (it) { return it.type === 'summary'; });
        s.layout.splice(sumAt + 1, 0, adviceMoved);
      }
      s.adviceTopApplied = true;
    }
    ensureConfiguredModules(s);
    return s;
  }
  function ensureConfiguredModules(s) {
    s.menu = s.menu || {};
    s.menu.seen = s.menu.seen || {};
    s.menu.hidden = s.menu.hidden || {};
    s.menu.dismissed = s.menu.dismissed || {};
    s.menu.favorites = s.menu.favorites || { modules: {}, bots: {} };
    var present = {};
    s.layout.forEach(function (it) {
      if (it && it.type) present[it.type] = true;
    });
    (CFG.modules || []).forEach(function (m) {
      if (!m || m.on === false || present[m.id] || s.menu.dismissed[m.id] || s.menu.seen[m.id]) return;
      var card = { uid: m.id, type: m.id, size: m.size || 'full' };
      if (m.id === 'advice') {
        var sumAt = s.layout.findIndex(function (it) { return it && it.type === 'summary'; });
        if (sumAt >= 0) s.layout.splice(sumAt + 1, 0, card);
        else s.layout.unshift(card);
      } else s.layout.push(card);
      present[m.id] = true;
      delete s.menu.hidden[card.uid];
    });
    if (!s.adviceEnsured) {
      if (!present.advice && !s.menu.dismissed.advice) {
        var card = { uid: 'advice', type: 'advice', size: 'full' };
        var sumAt = s.layout.findIndex(function (it) { return it && it.type === 'summary'; });
        if (sumAt >= 0) s.layout.splice(sumAt + 1, 0, card);
        else s.layout.unshift(card);
        present.advice = true;
      }
      Object.keys(s.menu.hidden).forEach(function (uid) {
        var match = false;
        s.layout.forEach(function (it) { if (it && it.uid === uid && it.type === 'advice') match = true; });
        if (uid === 'advice' || match) delete s.menu.hidden[uid];
      });
      s.adviceEnsured = true;
    }
    s.layout.forEach(function (it) { if (it && it.type) s.menu.seen[it.type] = true; });
  }
  function persist() {
    try {
      state.updatedAt = new Date().toISOString();
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    }
    catch (e) { toast('저장 공간이 부족해 저장하지 못했어요'); }
    renderNextBar();
  }

  function moduleData(item) {
    var def = registry[item.type];
    if (!(item.uid in state.data)) state.data[item.uid] = clone(typeof def.defaults === 'function' ? def.defaults() : def.defaults) || {};
    return state.data[item.uid];
  }
  function moduleSettings(item) {
    var def = registry[item.type], s = state.settings[item.uid];
    if (!s) {
      s = {};
      (def.settings || []).forEach(function (f) { if (f.default !== undefined) s[f.key] = f.default; });
      state.settings[item.uid] = s;
    }
    return s;
  }
  function touchSummary(type) {
    if (type === 'routine' || type === 'calendar' || type === 'weather') renderSummary();
  }
  function makeCtx(item, body) {
    return {
      uid: item.uid, type: item.type, el: body, h: h, icon: icon, toast: toast, today: today, pad: pad, safeUrl: safeUrl,
      get data() { return moduleData(item); },
      get settings() { return moduleSettings(item); },
      save: function (next) { if (next !== undefined) state.data[item.uid] = next; persist(); renderCard(item); touchSummary(item.type); },
      saveSettings: function (next) { state.settings[item.uid] = next; persist(); renderCard(item); touchSummary(item.type); },
      saveQuiet: function (next) { if (next !== undefined) state.data[item.uid] = next; persist(); },
      rerender: function () { renderCard(item); },
      refreshMetrics: function () { renderSummary(); },
      every: function (ms, fn) {
        var id = setInterval(fn, ms);
        (cleanups[item.uid] = cleanups[item.uid] || []).push(function () { clearInterval(id); });
        return id;
      },
      onCleanup: function (fn) { (cleanups[item.uid] = cleanups[item.uid] || []).push(fn); },
      openSettings: function () { openSettings(item.uid); }
    };
  }
  function runCleanups(u) { (cleanups[u] || []).forEach(function (f) { try { f(); } catch (e) {} }); delete cleanups[u]; }

  function route() {
    var m = location.hash.match(/^#\/(home|m|settings|hub)(?:\/([^?#]*))?/);
    if (!m) return { page: 'home' };
    var uid = m[2];
    if (uid) { try { uid = decodeURIComponent(uid); } catch (e) {} }
    return { page: m[1], uid: uid };
  }
  function itemTitle(item) {
    var s = state.settings[item.uid] || {};
    return s.title || registry[item.type].title;
  }
  function menuBag() {
    if (!state.menu) state.menu = { favorites: { modules: {}, bots: {} }, hidden: {} };
    state.menu.favorites = state.menu.favorites || { modules: {}, bots: {} };
    state.menu.favorites.modules = state.menu.favorites.modules || {};
    state.menu.favorites.bots = state.menu.favorites.bots || {};
    state.menu.hidden = state.menu.hidden || {};
    state.menu.dismissed = state.menu.dismissed || {};
    state.menu.seen = state.menu.seen || {};
    return state.menu;
  }
  function isFav(kind, id) { return !!menuBag().favorites[kind][id]; }
  function toggleFav(kind, id) {
    var bag = menuBag().favorites[kind];
    if (bag[id]) delete bag[id]; else bag[id] = true;
    persist();
  }
  function isHiddenMod(uid) { return !!menuBag().hidden[uid]; }
  function toggleHiddenMod(uid) {
    var bag = menuBag().hidden;
    if (bag[uid]) delete bag[uid]; else bag[uid] = true;
    persist();
  }
  function visibleLayout() {
    return state.layout.filter(function (i) { return registry[i.type] && !isHiddenMod(i.uid); });
  }
  function moduleTone(type) {
    if (window.Hub && Hub.toneFor) {
      var botTone = Hub.toneFor(type);
      if (botTone) return botTone;
    }
    return ({
      summary: 'blue', advice: 'purple', weather: 'orange', routine: 'green', news: 'red',
      calendar: 'blue', schedule: 'teal', braindump: 'pink', projects: 'pink', auction: 'red'
    })[type] || 'slate';
  }
  function moduleCountLabel(item) {
    if (window.Hub && Hub.countFor) {
      var botCount = Hub.countFor(item.type);
      if (botCount != null) return botCount ? String(botCount) : '';
    }
    var d = state.data[item.uid] || {};
    if (item.type === 'routine') {
      var weekend = new Date().getDay() === 0 || new Date().getDay() === 6;
      var list = (d.templates && d.templates[weekend ? 'weekend' : 'weekday']) || [];
      var doneMap = (d.checks && d.checks[today()]) || {};
      var done = 0;
      list.forEach(function (_, i) { if (doneMap[i]) done++; });
      return list.length ? done + '/' + list.length : '';
    }
    if (item.type === 'news') {
      var n = window.NewsFeed && NewsFeed.count ? NewsFeed.count() : 0;
      return n ? String(n) : '';
    }
    if (item.type === 'calendar') {
      var nCal = (d.events || []).length + (d.ics || []).length;
      return nCal ? String(nCal) : '';
    }
    if (item.type === 'braindump') {
      var notes = (d.notes || []).length;
      return notes ? String(notes) : '';
    }
    if (item.type === 'schedule') {
      var cal = state.layout.filter(function (i) { return i.type === 'calendar'; })[0];
      var cd = cal ? (state.data[cal.uid] || {}) : {};
      var t = today();
      var todayN = (cd.events || []).filter(function (e) { return (e.date || t) === t; }).length;
      return todayN ? String(todayN) : '';
    }
    return '';
  }
  function starBtn(kind, id, on) {
    return '<button type="button" class="star-btn' + (on ? ' on' : '') + '" data-action="fav-' + kind + '" data-id="' + h(id) + '" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="즐겨찾기">' + icon('star') + '</button>';
  }

  function menuModules() {
    var items = state.layout.filter(function (i) { return registry[i.type] && (menuEdit || !isHiddenMod(i.uid)); });
    if (menuEdit) return items;
    var fav = [], rest = [];
    items.forEach(function (item) { (isFav('modules', item.uid) ? fav : rest).push(item); });
    return fav.concat(rest);
  }
  function navHtml() {
    var r = route();
    var home = '<a class="side-home' + (r.page === 'home' ? ' active' : '') + '" href="#/home" draggable="false"><span class="tone tone-blue">' + icon('home') + '</span><span class="nav-text">대시보드 홈</span></a>';
    var rows = '<div class="side-section"><span>내 모듈</span><button type="button" class="pill-edit' + (menuEdit ? ' on' : '') + '" data-action="menu-edit">' + (menuEdit ? '완료' : '편집') + '</button></div>';
    menuModules().forEach(function (item) {
      var def = registry[item.type];
      var on = r.page === 'm' && r.uid === item.uid;
      var count = moduleCountLabel(item);
      rows += '<div class="side-row' + (on ? ' active' : '') + (isHiddenMod(item.uid) ? ' is-hidden' : '') + '" data-nav-uid="' + h(item.uid) + '" data-menu-label="' + h(itemTitle(item)) + '">' +
        (menuEdit ? '<span class="drag-handle" data-drag-handle draggable="true" title="끌어서 순서 변경" aria-label="' + h(itemTitle(item)) + ' 순서 변경">' + icon('drag') + '</span>' : '') +
        '<a class="side-link" draggable="false" href="#/m/' + h(item.uid) + '"' + (on ? ' aria-current="page"' : '') + '>' +
        '<span class="tone tone-' + moduleTone(item.type) + '">' + icon(def.icon) + '</span><span class="nav-text">' + h(itemTitle(item)) + '</span></a>' +
        (count || item.type.indexOf('bot-') === 0 ? '<span class="side-count"' + (item.type.indexOf('bot-') === 0 ? ' data-bot-count="' + h(item.type) + '"' : '') + '>' + h(count) + '</span>' : '') +
        starBtn('module', item.uid, isFav('modules', item.uid)) +
        (menuEdit ? '<button type="button" class="star-btn" data-action="hide-module" data-id="' + h(item.uid) + '" aria-label="' + (isHiddenMod(item.uid) ? '다시 보이기' : '메뉴에서 숨기기') + '">' + icon(isHiddenMod(item.uid) ? 'plus' : 'close') + '</button>' : '') +
        '</div>';
    });
    rows += '<p class="small muted hide" data-nav-empty style="padding:8px 10px">찾는 항목이 없어요.</p>';
    return home + rows;
  }
  function brandHtml() {
    return '<a class="brand" href="#/home" aria-label="나의 대시보드"><span class="brand-mark">' + icon('grid') + '</span><span class="brand-name">나의 대시보드<small>소피 님 홈 · 자니가 매일 갱신</small></span></a>';
  }

  function collectCalendarEvents() {
    var t = today(), out = [];
    if (!state) return out;
    state.layout.forEach(function (item) {
      if (item.type !== 'calendar') return;
      var d = state.data[item.uid] || {};
      (d.events || []).forEach(function (e) { out.push({ date: e.date || t, time: e.time || '', title: e.title, uid: item.uid }); });
      (d.ics || []).forEach(function (e) { if (e.date) out.push({ date: e.date, time: e.time || '', title: e.title, uid: item.uid }); });
    });
    return out;
  }
  function eventKey(e) { return e.date + 'T' + (e.time && /^\d{2}:\d{2}$/.test(e.time) ? e.time : '23:59'); }
  function nextEvent() {
    var n = new Date(), cur = today() + 'T' + pad(n.getHours()) + ':' + pad(n.getMinutes());
    return collectCalendarEvents().filter(function (e) { return eventKey(e) >= cur; })
      .sort(function (a, b) { return eventKey(a) < eventKey(b) ? -1 : 1; })[0] || null;
  }
  function tomorrow() { var d = new Date(); d.setDate(d.getDate() + 1); return today(d); }
  function whenLabel(e) {
    var day = e.date === today() ? '오늘' : e.date === tomorrow() ? '내일' : (Number(e.date.slice(5, 7)) + '월 ' + Number(e.date.slice(8, 10)) + '일');
    return day + ' ' + (e.time || '종일');
  }
  function relLabel(e) {
    var now = new Date(), t;
    if (e.time && /^\d{2}:\d{2}$/.test(e.time)) {
      var p = e.time.split(':');
      t = new Date(e.date + 'T00:00:00');
      t.setHours(+p[0], +p[1], 0, 0);
    } else {
      if (e.date === today()) return '오늘 종일';
      t = new Date(e.date + 'T00:00:00');
    }
    var m = Math.round((t - now) / 60000);
    if (m < 0) return '';
    if (m < 1) return '곧 시작';
    if (m < 60) return m + '분 후';
    if (m < 24 * 60) { var hr = Math.floor(m / 60), mm = m % 60; return mm ? hr + '시간 ' + mm + '분 후' : hr + '시간 후'; }
    var days = Math.round(m / 1440);
    return days === 1 ? '내일' : days + '일 후';
  }
  function firstCalendarHref() {
    var it = state && state.layout.find(function (i) { return i.type === 'calendar' && registry[i.type]; });
    return it ? '#/m/' + it.uid : '#/home';
  }
  function nextBarHtml() {
    var ev = nextEvent();
    if (!ev) return icon('calendar') + '<span class="next-bar-label">다음 일정</span><span class="next-bar-empty">예정된 일정이 없어요. 캘린더에 일정을 추가해 보세요.</span>';
    return icon('calendar') + '<span class="next-bar-label">다음 일정</span><span class="next-bar-when">' + h(whenLabel(ev)) + '</span><strong class="next-bar-title">' + h(ev.title) + '</strong><span class="next-bar-rel">' + h(relLabel(ev)) + '</span>';
  }
  function renderNextBar() {
    var el = document.getElementById('next-bar');
    if (!el) return;
    var ev = nextEvent();
    el.innerHTML = nextBarHtml();
    el.href = ev ? '#/m/' + ev.uid : firstCalendarHref();
    el.classList.toggle('is-empty', !ev);
  }

  function shellHtml() {
    var r = route(), p = state.profile;
    var first = function (type) {
      var it = state.layout.find(function (i) { return i.type === type && registry[i.type]; });
      return it ? '#/m/' + it.uid : '#/home';
    };
    var onType = function (type) {
      if (r.page !== 'm') return false;
      var it = state.layout.find(function (i) { return i.uid === r.uid; });
      return !!(it && it.type === type);
    };
    var mob = [
      ['#/home', 'home', '홈', r.page === 'home'],
      [first('weather'), 'sun', '날씨', onType('weather')],
      [first('routine'), 'routine', '루틴', onType('routine')],
      [first('calendar'), 'calendar', '일정', onType('calendar')],
      ['#/m/bot-jani', 'bot', '자니', onType('bot-jani')],
      ['#/settings', 'settings', '설정', r.page === 'settings']
    ];
    var kbd = (navigator.platform || '').indexOf('Mac') >= 0 ? '⌘K' : 'Ctrl K';
    return '<div class="shell">' +
      '<aside class="sidebar" aria-label="주 메뉴">' + brandHtml() +
        '<label class="side-find">' + icon('search') + '<input type="search" data-nav-filter placeholder="모듈 찾기·이동" aria-label="모듈 찾기·이동" autocomplete="off"><kbd>' + kbd + '</kbd></label>' +
        '<button type="button" class="side-pill" data-action="scope-search">대화·뉴스 전체 검색</button>' +
        '<nav class="nav-list">' + navHtml() + '</nav>' +
        '<div class="sidebar-bottom">' +
          '<button type="button" class="side-link side-tool" data-action="backup-menu"><span class="tone tone-slate">' + icon('settings') + '</span><span class="nav-text">설정·백업</span></button>' +
          '<button type="button" class="side-link side-tool" data-action="scope-info"><span class="tone tone-slate">' + icon('info') + '</span><span class="nav-text">담은 범위·갱신</span></button>' +
          '<div class="profile"><span class="avatar">소</span><div class="profile-copy"><strong>소피</strong><small>나의 대시보드</small></div></div>' +
        '</div>' +
      '</aside>' +
      '<div class="workspace"><header class="topbar">' + brandHtml() +
        '<div class="topbar-right"><button type="button" class="icon-btn" data-action="picker" aria-label="모듈 추가·배치 편집">' + icon('search') + '</button><button type="button" class="icon-btn" data-action="edit" aria-label="배치 편집">' + icon('edit') + '</button></div></header>' +
        '<a class="next-bar" id="next-bar" href="#/home" aria-live="polite">' + nextBarHtml() + '</a>' +
        '<main id="main" class="main" tabindex="-1"></main></div>' +
      '<nav class="mobile-nav" aria-label="모바일 메뉴">' +
        mob.map(function (m) { return '<a href="' + m[0] + '" class="' + (m[3] ? 'active' : '') + '">' + icon(m[1]) + '<span>' + m[2] + '</span></a>'; }).join('') +
      '</nav></div>';
  }

  function editButtons(item, withSize) {
    return '<span class="edit-tools">' +
      '<button type="button" class="icon-btn" data-action="move-up" data-uid="' + h(item.uid) + '" aria-label="위로" title="위로">' + icon('up') + '</button>' +
      '<button type="button" class="icon-btn" data-action="move-down" data-uid="' + h(item.uid) + '" aria-label="아래로" title="아래로">' + icon('down') + '</button>' +
      (withSize ? '<button type="button" class="icon-btn" data-action="size" data-uid="' + h(item.uid) + '" aria-label="크기 바꾸기" title="반 칸 / 한 줄 전체">' + icon('expand') + '</button>' : '') +
      '<button type="button" class="icon-btn" data-action="remove" data-uid="' + h(item.uid) + '" aria-label="모듈 빼기" title="모듈 빼기">' + icon('trash') + '</button></span>';
  }
  function cardHtml(item, single) {
    var def = registry[item.type];
    var gear = def.settings && def.settings.length
      ? '<button type="button" class="icon-btn" data-action="settings" data-uid="' + h(item.uid) + '" aria-label="' + h(itemTitle(item)) + ' 설정" title="설정">' + icon('settings') + '</button>'
      : '';
    var tools = '<span class="drag-handle card-grip" data-drag-handle title="끌어서 순서 변경" aria-label="' + h(itemTitle(item)) + ' 순서 변경">' + icon('drag') + '</span>' +
      editButtons(item, true) + gear +
      (single ? '' : '<a class="icon-btn" href="#/m/' + h(item.uid) + '" aria-label="크게 보기" title="크게 보기">' + icon('external') + '</a>');
    return '<section class="card pad mod size-' + (single ? 'full' : h(item.size || def.size)) + '" data-mod="' + h(item.uid) + '" data-type="' + h(item.type) + '" data-single="' + (single ? '1' : '0') + '" aria-labelledby="t-' + h(item.uid) + '">' +
      '<div class="card-title"><h2 id="t-' + h(item.uid) + '">' + icon(def.icon) + '<span>' + h(itemTitle(item)) + '</span></h2><div class="card-tools">' + tools + '</div></div>' +
      '<div class="mod-body"></div></section>';
  }
  function summarySection(item) {
    return '<section class="summary-mod mod" data-mod="' + h(item.uid) + '" aria-labelledby="t-' + h(item.uid) + '">' +
      '<div class="summary-bar"><span class="drag-handle" data-drag-handle title="끌어서 순서 변경" aria-label="오늘의 요약 순서 변경">' + icon('drag') + '</span>' +
      '<span class="small muted" id="t-' + h(item.uid) + '">오늘의 요약</span>' + editButtons(item, false) + '</div>' +
      '<div class="mod-body"></div></section>';
  }

  function renderCard(item) {
    var el = document.querySelector('[data-mod="' + item.uid + '"] .mod-body');
    if (!el) return;
    runCleanups(item.uid);
    var def = registry[item.type];
    try { def.render(el, makeCtx(item, el)); }
    catch (e) { console.error(e); el.innerHTML = '<p class="empty">이 모듈을 그리다 오류가 났어요: ' + h(e.message) + '</p>'; }
  }
  function renderSummary() {
    if (!state) return;
    state.layout.forEach(function (it) {
      if (it.type === 'summary' && registry[it.type]) renderCard(it);
    });
  }

  function headingHtml() {
    var now = new Date(), days = ['일', '월', '화', '수', '목', '금', '토'];
    return '<div class="g-hero"><p class="g-hello">소피 님, 안녕하세요</p><p class="g-date">' + now.getFullYear() + '년 ' + (now.getMonth() + 1) + '월 ' + now.getDate() + '일 ' + days[now.getDay()] + '요일</p>' +
      '<form class="g-search" data-form="home-search">' + icon('search') + '<input type="search" name="q" placeholder="모듈, 대화, 뉴스 검색" aria-label="모듈, 대화, 뉴스 검색" autocomplete="off"></form>' +
      '<div class="g-actions"><button type="button" class="btn ' + (editing ? 'on' : '') + '" data-action="edit">' + icon('edit') + (editing ? '편집 끝내기' : '배치 편집') + '</button>' +
      '<button type="button" class="btn" data-action="picker">' + icon('plus') + '모듈 추가</button></div>' +
      (editing ? '<p class="data-note">카드를 끌거나 왼쪽 메뉴의 편집에서 순서를 바꾸세요. 놓은 순서는 이 브라우저에 저장돼요.</p>' : '') + '</div>';
  }
  function footerHtml() {
    return '<footer class="footer"><span>소피의 대시보드 · 몰타 · 서울</span><span>입력은 이 브라우저(localStorage)에만 저장 · 날씨는 Open-Meteo</span></footer>';
  }
  function homeHtml() {
    var items = visibleLayout();
    var pieces = [headingHtml()];
    var gridBuf = [];
    var headingDone = true;
    function flush() {
      if (!gridBuf.length) return;
      pieces.push('<div class="grid">' + gridBuf.join('') + '</div>');
      gridBuf = [];
    }
    items.forEach(function (item) {
      if (item.type === 'summary') {
        flush();
        pieces.push(summarySection(item));
      } else if (!headingDone && item.type === 'advice') {
        flush();
        pieces.push('<div class="grid">' + cardHtml(item, false) + '</div>');
        pieces.push(headingHtml());
        headingDone = true;
      } else {
        if (!headingDone) { pieces.push(headingHtml()); headingDone = true; }
        gridBuf.push(cardHtml(item, false));
      }
    });
    flush();
    if (!headingDone) pieces.unshift(headingHtml());
    if (!items.length) pieces.push('<div class="empty">아직 모듈이 없어요. <button type="button" class="btn primary small" data-action="picker">모듈 추가</button></div>');
    return '<div class="board' + (editing ? ' editing' : '') + '" id="board">' + pieces.join('') + '</div>' + footerHtml();
  }

  function weatherFieldsHtml() {
    var svc = window.WeatherService;
    if (!svc) return '<p class="muted small">날씨 모듈을 불러오지 못했어요.</p>';
    var item = state.layout.find(function (i) { return i.type === 'weather'; });
    if (!item) return '<p class="muted small">날씨 모듈을 추가하면 지역을 바꿀 수 있어요.</p><button type="button" class="btn small" data-action="add" data-type="weather">날씨 모듈 추가</button>';
    var s = moduleSettings(item);
    var opts = svc.placeOptions().map(function (o) {
      return o;
    });
    function sel(name, cur) {
      return '<select name="' + name + '" aria-label="' + (name === 'placeA' ? '첫 번째 지역' : '두 번째 지역') + '">' + opts.map(function (o) {
        return '<option value="' + h(o.value) + '"' + (String(o.value) === String(cur) ? ' selected' : '') + '>' + h(o.label) + '</option>';
      }).join('') + '</select>';
    }
    function val(k) { return h(s[k] == null ? '' : s[k]); }
    return '<form class="stack" data-form="weather-places" data-uid="' + h(item.uid) + '">' +
      '<label class="small"><strong>첫 번째 지역</strong>' + sel('placeA', s.placeA || 'valletta') + '</label>' +
      '<div class="field"><input type="text" name="customALabel" value="' + val('customALabel') + '" placeholder="직접 입력 이름" aria-label="첫 번째 지역 이름"><input type="text" name="customALat" value="' + val('customALat') + '" placeholder="위도" aria-label="첫 번째 위도" inputmode="decimal"><input type="text" name="customALon" value="' + val('customALon') + '" placeholder="경도" aria-label="첫 번째 경도" inputmode="decimal"><input type="text" name="customATz" value="' + val('customATz') + '" placeholder="시간대 (예: Europe/Malta)" aria-label="첫 번째 시간대"></div>' +
      '<label class="small"><strong>두 번째 지역</strong>' + sel('placeB', s.placeB || 'seoul') + '</label>' +
      '<div class="field"><input type="text" name="customBLabel" value="' + val('customBLabel') + '" placeholder="직접 입력 이름" aria-label="두 번째 지역 이름"><input type="text" name="customBLat" value="' + val('customBLat') + '" placeholder="위도" aria-label="두 번째 위도" inputmode="decimal"><input type="text" name="customBLon" value="' + val('customBLon') + '" placeholder="경도" aria-label="두 번째 경도" inputmode="decimal"><input type="text" name="customBTz" value="' + val('customBTz') + '" placeholder="시간대 (예: Asia/Seoul)" aria-label="두 번째 시간대"></div>' +
      '<p class="data-note">목록에 없는 도시는 \'직접 입력\'을 고르고 위도·경도를 적어요. 시계는 항상 몰타(Europe/Malta)와 서울(Asia/Seoul)이에요. 날씨 카드의 ⚙ 에서도 같은 값을 바꿔요.</p>' +
      '<div><button class="btn primary small" type="submit">날씨 지역 저장</button></div></form>';
  }

  function settingsHtml() {
    var p = state.profile;
    return '<div class="heading"><div><h1>설정</h1><p>날씨 지역을 바꾸거나, 모듈 배치만 처음 순서로 되돌릴 수 있어요.</p></div></div>' +
      '<div class="grid">' +
      '<section class="card pad"><div class="card-title"><h2>' + icon('settings') + '<span>프로필</span></h2></div><form class="stack" data-form="profile"><label class="small">이름<input type="text" name="name" maxlength="20" value="' + h(p.name) + '"></label><label class="small">한 줄 소개<input type="text" name="role" maxlength="30" value="' + h(p.role) + '"></label><div><button class="btn primary small" type="submit">저장</button></div></form></section>' +
      '<section class="card pad"><div class="card-title"><h2>' + icon('sun') + '<span>날씨 지역</span></h2></div>' + weatherFieldsHtml() + '</section>' +
      '<section class="card pad"><div class="card-title"><h2>' + icon('grid') + '<span>배치</span></h2></div><div class="stack"><button type="button" class="btn" data-action="reset-layout">' + icon('refresh') + '모듈 순서를 처음대로</button><button type="button" class="btn danger" data-action="reset">' + icon('trash') + '모든 입력과 배치 지우기</button></div><p class="data-note">순서만 되돌리면 일정·체크·표·경매 메모는 남아요. 모두 지우기는 이 브라우저에 저장한 내용을 비워요.</p></section>' +
      '<section class="card pad"><div class="card-title"><h2>' + icon('download') + '<span>백업</span></h2></div><div class="stack"><button type="button" class="btn" data-action="export">' + icon('download') + 'JSON으로 내보내기</button><label class="btn">' + icon('upload') + 'JSON 가져오기<input type="file" accept="application/json,.json" data-action="import" hidden></label></div><p class="data-note">다른 브라우저로 옮길 때 써요. 가져오면 지금 배치와 입력이 파일 내용으로 바뀌어요.</p></section>' +
      '</div>' + footerHtml();
  }

  function render() {
    Object.keys(cleanups).forEach(runCleanups);
    state.layout.forEach(function (i) { if (registry[i.type]) moduleData(i); });
    var app = document.getElementById('app');
    app.innerHTML = shellHtml();
    var main = document.getElementById('main'), r = route();
    if (r.page === 'settings') {
      main.innerHTML = settingsHtml();
      document.title = '설정 · ' + (CFG.siteName || '소피');
    } else if (r.page === 'hub') {
      var hubHref = window.Hub && Hub.hrefForName ? Hub.hrefForName(r.uid && r.uid !== 'all' ? r.uid : '') : '#/home';
      location.replace(hubHref || '#/home');
      return;
    } else if (r.page === 'm') {
      var item = state.layout.find(function (i) { return i.uid === r.uid && registry[i.type]; });
      if (!item) { location.replace('#/home'); return; }
      main.innerHTML = '<div class="heading"><div><a class="text-link" href="#/home">← 대시보드 홈</a></div></div><div class="grid">' + cardHtml(item, true) + '</div>' + footerHtml();
      renderCard(item);
      document.title = itemTitle(item) + ' · ' + (CFG.siteName || '소피');
    } else {
      main.innerHTML = homeHtml();
      document.title = CFG.title || '소피의 대시보드';
      visibleLayout().forEach(function (i) { moduleData(i); moduleSettings(i); });
      visibleLayout().forEach(function (i) { renderCard(i); });
      bindDrag(main.querySelector('#board'), '[data-mod]', 'data-mod');
    }
    renderNextBar();
    bindNavDrag();
    bindSideFilter();
  }

  function move(u, dir) {
    var i = state.layout.findIndex(function (x) { return x.uid === u; });
    var j = i + dir;
    if (i < 0 || j < 0 || j >= state.layout.length) return;
    var t = state.layout[i];
    state.layout[i] = state.layout[j];
    state.layout[j] = t;
    persist();
  }
  function moveTo(fromUid, toUid) {
    var a = state.layout.findIndex(function (x) { return x.uid === fromUid; });
    var b = state.layout.findIndex(function (x) { return x.uid === toUid; });
    if (a < 0 || b < 0 || a === b) return;
    var movingDown = a < b;
    var it = state.layout.splice(a, 1)[0];
    var b2 = state.layout.findIndex(function (x) { return x.uid === toUid; });
    state.layout.splice(movingDown ? b2 + 1 : b2, 0, it);
    persist();
  }
  function addModule(type) {
    var def = registry[type];
    if (!def) return;
    var exists = state.layout.some(function (i) { return i.type === type; });
    if (exists && !def.multiple) { toast('이미 추가된 모듈이에요'); return; }
    var u = exists ? uid(type) : type;
    state.layout.push({ uid: u, type: type, size: def.size });
    persist();
    toast(def.title + ' 모듈을 추가했어요');
  }
  function removeModule(u) {
    var item = state.layout.find(function (i) { return i.uid === u; });
    if (!item) return false;
    if (!confirm('"' + itemTitle(item) + '" 모듈을 뺄까요? 이 모듈에 적은 내용도 같이 지워져요.')) return false;
    runCleanups(u);
    state.layout = state.layout.filter(function (i) { return i.uid !== u; });
    delete state.data[u];
    delete state.settings[u];
    menuBag().dismissed[item.type] = true;
    delete menuBag().hidden[u];
    persist();
    toast('모듈을 뺐어요');
    return true;
  }
  function bindDrag(container, sel, attr, after) {
    if (!container) return;
    attr = attr || 'data-mod';
    var dragUid = null;
    container.querySelectorAll(sel).forEach(function (el) {
      var handle = el.querySelector('[data-drag-handle]');
      function arm() { el.setAttribute('draggable', 'true'); }
      if (editing || attr === 'data-layout') el.setAttribute('draggable', 'true');
      if (handle) {
        handle.addEventListener('mousedown', arm);
        handle.addEventListener('touchstart', arm, { passive: true });
      }
      el.addEventListener('dragstart', function (e) {
        if (e.target.closest('input, textarea, select, a, button')) { e.preventDefault(); return; }
        if (el.getAttribute('draggable') !== 'true') { e.preventDefault(); return; }
        dragUid = el.getAttribute(attr);
        el.classList.add('dragging');
        if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', dragUid || ''); } catch (x) {}
      });
      el.addEventListener('dragend', function () {
        el.classList.remove('dragging');
        if (!editing && attr !== 'data-layout') el.setAttribute('draggable', 'false');
        container.querySelectorAll('.drop-target').forEach(function (x) { x.classList.remove('drop-target'); });
      });
      el.addEventListener('dragover', function (e) { e.preventDefault(); el.classList.add('drop-target'); });
      el.addEventListener('dragleave', function () { el.classList.remove('drop-target'); });
      el.addEventListener('drop', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var to = el.getAttribute(attr);
        if (dragUid && to && dragUid !== to) {
          moveTo(dragUid, to);
          if (after) after();
          else render();
        }
      });
    });
  }
  function bindNavDrag() {
    var nav = document.querySelector('.sidebar .nav-list');
    if (!nav) return;
    var dragUid = null;
    nav.querySelectorAll('[data-nav-uid]').forEach(function (row) {
      var handle = row.querySelector('[data-drag-handle]');
      if (!handle) return;
      handle.addEventListener('dragstart', function (e) {
        dragUid = row.getAttribute('data-nav-uid');
        row.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', dragUid); } catch (x) {}
      });
      handle.addEventListener('dragend', function () {
        row.classList.remove('dragging');
        nav.querySelectorAll('.drop-target').forEach(function (x) { x.classList.remove('drop-target'); });
      });
      row.addEventListener('dragover', function (e) { e.preventDefault(); row.classList.add('drop-target'); });
      row.addEventListener('dragleave', function () { row.classList.remove('drop-target'); });
      row.addEventListener('drop', function (e) {
        e.preventDefault();
        var to = row.getAttribute('data-nav-uid');
        if (dragUid && to && dragUid !== to) { moveTo(dragUid, to); render(); }
      });
    });
  }
  function bindSideFilter() {
    var input = document.querySelector('.sidebar [data-nav-filter]');
    if (!input) return;
    function apply() {
      var q = input.value.trim().toLowerCase();
      var n = 0;
      document.querySelectorAll('.side-row, .side-home').forEach(function (row) {
        var show = !q || row.textContent.toLowerCase().indexOf(q) >= 0;
        row.classList.toggle('hide', !show);
        if (show && row.classList.contains('side-row')) n++;
      });
      var empty = document.querySelector('[data-nav-empty]');
      if (empty) empty.classList.toggle('hide', !(q && n === 0));
    }
    input.addEventListener('input', apply);
    input.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      var link = document.querySelector('.side-row:not(.hide) .side-link, a.side-home:not(.hide)');
      if (link) location.hash = link.getAttribute('href');
    });
  }

  function openPicker(query) {
    var dlg = document.getElementById('modal');
    var q = (query || '').trim().toLowerCase();
    var avail = registryOrder.map(function (id) { return registry[id]; }).filter(function (d) {
      return !q || (d.title + ' ' + d.id + ' ' + (d.description || '')).toLowerCase().indexOf(q) >= 0;
    });
    dlg.innerHTML = '<div class="modal-head"><h2 id="modal-title">모듈 추가·배치 편집</h2><button type="button" class="icon-btn" data-action="close" aria-label="닫기">' + icon('close') + '</button></div><div class="modal-body">' +
      '<input type="text" data-picker-search placeholder="모듈 이름으로 찾기 (예: 날씨, 경매)" value="' + h(query || '') + '" aria-label="모듈 찾기">' +
      '<h3>추가할 수 있는 모듈</h3><div class="picker-grid">' + (avail.length ? avail.map(function (d) {
        var on = state.layout.some(function (i) { return i.type === d.id; });
        return '<div class="picker-item">' + icon(d.icon) + '<div class="grow"><strong>' + h(d.title) + '</strong><small>' + h(d.description || '') + '</small></div>' +
          (on && !d.multiple ? '<span class="chip green">추가됨</span>' : '<button type="button" class="btn small primary" data-action="add" data-type="' + h(d.id) + '">' + (on ? '하나 더' : '추가') + '</button>') + '</div>';
      }).join('') : '<p class="muted small">찾는 모듈이 없어요.</p>') + '</div>' +
      '<h3>내 화면 순서 <span class="muted small">(끌어서 옮기거나 ↑ ↓)</span></h3><ul class="list layout-list">' + visibleLayout().map(function (i, n, arr) {
        var d = registry[i.type];
        return '<li data-layout="' + h(i.uid) + '"><span class="drag-handle" data-drag-handle>' + icon('drag') + '</span>' + icon(d.icon) + '<span class="grow">' + h(itemTitle(i)) + ' <span class="chip gray">' + ((i.size || d.size) === 'full' ? '한 줄 전체' : '반 칸') + '</span></span>' +
          '<button type="button" class="icon-btn" data-action="move-up" data-uid="' + h(i.uid) + '" data-in="picker" aria-label="위로"' + (n === 0 ? ' disabled' : '') + '>' + icon('up') + '</button>' +
          '<button type="button" class="icon-btn" data-action="move-down" data-uid="' + h(i.uid) + '" data-in="picker" aria-label="아래로"' + (n === arr.length - 1 ? ' disabled' : '') + '>' + icon('down') + '</button>' +
          '<button type="button" class="icon-btn" data-action="size" data-uid="' + h(i.uid) + '" data-in="picker" aria-label="크기 바꾸기">' + icon('expand') + '</button>' +
          '<button type="button" class="icon-btn" data-action="remove" data-uid="' + h(i.uid) + '" data-in="picker" aria-label="빼기">' + icon('trash') + '</button></li>';
      }).join('') + '</ul><p class="data-note">순서는 이 브라우저에 저장돼요. 요약을 맨 위로 두면 기온·시계가 제목보다 먼저 나와요.</p></div>';
    if (!dlg.open) dlg.showModal();
    bindDrag(dlg.querySelector('.layout-list'), '[data-layout]', 'data-layout', function () {
      var field = document.querySelector('[data-picker-search]');
      var q = field ? field.value : '';
      render();
      openPicker(q);
    });
    var s = dlg.querySelector('[data-picker-search]');
    s.addEventListener('input', function () {
      var v = s.value, pos = s.selectionStart;
      openPicker(v);
      var n = document.querySelector('[data-picker-search]');
      if (n) { n.focus(); n.setSelectionRange(pos, pos); }
    });
  }

  function openSettings(u) {
    var item = state.layout.find(function (i) { return i.uid === u; });
    if (!item) return;
    var def = registry[item.type], s = moduleSettings(item), dlg = document.getElementById('modal');
    var fields = [{ key: 'title', label: '카드 이름', type: 'text', placeholder: def.title }].concat(def.settings || []);
    dlg.innerHTML = '<div class="modal-head"><h2 id="modal-title">' + h(itemTitle(item)) + ' 설정</h2><button type="button" class="icon-btn" data-action="close" aria-label="닫기">' + icon('close') + '</button></div><form class="modal-body stack" data-form="settings" data-uid="' + h(u) + '">' +
      fields.map(function (f) {
        var v = s[f.key] == null ? (f.default == null ? '' : f.default) : s[f.key], input;
        if (f.type === 'select') {
          var options = typeof f.options === 'function' ? f.options() : f.options;
          input = '<select name="' + h(f.key) + '">' + options.map(function (o) {
            return '<option value="' + h(o.value) + '"' + (String(o.value) === String(v) ? ' selected' : '') + '>' + h(o.label) + '</option>';
          }).join('') + '</select>';
        } else if (f.type === 'textarea') input = '<textarea name="' + h(f.key) + '" placeholder="' + h(f.placeholder || '') + '">' + h(v) + '</textarea>';
        else input = '<input type="' + (f.type || 'text') + '" name="' + h(f.key) + '" value="' + h(v) + '" placeholder="' + h(f.placeholder || '') + '">';
        return '<label class="small"><strong>' + h(f.label) + '</strong>' + input + (f.help ? '<span class="data-note" style="display:block;margin-top:4px">' + h(f.help) + '</span>' : '') + '</label>';
      }).join('') + '<div class="btn-row" style="justify-content:flex-end"><button type="button" class="btn" data-action="close">취소</button><button class="btn primary" type="submit">저장</button></div></form>';
    if (!dlg.open) dlg.showModal();
  }

  function customPlaceOk(obj, slot) {
    var key = slot === 'A' ? 'placeA' : 'placeB';
    if (obj[key] !== 'custom') return true;
    var lat = parseFloat(obj['custom' + slot + 'Lat']);
    var lon = parseFloat(obj['custom' + slot + 'Lon']);
    return isFinite(lat) && isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
  }

  function openBackup() {
    var dlg = document.getElementById('modal');
    dlg.innerHTML = '<div class="modal-head"><h2 id="modal-title">설정·백업</h2><button type="button" class="icon-btn" data-action="close" aria-label="닫기">' + icon('close') + '</button></div><div class="modal-body stack">' +
      '<p class="small muted">이 브라우저에 저장된 대시보드를 JSON으로 옮기거나 설정 화면을 열 수 있어요.</p>' +
      '<div class="btn-row" style="justify-content:flex-start"><button type="button" class="btn" data-action="export">' + icon('download') + 'JSON으로 내보내기</button><label class="btn">' + icon('upload') + 'JSON 가져오기<input type="file" accept="application/json,.json" data-action="import" hidden></label></div>' +
      '<p><a class="text-link" href="#/settings">설정 화면으로</a></p></div>';
    if (!dlg.open) dlg.showModal();
  }
  function openScopeInfo() {
    var dlg = document.getElementById('modal');
    var cal = state.layout.filter(function (i) { return i.type === 'calendar'; })[0];
    var cd = cal ? (state.data[cal.uid] || {}) : {};
    var dump = state.layout.filter(function (i) { return i.type === 'braindump'; })[0];
    var dd = dump ? (state.data[dump.uid] || {}) : {};
    var auc = state.layout.filter(function (i) { return i.type === 'auction'; })[0];
    var ad = auc ? (state.data[auc.uid] || {}) : {};
    var when = state.updatedAt ? state.updatedAt.replace('T', ' ').slice(0, 16) + ' UTC' : '아직 기록 없음';
    dlg.innerHTML = '<div class="modal-head"><h2 id="modal-title">담은 범위·갱신</h2><button type="button" class="icon-btn" data-action="close" aria-label="닫기">' + icon('close') + '</button></div><div class="modal-body">' +
      '<p class="small">개인 정보(전화번호, 주소, 계정)는 저장하지 않아요. 일정·체크·메모는 이 브라우저에만 있고, 봇 기록과 오늘의 조언은 저장소 파일을 읽어요.</p>' +
      '<ul class="list"><li><span class="grow">화면 모듈</span><span class="chip gray">' + visibleLayout().length + '개</span></li>' +
      '<li><span class="grow">캘린더 일정</span><span class="chip gray">' + ((cd.events || []).length + (cd.ics || []).length) + '건</span></li>' +
      '<li><span class="grow">브레인덤프</span><span class="chip gray">' + ((dd.notes || []).length) + '개</span></li>' +
      '<li><span class="grow">경매 표</span><span class="chip gray">' + ((ad.won || []).length + (ad.bids || []).length) + '행</span></li>' +
      '<li><span class="grow">파일</span><span class="small muted">data/hub.json · data/advice.json</span></li></ul>' +
      '<p class="data-note">마지막 저장 ' + h(when) + '</p></div>';
    if (!dlg.open) dlg.showModal();
  }
  function drawScopeResults(dlg, q) {
    var query = (q || '').trim().toLowerCase();
    var hubHits = (window.Hub && Hub.searchEntries ? Hub.searchEntries() : []).filter(function (e) {
      if (!query) return true;
      return (e.name + ' ' + e.title + ' ' + e.summary).toLowerCase().indexOf(query) >= 0;
    }).slice(0, 12);
    var newsHits = (window.NewsFeed && NewsFeed.items ? NewsFeed.items() : []).filter(function (e) {
      if (!query) return true;
      return (e.title + ' ' + (e.source || '')).toLowerCase().indexOf(query) >= 0;
    }).slice(0, 12);
    var box = dlg.querySelector('[data-scope-results]');
    if (!box) return;
    var moduleHits = visibleLayout().filter(function (item) {
      if (!query) return false;
      return itemTitle(item).toLowerCase().indexOf(query) >= 0;
    }).slice(0, 8);
    box.innerHTML =
      '<h3>모듈</h3>' + (moduleHits.length ? '<ul class="list">' + moduleHits.map(function (item) {
        return '<li><a class="grow" href="#/m/' + h(item.uid) + '"><strong>' + h(itemTitle(item)) + '</strong></a></li>';
      }).join('') + '</ul>' : '<p class="small muted">맞는 모듈이 없어요.</p>') +
      '<h3>봇 기록</h3>' + (hubHits.length ? '<ul class="list">' + hubHits.map(function (e) {
        var href = window.Hub && Hub.hrefForName ? Hub.hrefForName(e.bot) : '#/home';
        return '<li><a class="grow" href="' + href + '"><strong>' + h(e.title) + '</strong><small class="muted"> ' + h(e.name) + (e.date ? ' · ' + h(e.date) : '') + '</small></a></li>';
      }).join('') + '</ul>' : '<p class="small muted">맞는 봇 기록이 없어요.</p>') +
      '<h3>뉴스 헤드라인</h3>' + (newsHits.length ? '<ul class="list">' + newsHits.map(function (e) {
        var url = safeUrl(e.link);
        return '<li><span class="grow">' + (url ? '<a href="' + h(url) + '" target="_blank" rel="noopener noreferrer">' + h(e.title) + '</a>' : h(e.title)) + '<small class="muted"> ' + h(e.source || '') + '</small></span></li>';
      }).join('') + '</ul>' : '<p class="small muted">불러온 헤드라인 중 맞는 것이 없어요.</p>');
  }
  function openScopeSearch(initial) {
    var dlg = document.getElementById('modal');
    dlg.innerHTML = '<div class="modal-head"><h2 id="modal-title">모듈·대화·뉴스 검색</h2><button type="button" class="icon-btn" data-action="close" aria-label="닫기">' + icon('close') + '</button></div><div class="modal-body">' +
      '<input type="search" data-scope-q placeholder="모듈, 봇 기록, 뉴스 제목" aria-label="모듈·대화·뉴스 검색" autocomplete="off" value="' + h(initial || '') + '">' +
      '<div data-scope-results><p class="small muted">검색어를 입력하세요.</p></div></div>';
    if (!dlg.open) dlg.showModal();
    var input = dlg.querySelector('[data-scope-q]');
    var timer = null;
    function run() { drawScopeResults(dlg, input.value); }
    input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(run, 120); });
    input.focus();
    if (initial) run();
    var ready = window.Hub && Hub.prefetch ? Hub.prefetch() : Promise.resolve();
    var news = window.NewsFeed && NewsFeed.ensure ? NewsFeed.ensure() : Promise.resolve();
    Promise.all([ready, news]).then(function () { if (dlg.open) drawScopeResults(dlg, input.value); });
  }

  function onClick(e) {
    var b = e.target.closest('[data-action]');
    if (!b || b.tagName === 'INPUT') return;
    var a = b.dataset.action, u = b.dataset.uid, inPicker = b.dataset.in === 'picker', dlg = document.getElementById('modal');
    if (a === 'picker') openPicker();
    else if (a === 'menu-edit') { menuEdit = !menuEdit; render(); }
    else if (a === 'fav-module') { toggleFav('modules', b.dataset.id); render(); }
    else if (a === 'fav-bot') { e.preventDefault(); toggleFav('bots', b.dataset.id); render(); }
    else if (a === 'hide-module') { toggleHiddenMod(b.dataset.id); render(); }
    else if (a === 'backup-menu') openBackup();
    else if (a === 'scope-info') openScopeInfo();
    else if (a === 'scope-search') openScopeSearch();
    else if (a === 'close') dlg.close();
    else if (a === 'add') {
      var pickerOpen = dlg.open && !!dlg.querySelector('[data-picker-search]');
      var q = pickerOpen ? dlg.querySelector('[data-picker-search]').value : '';
      addModule(b.dataset.type);
      render();
      if (pickerOpen) openPicker(q);
    } else if (a === 'edit') {
      editing = !editing;
      if (route().page !== 'home') location.hash = '#/home';
      render();
      toast(editing ? '배치 편집 중이에요. 카드를 끌어 보세요.' : '배치를 저장했어요');
    } else if (a === 'move-up' || a === 'move-down') {
      move(u, a === 'move-up' ? -1 : 1);
      render();
      if (inPicker) openPicker();
    } else if (a === 'size') {
      var it = state.layout.find(function (i) { return i.uid === u; });
      if (it) {
        it.size = (it.size || registry[it.type].size) === 'full' ? 'half' : 'full';
        persist();
        render();
        if (inPicker) openPicker();
      }
    } else if (a === 'remove') {
      if (removeModule(u)) { render(); if (inPicker && document.getElementById('modal').open) openPicker(); }
    } else if (a === 'settings') openSettings(u);
    else if (a === 'export') exportJson();
    else if (a === 'reset-layout') {
      if (!confirm('모듈 순서를 처음 배치로 되돌릴까요? 일정·체크·표에 적은 내용은 그대로예요.')) return;
      var d = defaultState();
      state.layout = d.layout;
      state.configVersion = d.configVersion;
      persist();
      render();
      toast('처음 순서로 되돌렸어요');
    } else if (a === 'reset') {
      if (confirm('모든 모듈 배치와 입력한 내용을 지울까요? 되돌릴 수 없어요.')) {
        localStorage.removeItem(STORE_KEY);
        state = defaultState();
        persist();
        render();
        toast('처음 상태로 되돌렸어요');
      }
    }
  }
  function onSubmit(e) {
    var f = e.target.closest('form[data-form]');
    if (!f) return;
    e.preventDefault();
    var fd = new FormData(f), obj = {};
    fd.forEach(function (v, k) { obj[k] = typeof v === 'string' ? v.trim() : v; });
    if (f.dataset.form === 'home-search') {
      openScopeSearch(obj.q || '');
    } else if (f.dataset.form === 'profile') {
      state.profile = { name: obj.name || '소피', role: obj.role || '' };
      persist();
      render();
      toast('프로필을 저장했어요');
    } else if (f.dataset.form === 'settings' || f.dataset.form === 'weather-places') {
      if (f.dataset.form === 'weather-places' && (!customPlaceOk(obj, 'A') || !customPlaceOk(obj, 'B'))) {
        toast('직접 입력 지역의 위도·경도를 확인해 주세요');
        return;
      }
      var u = f.dataset.uid;
      var cur = state.settings[u] || {};
      Object.keys(obj).forEach(function (k) { cur[k] = obj[k]; });
      state.settings[u] = cur;
      persist();
      var dlg = document.getElementById('modal');
      if (dlg.open) dlg.close();
      render();
      toast('설정을 저장했어요');
    }
  }
  function exportJson() {
    var blob = new Blob([JSON.stringify({ app: 'sophie-dashboard', exportedAt: new Date().toISOString(), state: state }, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'sophie-dashboard-' + today().replace(/-/g, '') + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    toast('JSON 파일로 내보냈어요');
  }
  function importJson(file) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var j = JSON.parse(r.result), s = j.state || j;
        if (!s || !Array.isArray(s.layout)) throw new Error('layout 없음');
        if (!confirm('파일 내용으로 지금 대시보드를 바꿀까요?')) return;
        state = normalize(s);
        persist();
        location.hash = '#/home';
        render();
        toast('가져오기를 마쳤어요');
      } catch (e) { toast('이 파일은 대시보드 백업 파일이 아니에요'); }
    };
    r.readAsText(file);
  }
  function findByType(type) {
    var item = state && state.layout.find(function (i) { return i.type === type && registry[i.type]; });
    if (!item) return null;
    return { item: item, data: moduleData(item), settings: moduleSettings(item) };
  }
  function renderType(type) {
    if (!state) return;
    state.layout.forEach(function (it) { if (it.type === type && registry[it.type]) renderCard(it); });
  }
  function commit(uid) {
    persist();
    var item = state.layout.find(function (i) { return i.uid === uid; });
    if (!item) return;
    renderCard(item);
    touchSummary(item.type);
  }

  function start() {
    state = load();
    persist();
    document.addEventListener('click', onClick);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('change', function (e) {
      if (e.target.matches('[data-action="import"]') && e.target.files[0]) importJson(e.target.files[0]);
    });
    document.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        var find = document.querySelector('.sidebar [data-nav-filter]');
        if (find && getComputedStyle(document.querySelector('.sidebar')).display !== 'none') { find.focus(); find.select(); }
        else openPicker();
      }
    });
    window.addEventListener('hashchange', function () {
      var d = document.getElementById('modal');
      if (d && d.open) d.close();
      render();
      window.scrollTo(0, 0);
    });
    render();
    if (window.Hub && Hub.prefetch) {
      Hub.prefetch().then(function () {
        document.querySelectorAll('[data-bot-count]').forEach(function (node) {
          var n = Hub.countFor(node.getAttribute('data-bot-count'));
          node.textContent = n ? String(n) : '';
        });
        if (state) state.layout.forEach(function (it) {
          if (it.type && it.type.indexOf('bot-') === 0 && registry[it.type]) renderCard(it);
        });
      });
    }
    setInterval(renderNextBar, 60 * 1000);
  }

  window.Dashboard = {
    registerModule: registerModule,
    start: start,
    h: h,
    icon: icon,
    toast: toast,
    today: today,
    pad: pad,
    findByType: findByType,
    collectEvents: collectCalendarEvents,
    nextUp: nextEvent,
    renderType: renderType,
    commit: commit,
    refresh: function () { render(); },
    sideFav: function (kind, id) { return isFav(kind, id); }
  };
})();
