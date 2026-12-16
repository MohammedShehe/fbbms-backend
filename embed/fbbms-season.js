/*!
 * FBBMS Seasonal Themes  v1.0.0   (Normal · Winter · Christmas & New Year)
 * One script for the FBBMS interfaces AND for any business website.
 *
 * Website usage (one tag, anywhere in the page):
 *   <script src="https://YOUR-BACKEND/embed/fbbms-season.js" data-slug="your-business" defer></script>
 * The season is chosen in FBBMS (Developer console, or the business's "Website theme" page) and the page follows it
 * by itself within about a minute: no deploy, no reload.
 *
 * Optional settings (define BEFORE the script):  window.FBBMS_SEASON = { api, slug, header, logos, map, toggle, lang, name, zIndex, poll }
 *   api     backend address ending in /api (default: taken from the script address)
 *   slug    business slug in FBBMS
 *   header  CSS selector of your fixed/top header: lights, garland and icicles hang from its bottom edge
 *   logos   array of CSS selectors of logos: they get a Santa hat (Christmas) or a little snow cap (Winter)
 *   hats    { '<logo selector>': { x:'41%', y:'15%', w:'28%', r:'-4deg' } }  fine-tunes where the hat / snow cap sits on a logo
 *   map     { '--your-css-variable': 'primary|accent|primaryDark|bg|bg2|card|card2|text|muted|line|rgb|bgRgb' }
 *           recolours your site through the CSS variables it already uses (removed again in Normal)
 *   toggle  false hides the small "effects on/off" button
 *   lang    'en' | 'sw'  (default: page language, then visitor's browser)
 *
 * Everything is drawn in elements that never take clicks (pointer-events:none); nothing here touches the site's logic.
 * Visitors who prefer reduced motion get a calm, still version. Effects can be switched off with the small button.
 */
