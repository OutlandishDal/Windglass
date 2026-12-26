// Windglass data: loading, and the go / no-go rules. No page code in here, so tests/test-data.js can run it in Node.
(function (root) {
const WG = root.WG = {};
const PTS = WG.PTS = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
WG.compass = deg => deg == null || isNaN(deg) ? null : PTS[Math.round(deg / 22.5) % 16];
WG.degrees = d => { const i = PTS.indexOf(d); return i < 0 ? null : i * 22.5; };

// BC stays on UTC-7 all year since 2026. A fixed zone, because older browsers and TVs still think winter is -8.
// (Etc/GMT+7 means UTC-7: the sign in that name is backwards.)
const TZ = WG.TZ = 'Etc/GMT+7', OFF = 7 * 3600;
const fmt = o => { const f = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, ...o }); return t => f.format(new Date(t * 1000)); };
const f1 = fmt({ hour: 'numeric', minute: '2-digit', hour12: true }), f2 = fmt({ hour: 'numeric', hour12: true });
const tidy = s => s.replace(/\s?([ap])\.?m\.?/i, (m, a) => ' ' + a + 'm');
WG.time = t => tidy(f1(t)); WG.hour = t => tidy(f2(t));
WG.weekday = fmt({ weekday: 'short' }); WG.date = fmt({ weekday: 'long', month: 'short', day: 'numeric' });
WG.dayKey = t => Math.floor((t - OFF) / 86400);
WG.hourOf = t => Math.floor(((t - OFF) % 86400) / 3600);

// Forecast rules from windfoil-alert: two-letter directions also accept their neighbours, 7:00 to 22:00, 10 C or warmer.
WG.RULES = { startHour: 7, endHour: 22, minTemp: 10, liveMaxAge: 100 * 60 };
WG.expand = dirs => { const s = new Set(dirs); dirs.forEach(d => { if (d.length <= 2) PTS.forEach(p => { if (p.includes(d)) s.add(p); }); }); return s; };

WG.weatherUrl = spots => 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({
  latitude: spots.map(s => s.lat).join(','), longitude: spots.map(s => s.lon).join(','),
  current: 'temperature_2m,weather_code,cloud_cover,precipitation,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
  hourly: 'temperature_2m,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m', daily: 'sunrise,sunset',
  past_days: '1', forecast_days: '7', wind_speed_unit: 'kn', timeformat: 'unixtime', timezone: 'America/Vancouver' });

WG.parseWeather = (json, spots) => {
  const out = {}; (Array.isArray(json) ? json : [json]).forEach((r, i) => {
    if (!spots[i] || !r || !r.hourly || !r.current) return; const c = r.current, H = r.hourly;
    out[spots[i].id] = {
      now: { t: c.time, w: c.wind_speed_10m, g: c.wind_gusts_10m, d: WG.compass(c.wind_direction_10m), deg: c.wind_direction_10m, temp: c.temperature_2m, code: c.weather_code, cloud: c.cloud_cover, rain: c.precipitation || 0 },
      hours: H.time.map((t, k) => ({ t, w: H.wind_speed_10m[k], g: H.wind_gusts_10m[k], d: WG.compass(H.wind_direction_10m[k]), temp: H.temperature_2m[k], code: H.weather_code[k] })).filter(h => h.w != null),
      sun: r.daily.sunrise.map((s, k) => ({ rise: s, set: r.daily.sunset[k] })) };
  });
  if (!Object.keys(out).length) throw new Error('empty forecast'); return out;
};

// ---------- tides ----------
WG.tideAt = (T, t) => { if (!T || !T.v || !T.v.length) return null; const x = (t - T.t0) / T.step, i = Math.floor(x);
  if (x < 0 || x > T.v.length - 1) return null; return i === T.v.length - 1 ? T.v[i] : T.v[i] + (T.v[i + 1] - T.v[i]) * (x - i); };
WG.tideTurns = T => { const o = []; if (!T || !T.v) return o; let dir = 0, at = 0;
  for (let i = 1; i < T.v.length; i++) { const s = Math.sign(T.v[i] - T.v[i - 1]); if (!s) continue;
    if (dir && s !== dir) { const k = Math.round((at + i - 1) / 2); o.push({ t: T.t0 + k * T.step, v: T.v[k], high: dir > 0 }); } dir = s; at = i; } return o; };
WG.tideFor = (spot, tides) => { for (const c of [spot.tide, spot.tideFallback]) if (c && tides && tides[c] && (tides[c].v || []).length) return tides[c]; return null; };

