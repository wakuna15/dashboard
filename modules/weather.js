/* 날씨 — Open-Meteo (키 없음). 몰타·서울 기본. 시간별 예보는 쓰지 않아요. */
(function () {
  var PLACES = [
    { value: 'valletta', label: '몰타 발레타', lat: 35.8989, lon: 14.5146, tz: 'Europe/Malta' },
    { value: 'sliema', label: '몰타 슬리에마', lat: 35.9122, lon: 14.5048, tz: 'Europe/Malta' },
    { value: 'stjulians', label: '몰타 세인트줄리앙스', lat: 35.9186, lon: 14.4898, tz: 'Europe/Malta' },
    { value: 'mdina', label: '몰타 므디나', lat: 35.8869, lon: 14.4034, tz: 'Europe/Malta' },
    { value: 'seoul', label: '서울', lat: 37.5665, lon: 126.9780, tz: 'Asia/Seoul' },
    { value: 'gangnam', label: '서울 강남', lat: 37.4979, lon: 127.0276, tz: 'Asia/Seoul' },
    { value: 'incheon', label: '인천', lat: 37.4563, lon: 126.7052, tz: 'Asia/Seoul' },
    { value: 'busan', label: '부산', lat: 35.1796, lon: 129.0756, tz: 'Asia/Seoul' },
    { value: 'jeju', label: '제주', lat: 33.4996, lon: 126.5312, tz: 'Asia/Seoul' }
  ];
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];
  var cache = {};

  function placeOptions() {
    return PLACES.map(function (p) { return { value: p.value, label: p.label }; }).concat([{ value: 'custom', label: '직접 입력' }]);
  }
  function resolvePlace(settings, slot) {
    settings = settings || {};
    var key = slot === 'B' ? 'placeB' : 'placeA';
    var id = settings[key] || (slot === 'B' ? 'seoul' : 'valletta');
    if (id === 'custom') {
      var lat = parseFloat(settings['custom' + slot + 'Lat']);
      var lon = parseFloat(settings['custom' + slot + 'Lon']);
      if (!isFinite(lat) || !isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
      return {
        value: 'custom-' + slot,
        label: String(settings['custom' + slot + 'Label'] || '').trim() || '직접 입력',
        lat: lat,
        lon: lon,
        tz: String(settings['custom' + slot + 'Tz'] || '').trim() || 'auto'
      };
    }
    for (var i = 0; i < PLACES.length; i++) if (PLACES[i].value === id) return PLACES[i];
    return slot === 'B' ? PLACES[4] : PLACES[0];
  }
  function code(c) {
    if (c === 0) return ['☀️', '맑음'];
    if (c <= 2) return ['🌤️', '구름 조금'];
    if (c === 3) return ['☁️', '흐림'];
    if (c === 45 || c === 48) return ['🌫️', '안개'];
    if (c >= 51 && c <= 57) return ['🌦️', '이슬비'];
    if (c >= 61 && c <= 67) return ['🌧️', '비'];
    if (c >= 71 && c <= 77) return ['🌨️', '눈'];
    if (c >= 80 && c <= 82) return ['🌧️', '소나기'];
    if (c >= 85 && c <= 86) return ['🌨️', '눈 소나기'];
    if (c >= 95) return ['⛈️', '뇌우'];
    return ['🌡️', '알 수 없음'];
  }
  function grade(v, kind) {
    var t = kind === 'pm10' ? [30, 80, 150] : [15, 35, 75];
    var n = ['좋음', '보통', '나쁨', '매우 나쁨'];
    var c = ['green', '', 'amber', 'red'];
    var i = v <= t[0] ? 0 : v <= t[1] ? 1 : v <= t[2] ? 2 : 3;
    return { n: n[i], c: c[i] };
  }
  function advice(cur, daily, pm25, pm10) {
    var tips = [];
    var pop = (daily.precipitation_probability_max && daily.precipitation_probability_max[0]) || 0;
    var c = cur.weather_code;
    var rainy = pop >= 40 || (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95;
    if (rainy) tips.push('☂️ 우산을 챙기세요');
    if (cur.apparent_temperature <= 12) tips.push('🧥 겉옷을 챙기세요');
    else if (cur.apparent_temperature >= 28) tips.push('💧 더워요, 물을 자주 드세요');
    if ((pm25 != null && pm25 > 35) || (pm10 != null && pm10 > 80)) tips.push('😷 마스크를 쓰세요');
    if (daily.temperature_2m_max[0] - daily.temperature_2m_min[0] >= 8) tips.push('🌗 일교차가 커요');
    return tips.length ? tips.join(' · ') : '👍 무난한 날씨예요';
  }
  function todayInTz(tz) {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: tz === 'auto' ? undefined : tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    } catch (e) {
      return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    }
  }
  function addDays(dateStr, n) {
    var p = dateStr.split('-');
    var dt = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    dt.setUTCDate(dt.getUTCDate() + n);
    return dt.toISOString().slice(0, 10);
  }
  function dayName(dateStr, tz) {
    var todayStr = todayInTz(tz);
    if (dateStr === todayStr) return '오늘';
    if (dateStr === addDays(todayStr, 1)) return '내일';
    var wd = new Date(dateStr + 'T12:00:00Z').getUTCDay();
    return DOW[wd] + '요일';
  }
  function fetchPlace(p, force) {
    var key = p.lat.toFixed(3) + ',' + p.lon.toFixed(3) + ',' + (p.tz || '');
    var hit = cache[key];
    if (!force && hit && hit.data && Date.now() - hit.at < 10 * 60 * 1000) return Promise.resolve(hit.data);
    if (!force && hit && hit.pending) return hit.pending;
    var tz = encodeURIComponent(p.tz || 'auto');
    var w = 'https://api.open-meteo.com/v1/forecast?latitude=' + p.lat + '&longitude=' + p.lon +
      '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
      '&timezone=' + tz + '&forecast_days=3';
    var a = 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + p.lat + '&longitude=' + p.lon +
      '&current=pm10,pm2_5&timezone=' + tz;
    var pending = Promise.all([
      fetch(w).then(function (r) { if (!r.ok) throw new Error('weather'); return r.json(); }),
      fetch(a).then(function (r) { if (!r.ok) throw new Error('air'); return r.json(); }).catch(function () { return null; })
    ]).then(function (res) {
      var data = { weather: res[0], air: res[1] };
      cache[key] = { at: Date.now(), data: data };
      return data;
    }).catch(function (err) {
      if (cache[key] && cache[key].pending === pending) delete cache[key];
      throw err;
    });
    cache[key] = { at: 0, pending: pending };
    return pending;
  }
  function settle(promise) {
    return promise.then(function (v) { return { ok: true, v: v }; }, function () { return { ok: false }; });
  }

  function cityHtml(place, pack) {
    var h = Dashboard.h;
    if (!place) return '<div class="weather-city"><p class="empty">직접 입력 지역의 위도·경도를 설정에서 확인해 주세요.</p></div>';
    if (!pack) return '<div class="weather-city"><div class="weather-city-name">' + h(place.label) + '</div><p class="empty">이 지역 날씨를 불러오지 못했어요.</p></div>';
    var cur = pack.weather.current;
    var daily = pack.weather.daily;
    var wc = code(cur.weather_code);
    var air = pack.air && pack.air.current ? pack.air.current : null;
    var pm10 = air && air.pm10 != null ? Math.round(air.pm10) : null;
    var pm25 = air && air.pm2_5 != null ? Math.round(air.pm2_5) : null;
    var g10 = pm10 != null ? grade(pm10, 'pm10') : null;
    var g25 = pm25 != null ? grade(pm25, 'pm25') : null;
    var days = [0, 1, 2].map(function (i) {
      return '<div class="day"><b>' + dayName(daily.time[i], place.tz) + '</b><span class="weather-emoji-s">' + code(daily.weather_code[i])[0] + '</span>' +
        Math.round(daily.temperature_2m_min[i]) + '° / ' + Math.round(daily.temperature_2m_max[i]) + '°<span class="muted">☔ ' + (daily.precipitation_probability_max[i] || 0) + '%</span></div>';
    }).join('');
    var airHtml = (g10 || g25)
      ? ((g10 ? '미세먼지 <span class="chip ' + g10.c + '">' + g10.n + ' ' + Math.round(pm10) + '</span> ' : '') +
         (g25 ? '초미세먼지 <span class="chip ' + g25.c + '">' + g25.n + ' ' + Math.round(pm25) + '</span>' : ''))
      : '<span class="muted">대기질 자료 없음</span>';
    return '<div class="weather-city"><div class="weather-city-name">' + h(place.label) + '</div>' +
      '<div class="weather-now"><span class="weather-emoji" aria-hidden="true">' + wc[0] + '</span><div><div class="weather-temp">' + Math.round(cur.temperature_2m) + '°</div><div class="small muted">' + wc[1] + '</div></div></div>' +
      '<p class="small" style="margin-top:10px;line-height:1.7">체감 ' + Math.round(cur.apparent_temperature) + '° · 습도 ' + Math.round(cur.relative_humidity_2m) + '% · 바람 ' + Math.round(cur.wind_speed_10m) + 'km/h<br>' + airHtml + '</p>' +
      '<p class="weather-tip">' + h(advice(cur, daily, pm25, pm10)) + '</p>' +
      '<div class="days" aria-label="' + h(place.label) + ' 3일 예보">' + days + '</div></div>';
  }

  window.WeatherService = {
    places: PLACES,
    placeOptions: placeOptions,
    resolve: resolvePlace,
    fetchPlace: fetchPlace,
    code: code,
    grade: grade
  };

  Dashboard.registerModule({
    id: 'weather',
    title: '날씨',
    icon: 'sun',
    size: 'full',
    description: '몰타와 서울의 지금 기온, 체감·습도·바람, 미세먼지, 옷차림 한마디, 3일 예보. Open-Meteo, 키 없음.',
    settings: [
      { key: 'placeA', label: '첫 번째 지역', type: 'select', default: 'valletta', options: placeOptions, help: '직접 입력을 고르면 아래 위도·경도를 써요.' },
      { key: 'customALabel', label: '첫 번째 지역 이름 (직접 입력)', type: 'text', placeholder: '예: 발레타' },
      { key: 'customALat', label: '첫 번째 위도', type: 'text', placeholder: '35.8989' },
      { key: 'customALon', label: '첫 번째 경도', type: 'text', placeholder: '14.5146' },
      { key: 'customATz', label: '첫 번째 시간대', type: 'text', placeholder: 'Europe/Malta' },
      { key: 'placeB', label: '두 번째 지역', type: 'select', default: 'seoul', options: placeOptions },
      { key: 'customBLabel', label: '두 번째 지역 이름 (직접 입력)', type: 'text', placeholder: '예: 서울' },
      { key: 'customBLat', label: '두 번째 위도', type: 'text', placeholder: '37.5665' },
      { key: 'customBLon', label: '두 번째 경도', type: 'text', placeholder: '126.9780' },
      { key: 'customBTz', label: '두 번째 시간대', type: 'text', placeholder: 'Asia/Seoul' }
    ],
    render: function (el, ctx) {
      var a = resolvePlace(ctx.settings, 'A');
      var b = resolvePlace(ctx.settings, 'B');
      el.innerHTML = '<div class="weather-duo">' + cityHtml(a, null).replace('불러오지 못했어요', '불러오고 있어요') + cityHtml(b, null).replace('불러오지 못했어요', '불러오고 있어요') + '</div>' +
        '<p class="data-note">날씨·대기질: Open-Meteo · 10분마다 다시 받아요 · 지역은 ⚙ 이나 설정 화면에서 바꿔요</p>';
      if (!a && !b) {
        el.innerHTML = '<p class="empty">직접 입력 지역의 위도·경도를 확인해 주세요.</p><button type="button" class="btn small" data-open-set>지역 설정</button>';
        el.querySelector('[data-open-set]').addEventListener('click', function () { ctx.openSettings(); });
        return;
      }
      Promise.all([a ? settle(fetchPlace(a)) : Promise.resolve({ ok: false }), b ? settle(fetchPlace(b)) : Promise.resolve({ ok: false })]).then(function (res) {
        if (!el.isConnected) return;
        el.innerHTML = '<div class="weather-duo">' + cityHtml(a, res[0].ok ? res[0].v : null) + cityHtml(b, res[1].ok ? res[1].v : null) + '</div>' +
          '<p class="data-note">날씨·대기질 자료: Open-Meteo · 시간별 예보는 보여 주지 않아요 · 지역은 ⚙ 설정에서 바꿔요</p>';
        ctx.refreshMetrics();
      });
    }
  });
})();
