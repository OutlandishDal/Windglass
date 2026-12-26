// Windglass page: loads the saved and online data, draws the numbers, handles cycling, glance mode and webcams.
(function () {
const SPOTS = window.WG_SPOTS, WG = window.WG, $ = s => document.querySelector(s), qs = new URLSearchParams(location.search), WALL = qs.get('wall') === '1';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k, d) { try { const v = localStorage.getItem('wg.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('wg.' + k, JSON.stringify(v)); } catch (e) {} } };
const st = { sel: qs.get('spot') || store.get('sel', ''), sort: store.get('sort', 'wind'), favs: store.get('favs', []), view: '', every: store.get('every', 20), start: store.get('start', 'last'), camI: {}, cycling: false, timer: 0, data: null, wx: null, wxAt: 0 };
// Views: big (large webcam, the default), globe (the snow globe) and none. The wallpaper keeps the globe unless its address says otherwise.
const VIEWS = ['big', 'globe', 'none'], qv = qs.get('view') === 'cam' ? 'globe' : qs.get('view');
st.view = qv ? VIEWS.includes(qv) ? qv : 'none' : WALL ? 'globe' : store.get('view', 'big'); if (!VIEWS.includes(st.view)) st.view = 'big';
if (st.start === 'wind' && !qs.get('spot')) st.sel = '';
const now = () => Date.now() / 1000, n0 = v => v == null ? '–' : String(Math.round(v)), ft = m => (m * 3.28084).toFixed(1);
const spot = () => SPOTS.find(s => s.id === st.sel) || SPOTS[0];
const wxOf = s => st.wx && st.wx[s.id], cur = s => WG.current(s, st.data, wxOf(s), now());
const SKY = { 0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 80: 'Showers', 81: 'Showers', 82: 'Heavy showers', 95: 'Thunderstorm', 96: 'Thunderstorm', 99: 'Thunderstorm' };
const ago = s => s < 90 ? 'just now' : s < 5400 ? Math.round(s / 60) + ' min ago' : Math.round(s / 3600) + ' h ago';

// ---------- data ----------
function script(src, key) { return new Promise(ok => { const e = document.createElement('script'); delete window[key]; e.src = src + '?' + Date.now(); e.onload = () => { e.remove(); ok(window[key] || null); }; e.onerror = () => { e.remove(); ok(null); }; document.head.append(e); }); }
async function getJson(u) { const c = new AbortController(), t = setTimeout(() => c.abort(), 15000); try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); } }
async function loadSpots() { const d = await script('spot-data.js', 'WG_DATA'); if (d) st.data = d; if (!st.data) st.data = { wind: {}, tides: {}, cams: {} }; }
async function savedWeather() { const w = await script('weather-data.js', 'WG_WEATHER'); if (w && w.fetched > st.wxAt) try { st.wx = WG.parseWeather(w.data, SPOTS); st.wxAt = w.fetched; } catch (e) {} }
async function loadWeather(force) { if (!force && st.wx && now() - st.wxAt < 25 * 60) return;
  try { st.wx = WG.parseWeather(await getJson(WG.weatherUrl(SPOTS)), SPOTS); st.wxAt = now(); return; } catch (e) {}
  await savedWeather(); }
async function load(force) { if (force) $('#note').textContent = 'Updating…'; 
  // first time: draw the saved forecast at once, then freshen it behind the page if it's old (a slow phone link can take a while)
  if (!st.wx) { await Promise.all([loadSpots(), savedWeather()]); if (st.wx) { render(); loadWeather(force).then(render); return; } }
  await Promise.all([loadSpots(), loadWeather(force)]); render(); if (force) cam(true); }
function warn() { const a = [], ran = st.data && st.data.ran; if (!st.data) return '';
  if (!ran) a.push('No live wind yet: run Install-updater.cmd once'); else if (now() - ran > 45 * 60) a.push('Live wind last updated ' + ago(now() - ran) + ': the updater is not running');
  if (!st.wx) a.push('Forecast unavailable'); else if (now() - st.wxAt > 3 * 3600) a.push('Forecast is from ' + ago(now() - st.wxAt)); return a.join('. '); }

// ---------- drawing ----------
const arrow = d => { const a = WG.degrees(d); return a == null ? '<span></span>' : `<svg class="arr" viewBox="0 0 24 24" role="img" aria-label="from ${d}"><path transform="rotate(${a + 180} 12 12)" d="M12 2l7 19-7-4-7 4z"/></svg>`; };
function shown() { const a = SPOTS.slice(); return st.sort === 'az' ? a.sort((x, y) => x.name.localeCompare(y.name)) : a.map(s => [s, cur(s)]).sort((x, y) => (y[1].status.key === 'on') - (x[1].status.key === 'on') || (y[1].r ? y[1].r.w : -1) - (x[1].r ? x[1].r.w : -1)).map(x => x[0]); }
function list() { const focus = document.activeElement && document.activeElement.dataset, key = focus && (focus.id ? `[data-id="${focus.id}"]` : focus.fav ? `[data-fav="${focus.fav}"]` : '');
  $('#list').innerHTML = shown().map(s => { const c = cur(s), f = st.favs.includes(s.id), r = c.r; return `<div class="row${s.id === spot().id ? ' cur' : ''}"><button class="star" data-fav="${s.id}" aria-pressed="${f}" aria-label="Favourite ${esc(s.name)}">${f ? '★' : '☆'}</button>
    <button class="pick" data-id="${s.id}"${s.id === spot().id ? ' aria-current="true"' : ''}>${esc(s.name)}<small class="${c.status.key}">${esc(c.status.label)}${c.live ? '' : ' (forecast)'}</small></button>
    <div class="kt">${r ? n0(r.w) : '–'} kt${r && r.g != null ? `<small>gust ${n0(r.g)}</small>` : ''}</div>${arrow(r && r.d)}</div>`; }).join('');
  if (key) { const e = $('#list ' + key); if (e) e.focus(); } }
function ring(s, c) { const P = (r, a) => [100 + r * Math.sin(a * Math.PI / 180), 100 - r * Math.cos(a * Math.PI / 180)].map(v => v.toFixed(1)).join(' '), r = c.r, d = r && WG.degrees(r.d);
  const arcs = s.dirs.map(x => { const a = WG.degrees(x); return `<path d="M${P(88, a - 11.25)}A88 88 0 0 1 ${P(88, a + 11.25)}" fill="none" stroke="#4fd585" stroke-width="9"/>`; }).join('');
  $('#ring').innerHTML = `<svg viewBox="0 0 200 200" role="img" aria-label="${r ? `Wind ${n0(r.w)} knots from ${r.d || 'unknown'}. Good directions: ${s.dirs.join(', ')}` : 'No wind data'}"><circle cx="100" cy="100" r="88" fill="rgba(8,18,28,.6)" stroke="rgba(255,255,255,.28)" stroke-width="9"/>${arcs}
    ${[['N', 100, 31], ['E', 175, 106], ['S', 100, 182], ['W', 25, 106]].map(([t, x, y]) => `<text x="${x}" y="${y}" font-size="16" font-weight="600">${t}</text>`).join('')}
    ${d == null ? '' : `<path transform="rotate(${d} 100 100)" d="M100 27L87 -2Q100 5 113 -2Z" fill="#fff" stroke="#0b1620" stroke-width="2"/>`}
    <text x="100" y="117" font-size="70" font-weight="700">${r ? n0(r.w) : '–'}</text><text x="100" y="138" font-size="17" font-weight="600">KNOTS ${r && r.d ? r.d : ''}</text><text x="100" y="157" font-size="13" font-weight="500">${c.live ? 'MEASURED' : 'FORECAST'}</text></svg>`; }
const span = w => WG.hour(w.from).replace(WG.hour(w.from).slice(-3) === WG.hour(w.to).slice(-3) ? / [ap]m$/ : /$^/, '') + '–' + WG.hour(w.to);
const dayName = t => { const k = WG.dayKey(t) - WG.dayKey(now()); return k === 0 ? 'Today' : k === 1 ? 'Tomorrow' : WG.weekday(t).replace('.', ''); };
function stats(s, c) { const r = c.r, m = c.model, T = WG.tideFor(s, st.data && st.data.tides), nx = WG.tideTurns(T).find(x => x.t > now()), W = WG.windows(s, st.data, wxOf(s), now())[0], a = [];
  a.push([r && r.g != null ? n0(r.g) + ' kt' : 'None sent', 'Gusts', r && r.g == null ? 'in the latest reading' : c.live ? 'measured' : 'forecast']);
  a.push([`${s.minKt}–${s.maxKt} kt`, 'Good range', s.dirs.length > 4 ? 'directions in green' : 'from ' + s.dirs.join(', ')]);
  if (s.tide) a.push([c.tide == null ? '–' : `${c.tide.toFixed(1)} m`, c.tide == null ? 'Tide unavailable' : `Tide, ${ft(c.tide)} ft` + (s.minTide ? ` (needs ${ft(s.minTide)})` : ''), nx ? `${nx.high ? 'high' : 'low'} ${nx.v.toFixed(1)} m at ${WG.time(nx.t)}` : '', s.minTide && c.tide >= s.minTide]); else a.push(['Lake', 'No tide here', '']);
  a.push([m && m.temp != null ? Math.round(m.temp) + '°C' : '–', 'Air temperature', m ? SKY[m.code] || '' : '']);
  a.push([W ? dayName(W.from) + ' ' + span(W) : st.wx ? 'None in 7 days' : '–', 'Next good window', W ? `up to ${n0(W.peak.w)} kt ${W.peak.d}` : 'by the forecast', !!W]);
  if (s.station) { const L = c.last; a.push([L ? WG.time(L.t) : 'Off', 'Station reading', L ? ago(now() - L.t) : s.season ? 'runs ' + s.season : 'no reading']); } else a.push(['None yet', 'Wind station', 'forecast only']);
  $('#stats').innerHTML = a.map(([v, l, l2, go]) => `<div class="stat${go ? ' go' : ''}"><b>${esc(v)}</b><span>${esc(l)}</span><span>${esc(l2)}</span></div>`).join(''); }

let TL = [], X0 = 0, BW = 0, hot = -1;
function chart(s) { TL = WG.timeline(s, st.data, wxOf(s), now()); const box = $('#plot'), w = box.clientWidth; if (!w) return; const n = TL.length, L = 34, R = 6, hasT = !!s.tide && TL.some(h => h.tide != null), tall = document.body.classList.contains('glance') ? Math.min(190, Math.max(70, innerHeight * .15 - (innerHeight < 850 ? 35 : 0))) : 104, top = 8, base = top + tall, tTop = base + 24, tH = 40;
  const max = Math.max(s.minKt * 1.5, ...TL.map(h => Math.max(h.w || 0, h.g || 0))) * 1.06, y = v => base - v / max * tall; BW = (w - L - R) / n; X0 = L; const x = i => L + i * BW, H = (hasT ? tTop + tH : base + 20) + 20;
  let o = `<defs><pattern id="hw" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#3987c9" fill-opacity=".45"/><rect width="3" height="6" fill="#3987c9"/></pattern><pattern id="hg" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#2fae62" fill-opacity=".45"/><rect width="3" height="6" fill="#2fae62"/></pattern></defs>`;
  TL.forEach((h, i) => { if (h.w == null) return; const bw = Math.max(2, BW - 2), t = y(h.w), hh = Math.max(1, base - t), rr = Math.min(4, bw / 2, hh), k = h.go ? 'g' : 'w', px = x(i) + 1;
    o += `<path d="M${px} ${base}V${t + rr}q0 ${-rr} ${rr} ${-rr}h${bw - 2 * rr}q${rr} 0 ${rr} ${rr}V${base}z" fill="${h.seen ? (h.go ? '#2fae62' : '#3987c9') : `url(#h${k})`}"/>`; if (h.g != null) o += `<path d="M${px} ${y(h.g)}h${bw}" stroke="#fff" stroke-opacity=".8" stroke-width="2"/>`; });
  o += `<path d="M${L} ${base}H${w - R}" stroke="#fff" stroke-opacity=".4"/><path d="M${L} ${y(s.minKt)}H${w - R}" stroke="#ffd479" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${L - 5}" y="${y(s.minKt) + 4}" text-anchor="end">${s.minKt} kt</text>`;
  const ni = TL.findIndex(h => h.now); if (ni >= 0) { const nx = x(ni) + BW * ((now() - TL[ni].t) / 3600); o += `<path d="M${nx} 0V${hasT ? tTop + tH : base}" stroke="#fff" stroke-width="1.5"/>`; }
  if (hasT) { const T = WG.tideFor(s, st.data.tides), pt = [], t0 = TL[0].t, end = t0 + n * 3600, vs = []; for (let t = t0; t <= end; t += 900) { const v = WG.tideAt(T, t); if (v != null) { pt.push([L + (t - t0) / 3600 * BW, v]); vs.push(v); } } const hi = Math.max(...vs, s.minTide), lo = Math.min(0, ...vs), ty = v => tTop + tH - (v - lo) / (hi - lo) * tH;
    o += `<path d="M${pt.map(p => p[0].toFixed(1) + ' ' + ty(p[1]).toFixed(1)).join('L')}L${pt[pt.length - 1][0]} ${tTop + tH}L${pt[0][0]} ${tTop + tH}z" fill="#8fd0e8" fill-opacity=".22"/><path d="M${pt.map(p => p[0].toFixed(1) + ' ' + ty(p[1]).toFixed(1)).join('L')}" fill="none" stroke="#8fd0e8" stroke-width="2"/>`;
    if (s.minTide) o += `<path d="M${L} ${ty(s.minTide)}H${w - R}" stroke="#ffd479" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${L - 5}" y="${ty(s.minTide) + 4}" text-anchor="end">${s.minTide.toFixed(1)} m</text>`; else o += `<text x="${L - 5}" y="${tTop + tH / 2 + 4}" text-anchor="end">Tide</text>`; }
  const every = BW < 11 ? 6 : 3; TL.forEach((h, i) => { const hr = WG.hourOf(h.t); if (hr % every === 0) { o += `<text x="${x(i) + BW / 2}" y="${H - 4}" text-anchor="middle">${hr === 0 ? esc(WG.weekday(h.t).replace('.', '')) : WG.hour(h.t).replace(' ', '')}</text>`; const a = WG.degrees(h.d); if (a != null) o += `<path transform="translate(${x(i) + BW / 2} ${base + 11}) rotate(${a + 180})" d="M0 -7L4.500 6L0 3L-4.500 6z" fill="#fff" fill-opacity=".9"/>`; } });
  box.innerHTML = `<svg viewBox="0 0 ${w} ${H}" height="${H}" aria-hidden="true">${o}<rect id="hot" y="0" width="${BW}" height="${H - 18}" fill="#fff" fill-opacity=".14" visibility="hidden"/></svg>`;
  box.tabIndex = 0; box.setAttribute('role', 'img'); box.setAttribute('aria-label', 'Hourly wind for the last 12 and next 36 hours. Arrow keys read each hour; the same numbers are in the hourly table below.');
  const seen = TL.some(h => h.seen); $('#legend').innerHTML = `${TL.some(h => h.go) ? '<span><i class="g"></i>Good to go</span>' : ''}<span><i></i>Wind</span><span><i class="u"></i>Gust</span><span><i class="f"></i>Forecast${seen ? '' : ' (no station readings)'}</span><span>Arrows show where the wind blows to</span>`; }
const why = h => h.go ? 'Good to go' : h.why.length ? 'Not good: ' + h.why.join(', ') : '';
function tip(i) { const h = TL[i], t = $('#tip'), r = $('#hot'); hot = i; if (!h || !r) { t.hidden = true; if (r) r.setAttribute('visibility', 'hidden'); return; } r.setAttribute('x', X0 + i * BW); r.setAttribute('visibility', 'visible');
  t.innerHTML = `${esc(dayName(h.t))} ${WG.hour(h.t)} · ${h.seen ? 'measured' : 'forecast'}<br><b>${n0(h.w)} kt ${h.d || ''}</b>${h.g != null ? ' gust ' + n0(h.g) : ''}${h.tide != null ? `<br>Tide ${h.tide.toFixed(1)} m` : ''}${why(h) ? '<br>' + esc(why(h)) : ''}`; t.hidden = false;
  const W = $('#chart').clientWidth, px = X0 + i * BW + 12; t.style.left = Math.max(4, Math.min(W - t.offsetWidth - 4, px + BW + 8 + t.offsetWidth > W ? px - t.offsetWidth - 6 : px + BW + 8)) + 'px'; t.style.top = '30px'; }
const cold = d => d.why.length === 1 && d.why[0] === 'cold';
function days(s) { const D = WG.days(s, st.data, wxOf(s), now()); const cell = (d, small) => { const g = d.windows.length, W = d.windows.slice().sort((a, b) => (b.to - b.from) - (a.to - a.from))[0];
    return `<div class="${small ? '' : 'fcc '}${g ? 'go' : ''}"><b>${esc(dayName(d.t))}</b><strong>${g ? span(W) : d.over ? 'Dark now' : cold(d) ? 'Windy but cold' : 'No window'}</strong><span>${d.over ? 'peaked' : 'peak'} ${n0(d.peak.w)} kt ${d.peak.d} at ${WG.hour(d.peak.t)}</span>${small ? '' : `<span>${g ? 'gusts ' + n0(W.peak.g) + ' kt' : d.over ? 'daylight is over' : d.why.length ? 'at the peak: ' + d.why.join(', ') : ''}</span>${d.highs.length ? `<span>high tide ${d.highs.map(h => WG.time(h.t)).join(', ')}</span>` : ''}`}</div>`; };
  $('#fcMini').innerHTML = D.map(d => cell(d, true)).join(''); const open = $('#fc details') && $('#fc details').open;
  $('#fc').innerHTML = `<div class="fch"><h2>${esc(s.name)}: next 7 days</h2><p>${esc(s.note)} A good window needs daylight, ${s.minKt}–${s.maxKt} kt average, the right direction${s.minTide ? ', enough tide' : ''} and ${WG.RULES.minTemp}°C or warmer.</p></div><div class="fcg">${D.map(d => cell(d)).join('') || 'Forecast unavailable.'}</div>
    <details${open ? ' open' : ''}><summary>Hourly table</summary><div class="tw"><table><thead><tr><th>Time</th><th>Wind</th><th>Gust</th><th>From</th>${s.tide ? '<th>Tide</th>' : ''}<th>Source</th><th>Verdict</th></tr></thead><tbody>${TL.map(h => `<tr><td>${esc(dayName(h.t))} ${WG.hour(h.t)}</td><td>${n0(h.w)} kt</td><td>${h.g == null ? '–' : n0(h.g) + ' kt'}</td><td>${h.d || '–'}</td>${s.tide ? `<td>${h.tide == null ? '–' : h.tide.toFixed(1) + ' m'}</td>` : ''}<td>${h.w == null ? '–' : h.seen ? 'Measured' : 'Forecast'}</td><td>${esc(why(h))}</td></tr>`).join('')}</tbody></table></div></details>`; }
function marks() { for (const [k, v] of [['view', st.view], ['cyc', st.cycling ? st.every : 0], ['start', st.start]]) document.querySelectorAll(`#menuPop [data-${k}]`).forEach(b => b.setAttribute('aria-pressed', b.dataset[k] === String(v))); }
function render() { const s = spot(), c = cur(s), wx = wxOf(s), t = now(); document.body.classList.toggle('nocam', st.view === 'none'); document.body.classList.toggle('big', st.view === 'big'); document.body.classList.toggle('noimg', !s.cams.length); marks(); document.querySelectorAll('[data-sort]').forEach(b => b.setAttribute('aria-pressed', b.dataset.sort === st.sort));
  $('#sName').textContent = s.name; const src = c.live || c.last ? s.station : ''; $('#sSub').innerHTML = `${esc(s.area)} · ${c.live ? `<a href="${esc(s.stationUrl)}" target="_blank" rel="noopener">${esc(s.stationName)}</a>, ${ago(t - c.r.t)}` : c.r ? 'forecast wind' + (s.station ? (src ? ', station reading is old' : ', station is off') : ', no live station') : 'no wind data'}`;
  $('#pill').className = 'pill ' + c.status.key; $('#pill').innerHTML = `<i></i>${esc(c.status.label)}`; $('#note').textContent = warn();
  list(); ring(s, c); stats(s, c); chart(s); days(s); if (hot >= 0) tip(hot);
  $('#foot').innerHTML = `Wind: public stations, read by the Windglass updater${st.data && st.data.ran ? ' at ' + WG.time(st.data.ran) : ''}. Forecast: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a> (CC BY 4.0), one general weather model. Tides: Canadian Hydrographic Service predictions, not for navigation. Alerts come from BroadReach and combine more forecasts, so they can differ. Times are BC time.`;
  let day = 1, dusk = 0; const sun = wx && wx.sun.find(x => WG.dayKey(x.rise) === WG.dayKey(t)); if (sun) { const e = Math.min(t - sun.rise, sun.set - t) / 2400; day = Math.max(0, Math.min(1, .5 + e / 2)); dusk = Math.max(0, 1 - Math.abs(e) / 1.6); }
  const m = c.model; WGScene.set({ style: s.scene, kt: c.r ? c.r.w : 5, deg: c.r ? WG.degrees(c.r.d) : null, day, dusk, cloud: m ? (m.cloud != null ? m.cloud / 100 : m.code >= 3 ? 1 : m.code / 3) : .5, rain: m ? m.rain || (m.code >= 51 && m.code < 70 ? .3 : 0) : 0, on: c.status.key === 'on' }); }

// ---------- webcams ----------
let camKey = '';
const camOf = s => { const n = s.cams.length; return n ? s.cams[(((st.camI[s.id] || 0) % n) + n) % n] : null; };
const camUrl = c => c.img + (c.img.includes('?') ? '&' : '?') + 't=' + Math.floor(Date.now() / 6e4);
function camWhen(c, at) { const D = st.data && st.data.cams && st.data.cams[c.img]; if (c.grab) return D ? D.offline ? 'Stream off: last picture' : 'Saved ' + WG.time(D.fetched) : ''; return 'Loaded ' + WG.time(at); }
function cam(force) { const s = spot(), c = camOf(s), im = $('#cam'), msg = $('#camMsg'); $('#camPrev').hidden = $('#camNext').hidden = s.cams.length < 2; $('#camOpen').disabled = !c;
  const key = s.id + (c ? c.img : ''); if (st.view === 'none' || (!force && key === camKey)) return; camKey = key; $('#gName').textContent = c ? c.name : s.short; $('#gTime').textContent = ''; msg.hidden = true;
  if (!c) { im.hidden = true; im.removeAttribute('src'); msg.textContent = 'No webcam known for this spot yet'; msg.hidden = false; return; }
  const p = new Image(), done = ok => { if (camKey !== key) return; im.hidden = !ok; msg.hidden = ok; if (ok) { im.src = p.src; im.alt = 'Webcam: ' + c.name; im.style.objectPosition = c.pos || '50% 50%'; im.style.transform = c.zoom ? `translate(${c.shift || '0,0'}) scale(${c.zoom})` : ''; im.style.transformOrigin = c.pos || ''; $('#gTime').textContent = camWhen(c, now()); } else msg.textContent = 'This webcam is not loading right now'; };
  if (!force) im.hidden = true; p.onload = () => done(true); p.onerror = () => done(false); p.src = camUrl(c); }
let bigT = 0;
function big() { const c = camOf(spot()); if (!c) return; const im = new Image(); im.src = $('#cam').hidden ? camUrl(c) : $('#cam').src; im.alt = 'Webcam: ' + c.name; $('#bigBox').replaceChildren(im); $('#bigName').textContent = c.name; $('#bigTime').textContent = $('#gTime').textContent; $('#bigPage').href = c.live || c.page; $('#bigPage').textContent = c.live ? 'Live video' : 'Webcam page'; $('#bigcam').showModal(); clearTimeout(bigT); if (WALL) bigT = setTimeout(() => $('#bigcam').close(), 15000); }
$('#bigcam').addEventListener('close', () => $('#bigBox').replaceChildren()); $('#bigcam').addEventListener('click', e => { if (e.target.id === 'bigcam') e.target.close(); });
const camStep = d => { const s = spot(); if (s.cams.length < 2) return; st.camI[s.id] = (st.camI[s.id] || 0) + d; cam(); };

// ---------- moving around ----------
function select(id) { st.sel = id; hot = -1; $('#tip').hidden = true; store.set('sel', id); render(); cam(); }
function step(d) { const a = shown(), i = a.findIndex(s => s.id === spot().id); select(a[(i + d + a.length) % a.length].id); if (st.cycling) cyc(true); }
function cyc(on) { st.cycling = on; marks(); clearInterval(st.timer); if (on) st.timer = setInterval(() => { if ($('#bigcam').open || document.hidden) return; const all = SPOTS, f = all.filter(s => st.favs.includes(s.id)), p = f.length ? f : all; select(p[(p.findIndex(s => s.id === spot().id) + 1) % p.length].id); }, st.every * 1000); }
let lock = null; async function glance(on) { document.body.classList.toggle('glance', on); WGScene.size(); render();
  try { if (on && !WALL && !document.fullscreenElement) await document.documentElement.requestFullscreen(); if (!on && document.fullscreenElement) await document.exitFullscreen(); } catch (e) {}
  try { if (on && navigator.wakeLock) lock = await navigator.wakeLock.request('screen'); else if (lock) { lock.release(); lock = null; } } catch (e) {} }
const view = v => { st.view = v; store.set('view', v); render(); cam(); };
const menu = on => { $('#menuPop').hidden = !on; $('#menuBtn').setAttribute('aria-expanded', on); };
document.addEventListener('click', e => { if (!e.target.closest('.menu')) menu(false); });
let ask = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; $('#install').hidden = false; }); addEventListener('appinstalled', () => { $('#install').hidden = true; });
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.fav) { st.favs = st.favs.includes(d.fav) ? st.favs.filter(x => x !== d.fav) : [...st.favs, d.fav]; store.set('favs', st.favs); list(); } else if (d.id) select(d.id); else if (d.sort) { st.sort = d.sort; store.set('sort', d.sort); render(); }
  else if (d.view) view(d.view); else if (d.cyc) { if (+d.cyc) { st.every = +d.cyc; store.set('every', st.every); } cyc(+d.cyc > 0); } else if (d.start) { st.start = d.start; store.set('start', d.start); marks(); }
  else ({ menuBtn: () => menu($('#menuPop').hidden), install: () => { menu(false); if (ask) ask.prompt(); ask = null; $('#install').hidden = true; }, spotPrev: () => step(-1), spotNext: () => step(1), glance: () => { menu(false); glance(true); }, exit: () => glance(false), refresh: () => { menu(false); load(true); }, camOpen: big, camPrev: () => camStep(-1), camNext: () => camStep(1), bigClose: () => $('#bigcam').close() }[b.id] || (() => {}))(); });