// ---------- now ----------
// Same test the BroadReach alerts use on a live reading: the higher of average and gust against the minimum, exact direction.
// The dashboard also says when the tide is too low, when it's dark and when the average is over the maximum.
WG.eff = r => Math.max(r.w || 0, r.g || 0);
WG.judge = (spot, r, o = {}) => {
  if (!r) return { key: 'none', label: 'No wind data' };
  const dirs = o.model ? WG.expand(spot.dirs) : new Set(spot.dirs);
  if (WG.eff(r) < spot.minKt) return { key: 'light', label: 'Too light' };
  if (r.w > spot.maxKt) return { key: 'over', label: 'Too strong' };
  if (!r.d) return { key: 'dir', label: 'Direction unknown' };
  if (!dirs.has(r.d)) return { key: 'dir', label: 'Wrong direction' };
  if (spot.minTide > 0 && o.tide == null) return { key: 'tide', label: 'Tide unknown' };
  if (spot.minTide > 0 && o.tide < spot.minTide) return { key: 'tide', label: 'Tide too low' };
  if (o.dark) return { key: 'dark', label: 'Windy, but dark' };
  return { key: 'on', label: 'On now' };
};
WG.isDark = (wx, t) => { const s = wx && wx.sun.find(s => WG.dayKey(s.rise) === WG.dayKey(t)); return s ? t < s.rise || t > s.set : false; };
WG.current = (spot, data, wx, now) => {
  const st = spot.station && data && data.wind && data.wind[spot.station], rs = st ? st.readings || [] : [], last = rs[rs.length - 1];
  const live = last && now - last.t <= WG.RULES.liveMaxAge ? last : null, T = WG.tideFor(spot, data && data.tides);
  // the saved forecast can be hours old, so use its hour for now rather than its "current" block when that has aged
  let m = null; if (wx) { m = wx.now; if (Math.abs(now - m.t) > 3600) { const h = wx.hours.find(h => h.t <= now && now < h.t + 3600); m = h ? { ...h, cloud: null, rain: 0 } : null; } }
  const r = live || m, tide = WG.tideAt(T, now);
  return { r, live: !!live, last, model: m, tide, status: WG.judge(spot, r, { model: !live, tide, dark: WG.isDark(wx, now) }) };
};

// ---------- hours ahead ----------
WG.judgeHour = (spot, h, wx, T) => { const why = [], hr = WG.hourOf(h.t), tide = WG.tideAt(T, h.t);
  if (h.w < spot.minKt) why.push('light'); if (h.w > spot.maxKt) why.push('too strong');
  if (!WG.expand(spot.dirs).has(h.d)) why.push('direction');
  if (spot.minTide > 0 && tide == null) why.push('tide unknown'); else if (spot.minTide > 0 && tide < spot.minTide) why.push('tide');
  if (h.temp != null && h.temp < WG.RULES.minTemp) why.push('cold');
  if (hr < WG.RULES.startHour || hr >= WG.RULES.endHour || WG.isDark(wx, h.t)) why.push('dark');
  return { tide, why, go: !why.length }; };
// one entry per hour: what the station measured for past hours, the forecast for the rest
WG.timeline = (spot, data, wx, now, back = 12, ahead = 36) => {
  const st = spot.station && data && data.wind && data.wind[spot.station], rs = st ? st.readings || [] : [], T = WG.tideFor(spot, data && data.tides), h0 = Math.floor(now / 3600) * 3600, out = [];
  for (let k = -back; k < ahead; k++) { const t = h0 + k * 3600, m = wx && wx.hours.find(h => h.t === t);
    const o = k <= 0 ? rs.filter(r => r.t > t - 1800 && r.t <= (k ? t + 1800 : now)) : []; let h = null;
    if (o.length) { const gs = o.map(r => r.g).filter(g => g != null), l = o[o.length - 1]; h = { t, w: o.reduce((s, r) => s + r.w, 0) / o.length, g: gs.length ? Math.max(...gs) : null, d: l.d, temp: m ? m.temp : null, seen: true }; }
    else if (m) h = { ...m, seen: false };
    out.push(h ? { ...h, past: k < 0, now: k === 0, ...WG.judgeHour(spot, h, wx, T) } : { t, w: null, past: k < 0, now: k === 0, tide: WG.tideAt(T, t), why: [], go: false }); }
  return out; };
WG.windows = (spot, data, wx, now) => { if (!wx) return []; const T = WG.tideFor(spot, data && data.tides), out = []; let c = null;
  for (const h of wx.hours) { if (h.t + 3600 <= now) continue;
    if (WG.judgeHour(spot, h, wx, T).go) { if (c && c.to === h.t) { c.to += 3600; if (h.w > c.peak.w) c.peak = h; } else out.push(c = { from: h.t, to: h.t + 3600, peak: h }); } }
  return out; };
WG.days = (spot, data, wx, now) => { if (!wx) return []; const T = WG.tideFor(spot, data && data.tides), W = WG.windows(spot, data, wx, now), turns = WG.tideTurns(T), out = [];
  for (const s of wx.sun) { const k = WG.dayKey(s.rise); if (k < WG.dayKey(now)) continue;
    const H = wx.hours.filter(h => WG.dayKey(h.t) === k && h.t + 3600 > Math.max(s.rise, now) && h.t < s.set); const all = H.length ? H : wx.hours.filter(h => WG.dayKey(h.t) === k && h.t + 3600 > s.rise && h.t < s.set);
    if (!all.length) continue; const peak = all.reduce((a, b) => b.w > a.w ? b : a), cnt = {};
    if (!H.length) out.push({ t: s.rise, over: true, peak, why: [], windows: [], highs: [] });
    else { H.forEach(h => WG.judgeHour(spot, h, wx, T).why.forEach(w => cnt[w] = (cnt[w] || 0) + 1));
      out.push({ t: s.rise, over: false, peak, why: WG.judgeHour(spot, peak, wx, T).why, windows: W.filter(w => WG.dayKey(w.from) === k), highs: turns.filter(x => x.high && WG.dayKey(x.t) === k) }); } }
  return out; };
})(typeof window !== 'undefined' ? window : globalThis);
