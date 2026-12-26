// Windglass scene: drawn sky, shoreline and water behind the numbers. The sea state, streaks and riders follow the wind.
(function () {
const cv = document.getElementById('sky'), g = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let W = 0, H = 0, S = { style: 'bay', kt: 8, deg: 135, day: 1, dusk: 0, cloud: .5, rain: 0, on: false }, raf = 0, last = 0, seed = 7;
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k)), rgb = (a, o) => `rgba(${a[0]},${a[1]},${a[2]},${o == null ? 1 : o})`;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const list = (n, f) => { seed = 4242; return Array.from({ length: n }, f); };
const stars = list(90, () => [rand(), rand() * .42, rand()]), caps = list(110, () => [rand(), rand(), rand()]), clouds = list(9, () => [rand(), .05 + rand() * .22, .5 + rand()]), gusts = list(26, () => [rand(), rand(), rand()]), drops = list(140, () => [rand(), rand(), rand()]);
const hz = () => H * .5;
function size() { const r = cv.getBoundingClientRect(), d = Math.min(1.5, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); }
function ridge(pts, col) { const b = hz(); g.fillStyle = col; g.beginPath(); g.moveTo(0, b + 1); pts.forEach(([x, y]) => g.lineTo(x * W, b - y * H)); g.lineTo(W, b + 1); g.fill(); }
const hills = (amp, base, f, p) => Array.from({ length: 61 }, (_, i) => { const x = i / 60; return [x, base + amp * (.5 + .3 * Math.sin(x * f + p) + .2 * Math.sin(x * f * 2.7 + p * 2) + .06 * Math.sin(x * f * 9 + p))]; });
function land(ink, haze) {
  const far = rgb(mix(ink, haze, .62)), mid = rgb(mix(ink, haze, .36)), near = rgb(mix(ink, haze, .1)), snow = rgb(mix([238, 244, 250], haze, .3), .85), lit = 'rgba(255,214,130,.9)', b = hz(), night = S.day < .4;
  const lights = (x0, x1, y, n) => { if (!night) return; g.fillStyle = lit; for (let i = 0; i < n; i++) g.fillRect((x0 + (x1 - x0) * ((i * .618) % 1)) * W, b - (y * ((i * .37) % 1) + .004) * H, 2, 2); };
  if (S.style === 'squamish') { // granite walls either side of the Sound
    ridge(hills(.12, .1, 9, 1), far); ridge([[0, .2], [.1, .26], [.2, .19], [.3, .1], [.42, .015], [.6, .01], [.68, .08], [.73, .25], [.77, .31], [.84, .33], [.9, .29], [1, .32]], mid);
    g.strokeStyle = rgb(haze, .35); g.lineWidth = 1.5; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo((.745 + i * .017) * W, b - .24 * H); g.lineTo((.74 + i * .02) * W, b - .06 * H); g.stroke(); }
    ridge([[0, .1], [.08, .09], [.2, .04], [.3, 0], [.7, 0], [.8, .03], [.9, .07], [1, .09]], near);
  } else if (S.style === 'lake') { ridge(hills(.13, .13, 7, 2), far); ridge([[0, .24], [.12, .21], [.25, .12], [.4, .02], [.55, .01], [.7, .1], [.85, .2], [1, .25]], mid);
    g.fillStyle = near; for (let i = 0; i < 90; i++) { const x = i / 90, e = Math.abs(x - .48), h = (.02 + e * .1 + .02 * ((i * 7) % 5) / 5) * H; if (e < .1) continue; g.beginPath(); g.moveTo(x * W - W * .009, b + 1); g.lineTo(x * W, b - h); g.lineTo(x * W + W * .009, b + 1); g.fill(); }
  } else if (S.style === 'jericho') { // North Shore mountains, the city to the right, a freighter at anchor
    ridge([[0, .1], [.08, .15], [.16, .13], [.24, .2], [.3, .23], [.35, .2], [.43, .24], [.5, .18], [.6, .2], [.7, .14], [.8, .16], [.9, .11], [1, .12]], far); ridge(hills(.05, .04, 11, 3), mid);
    g.fillStyle = near; [.7, .715, .73, .748, .76, .775, .79, .81, .825, .84, .858, .875].forEach((x, i) => g.fillRect(x * W, b - (.03 + ((i * 5) % 7) * .009) * H, W * .011, H * .1)); lights(.7, .885, .07, 40);
    g.fillStyle = near; g.beginPath(); g.moveTo(.1 * W, b - 8); g.lineTo(.22 * W, b - 8); g.lineTo(.215 * W, b + 3); g.lineTo(.108 * W, b + 3); g.fill(); g.fillRect(.2 * W, b - 24, .012 * W, 18);
  } else { // the strait: low islands, and Mount Baker for the bay
    ridge(hills(.03, .012, 8, S.style === 'bay' ? 2 : 4), far);
    if (S.style === 'bay') { ridge([[0, 0], [.6, .01], [.68, .06], [.75, .15], [.785, .2], [.8, .195], [.83, .15], [.9, .06], [1, .03]], mid); g.fillStyle = snow; g.beginPath(); [[.735, .125], [.785, .2], [.8, .195], [.845, .125], [.82, .14], [.8, .12], [.78, .145], [.76, .12]].forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * W, b - y * H)); g.fill(); ridge(hills(.014, .006, 14, 1), near); lights(0, .5, .012, 14); }
    else { // causeway, terminal and a ferry
      g.fillStyle = near; g.fillRect(.6 * W, b - 6, .4 * W, 9); g.fillRect(.66 * W, b - 26, .1 * W, 20); g.fillRect(.79 * W, b - 18, .05 * W, 12); [.63, .645, .77, .86, .9].forEach(x => g.fillRect(x * W, b - 44, 3, 40)); lights(.62, .98, .03, 26);
      g.fillStyle = rgb(mix([240, 244, 247], ink, 1 - S.day * .8)); g.beginPath(); g.moveTo(.33 * W, b - 14); g.lineTo(.5 * W, b - 14); g.lineTo(.49 * W, b + 3); g.lineTo(.34 * W, b + 3); g.fill(); g.fillRect(.35 * W, b - 28, .13 * W, 15); g.fillRect(.37 * W, b - 38, .09 * W, 11); g.fillRect(.41 * W, b - 50, .015 * W, 13); g.fillStyle = night ? lit : 'rgba(30,60,90,.7)'; for (let i = 0; i < 12; i++) g.fillRect((.355 + i * .0102) * W, b - 24, 4, 3); } }
}
function rider(x, y, s, dir, hue, t) { g.save(); g.translate(x, y + Math.sin(t * 1.6 + x) * s * .06); g.scale(dir * s / 60, s / 60); g.rotate(-.06);
  g.strokeStyle = '#0d1a24'; g.lineCap = 'round'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 16); g.moveTo(-7, 17); g.lineTo(8, 17); g.stroke();
  g.lineWidth = 4; g.beginPath(); g.moveTo(-15, 0); g.lineTo(16, -1); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(-6, -2); g.lineTo(-3, -13); g.lineTo(-8, -26); g.moveTo(6, -2); g.lineTo(-3, -13); g.stroke();
  g.beginPath(); g.arc(-7, -33, 4.5, 0, 7); g.fillStyle = '#0d1a24'; g.fill(); g.lineWidth = 3; g.beginPath(); g.moveTo(-7, -25); g.lineTo(6, -32); g.stroke();
  g.fillStyle = hue; g.beginPath(); g.moveTo(-26, -34); g.quadraticCurveTo(2, -66, 34, -40); g.quadraticCurveTo(6, -46, -26, -34); g.fill(); g.restore(); }