document.addEventListener('keydown', e => { if ($('#bigcam').open || e.ctrlKey || e.altKey || e.metaKey || e.target.matches('select,input')) return; const k = e.key.toLowerCase();
  if (k === 'escape' && !$('#menuPop').hidden) { menu(false); $('#menuBtn').focus(); return; }
  if (e.target.id === 'plot' && (k === 'arrowleft' || k === 'arrowright')) { const a = TL.findIndex(h => h.now); tip(Math.max(0, Math.min(TL.length - 1, hot < 0 ? a : hot + (k === 'arrowright' ? 1 : -1)))); e.preventDefault(); return; }
  if (k === 'g') glance(!document.body.classList.contains('glance')); else if (k === 'escape' && !WALL) glance(false); else if (k === 'c') cyc(!st.cycling); else if (k === 'w') view(VIEWS[(VIEWS.indexOf(st.view) + 1) % 3]); else if (k === 'm') menu($('#menuPop').hidden); else if (k === 'arrowright') step(1); else if (k === 'arrowleft') step(-1); });
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && !WALL && document.body.classList.contains('glance')) glance(false); });
$('#plot').addEventListener('pointermove', e => { const i = Math.floor((e.clientX - $('#plot').getBoundingClientRect().left - X0) / BW); tip(i >= 0 && i < TL.length ? i : -1); }); $('#plot').addEventListener('pointerleave', () => tip(-1)); $('#plot').addEventListener('blur', () => tip(-1));
let rs = 0; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(render, 120); });
setInterval(() => load(), 2 * 60e3); setInterval(() => { if (!document.hidden) cam(true); }, 60e3); document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
if (WALL) { document.body.classList.add('wall', 'glance'); if (qs.get('cycle') !== '0') cyc(true); }
load().then(() => { if (!SPOTS.some(s => s.id === st.sel)) { st.sel = shown()[0].id; render(); } cam(); });
window.WGApp = { st, select, glance, load };
})();