(function () {
  'use strict';
  if (window.FBSeason && window.FBSeason.version) return;
  var VERSION = '1.0.0';
  var doc = document, root = doc.documentElement;
  var script = doc.currentScript;
  var SEASONS = ['normal', 'winter', 'christmas'];
  var cfg = { mode: 'site', api: '', slug: '', header: '', logos: [], map: null, hats: null, toggle: true, lang: '', name: '', zIndex: 99980, poll: 60000, cacheKey: '' };
  var S = { season: 'normal', fx: true, layers: [], decorated: [], timers: [], raf: {}, listeners: [], phaseKey: '', mapped: [], uid: 0 };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var coarse = window.matchMedia && matchMedia('(max-width: 700px)').matches;

  /* ───────────── small helpers ───────────── */
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  function seeded(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function el(tag, cls, parent) { var e = doc.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; }
  function svgEl(html, cls) { var d = el('div', cls); d.innerHTML = html; return d; }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  function shade(hex, amt) { var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; var f = function (c) { return clamp(Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt), 0, 255); }; return '#' + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1); }
  function isLightPage() {
    var e = doc.body || root, c;
    for (var i = 0; i < 2; i++) { c = getComputedStyle(i ? root : e).backgroundColor; var m = c.match(/[\d.]+/g); if (m && (m.length < 4 || +m[3] > 0.5)) return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) > 150; e = root; }
    return false;
  }
  function lang() {
    var l = cfg.lang || window.FBBMS_LANG || lsGet('fbbms_lang') || root.lang || (navigator.language || 'en');
    return /^sw/i.test(l) ? 'sw' : 'en';
  }

  /* ───────────── texts ───────────── */
  var TXT = {
    en: {
      d: 'Days', h: 'Hours', m: 'Min', s: 'Sec', close: 'Close', fxOn: 'Seasonal effects: on', fxOff: 'Seasonal effects: off',
      'xmas-count': ['Christmas is coming', 'Wishing you a joyful season{from}', 'until Christmas'],
      xmas: ['Merry Christmas!', 'Warm wishes{from}', ''],
      'ny-count': ['Countdown to {year}', 'A brand-new year is almost here', 'until {year}'],
      newyear: ['Happy New Year {year}!', 'Wishing you health, success and joy{from}', ''],
      festive: ['Season’s greetings', 'Warm wishes{from}', ''],
      winter: ['Winter is here', 'Stay warm and cosy{from}', '']
    },
    sw: {
      d: 'Siku', h: 'Saa', m: 'Dak', s: 'Sek', close: 'Funga', fxOn: 'Madoido ya msimu: yamewashwa', fxOff: 'Madoido ya msimu: yamezimwa',
      'xmas-count': ['Krismasi inakaribia', 'Tunakutakia msimu wa furaha{from}', 'kuelekea Krismasi'],
      xmas: ['Krismasi Njema!', 'Salamu za joto{from}', ''],
      'ny-count': ['Hesabu kuelekea {year}', 'Mwaka mpya kabisa unakaribia', 'kuelekea {year}'],
      newyear: ['Heri ya Mwaka Mpya {year}!', 'Tunakutakia afya, mafanikio na furaha{from}', ''],
      festive: ['Heri za Sikukuu', 'Salamu za joto{from}', ''],
      winter: ['Msimu wa baridi umefika', 'Jipashe joto{from}', '']
    }
  };
  function fromName() { var n = cfg.name || (doc.querySelector('meta[property="og:site_name"]') || {}).content || ''; var sw = lang() === 'sw'; return n ? (sw ? ' kutoka ' : ' from ') + n : ''; }
  function fill(s, ph) { return s.replace('{from}', fromName()).replace(/\{year\}/g, ph.year || ''); }

  /* ───────────── dates: Christmas → New Year phases (visitor's local time) ───────────── */
  function phaseOf(season, now) {
    if (season === 'winter') return { key: 'winter' };
    var y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
    if (m === 11) {
      if (d <= 24) return { key: 'xmas-count', target: new Date(y, 11, 25, 0, 0, 0), year: y };
      if (d <= 26) return { key: 'xmas', year: y };
      return { key: 'ny-count', target: new Date(y + 1, 0, 1, 0, 0, 0), year: y + 1, last: d === 31 };
    }
    if (m === 0 && d <= 14) return { key: 'newyear', year: y };
    return { key: 'festive', year: y };
  }

  /* ───────────── palettes for sites that opt in with "map" ───────────── */
  var PAL = {
    winter: { primary: '#8fd0ff', accent: '#e3f4ff', primaryDark: '#4c9fd6', bg: '#07101c', bg2: '#0b1626', card: '#0f1c2e', card2: '#142439', text: '#eef6ff', muted: '#9db4cc', line: 'rgba(143,208,255,.22)', rgb: '143,208,255', bgRgb: '7,16,28' },
    christmas: { primary: '#ff5a5f', accent: '#ffd37a', primaryDark: '#c2272d', bg: '#110a0b', bg2: '#170d0f', card: '#1e1113', card2: '#271619', text: '#fff4ec', muted: '#c9a9a0', line: 'rgba(255,120,110,.24)', rgb: '255,90,95', bgRgb: '17,10,11' }
  };
  function applyMap(season) {
    S.mapped.forEach(function (k) { root.style.removeProperty(k); }); S.mapped = [];
    if (!cfg.map || !PAL[season]) return;
    Object.keys(cfg.map).forEach(function (v) { var val = PAL[season][cfg.map[v]]; if (val) { root.style.setProperty(v, val); S.mapped.push(v); } });
  }

  /* ───────────── CSS for every effect (injected once) ───────────── */
  function css() {
    if (doc.getElementById('fbs-css')) return;
    var z = cfg.zIndex;
    var st = el('style'); st.id = 'fbs-css';
    st.textContent =
      '.fbs-l{position:fixed;pointer-events:none;z-index:' + z + ';-webkit-user-select:none;user-select:none}' +
      '.fbs-l *{pointer-events:none}' +
      '#fbs-snow{inset:0;width:100%;height:100%}#fbs-fw{inset:0;width:100%;height:100%;z-index:' + (z - 2) + '}' +
      '#fbs-top{left:0;right:0;top:0;height:0;z-index:' + (z - 1) + '}' +
      '#fbs-top .fbs-deco{position:absolute;left:0;top:0;width:100%;transform:translateY(var(--fbs-y,0px));overflow:visible}' +
      '#fbs-top svg{display:block;width:100%;overflow:visible}' +
      '#fbs-frost{inset:0;z-index:' + (z - 3) + ';background:radial-gradient(ellipse at 50% 45%,transparent 58%,rgba(190,225,255,.10) 100%);box-shadow:inset 0 0 110px rgba(170,215,255,.17)}' +
      '.fbs-corner{width:min(300px,42vw);height:min(300px,42vw);background-size:contain;background-repeat:no-repeat;opacity:.55;z-index:' + (z - 3) + '}' +
      '.fbs-ground{width:100%;line-height:0;pointer-events:none;position:relative;z-index:1}.fbs-ground svg{display:block;width:100%;height:46px}' +
      '.fbs-ground.fixed{position:fixed;left:0;right:0;bottom:0;z-index:0}' +
      '@keyframes fbs-tw{0%,100%{opacity:.35}50%{opacity:1}}@keyframes fbs-tw2{0%,100%{opacity:1}50%{opacity:.4}}' +
      '@keyframes fbs-sw{from{transform:rotate(-4deg)}to{transform:rotate(4deg)}}' +
      '.fbs-g{animation:fbs-tw 2.6s ease-in-out infinite}.fbs-g.p1{animation:fbs-tw2 2.1s ease-in-out infinite}.fbs-g.p2{animation-duration:3.1s;animation-delay:-1.2s}.fbs-g.p3{animation:fbs-tw2 2.8s ease-in-out -.7s infinite}' +
      '.fbs-orn{animation:fbs-sw 4.2s ease-in-out infinite alternate}.fbs-orn.o2{animation-duration:5.1s;animation-delay:-2s}' +
      '.fbs-hatwrap{display:inline-block;position:relative;line-height:0;vertical-align:middle;max-width:100%}' +
      '.fbs-hat,.fbs-cap{position:absolute;pointer-events:none;z-index:3;display:block;filter:drop-shadow(0 2px 2px rgba(0,0,0,.35))}' +
      '.fbs-hat{left:var(--hx,50%);top:var(--hy,0);width:var(--hw,46%);min-width:22px;max-width:130px;aspect-ratio:1.2;transform:translate(-34%,-66%) rotate(var(--hr,9deg));transform-origin:50% 100%;animation:fbs-hat 5s ease-in-out infinite alternate}' +
      '@keyframes fbs-hat{from{transform:translate(-34%,-66%) rotate(calc(var(--hr,9deg) - 2deg))}to{transform:translate(-34%,-66%) rotate(calc(var(--hr,9deg) + 3deg))}}' +
      '.fbs-cap{left:var(--hx,50%);top:var(--hy,0);width:var(--cw,62%);min-width:24px;max-width:150px;aspect-ratio:3.3;transform:translate(-50%,-62%)}' +
      '.fbs-hat svg,.fbs-cap svg{width:100%;height:100%;display:block}' +
      /* greeting card + toggle */
      '.fbs-greet{position:fixed;left:50%;bottom:var(--fbs-bottom,18px);transform:translate(-50%,30px);opacity:0;z-index:' + (z + 1) + ';width:min(94vw,430px);padding:14px 40px 14px 16px;border-radius:18px;color:#fff;font:500 14px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:linear-gradient(135deg,rgba(14,30,52,.88),rgba(22,52,86,.82));border:1px solid rgba(190,225,255,.35);box-shadow:0 18px 50px rgba(0,0,0,.45);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);transition:transform .7s cubic-bezier(.16,1,.3,1),opacity .6s;pointer-events:auto}' +
      '.fbs-greet.christmas{background:linear-gradient(135deg,rgba(120,14,24,.9),rgba(24,70,44,.88));border-color:rgba(255,214,140,.45)}' +
      '.fbs-greet.in{transform:translate(-50%,0);opacity:1}' +
      '.fbs-greet b{display:block;font-size:16px;letter-spacing:.01em}.fbs-greet span.sub{display:block;opacity:.85;font-size:12.5px;margin-top:2px}' +
      '.fbs-greet .ico{position:absolute;left:-10px;top:-14px;font-size:30px;filter:drop-shadow(0 3px 4px rgba(0,0,0,.4))}' +
      '.fbs-greet{padding-left:30px}' +
      '.fbs-greet button{position:absolute;right:8px;top:8px;width:26px;height:26px;border-radius:50%;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:15px;line-height:1;cursor:pointer}.fbs-greet button:hover{background:rgba(255,255,255,.28)}' +
      '.fbs-cd{display:flex;gap:8px;margin-top:9px}.fbs-cd div{min-width:50px;text-align:center;padding:6px 4px;border-radius:10px;background:rgba(255,255,255,.12)}.fbs-cd i{display:block;font-style:normal;font:700 17px/1.1 ui-monospace,SFMono-Regular,Menlo,monospace}.fbs-cd small{font-size:9.5px;letter-spacing:.12em;text-transform:uppercase;opacity:.75}.fbs-cd-l{font-size:11px;opacity:.75;margin-top:5px}' +
      '.fbs-tgl{position:fixed;left:14px;bottom:var(--fbs-tbottom,16px);z-index:' + (z + 1) + ';width:40px;height:40px;border-radius:50%;border:1px solid rgba(190,225,255,.4);background:rgba(14,30,52,.78);color:#fff;font-size:19px;cursor:pointer;display:grid;place-items:center;backdrop-filter:blur(8px);box-shadow:0 6px 20px rgba(0,0,0,.35);transition:.25s;padding:0}.fbs-tgl:hover{transform:scale(1.08)}.fbs-tgl.off{opacity:.55;filter:grayscale(.8)}' +
      /* Santa's sleigh */
      '.fbs-sleigh{position:fixed;left:0;top:14vh;z-index:' + (z - 1) + ';width:min(460px,78vw);pointer-events:none;will-change:transform;animation:fbs-fly var(--fbs-dur,16s) linear forwards}' +
      '.fbs-sleigh .bob{animation:fbs-bob 2.4s ease-in-out infinite}.fbs-sleigh svg{display:block;width:100%;overflow:visible;filter:drop-shadow(0 8px 10px rgba(0,0,0,.35))}' +
      '.fbs-trail{position:absolute;right:99%;top:56%;width:min(300px,50vw);height:14px;border-radius:14px;background:linear-gradient(to left,rgba(255,226,150,.75),rgba(255,226,150,0));filter:blur(3px)}' +
      '.fbs-trail:after{content:"";position:absolute;inset:-14px 0;background:radial-gradient(circle,rgba(255,255,255,.95) 0 1.2px,transparent 2px) 0 0/22px 16px,radial-gradient(circle,rgba(255,220,120,.9) 0 1px,transparent 2px) 9px 7px/27px 19px;-webkit-mask-image:linear-gradient(to left,#000,transparent);mask-image:linear-gradient(to left,#000,transparent);animation:fbs-sp 1s steps(4) infinite}' +
      '@keyframes fbs-sp{50%{opacity:.35}}@keyframes fbs-bob{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-12px) rotate(1.5deg)}}' +
      '@keyframes fbs-fly{from{transform:translate3d(calc(-100% - 320px),0,0)}to{transform:translate3d(calc(100vw + 40px),-8vh,0)}}' +
      '@media (prefers-reduced-motion:reduce){.fbs-g,.fbs-orn,.fbs-hat,.fbs-greet{animation:none!important;transition:none!important}}';
    (doc.head || root).appendChild(st);
  }

  /* ───────────── layers bookkeeping ───────────── */
  function addLayer(node, parent) { (parent || doc.body).appendChild(node); S.layers.push(node); return node; }
  function clearLayers() {
    S.layers.forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); }); S.layers = [];
    S.timers.forEach(function (t) { clearTimeout(t); clearInterval(t); }); S.timers = [];
    Object.keys(S.raf).forEach(function (k) { cancelAnimationFrame(S.raf[k]); }); S.raf = {};
    S.snow = null; S.fw = null; S.cdNodes = null;
    undecorate();
    if (S.onScroll) { removeEventListener('scroll', S.onScroll); removeEventListener('resize', S.onScroll); S.onScroll = null; }
    if (S.ro) { S.ro.disconnect(); S.ro = null; }
    if (S.mo) { S.mo.disconnect(); S.mo = null; }
    root.style.removeProperty('--fbs-y');
  }
  function later(fn, ms) { var t = setTimeout(fn, ms); S.timers.push(t); return t; }
  function every(fn, ms) { var t = setInterval(fn, ms); S.timers.push(t); return t; }

  /* ───────────── SNOW (canvas, 3 depth layers, wind gusts, crystals) ───────────── */
  function sprite(size, kind, light) {
    var c = doc.createElement('canvas'); c.width = c.height = size; var g = c.getContext('2d'), h = size / 2;
    if (kind === 'soft') {
      var gr = g.createRadialGradient(h, h, 0, h, h, h); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      if (light) { g.shadowColor = 'rgba(90,140,210,.55)'; g.shadowBlur = size * .18; }
      g.fillStyle = gr; g.beginPath(); g.arc(h, h, h * (light ? .78 : 1), 0, 7); g.fill();
      if (light) { g.shadowBlur = 0; g.strokeStyle = 'rgba(120,170,225,.55)'; g.lineWidth = size * .04; g.beginPath(); g.arc(h, h, h * .42, 0, 7); g.stroke(); }
    } else { // six-armed crystal
      g.translate(h, h); g.lineCap = 'round';
      if (light) { g.shadowColor = 'rgba(80,130,205,.7)'; g.shadowBlur = size * .06; }
      g.strokeStyle = light ? 'rgba(255,255,255,.98)' : 'rgba(255,255,255,.95)'; g.lineWidth = size * .045;
      for (var i = 0; i < 6; i++) {
        g.save(); g.rotate(i * Math.PI / 3);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -h * .86); g.stroke();
        [.34, .58].forEach(function (p) { var y = -h * p, l = h * (.3 - p * .14); g.beginPath(); g.moveTo(0, y); g.lineTo(-l, y - l * .8); g.moveTo(0, y); g.lineTo(l, y - l * .8); g.stroke(); });
        g.restore();
      }
      g.shadowBlur = 0; var gr2 = g.createRadialGradient(0, 0, 0, 0, 0, h * .3); gr2.addColorStop(0, 'rgba(255,255,255,.9)'); gr2.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr2; g.beginPath(); g.arc(0, 0, h * .3, 0, 7); g.fill();
    }
    return c;
  }
  function startSnow(intensity) {
    var cv = el('canvas', 'fbs-l'); cv.id = 'fbs-snow'; cv.setAttribute('aria-hidden', 'true'); addLayer(cv);
    var g = cv.getContext('2d'), W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
    var light = isLightPage(), soft = sprite(48, 'soft', light), crystal = sprite(96, 'crystal', light), flakes = [], t0 = performance.now(), last = t0, slow = 0, thin = 0;
    var LAY = [{ share: .5, r: [1.1, 2.4], v: [14, 28], a: [.45, .7], depth: .35 }, { share: .32, r: [2.4, 4.2], v: [28, 52], a: [.65, .9], depth: .7 }, { share: .18, r: [5, 10], v: [55, 95], a: [.8, 1], depth: 1.25, cry: .5 }];
    function build() {
      W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      var total = clamp(Math.round(W * H / 9500), 45, coarse ? 95 : 190) * intensity * (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4 ? .75 : 1) * (1 - thin * .3);
      flakes = [];
      LAY.forEach(function (L) { for (var i = 0, n = Math.round(total * L.share); i < n; i++) flakes.push({ L: L, x: rnd(0, W), y: rnd(-H, H), r: rnd(L.r[0], L.r[1]), v: rnd(L.v[0], L.v[1]), a: rnd(L.a[0], L.a[1]), ph: rnd(0, 6.28), fq: rnd(.5, 1.5), sw: rnd(8, 26) * L.depth, cry: L.cry && Math.random() < L.cry, rot: rnd(0, 6.28), rs: rnd(-.8, .8) }); });
    }
    function frame(now) {
      var dt = Math.min(.05, (now - last) / 1000); last = now;
      if (dt > .034) { slow += dt; if (slow > 1.6 && thin < 2) { thin++; slow = 0; build(); } } else slow = Math.max(0, slow - dt * .5);
      var t = (now - t0) / 1000, wind = Math.sin(t * .11) * 18 + Math.sin(t * .37) * 9 + (Math.sin(t * .05) > .85 ? 22 : 0);
      g.clearRect(0, 0, W, H);
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i], L = f.L;
        f.y += f.v * dt; f.x += (wind * L.depth + Math.sin(f.ph + t * f.fq) * f.sw) * dt; f.rot += f.rs * dt;
        if (f.y - f.r > H) { f.y = -f.r * 2; f.x = rnd(0, W); } if (f.x > W + 20) f.x = -20; else if (f.x < -20) f.x = W + 20;
        g.globalAlpha = f.a; var s = f.r * (f.cry ? 2 : 2.2);
        if (f.cry) { g.save(); g.translate(f.x, f.y); g.rotate(f.rot); g.drawImage(crystal, -s, -s, s * 2, s * 2); g.restore(); } else g.drawImage(soft, f.x - s, f.y - s, s * 2, s * 2);
      }
      g.globalAlpha = 1; S.raf.snow = requestAnimationFrame(frame);
    }
    build();
    var onR = function () { build(); if (reduce) frame(performance.now()); }; addEventListener('resize', onR); S.layers.push({ parentNode: { removeChild: function () { removeEventListener('resize', onR); } } });
    S.snow = { rebuild: function () { light = isLightPage(); soft = sprite(48, 'soft', light); crystal = sprite(96, 'crystal', light); } };
    if (reduce) { frame(performance.now()); cancelAnimationFrame(S.raf.snow); } else S.raf.snow = requestAnimationFrame(frame);
  }

  /* ───────────── header anchor: lights / icicles hang from the bottom edge of the site's header ───────────── */
  function mountTop() {
    var top = el('div', 'fbs-l'); top.id = 'fbs-top'; top.setAttribute('aria-hidden', 'true'); addLayer(top);
    var deco = el('div', 'fbs-deco', top);
    var hdr = cfg.header ? doc.querySelector(cfg.header) : null;
    var upd = function () { var y = 0; if (hdr) { var r = hdr.getBoundingClientRect(); y = clamp(r.bottom, 0, 160); } root.style.setProperty('--fbs-y', y + 'px'); };
    var pending = false; S.onScroll = function () { if (pending) return; pending = true; requestAnimationFrame(function () { pending = false; upd(); }); };
    addEventListener('scroll', S.onScroll, { passive: true }); addEventListener('resize', S.onScroll);
    if (hdr && window.ResizeObserver) { S.ro = new ResizeObserver(S.onScroll); S.ro.observe(hdr); }
    if (hdr) { hdr.addEventListener('transitionend', S.onScroll); S.layers.push({ parentNode: { removeChild: function () { hdr.removeEventListener('transitionend', S.onScroll); } } }); }
    upd(); return deco;
  }

  /* ───────────── WINTER: icicles + snow lip, ground drift, frost ───────────── */
  function icicleSVG(w) {
    var r = seeded(7), x = 0, out = '', lip = 'M0,0 L0,3 ';
    var id = 'fbsI' + (++S.uid);
    while (x < w) { var iw = 6 + r() * 9, len = 7 + r() * 20 + (r() < .16 ? 16 : 0), gap = r() * 5;
      out += '<path d="M' + x.toFixed(1) + ',2 L' + (x + iw).toFixed(1) + ',2 C' + (x + iw * .82).toFixed(1) + ',' + (len * .4).toFixed(1) + ' ' + (x + iw * .6).toFixed(1) + ',' + (len * .8).toFixed(1) + ' ' + (x + iw * .5).toFixed(1) + ',' + len.toFixed(1) + ' C' + (x + iw * .4).toFixed(1) + ',' + (len * .8).toFixed(1) + ' ' + (x + iw * .18).toFixed(1) + ',' + (len * .4).toFixed(1) + ' ' + x.toFixed(1) + ',2Z" fill="url(#' + id + ')" stroke="rgba(120,175,230,.55)" stroke-width=".6"/>' +
        '<path d="M' + (x + iw * .38).toFixed(1) + ',3 L' + (x + iw * .46).toFixed(1) + ',' + (len * .7).toFixed(1) + '" stroke="rgba(255,255,255,.85)" stroke-width="1" stroke-linecap="round"/>';
      x += iw + gap; }
    for (var i = 0; i <= w; i += 14) lip += 'L' + i + ',' + (4 + r() * 4).toFixed(1) + ' ';
    lip += 'L' + w + ',0Z';
    return '<svg viewBox="0 0 ' + w + ' 60" height="60" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".6" stop-color="#cfe8ff" stop-opacity=".78"/><stop offset="1" stop-color="#9cd0ff" stop-opacity=".55"/></linearGradient></defs>' + out + '<path d="' + lip + '" fill="#f7fbff" stroke="rgba(130,180,230,.6)" stroke-width=".7"/></svg>';
  }
  function groundSVG(w) {
    var r = seeded(3); function hill(base, amp, f1, f2, ph, fill, op) { var d = 'M0,60 L0,' + base; for (var x = 0; x <= w; x += 12) d += ' L' + x + ',' + (base - amp * (Math.sin(x / f1 + ph) * .6 + Math.sin(x / f2 + ph * 2) * .4) - r() * 1.2).toFixed(1); return '<path d="' + d + ' L' + w + ',60Z" fill="' + fill + '" opacity="' + op + '"/>'; }
    return '<svg viewBox="0 0 ' + w + ' 60" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">' + hill(34, 12, 120, 47, 1, '#bcd8f2', .55) + hill(40, 9, 90, 33, 2.2, '#dcecfa', .8) + hill(48, 6, 70, 23, 4, '#ffffff', .98) + '</svg>';
  }
  function frostCanvas() {
    var s = 300, c = doc.createElement('canvas'); c.width = c.height = s; var g = c.getContext('2d'), r = seeded(11);
    var gr = g.createRadialGradient(0, 0, 0, 0, 0, s * .7); gr.addColorStop(0, 'rgba(225,242,255,.55)'); gr.addColorStop(.5, 'rgba(200,230,255,.16)'); gr.addColorStop(1, 'rgba(200,230,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s);
    g.lineCap = 'round'; g.shadowColor = 'rgba(190,225,255,.9)'; g.shadowBlur = 6;
    function br(x, y, a, len, w, d) { if (len < 5 || d > 5) return; var ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len; g.strokeStyle = 'rgba(235,247,255,' + (.7 - d * .08) + ')'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke();
      for (var i = 1; i <= 4; i++) { var px = x + (ex - x) * i / 5, py = y + (ey - y) * i / 5, sd = i % 2 ? 1 : -1; br(px, py, a + sd * (.75 + r() * .25), len * (.5 - i * .05), w * .72, d + 1); br(px, py, a - sd * (.75 + r() * .25), len * (.45 - i * .05), w * .72, d + 1); } }
    [.12, .38, .62, .88, 1.14, 1.38].forEach(function (a) { br(0, 0, a, 120 + r() * 120, 2.1, 0); });
    return c.toDataURL('image/png');
  }
  function buildWinter(deco) {
    var w = Math.max(320, innerWidth);
    deco.innerHTML = icicleSVG(w);
    var rz; addEventListener('resize', rz = debounce(function () { deco.innerHTML = icicleSVG(Math.max(320, innerWidth)); }, 250));
    S.layers.push({ parentNode: { removeChild: function () { removeEventListener('resize', rz); } } });
    if (doc.body) {
      var fr = el('div', 'fbs-l'); fr.id = 'fbs-frost'; fr.setAttribute('aria-hidden', 'true'); addLayer(fr);
      var url = frostCanvas();
      [['top:0;right:0;transform:scaleX(-1) rotate(0deg)'], ['bottom:0;left:0;transform:scaleY(-1) rotate(0deg)']].forEach(function (p) { var c = el('div', 'fbs-l fbs-corner'); c.style.cssText += p[0] + ';background-image:url(' + url + ')'; c.setAttribute('aria-hidden', 'true'); addLayer(c); });
      var gd = el('div', cfg.mode === 'app' ? 'fbs-ground fixed' : 'fbs-ground'); gd.innerHTML = groundSVG(Math.max(600, innerWidth)); gd.setAttribute('aria-hidden', 'true'); addLayer(gd);
    }
  }
  function debounce(fn, ms) { var t; return function () { clearTimeout(t); t = setTimeout(fn, ms); }; }

  /* ───────────── CHRISTMAS: garland + twinkling lights + baubles + bows ───────────── */
  var LIGHT_COLORS = ['#ff3b3b', '#ffc83d', '#38d66b', '#3aa0ff', '#ff8a2a'];
  function lightsSVG(w) {
    var mob = w < 640, r = seeded(21), id = 'fbsL' + (++S.uid);
    var n = Math.max(2, Math.round(w / (mob ? 210 : clamp(w / 6, 190, 280)))), seg = w / n, sag = mob ? 9 : 13, y0 = 3, cy = y0 + 2 * sag;
    var defs = '', body = '', glow = '', bulbs = '', path = 'M0,' + y0;
    LIGHT_COLORS.forEach(function (c, i) {
      defs += '<radialGradient id="' + id + 'g' + i + '" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="' + c + '" stop-opacity=".85"/><stop offset=".45" stop-color="' + c + '" stop-opacity=".28"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></radialGradient>' +
        '<radialGradient id="' + id + 'b' + i + '" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".25" stop-color="' + shade(c, .45) + '"/><stop offset=".7" stop-color="' + c + '"/><stop offset="1" stop-color="' + shade(c, -.35) + '"/></radialGradient>';
    });
    defs += '<radialGradient id="' + id + 'o" cx=".34" cy=".3" r=".85"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".22" stop-color="#ffb3b3"/><stop offset=".6" stop-color="#d61f2c"/><stop offset="1" stop-color="#7d0b16"/></radialGradient>' +
      '<radialGradient id="' + id + 'p" cx=".34" cy=".3" r=".85"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".22" stop-color="#ffe9a8"/><stop offset=".6" stop-color="#e0a82e"/><stop offset="1" stop-color="#8a5f10"/></radialGradient>';
    var k = 0, ox = 0;
    for (var i = 0; i < n; i++) {
      var x0 = i * seg, x1 = x0 + seg, cx = x0 + seg / 2; path += ' Q' + cx + ',' + cy + ' ' + x1 + ',' + y0;
      var cnt = Math.max(4, Math.round(seg / (mob ? 36 : 42)));
      for (var j = 0; j < cnt; j++) {
        var t = (j + .5) / cnt, mt = 1 - t, px = mt * mt * x0 + 2 * mt * t * cx + t * t * x1, py = mt * mt * y0 + 2 * mt * t * cy + t * t * y0;
        var ci = k % LIGHT_COLORS.length, c = LIGHT_COLORS[ci], ph = 'p' + (k % 4); k++;
        if (j % 4 === 2) { // hanging bauble
          var L = 14 + r() * 12, rad = 6 + r() * 3, gold = r() > .5, cl = 'fbs-orn' + (r() > .5 ? ' o2' : '');
          bulbs += '<g class="' + cl + '" style="transform-origin:' + px.toFixed(1) + 'px ' + py.toFixed(1) + 'px"><line x1="' + px.toFixed(1) + '" y1="' + py.toFixed(1) + '" x2="' + px.toFixed(1) + '" y2="' + (py + L).toFixed(1) + '" stroke="#e3c46a" stroke-width=".9"/>' +
            '<rect x="' + (px - 2.4).toFixed(1) + '" y="' + (py + L - 1).toFixed(1) + '" width="4.8" height="3.6" rx="1" fill="#d4a62a"/>' +
            '<circle cx="' + px.toFixed(1) + '" cy="' + (py + L + 2.5 + rad).toFixed(1) + '" r="' + rad.toFixed(1) + '" fill="url(#' + id + (gold ? 'p' : 'o') + ')"/>' +
            '<ellipse cx="' + (px - rad * .32).toFixed(1) + '" cy="' + (py + L + 2.5 + rad * .62).toFixed(1) + '" rx="' + (rad * .24).toFixed(1) + '" ry="' + (rad * .13).toFixed(1) + '" fill="#fff" opacity=".75"/></g>';
        } else {
          var a = (r() - .5) * 14, by = py;
          glow += '<circle class="fbs-g ' + ph + '" cx="' + px.toFixed(1) + '" cy="' + (by + 13).toFixed(1) + '" r="' + (mob ? 11 : 14) + '" fill="url(#' + id + 'g' + ci + ')"/>';
          bulbs += '<g transform="translate(' + px.toFixed(1) + ',' + by.toFixed(1) + ') rotate(' + a.toFixed(1) + ')"><rect x="-2.1" y="1" width="4.2" height="5" rx="1" fill="#b8901f"/><path class="fbs-g ' + ph + '" d="M0,5 C-4.6,6.5 -5,13 0,16.5 C5,13 4.6,6.5 0,5Z" fill="url(#' + id + 'b' + ci + ')"/></g>';
        }
      }
    }
    // bows on the anchor points
    var bows = ''; for (var b = 0; b <= n; b++) { var bx = b * seg; if (b === 0) bx = 10; if (b === n) bx = w - 10; bows += '<g transform="translate(' + bx.toFixed(1) + ',' + (y0 + 1) + ')"><path d="M0,0 C-9,-9 -16,-3 -12,5 C-9,8 -3,4 0,0Z" fill="#d61f2c"/><path d="M0,0 C9,-9 16,-3 12,5 C9,8 3,4 0,0Z" fill="#e2323f"/><path d="M-1,2 L-6,14 L-1.5,11 L0,15Z" fill="#b31620"/><path d="M1,2 L6,14 L1.5,11 L0,15Z" fill="#c21b27"/><circle r="2.8" fill="#f04a55"/><circle cx="-.7" cy="-.7" r="1" fill="#fff" opacity=".6"/></g>'; }
    // berries
    var berries = ''; for (var q = 0; q < w / 26; q++) { var tt = r(), seg2 = Math.floor(tt * n), lt = tt * n - seg2, x0b = seg2 * seg, cxb = x0b + seg / 2, x1b = x0b + seg, mt2 = 1 - lt; berries += '<circle cx="' + (mt2 * mt2 * x0b + 2 * mt2 * lt * cxb + lt * lt * x1b).toFixed(1) + '" cy="' + (mt2 * mt2 * y0 + 2 * mt2 * lt * cy + lt * lt * y0 + 2).toFixed(1) + '" r="1.7" fill="#e0242f"/>'; }
    return '<svg viewBox="0 0 ' + w + ' 70" height="70" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><defs>' + defs + '</defs>' +
      '<path d="' + path + '" fill="none" stroke="#0d3320" stroke-width="8" stroke-linecap="round"/><path d="' + path + '" fill="none" stroke="#1f6e3d" stroke-width="6" stroke-dasharray="2 2.4" stroke-linecap="round"/><path d="' + path + '" fill="none" stroke="#49a766" stroke-width="2.6" stroke-dasharray="1 5.2" stroke-linecap="round" opacity=".85"/>' +
      berries + glow + bulbs + bows + '</svg>';
  }
  function buildChristmas(deco) {
    deco.innerHTML = lightsSVG(Math.max(320, innerWidth));
    var rz; addEventListener('resize', rz = debounce(function () { deco.innerHTML = lightsSVG(Math.max(320, innerWidth)); }, 250));
    S.layers.push({ parentNode: { removeChild: function () { removeEventListener('resize', rz); } } });
    var gd = el('div', cfg.mode === 'app' ? 'fbs-ground fixed' : 'fbs-ground'); gd.innerHTML = groundSVG(Math.max(600, innerWidth)); gd.setAttribute('aria-hidden', 'true'); addLayer(gd);
  }

  /* ───────────── logos: Santa hat (Christmas) / snow cap (Winter) ───────────── */
  function hatSVG() { var u = 'h' + (++S.uid); return '<svg viewBox="0 0 120 100" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="' + u + 'a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5656"/><stop offset=".55" stop-color="#d81f2a"/><stop offset="1" stop-color="#8d0e1b"/></linearGradient><radialGradient id="' + u + 'b" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#d3dde9"/></radialGradient><linearGradient id="' + u + 'c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#c9d4e2"/></linearGradient></defs>' +
    '<path d="M13 80 C14 44 40 12 78 10 C101 9 115 24 113 46 C112 60 110 71 112 82Z" fill="url(#' + u + 'a)"/><path d="M28 70 C32 46 50 26 76 20" fill="none" stroke="#ff9a9a" stroke-opacity=".55" stroke-width="3.2" stroke-linecap="round"/><path d="M72 18 C96 24 108 42 104 80" fill="none" stroke="#6e0916" stroke-opacity=".4" stroke-width="5"/>' +
    '<rect x="3" y="71" width="118" height="25" rx="12.5" fill="url(#' + u + 'c)"/>' + [13, 29, 45, 61, 77, 93, 109].map(function (x, i) { return '<circle cx="' + x + '" cy="' + (73 + (i % 2) * 2) + '" r="6.6" fill="#fff"/>'; }).join('') +
    '<path d="M10 90 C40 95 80 95 112 90" fill="none" stroke="#aebccd" stroke-opacity=".6" stroke-width="2"/><circle cx="112" cy="40" r="11.5" fill="url(#' + u + 'b)"/><circle cx="108" cy="36" r="4" fill="#fff" opacity=".8"/></svg>'; }
  function capSVG() { return '<svg viewBox="0 0 200 60" xmlns="http://www.w3.org/2000/svg"><path d="M4 58 C6 46 20 40 34 42 C40 30 56 24 70 30 C80 18 104 16 116 28 C130 22 150 26 156 38 C172 36 190 44 196 58Z" fill="#f4f9ff" stroke="#bcd7f2" stroke-width="1.6"/><path d="M26 54 C60 48 130 48 176 54" fill="none" stroke="#c7ddf3" stroke-width="3" stroke-linecap="round" opacity=".9"/><circle cx="64" cy="36" r="3" fill="#fff"/><circle cx="128" cy="30" r="2.6" fill="#fff"/></svg>'; }
  function decorate() {
    if (S.season === 'normal' || !S.fx) return;
    var list = cfg.logos || []; if (!list.length) return;
    list.forEach(function (sel) {
      var nodes; try { nodes = doc.querySelectorAll(sel); } catch (e) { return; }
      var opt = (cfg.hats && cfg.hats[sel]) || {};
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i]; if (n.getAttribute('data-fbs') || n.closest('.fbs-hatwrap')) continue;
        if (!n.offsetWidth || n.offsetWidth < 18) continue;
        var target = n, wrapped = null;
        if (n.tagName === 'IMG') {
          var p = n.parentElement, cs = p && getComputedStyle(p);
          if (cs && cs.position !== 'static' && Math.abs(p.offsetWidth - n.offsetWidth) < 4 && p.tagName !== 'BODY') target = p;
          else { wrapped = el('span', 'fbs-hatwrap'); n.parentNode.insertBefore(wrapped, n); wrapped.appendChild(n); target = wrapped; }
        } else if (getComputedStyle(n).position === 'static') { n.style.position = 'relative'; n.setAttribute('data-fbs-pos', '1'); }
        var xmas = S.season === 'christmas', d = svgEl(xmas ? hatSVG() : capSVG(), xmas ? 'fbs-hat' : 'fbs-cap'); d.setAttribute('aria-hidden', 'true');
        if (opt.x) d.style.setProperty('--hx', opt.x); if (opt.y) d.style.setProperty('--hy', opt.y); if (opt.w) d.style.setProperty(xmas ? '--hw' : '--cw', opt.w); if (opt.r && xmas) d.style.setProperty('--hr', opt.r);
        target.appendChild(d); n.setAttribute('data-fbs', '1'); S.decorated.push({ n: n, d: d, wrap: wrapped, target: target });
      }
    });
  }
  function undecorate() {
    S.decorated.forEach(function (o) {
      if (o.d.parentNode) o.d.parentNode.removeChild(o.d); o.n.removeAttribute('data-fbs');
      if (o.n.getAttribute('data-fbs-pos')) { o.n.style.position = ''; o.n.removeAttribute('data-fbs-pos'); }
      if (o.wrap && o.wrap.parentNode) { o.wrap.parentNode.insertBefore(o.n, o.wrap); o.wrap.parentNode.removeChild(o.wrap); }
    }); S.decorated = [];
  }
  function watchLogos() {
    if (!window.MutationObserver || !doc.body) return; var pend = false;
    S.mo = new MutationObserver(function () { if (pend) return; pend = true; setTimeout(function () { pend = false; S.decorated = S.decorated.filter(function (o) { return doc.contains(o.d); }); decorate(); }, 500); });
    S.mo.observe(doc.body, { childList: true, subtree: true });
  }

  /* ───────────── SANTA'S SLEIGH ───────────── */
  function deerSVG(id, lead) {
    return '<g id="' + id + '"><path d="M17 33 C10 30 8 38 15 40Z" fill="#fff"/><ellipse cx="46" cy="35" rx="27" ry="12.5" fill="#7b4a2a"/><ellipse cx="48" cy="41" rx="21" ry="6.5" fill="#b08052" opacity=".85"/>' +
      '<path d="M66 30 C76 24 80 16 86 11 L93 16 C89 24 84 33 73 42Z" fill="#7b4a2a"/><path d="M85 8 C93 3 104 8 110 15 C112 18 110 21 106 21 L97 20 C90 20 86 17 84 13Z" fill="#8a5630"/>' +
      '<path d="M86 9 L81 -1 L91 5Z" fill="#6a3d20"/><circle cx="95" cy="11.5" r="1.7" fill="#fff"/><circle cx="95.4" cy="11.6" r=".8" fill="#1b0f08"/><circle cx="109" cy="17" r="2.4" fill="' + (lead ? '#ff2d2d' : '#2a160a') + '"/>' +
      (lead ? '<circle cx="109" cy="17" r="9" fill="url(#fbsRn)"/>' : '') +
      '<g fill="none" stroke="#3f2411" stroke-width="2.2" stroke-linecap="round"><path d="M91 6 C88 -6 94 -14 101 -18"/><path d="M93.5 -5 C98 -8 104 -8 108 -12"/><path d="M91.5 -1 C86 -6 80 -8 76 -5"/><path d="M96 -11 C97 -15 100 -17 102 -17"/></g>' +
      '<g fill="none" stroke="#5e3820" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"><path d="M64 42 L76 53 L83 50"/><path d="M57 44 L61 58 L68 60"/><path d="M30 43 L18 55 L11 52"/><path d="M38 44 L30 59 L23 62"/></g>' +
      '<g fill="none" stroke="#c9a227" stroke-width="2.4" stroke-linecap="round"><path d="M67 25 C72 34 72 41 66 46"/><path d="M82 17 C86 19 88 23 87 26"/></g><circle cx="76" cy="31" r="2" fill="#f2cf5b"/></g>';
  }
  function sleighSVG() {
    return '<svg viewBox="-20 -24 520 112" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="fbsRn"><stop offset="0" stop-color="#ff3b3b" stop-opacity=".95"/><stop offset="1" stop-color="#ff3b3b" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="fbsSl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e0222b"/><stop offset="1" stop-color="#8e0f1a"/></linearGradient></defs>' +
      '<defs>' + deerSVG('fbsD1', false).replace('<g id="fbsD1">', '<g id="fbsD1">') + '</defs>' +
      '<g fill="none" stroke="#e8c155" stroke-width="1.5" opacity=".9"><path d="M92 36 C150 30 190 36 224 40"/><path d="M92 36 C190 28 270 34 336 42"/></g>' +
      '<use href="#fbsD1" transform="translate(112 14) scale(.78)"/><use href="#fbsD1" transform="translate(222 8) scale(.84)"/>' +
      '<g transform="translate(332 2) scale(.92)">' + deerSVG('fbsD2', true).replace('id="fbsD2"', '') + '</g>' +
      /* sleigh */
      '<g transform="translate(0 6)"><path d="M-14 66 C26 74 70 74 96 66 C104 63 103 54 98 52" fill="none" stroke="#e8c155" stroke-width="3.4" stroke-linecap="round"/><path d="M20 58 V68 M62 58 V68" stroke="#d4a62a" stroke-width="2.6"/>' +
      '<path d="M-4 56 C-4 42 4 33 18 32 L78 32 C86 32 88 38 84 45 C78 55 64 60 48 60 L4 60 C-1 60 -4 59 -4 56Z" fill="url(#fbsSl)"/><path d="M-3 48 H84" stroke="#e8c155" stroke-width="2.4"/><path d="M80 33 C96 30 99 18 92 11" fill="none" stroke="#e8c155" stroke-width="3.6" stroke-linecap="round"/><path d="M0 34 C-12 31 -14 20 -7 14" fill="none" stroke="#e8c155" stroke-width="3.4" stroke-linecap="round"/>' +
      '<path d="M6 34 C0 14 12 4 24 9 C32 14 31 26 29 34Z" fill="#8c5a2c"/><path d="M16 9 C14 3 20 0 24 4" fill="none" stroke="#e8c155" stroke-width="2"/><rect x="2" y="24" width="9" height="9" fill="#2f9e5b"/><rect x="6" y="24" width="1.6" height="9" fill="#ffd45e"/>' +
      '<path d="M34 34 C34 16 42 7 54 7 C66 7 72 16 72 34Z" fill="#d81f2a"/><path d="M34 29 H72" stroke="#fff" stroke-width="3" opacity=".9"/><circle cx="53" cy="-1" r="8" fill="#f8cfa6"/><path d="M45 0 C45 13 61 13 61 0 C57 5 49 5 45 0Z" fill="#fff"/><path d="M44 -3 C44 -13 52 -17 60 -11 L64 -5 C58 -8 51 -8 44 -3Z" fill="#d81f2a"/><rect x="43" y="-5.5" width="22" height="4" rx="2" fill="#fff"/><circle cx="65" cy="-6" r="3.4" fill="#fff"/><path d="M64 22 C74 22 84 24 92 28" fill="none" stroke="#d81f2a" stroke-width="5" stroke-linecap="round"/><circle cx="94" cy="29" r="3.4" fill="#fff"/></g></svg>';
  }
  function flySleigh() {
    if (document.hidden || reduce || !S.fx || S.season !== 'christmas') return;
    var w = el('div', 'fbs-sleigh'), small = innerWidth < 700;
    w.style.top = rnd(small ? 8 : 10, small ? 22 : 24).toFixed(1) + 'vh'; w.style.setProperty('--fbs-dur', (small ? 11 : 16) + 's');
    var inner = el('div', 'bob', w); el('div', 'fbs-trail', inner); inner.appendChild(svgEl(sleighSVG()).firstChild);
    w.setAttribute('aria-hidden', 'true'); addLayer(w);
    w.addEventListener('animationend', function () { if (w.parentNode) w.parentNode.removeChild(w); });
  }
  function scheduleSleigh() {
    var ph = S.phase && S.phase.key, eve = ph === 'xmas' || (ph === 'xmas-count' && new Date().getDate() === 24);
    later(function () { flySleigh(); scheduleSleigh(); }, rnd(eve ? 35000 : 70000, eve ? 55000 : 120000));
  }

  /* ───────────── FIREWORKS + confetti (countdown week and New Year) ───────────── */
  var FW_COL = ['#ffd45e', '#ff5a5f', '#7fe3ff', '#8dffb0', '#ffffff', '#ff9ad5', '#b794ff'];
  function ensureFW() {
    if (S.fw) return S.fw;
    var cv = el('canvas', 'fbs-l'); cv.id = 'fbs-fw'; cv.setAttribute('aria-hidden', 'true'); addLayer(cv);
    var g = cv.getContext('2d'), W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), ps = [], rk = [], cf = [], light = isLightPage(), running = false, last = 0;
    function size() { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); } size(); addEventListener('resize', size);
    S.layers.push({ parentNode: { removeChild: function () { removeEventListener('resize', size); } } });
    function boom(x, y) {
      var col = FW_COL[Math.floor(Math.random() * FW_COL.length)], col2 = FW_COL[Math.floor(Math.random() * FW_COL.length)], n = coarse ? 46 : 78, big = Math.random() < .3;
      for (var i = 0; i < n; i++) { var a = i / n * 6.283 + rnd(-.05, .05), sp = (big ? 3.9 : 2.9) * (.55 + Math.random() * .6); ps.push({ x: x, y: y, px: x, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: rnd(60, 95), c: i % 3 ? col : col2, glit: Math.random() < .25 }); }
    }
    function loop(now) {
      var dt = Math.min(2.2, (now - last) / 16.7 || 1); last = now;
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
      light = light; g.globalCompositeOperation = light ? 'source-over' : 'lighter';
      for (var i = rk.length - 1; i >= 0; i--) { var r = rk[i]; r.py = r.y; r.y += r.vy * dt; r.vy *= .985; r.x += r.vx * dt; g.strokeStyle = 'rgba(255,225,160,.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(r.x, r.y); g.lineTo(r.x - r.vx * 3, r.y - r.vy * 3); g.stroke(); if (r.y <= r.ty || r.vy > -1.2) { boom(r.x, r.y); rk.splice(i, 1); } }
      for (var j = ps.length - 1; j >= 0; j--) { var p = ps[j]; p.px = p.x; p.py = p.y; p.vx *= .985; p.vy = p.vy * .985 + .05 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life += dt; var al = 1 - p.life / p.max; if (al <= 0) { ps.splice(j, 1); continue; }
        if (p.glit && p.life > p.max * .55 && Math.random() < .35) al *= .2; g.globalAlpha = al; g.strokeStyle = light ? shade(p.c === '#ffffff' ? '#8aa0c8' : p.c, -.25) : p.c; g.lineWidth = 1.7; g.beginPath(); g.moveTo(p.px, p.py); g.lineTo(p.x, p.y); g.stroke(); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      for (var k = cf.length - 1; k >= 0; k--) { var c = cf[k]; c.vy = Math.min(c.vy + .03 * dt, 2.6); c.x += (c.vx + Math.sin(c.t) * .8) * dt; c.y += c.vy * dt; c.t += .08 * dt; c.rot += c.rs * dt; if (c.y > H + 20) { cf.splice(k, 1); continue; }
        g.save(); g.translate(c.x, c.y); g.rotate(c.rot); g.scale(1, Math.cos(c.t * 2)); g.fillStyle = c.c; g.fillRect(-c.w / 2, -c.h / 2, c.w, c.h); g.restore(); }
      if (ps.length || rk.length || cf.length) S.raf.fw = requestAnimationFrame(loop); else { running = false; g.clearRect(0, 0, W, H); }
    }
    function kick() { if (!running) { running = true; last = performance.now(); S.raf.fw = requestAnimationFrame(loop); } }
    S.fw = {
      launch: function () { if (document.hidden) return; var x = rnd(W * .12, W * .88); rk.push({ x: x, y: H + 10, vx: rnd(-.5, .5), vy: -rnd(9, 12.5), ty: rnd(H * .12, H * .42) }); kick(); },
      confetti: function () { for (var i = 0; i < (coarse ? 70 : 140); i++) cf.push({ x: rnd(0, W), y: rnd(-H * .4, -10), vx: rnd(-.6, .6), vy: rnd(.4, 1.6), w: rnd(5, 10), h: rnd(8, 15), c: FW_COL[i % FW_COL.length], t: rnd(0, 6), rot: rnd(0, 6), rs: rnd(-.15, .15) }); kick(); },
      refreshLight: function () { light = isLightPage(); }
    };
    return S.fw;
  }
  function scheduleFireworks() {
    var k = S.phase && S.phase.key; if (reduce || !S.fx) return;
    var gap = k === 'newyear' ? [3500, 7500] : k === 'ny-count' ? (S.phase.last ? [4500, 9000] : [11000, 19000]) : null;
    if (!gap) return;
    later(function () { if (!document.hidden && S.fx) { ensureFW().launch(); if (Math.random() < .35) later(function () { ensureFW().launch(); }, 450); } scheduleFireworks(); }, rnd(gap[0], gap[1]));
  }
  function midnightShow() { if (reduce || !S.fx) return; var fw = ensureFW(); fw.confetti(); for (var i = 0; i < 16; i++) later(function () { fw.launch(); }, i * 520 + rnd(0, 300)); }

  /* ───────────── greeting card + countdown + toggle ───────────── */
  function dayKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function parts(ms) { ms = Math.max(0, ms); return { d: Math.floor(ms / 864e5), h: Math.floor(ms / 36e5) % 24, m: Math.floor(ms / 6e4) % 60, s: Math.floor(ms / 1e3) % 60 }; }
  function showGreeting(force) {
    if (S.greet && S.greet.parentNode) S.greet.parentNode.removeChild(S.greet);
    var ph = S.phase; if (!ph || !S.fx) return;
    var key = 'fbs_g_' + (cfg.slug || 'app') + '_' + ph.key + '_' + dayKey(); if (!force && lsGet(key)) return;
    var T = TXT[lang()], t = T[ph.key]; if (!t) return;
    var c = el('div', 'fbs-greet ' + S.season); c.setAttribute('role', 'status'); S.greet = c; addLayer(c);
    var ico = el('span', 'ico', c); ico.textContent = S.season === 'winter' ? '❄️' : ph.key === 'newyear' || ph.key === 'ny-count' ? '🎆' : '🎄';
    var b = el('b', '', c); b.textContent = fill(t[0], ph); var sb = el('span', 'sub', c); sb.textContent = fill(t[1], ph);
    S.cdNodes = null;
    if (ph.target) { var cd = el('div', 'fbs-cd', c); S.cdNodes = {}; ['d', 'h', 'm', 's'].forEach(function (u) { var box = el('div', '', cd); S.cdNodes[u] = el('i', '', box); S.cdNodes[u].textContent = '0'; var s = el('small', '', box); s.textContent = T[u]; }); var l = el('div', 'fbs-cd-l', c); l.textContent = fill(t[2], ph); tickCountdown(); }
    var x = el('button', '', c); x.type = 'button'; x.setAttribute('aria-label', T.close); x.innerHTML = '&times;'; x.onclick = function () { lsSet(key, '1'); c.classList.remove('in'); setTimeout(function () { if (c.parentNode) c.parentNode.removeChild(c); S.cdNodes = null; }, 700); };
    requestAnimationFrame(function () { requestAnimationFrame(function () { c.classList.add('in'); }); });
    later(function () { if (c.parentNode) { lsSet(key, '1'); x.onclick(); } }, 16000);
  }
  function tickCountdown() { if (!S.cdNodes || !S.phase || !S.phase.target) return; var p = parts(S.phase.target - Date.now()); ['d', 'h', 'm', 's'].forEach(function (u) { var v = String(p[u]); if (u !== 'd' && v.length < 2) v = '0' + v; if (S.cdNodes[u].textContent !== v) S.cdNodes[u].textContent = v; }); }
  function tick() {
    if (S.season === 'normal') return;
    var np = phaseOf(S.season, new Date());
    if (np.key !== S.phase.key) { var from = S.phase.key; S.phase = np; if (from === 'ny-count' && np.key === 'newyear') { midnightShow(); showGreeting(true); } else showGreeting(false); scheduleFireworks(); }
    else S.phase = np;
    tickCountdown();
    if (S.snow && S.tickN++ % 15 === 0) { S.snow.rebuild(); if (S.fw) S.fw.refreshLight(); }
  }
  function buildToggle() {
    if (cfg.mode === 'app' || cfg.toggle === false) return;
    var T = TXT[lang()], b = el('button', 'fbs-tgl' + (S.fx ? '' : ' off')); b.type = 'button'; b.textContent = S.season === 'winter' ? '❄️' : '🎄';
    b.title = S.fx ? T.fxOn : T.fxOff; b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', String(S.fx));
    b.onclick = function () { api.toggleFx(); }; addLayer(b); S.tgl = b;
  }

  /* ───────────── build / teardown ───────────── */
  function build() {
    clearLayers(); css();
    if (S.season === 'normal') { root.removeAttribute('data-season'); root.removeAttribute('data-season-phase'); applyMap('normal'); return; }
    root.setAttribute('data-season', S.season); applyMap(S.season);
    S.phase = phaseOf(S.season, new Date()); S.tickN = 0; root.setAttribute('data-season-phase', S.phase.key);
    if (!doc.body) { doc.addEventListener('DOMContentLoaded', build, { once: true }); return; }
    buildToggle();
    if (S.fx) {
      startSnow(S.season === 'christmas' ? .62 : 1);
      var deco = mountTop(); if (S.season === 'winter') buildWinter(deco); else buildChristmas(deco);
      decorate(); watchLogos();
      if (S.season === 'christmas') { later(flySleigh, 6500); scheduleSleigh(); scheduleFireworks(); }
    }
    every(tick, 1000); showGreeting(false);
  }

  /* ───────────── public API ───────────── */
  var api = {
    version: VERSION,
    configure: function (o) { for (var k in o) if (o.hasOwnProperty(k)) cfg[k] = o[k]; if (o.logos && !Array.isArray(o.logos)) cfg.logos = String(o.logos).split(','); return api; },
    set: function (season) {
      season = SEASONS.indexOf(season) > -1 ? season : 'normal';
      if (cfg.cacheKey) lsSet(cfg.cacheKey, season);
      if (season === S.season && S.built) return api;
      var was = S.season; S.season = season; S.built = true; S.fx = lsGet('fbbms_fx') !== 'off'; build();
      S.listeners.forEach(function (fn) { try { fn(season, was); } catch (e) { /* ignore */ } });
      return api;
    },
    get: function () { return S.season; },
    cached: function () { var v = cfg.cacheKey && lsGet(cfg.cacheKey); return SEASONS.indexOf(v) > -1 ? v : null; },
    fxEnabled: function () { return S.fx; },
    toggleFx: function () { S.fx = !S.fx; lsSet('fbbms_fx', S.fx ? 'on' : 'off'); var s = S.season; build(); S.listeners.forEach(function (fn) { try { fn(s, s); } catch (e) { /* ignore */ } }); return S.fx; },
    refresh: function () { if (S.season !== 'normal' && S.fx) { S.decorated = S.decorated.filter(function (o) { return doc.contains(o.d); }); decorate(); } },
    greet: function () { showGreeting(true); },
    onChange: function (fn) { S.listeners.push(fn); if (S.built) fn(S.season, S.season); },
    init: function () { // website mode: follow the business setting from FBBMS
      if (!cfg.api || !cfg.slug) return api;
      cfg.cacheKey = cfg.cacheKey || 'fbs_site_' + cfg.slug; var c = api.cached(); if (c) api.set(c);
      var last = 0, pull = function () {
        if (Date.now() - last < 15000) return; last = Date.now();
        fetch(cfg.api.replace(/\/$/, '') + '/public/' + encodeURIComponent(cfg.slug) + '/season', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { if (!d) return; if (d.name && !cfg.name) cfg.name = d.name; api.set(d.season); }).catch(function () { /* offline: keep what we have */ });
      };
      pull(); setInterval(pull, cfg.poll); doc.addEventListener('visibilitychange', function () { if (!doc.hidden) pull(); }); return api;
    }
  };
  window.FBSeason = api;

  /* auto-start for websites that load this file with a data-slug (or define window.FBBMS_SEASON) */
  var pre = window.FBBMS_SEASON || {}, ds = (script && script.dataset) || {};
  if (pre.mode !== 'app') {
    var o = { api: pre.api || ds.api || '', slug: pre.slug || ds.slug || '', header: pre.header || ds.header || '', logos: pre.logos || ds.logos || '', map: pre.map || null, hats: pre.hats || null, toggle: pre.toggle !== undefined ? pre.toggle : ds.toggle !== 'false', lang: pre.lang || ds.lang || '', name: pre.name || ds.name || '', zIndex: pre.zIndex || +ds.zindex || cfg.zIndex, poll: pre.poll || cfg.poll };
    if (!o.api && script && script.src) o.api = script.src.replace(/\/embed\/[^/]*$/, '') + '/api';
    api.configure(o);
    if (o.slug) { if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', api.init); else api.init(); }
  } else api.configure(pre);
})();