function draw(ms) {
  raf = still ? 0 : requestAnimationFrame(draw); if (!still && ms - last < 33) return; last = ms; if (!W) size(); if (!W || !H) return;
  const t = still ? 0 : ms / 1000, b = hz(), d = S.day, k = Math.min(1, S.kt / 30), grey = S.cloud * .75;
  const top = mix(mix([7, 14, 32], [52, 118, 176], d), mix([12, 18, 28], [112, 130, 146], d), grey), low = mix(mix(mix([24, 40, 66], [176, 212, 232], d), mix([28, 36, 48], [178, 190, 199], d), grey), [246, 158, 104], S.dusk * (1 - S.cloud * .6) * .75);
  let q = g.createLinearGradient(0, 0, 0, b); q.addColorStop(0, rgb(top)); q.addColorStop(1, rgb(low)); g.fillStyle = q; g.fillRect(0, 0, W, b + 1);
  if (d < .5) { stars.forEach(([x, y, z]) => { g.fillStyle = `rgba(255,255,255,${(1 - d * 2) * (1 - S.cloud) * (.3 + z * .6)})`; g.fillRect(x * W, y * H, 1 + z, 1 + z); }); }
  const blow = S.deg == null ? 1 : (Math.sin(S.deg * Math.PI / 180) > 0 ? -1 : 1); // the scene looks north: an east wind blows to the left
  clouds.slice(0, Math.round(S.cloud * 9)).forEach(([x, y, z]) => { const cx = (((x + blow * t * .0006 * (2 + S.kt * .3) * z) % 1.3 + 1.3) % 1.3 - .15) * W, r = W * .1 * z; const c = g.createRadialGradient(cx, 0, 0, cx, 0, r); const col = mix([44, 54, 68], [236, 240, 244], d); c.addColorStop(0, rgb(col, .5)); c.addColorStop(1, rgb(col, 0)); g.save(); g.translate(0, y * H); g.scale(1, .28); g.fillStyle = c; g.fillRect(cx - r, -r, r * 2, r * 2); g.restore(); });
  land(mix([10, 20, 30], [38, 66, 82], d), low);
  const deep = mix(mix([5, 16, 28], [20, 82, 108], d), mix([8, 18, 26], [48, 82, 94], d), grey); q = g.createLinearGradient(0, b, 0, H); q.addColorStop(0, rgb(mix(deep, low, .5))); q.addColorStop(.25, rgb(mix(deep, low, .15))); q.addColorStop(1, rgb(mix(deep, [0, 0, 0], .3))); g.fillStyle = q; g.fillRect(0, b, W, H - b);
  for (let i = 0; i < 24; i++) { const z = (i + 1) / 24, y = b + Math.pow(z, 1.7) * (H - b), a = (1 + k * 12) * z, L = 60 + 260 * z; g.strokeStyle = rgb(mix(deep, [225, 240, 248], .35 + .2 * d), .1 + .2 * z); g.lineWidth = .6 + z * 1.8; g.beginPath();
    for (let x = -20; x <= W + 20; x += 14) { const p = (x - blow * t * (12 + S.kt * 2.2) * z) / L * 6.28; const yy = y + Math.sin(p + i * 1.9) * a + Math.sin(p * 2.3 + i) * a * .35; x < 0 ? g.moveTo(x, yy) : g.lineTo(x, yy); } g.stroke(); }
  if (S.kt >= 10) { const n = Math.min(caps.length, Math.round((S.kt - 9) * 7)); g.lineCap = 'round'; for (let i = 0; i < n; i++) { const [x, y, z] = caps[i], life = (t * (.16 + z * .12) + z * 9) % 1, zz = .06 + y * .94, py = b + Math.pow(zz, 1.7) * (H - b), px = (((x + blow * t * .004 * (1 + S.kt / 12) * zz) % 1.1 + 1.1) % 1.1 - .05) * W; g.strokeStyle = `rgba(245,250,252,${Math.sin(life * 3.14) * (.35 + .45 * d)})`; g.lineWidth = 1 + zz * 3; g.beginPath(); g.moveTo(px - 16 * zz, py); g.quadraticCurveTo(px, py - 5 * zz, px + 18 * zz, py + 1); g.stroke(); } }
  if (S.on) { const p = t * .011 * (1 + k); [[.15, .1, 44, '#ff8a4c'], [.55, .055, 30, '#5cc4ff'], [.82, .16, 56, '#f2c14e']].forEach(([x, y, s, c], i) => { const u = ((x + (i % 2 ? -1 : 1) * p) % 1.2 + 1.2) % 1.2 - .1; rider(u * W, b + y * H, s, i % 2 ? -1 : 1, c, t); }); }
  if (S.kt >= 8) { g.lineCap = 'round'; gusts.slice(0, Math.round(k * 26)).forEach(([x, y, z]) => { const px = (((x + blow * t * (.03 + k * .22) * (.6 + z)) % 1.3 + 1.3) % 1.3 - .15) * W, L = (40 + 150 * k) * (.5 + z), py = (.12 + y * .6) * H; const c = g.createLinearGradient(px, 0, px + L, 0); c.addColorStop(0, 'rgba(255,255,255,0)'); c.addColorStop(.5, `rgba(255,255,255,${.1 + .16 * k})`); c.addColorStop(1, 'rgba(255,255,255,0)'); g.strokeStyle = c; g.lineWidth = 1.2; g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + L / 2, py - 5, px + L, py); g.stroke(); }); }
  if (S.rain > 0) { g.strokeStyle = 'rgba(205,225,240,.35)'; g.lineWidth = 1; g.beginPath(); const sl = blow * Math.min(16, S.kt * .5); drops.slice(0, Math.min(140, 50 + S.rain * 50)).forEach(([x, y, z]) => { const yy = ((y + t * (1 + z)) % 1.05) * H, xx = (((x + blow * (yy / H) * .15) % 1) + 1) % 1 * W; g.moveTo(xx, yy); g.lineTo(xx + sl, yy + 16); }); g.stroke(); }
}
addEventListener('resize', () => { size(); if (still) draw(1e9); });
document.addEventListener('visibilitychange', () => { cancelAnimationFrame(raf); if (!document.hidden && !still) raf = requestAnimationFrame(draw); });
window.WGScene = { set(o) { S = { ...S, ...o }; if (still) draw(1e9); else if (!raf) raf = requestAnimationFrame(draw); }, size };
})();
