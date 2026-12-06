/*!
 * FBBMS Announcements widget  v1.0.0
 * Shows the announcements / offers / new-stock notices that a business posts in FBBMS on its own website.
 *
 *   <script src="https://YOUR-BACKEND/embed/fbbms-announce.js" data-slug="your-business" defer></script>
 *
 * Everything is drawn inside a Shadow DOM, so the website's CSS can never break it (and it can never break the site).
 * Colours come from the business brand colours saved in FBBMS; light or dark is detected from the website itself.
 * Texts can be English and Kiswahili; visitors can switch with the EN | SW toggle.
 *
 * Optional settings (before the script):  window.FBBMS_ANNOUNCE = { api, slug, lang, theme, headingFont, bodyFont, zIndex }
 *   api          backend address ending in /api (default: taken from the script address)
 *   lang         'en' | 'sw'   force a language (default: the announcement's choice, else the visitor's browser language)
 *   theme        'auto' | 'dark' | 'light'
 *   headingFont  CSS font-family for titles (default: copied from the website's own headings)
 *   zIndex       stacking order (default 99990)
 * Fixed website headers can follow the top banner with the CSS variable  --fbbms-banner-h  (height in px, 0 when none).
 */
(function () {
  'use strict';
  if (window.FBBMSAnnounce && window.FBBMSAnnounce.version) return;
  var VERSION = '1.0.0';

  /* ───────────── texts ───────────── */
  var TXT = {
    en: {
      kind: { announcement: 'Announcement', offer: 'Special offer', new_stock: 'New arrival', info: 'Good to know', event: 'Event', notice: 'Important notice' },
      close: 'Close', later: 'Maybe later', copy: 'Copy', copied: 'Copied', useCode: 'Use code', validUntil: 'Valid until', endsIn: 'Ends in', lang: 'Language',
      d: 'Days', h: 'Hours', m: 'Min', s: 'Sec', ended: 'This offer has ended',
      cta: { shop: 'Shop now', whatsapp: 'Chat on WhatsApp', call: 'Call us', link: 'Learn more' },
      wa: 'Hello {shop}, I saw your announcement: {title}', region: 'Announcement', dayShort: 'd'
    },
    sw: {
      kind: { announcement: 'Tangazo', offer: 'Ofa maalum', new_stock: 'Bidhaa mpya', info: 'Taarifa', event: 'Tukio', notice: 'Notisi muhimu' },
      close: 'Funga', later: 'Labda baadaye', copy: 'Nakili', copied: 'Imenakiliwa', useCode: 'Tumia kodi', validUntil: 'Inaisha', endsIn: 'Inaisha baada ya', lang: 'Lugha',
      d: 'Siku', h: 'Saa', m: 'Dak', s: 'Sek', ended: 'Ofa hii imeisha',
      cta: { shop: 'Nunua sasa', whatsapp: 'Ongea nasi WhatsApp', call: 'Tupigie simu', link: 'Soma zaidi' },
      wa: 'Habari {shop}, nimeona tangazo lenu: {title}', region: 'Tangazo', dayShort: 's'
    }
  };

  var ICON = {
    announcement: 'M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z',
    offer: 'M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58s1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41s-.23-1.06-.59-1.42zM5.5 7C4.67 7 4 6.33 4 5.5S4.67 4 5.5 4 7 4.67 7 5.5 6.33 7 5.5 7z',
    new_stock: 'M19 9l1.25-2.75L23 5l-2.75-1.25L19 1l-1.25 2.75L15 5l2.75 1.25L19 9zm-7.5.5L9 4 6.5 9.5 1 12l5.5 2.5L9 20l2.5-5.5L17 12l-5.5-2.5zM19 15l-1.25 2.75L15 19l2.75 1.25L19 23l1.25-2.75L23 19l-2.75-1.25L19 15z',
    info: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z',
    event: 'M17 12h-5v5h5v-5zM16 1v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2h-1V1h-2zm3 18H5V8h14v11z',
    notice: 'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z',
    close: 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
    arrow: 'M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z',
    copy: 'M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z',
    check: 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z'
  };
  var svg = function (k, size) { return '<svg viewBox="0 0 24 24" width="' + (size || 20) + '" height="' + (size || 20) + '" aria-hidden="true" focusable="false"><path fill="currentColor" d="' + (ICON[k] || ICON.announcement) + '"/></svg>'; };

  /* ───────────── helpers ───────────── */
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var clamp = function (n, a, b) { return Math.min(b, Math.max(a, n)); };
  function parse(c) {
    if (!c) return null; c = String(c).trim(); var m = /^#([0-9a-f]{3})$/i.exec(c);
    if (m) { var h = m[1]; return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16), 1]; }
    m = /^#([0-9a-f]{6})$/i.exec(c); if (m) { var x = m[1]; return [parseInt(x.slice(0, 2), 16), parseInt(x.slice(2, 4), 16), parseInt(x.slice(4, 6), 16), 1]; }
    m = /^rgba?\(([^)]+)\)/i.exec(c); if (m) { var p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
    return null;
  }
  var mix = function (a, b, t) { return [0, 1, 2].map(function (i) { return a[i] + (b[i] - a[i]) * t; }); };
  var lum = function (c) { var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  var rgb = function (c) { return 'rgb(' + [0, 1, 2].map(function (i) { return clamp(Math.round(c[i]), 0, 255); }).join(',') + ')'; };
  var rgba = function (c, a) { return 'rgba(' + [0, 1, 2].map(function (i) { return clamp(Math.round(c[i]), 0, 255); }).join(',') + ',' + a + ')'; };
  var onColor = function (c) { return lum(c) > 0.4 ? [27, 21, 6] : [255, 255, 255]; };
  var WHITE = [255, 255, 255], BLACK = [0, 0, 0];

  function siteBg() {
    var els = [document.body, document.documentElement];
    for (var i = 0; i < els.length; i++) { if (!els[i]) continue; var c = parse(getComputedStyle(els[i]).backgroundColor); if (c && c[3] > 0.5) return c; }
    return [255, 255, 255];
  }
  function siteFonts() {
    var h = document.querySelector('h1,h2,h3'), b = document.body;
    return { head: h ? getComputedStyle(h).fontFamily : '', body: b ? getComputedStyle(b).fontFamily : '' };
  }

  /** Colours for one business: brand colours + light/dark. */
  function palette(biz, cfg) {
    var P = parse(biz && biz.primary) || parse('#d4af55'); var A = parse(biz && biz.accent) || mix(P, WHITE, 0.35);
    var mode = cfg.theme === 'dark' || cfg.theme === 'light' ? cfg.theme : (lum(siteBg()) < 0.4 ? 'dark' : 'light'); var dark = mode === 'dark';
    var surface = dark ? mix([19, 17, 13], P, 0.05) : mix([255, 255, 255], P, 0.025);
    var text = dark ? [245, 241, 232] : [28, 24, 18];
    var link = dark ? (lum(P) < 0.25 ? mix(P, WHITE, 0.4) : P) : (lum(P) > 0.3 ? mix(P, BLACK, 0.45) : P);
    var fonts = siteFonts();
    var v = {
      '--p': rgb(P), '--a': rgb(A), '--onp': rgb(onColor(P)), '--link': rgb(link), '--surface': rgb(surface), '--text': rgb(text),
      '--muted': rgba(text, 0.68), '--line': rgba(P, dark ? 0.3 : 0.4), '--soft': rgba(P, dark ? 0.12 : 0.1), '--soft2': rgba(P, dark ? 0.2 : 0.16),
      '--shadow': dark ? '0 30px 80px rgba(0,0,0,.65), 0 0 0 1px rgba(255,255,255,.04)' : '0 30px 70px rgba(30,20,0,.22), 0 0 0 1px rgba(0,0,0,.04)',
      '--scrim': dark ? 'rgba(4,3,2,.72)' : 'rgba(20,14,4,.5)', '--ctl': dark ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.06)',
      '--font': cfg.bodyFont || fonts.body || 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif',
      '--head': cfg.headingFont || fonts.head || 'Georgia,"Times New Roman",serif', '--z': String(cfg.zIndex || 99990)
    };
    return { vars: v, dark: dark };
  }

  /* ───────────── storage (never throws: private mode / blocked cookies fall back to memory) ───────────── */
  var mem = {};
  function store(kind) {
    return {
      get: function (k) { try { return window[kind].getItem(k); } catch (e) { return mem[kind + k] || null; } },
      set: function (k, v) { try { window[kind].setItem(k, v); } catch (e) { mem[kind + k] = v; } }
    };
  }
  var LS = store('localStorage'), SS = store('sessionStorage');

  /* ───────────── CSS ───────────── */
  var CSS = [
    ':host{all:initial;display:block}',
    '*,*::before,*::after{box-sizing:border-box}',
    '.root{font-family:var(--font);color:var(--text);font-size:16px;line-height:1.55;-webkit-font-smoothing:antialiased;text-align:left}',
    'button{font:inherit;color:inherit;cursor:pointer;border:0;background:none;padding:0}',
    'a{color:inherit;text-decoration:none}',
    ':focus-visible{outline:2px solid var(--link);outline-offset:2px}',
    '.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}',
    /* overlay + card */
    '.ovl{position:fixed;inset:0;z-index:var(--z);display:flex;align-items:center;justify-content:center;padding:max(16px,env(safe-area-inset-top)) 16px max(16px,env(safe-area-inset-bottom));background:var(--scrim);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);opacity:0;transition:opacity .25s ease;overscroll-behavior:contain}',
    '.ovl.on{opacity:1}',
    '.contained .ovl{position:absolute}',
    '.card:focus,.card:focus-visible{outline:none}',
    '.card{position:relative;width:100%;max-width:440px;max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);overflow:auto;background:var(--surface);border:1px solid var(--line);border-radius:24px;box-shadow:var(--shadow);transform:translateY(16px) scale(.97);opacity:0;transition:transform .32s cubic-bezier(.2,.85,.25,1),opacity .25s ease;scrollbar-width:thin}',
    '.contained .card{max-height:calc(100% - 8px)}',
    '.ovl.on .card{transform:none;opacity:1}',
    '.card::before{content:"";position:absolute;inset:0 0 auto 0;height:140px;background:radial-gradient(120% 100% at 50% 0%,var(--soft2),transparent 70%);pointer-events:none}',
    '.x{position:absolute;top:12px;right:12px;z-index:3;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:var(--ctl);color:var(--text);transition:background .2s}',
    '.x:hover{background:var(--soft2)}',
    '.media{position:relative;z-index:1}',
    '.content{position:relative;z-index:1;padding:8px 26px 26px}',
    '.meta{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;min-height:30px;padding-right:44px}',
    '.chip{display:inline-flex;align-items:center;gap:7px;padding:5px 12px 5px 9px;border-radius:99px;background:var(--soft);border:1px solid var(--line);color:var(--link);font-size:.78rem;font-weight:600;letter-spacing:.01em}',
    '.lang{display:inline-flex;border:1px solid var(--line);border-radius:99px;padding:2px;margin-left:auto}',
    '.lang button{padding:3px 10px;border-radius:99px;font-size:.72rem;font-weight:700;color:var(--muted);letter-spacing:.04em}',
    '.lang button[aria-pressed="true"]{background:var(--p);color:var(--onp)}',
    'h2.t{margin:0 0 10px;font-family:var(--head);font-weight:700;font-size:clamp(1.55rem,5.2vw,2rem);line-height:1.12;letter-spacing:-.005em;color:var(--text);text-wrap:balance}',
    '.b{margin:0;color:var(--muted);font-size:.97rem}',
    '.b p{margin:0 0 .7em}.b p:last-child{margin:0}.b strong{color:var(--text);font-weight:700}',
    /* emblem + seal */
    '.emblem{width:76px;height:76px;margin:30px auto 16px;border-radius:50%;display:grid;place-items:center;color:var(--onp);background:linear-gradient(140deg,var(--p),var(--a));box-shadow:0 0 0 8px var(--soft),0 14px 30px -8px var(--p)}',
    '.emblem svg{width:34px;height:34px}',
    '.seal{display:grid;place-items:center;text-align:center;min-width:92px;max-width:150px;min-height:92px;padding:14px;border-radius:50%;background:linear-gradient(140deg,var(--p),var(--a));color:var(--onp);font-family:var(--head);font-weight:800;font-size:1.55rem;line-height:1;letter-spacing:-.01em;box-shadow:0 0 0 7px var(--soft),0 16px 34px -10px var(--p);transform:rotate(-7deg);word-break:break-word}',
    '.seal.long{font-size:1.05rem;border-radius:26px;min-height:0;padding:12px 18px}',
    '.photo{position:relative;overflow:hidden;background:var(--soft)}',
    '.photo img{display:block;width:100%;height:100%;object-fit:cover}',
    /* layout: center */
    '.L-center .media{display:flex;flex-direction:column;align-items:center}',
    '.L-center .seal{margin:30px auto 16px}',
    '.L-center .photo.round{width:112px;height:112px;border-radius:26px;margin:30px auto 16px;box-shadow:0 0 0 6px var(--soft),0 16px 34px -14px #000}',
    '.L-center .photo.round+.seal{position:absolute;top:18px;right:calc(50% - 98px);min-width:0;min-height:0;width:66px;height:66px;padding:6px;font-size:.95rem;margin:0}',
    '.L-center .content{text-align:center}.L-center .meta{justify-content:center;padding-right:0}.L-center .lang{margin-left:0}',
    '.L-center .code{margin-inline:auto}',
    '.L-center .actions{align-items:stretch}',
    /* layout: image top */
    '.L-image_top .photo{aspect-ratio:16/9;border-radius:0}',
    '.L-image_top .photo::after{content:"";position:absolute;inset:auto 0 0 0;height:55%;background:linear-gradient(to top,var(--surface),transparent)}',
    '.L-image_top .seal{position:absolute;left:20px;bottom:-18px;z-index:2;min-width:78px;min-height:78px;font-size:1.3rem;padding:10px}',
    '.L-image_top .content{padding-top:34px}.L-image_top .meta{padding-right:0}',
    '.L-image_top .emblem{margin-bottom:6px}',
    /* layout: split */
    '.L-split{max-width:780px}',
    '.L-split .wrap{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr)}',
    '.L-split .media{min-height:100%}',
    '.L-split .photo{height:100%;min-height:340px;border-radius:0}',
    '.L-split .seal{position:absolute;left:18px;bottom:18px;z-index:2;min-width:80px;min-height:80px;font-size:1.3rem;padding:10px}',
    '.L-split .content{padding:58px 30px 28px 26px;display:flex;flex-direction:column;justify-content:center}',
    '.L-split .meta{padding-right:0}',
    '.L-split .emblem{margin:44px auto}',
    '@media(max-width:640px){.L-split{max-width:440px}.L-split .wrap{display:block}.L-split .photo{aspect-ratio:16/10;height:auto;min-height:0}.L-split .content{padding:22px 24px 24px}.L-split .meta{padding-right:0}}',
    /* code, valid, countdown */
    '.code{display:flex;align-items:center;gap:12px;width:fit-content;max-width:100%;margin-top:16px;padding:6px 6px 6px 16px;border:1.5px dashed var(--line);border-radius:14px;background:var(--soft)}',
    '.code small{display:block;font-size:.7rem;color:var(--muted);line-height:1.2}',
    '.code b{display:block;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:1.18rem;letter-spacing:.12em;color:var(--text);line-height:1.25;word-break:break-all}',
    '.copy{display:inline-flex;align-items:center;gap:6px;padding:9px 14px;border-radius:10px;background:var(--p);color:var(--onp);font-size:.8rem;font-weight:700;white-space:nowrap}',
    '.copy.done{background:var(--soft2);color:var(--link)}',
    '.valid{margin-top:14px;font-size:.82rem;color:var(--muted)}',
    '.cd{margin-top:18px}',
    '.cd small{display:block;margin-bottom:8px;font-size:.78rem;color:var(--muted)}',
    '.tiles{display:flex;align-items:flex-start;gap:6px}',
    '.L-center .tiles{justify-content:center}',
    '.tile{flex:0 1 74px;min-width:54px;padding:10px 4px 8px;border-radius:14px;background:var(--soft);border:1px solid var(--line);text-align:center}',
    '.tile b{display:block;font-family:var(--head);font-size:1.7rem;line-height:1;font-weight:700;font-variant-numeric:tabular-nums;color:var(--text)}',
    '.tile span{display:block;margin-top:5px;font-size:.62rem;font-weight:600;color:var(--muted);letter-spacing:.06em;text-transform:uppercase}',
    '.sep{align-self:center;padding-bottom:14px;color:var(--link);font-weight:700;opacity:.8}',
    /* actions */
    '.actions{display:flex;flex-direction:column;gap:6px;margin-top:22px}',
    '.btn{display:flex;align-items:center;justify-content:center;gap:9px;min-height:50px;padding:0 24px;border-radius:99px;font-weight:700;font-size:.95rem;letter-spacing:.01em;text-align:center}',
    '.pri{background:linear-gradient(135deg,var(--p),var(--a));color:var(--onp);box-shadow:0 12px 26px -12px var(--p);transition:transform .2s,box-shadow .2s,filter .2s}',
    '.pri:hover{transform:translateY(-1px);filter:brightness(1.05);box-shadow:0 16px 30px -12px var(--p)}',
    '.ghost{min-height:42px;color:var(--muted);font-weight:600;font-size:.88rem}',
    '.ghost:hover{color:var(--text)}',
    /* banner */
    '.banner{position:relative;z-index:var(--z);display:flex;align-items:center;justify-content:center;gap:14px;flex-wrap:wrap;padding:9px 52px 9px 16px;background:linear-gradient(95deg,var(--p),var(--a));color:var(--onp);font-size:.9rem;line-height:1.35;transform-origin:top;animation:slidedown .4s cubic-bezier(.2,.85,.25,1)}',
    '@keyframes slidedown{from{opacity:0;transform:translateY(-100%)}to{opacity:1;transform:none}}',
    '.banner .lead{display:flex;align-items:center;gap:10px;min-width:0;flex:0 1 auto}',
    '.banner .ic{display:inline-grid;place-items:center;flex:none}',
    '.banner .tx{min-width:0;text-align:left}',
    '.banner .tx b{font-weight:800;margin-right:6px}',
    '.banner .bd{opacity:.92}',
    '.banner .pill{display:inline-flex;align-items:center;gap:6px;flex:none;padding:6px 14px;border-radius:99px;background:rgba(0,0,0,.2);color:inherit;font-weight:700;font-size:.8rem;white-space:nowrap}',
    '.banner .pill:hover{background:rgba(0,0,0,.32)}',
    '.banner .mini{font-variant-numeric:tabular-nums;font-weight:700;font-size:.8rem;padding:4px 10px;border-radius:99px;background:rgba(0,0,0,.16);white-space:nowrap}',
    '.banner .x{top:50%;right:10px;transform:translateY(-50%);width:32px;height:32px;background:rgba(0,0,0,.16);color:inherit}',
    '.banner .x:hover{background:rgba(0,0,0,.3)}',
    '.banner.out{animation:slideup .25s ease forwards}@keyframes slideup{to{opacity:0;transform:translateY(-100%)}}',
    /* corner card */
    '.corner{position:fixed;z-index:var(--z);left:max(16px,env(safe-area-inset-left));bottom:calc(var(--fbbms-corner-bottom,16px) + env(safe-area-inset-bottom));width:min(376px,calc(100vw - 32px));padding:16px 16px 16px 16px;background:var(--surface);border:1px solid var(--line);border-radius:20px;box-shadow:var(--shadow);transform:translateY(24px);opacity:0;transition:transform .4s cubic-bezier(.2,.85,.25,1),opacity .3s}',
    '.contained .corner{position:absolute;bottom:16px}',
    '.corner.on{transform:none;opacity:1}',
    '.corner .row{display:flex;gap:14px;align-items:flex-start;padding-right:26px}',
    '.corner .thumb{flex:none;width:56px;height:56px;border-radius:16px;overflow:hidden;display:grid;place-items:center;color:var(--onp);background:linear-gradient(140deg,var(--p),var(--a))}',
    '.corner .thumb img{width:100%;height:100%;object-fit:cover;display:block}',
    '.corner h3{margin:0 0 3px;font-family:var(--head);font-size:1.18rem;line-height:1.15;color:var(--text)}',
    '.corner p{margin:0;font-size:.85rem;color:var(--muted);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}',
    '.corner .kk{font-size:.72rem;font-weight:700;color:var(--link);margin-bottom:2px}',
    '.corner .x{top:8px;right:8px;width:30px;height:30px}',
    '.corner .go{display:inline-flex;align-items:center;gap:6px;margin-top:10px;font-weight:700;font-size:.85rem;color:var(--link)}',
    '.corner .go:hover{text-decoration:underline}',
    '.corner .mini{margin-top:8px;font-size:.78rem;color:var(--muted);font-variant-numeric:tabular-nums}',
    '@media(max-width:560px){.content{padding:6px 20px 22px}.card{border-radius:22px}.banner{justify-content:flex-start;padding:10px 46px 10px 14px;gap:8px 12px}.banner .lead{flex:1 1 100%}.tile{flex-basis:64px}.tile b{font-size:1.45rem}}',
    '@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}.ovl,.corner{opacity:1}.card{opacity:1;transform:none}.corner{transform:none}}'
  ].join('\n');

  /* ───────────── pieces of text ───────────── */
  var pickText = function (item, key, lang) { return (lang === 'sw' && item[key + '_sw']) ? item[key + '_sw'] : (item[key] || (item[key + '_sw'] || '')); };
  var hasSw = function (item) { return !!(item.title_sw || item.body_sw || item.badge_sw || (item.cta && item.cta.label_sw)); };
  var hasEn = function (item) { return !!(item.title && String(item.title).trim()); };
  function bodyHtml(text) {
    var t = esc(text || '').trim(); if (!t) return '';
    return t.split(/\n{2,}/).map(function (p) { return '<p>' + p.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>') + '</p>'; }).join('');
  }
  function chooseLang(item, cfg) {
    if (cfg.lang === 'en' || cfg.lang === 'sw') return (cfg.lang === 'sw' && !hasSw(item)) ? 'en' : cfg.lang;
    var saved = LS.get('fbbms_ann_lang');
    if ((saved === 'en' || saved === 'sw') && (saved === 'en' || hasSw(item))) return saved;
    if (item.lang === 'sw' && hasSw(item)) return 'sw';
    if (item.lang === 'en') return 'en';
    var nav = String((navigator.languages && navigator.languages[0]) || navigator.language || 'en').toLowerCase();
    return nav.indexOf('sw') === 0 && hasSw(item) ? 'sw' : 'en';
  }
  function fmtEnd(iso, lang, tz) {
    var d = new Date(iso); if (isNaN(d)) return '';
    var o = { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' };
    if (tz) o.timeZone = tz;
    try { return new Intl.DateTimeFormat(lang === 'sw' ? 'sw-TZ' : 'en-GB', o).format(d); } catch (e) { delete o.timeZone; try { return new Intl.DateTimeFormat('en-GB', o).format(d); } catch (e2) { return d.toLocaleString(); } }
  }
  function safeHref(h) { return h && /^(https?:\/\/|\/|#|mailto:|tel:)/i.test(h) ? h : null; }
  function ctaHref(item, biz, lang) {
    var c = item.cta || {}; var shop = biz.short_name || biz.name || '';
    if (c.type === 'shop') return safeHref(c.url) || '#shop';
    if (c.type === 'whatsapp') {
      var n = String(biz.whatsapp || biz.phone || '').replace(/\D/g, ''); if (!n) return null;
      var msg = c.message || TXT[lang].wa.replace('{shop}', shop).replace('{title}', pickText(item, 'title', lang));
      return 'https://wa.me/' + n + '?text=' + encodeURIComponent(msg);
    }
    if (c.type === 'call') { var p = String(biz.phone || '').replace(/[^\d+]/g, ''); return p ? 'tel:' + p : null; }
    if (c.type === 'link') return safeHref(c.url);
    return null;
  }
  var ctaLabel = function (item, lang) { var c = item.cta || {}; return (lang === 'sw' ? c.label_sw : '') || c.label || (lang === 'sw' && c.label_sw) || TXT[lang].cta[c.type] || TXT[lang].cta.link; };

  /* ───────────── the engine for ONE rendered notice ───────────── */
  function Notice(item, ctx) {
    var self = this; self.item = item; self.ctx = ctx; self.cfg = ctx.cfg; self.biz = ctx.biz;
    self.lang = chooseLang(item, ctx.cfg); self.timer = null; self.closed = false; self.prevFocus = null;
    self.kind = ICON[item.kind] ? item.kind : 'announcement';
  }
  Notice.prototype.t = function () { return TXT[this.lang]; };
  Notice.prototype.endsMs = function () { return this.item.ends_at ? new Date(this.item.ends_at).getTime() : 0; };
  Notice.prototype.left = function () { return this.endsMs() - (Date.now() + this.ctx.skew); };

  Notice.prototype.countdownHtml = function (compact) {
    var L = this.left(); if (!this.item.countdown || !this.endsMs()) return '';
    var T = this.t(); L = Math.max(0, Math.floor(L / 1000)); var d = Math.floor(L / 86400), h = Math.floor(L % 86400 / 3600), m = Math.floor(L % 3600 / 60), s = L % 60; var p2 = function (n) { return String(n).padStart(2, '0'); };
    if (compact) return (d ? d + T.dayShort + ' ' : '') + p2(h) + ':' + p2(m) + ':' + p2(s);
    var tile = function (v, l) { return '<div class="tile"><b>' + v + '</b><span>' + esc(l) + '</span></div>'; };
    return '<div class="cd"><small>' + esc(T.endsIn) + '</small><div class="tiles">' + tile(d, T.d) + '<i class="sep">:</i>' + tile(p2(h), T.h) + '<i class="sep">:</i>' + tile(p2(m), T.m) + '<i class="sep">:</i>' + tile(p2(s), T.s) + '</div></div>';
  };

  Notice.prototype.sealHtml = function () { var b = pickText(this.item, 'badge', this.lang); if (!b) return ''; return '<div class="seal' + (b.length > 9 ? ' long' : '') + '">' + esc(b) + '</div>'; };
  Notice.prototype.imgUrl = function (w) {
    var u = this.item.image_url; if (!u) return '';
    return (/res\.cloudinary\.com\/.+\/image\/upload\//.test(u) && !/\/upload\/[a-z]_/.test(u)) ? u.replace('/image/upload/', '/image/upload/f_auto,q_auto,c_limit,w_' + (w || 900) + '/') : u;
  };

  Notice.prototype.popupHtml = function () {
    var it = this.item, T = this.t(), lang = this.lang, layout = it.layout === 'image_top' || it.layout === 'split' ? it.layout : 'center';
    var hasImg = !!it.image_url; var seal = this.sealHtml();
    var title = pickText(it, 'title', lang), body = pickText(it, 'body', lang);
    var href = it.cta && it.cta.type !== 'none' ? ctaHref(it, this.biz, lang) : null;
    var media;
    if (layout === 'center') media = hasImg ? '<div class="photo round"><img src="' + esc(this.imgUrl(400)) + '" alt=""></div>' + seal : (seal || '<div class="emblem">' + svg(this.kind, 34) + '</div>');
    else if (hasImg) media = '<div class="photo"><img src="' + esc(this.imgUrl(layout === 'split' ? 700 : 900)) + '" alt=""></div>' + seal;
    else media = seal ? '<div style="display:flex;justify-content:center">' + seal.replace('class="seal', 'style="margin:30px auto 8px" class="seal') + '</div>' : '<div class="emblem">' + svg(this.kind, 34) + '</div>';
    var lang2 = hasSw(it) && hasEn(it) ? '<div class="lang" role="group" aria-label="' + esc(T.lang) + '"><button type="button" data-l="en" aria-pressed="' + (lang === 'en') + '">EN</button><button type="button" data-l="sw" aria-pressed="' + (lang === 'sw') + '">SW</button></div>' : '';
    var code = it.code ? '<div class="code"><div><small>' + esc(T.useCode) + '</small><b>' + esc(it.code) + '</b></div><button type="button" class="copy" data-copy="' + esc(it.code) + '">' + svg('copy', 16) + '<span>' + esc(T.copy) + '</span></button></div>' : '';
    var valid = it.ends_at && !it.countdown ? '<div class="valid">' + esc(T.validUntil) + ' ' + esc(fmtEnd(it.ends_at, lang, this.ctx.biz.timezone)) + '</div>' : '';
    var actions = '<div class="actions">' + (href ? '<a class="btn pri" data-cta href="' + esc(href) + '">' + esc(ctaLabel(it, lang)) + svg('arrow', 18) + '</a>' : '') + '<button type="button" class="btn ghost" data-close>' + esc(href ? T.later : T.close) + '</button></div>';
    var inner = '<div class="media">' + media + '</div><div class="content"><div class="meta"><span class="chip">' + svg(this.kind, 16) + esc(T.kind[this.kind]) + '</span>' + lang2 + '</div><h2 class="t" id="fbA' + it.id + '">' + esc(title) + '</h2>' + (body ? '<div class="b">' + bodyHtml(body) + '</div>' : '') + code + valid + '<div data-cd>' + this.countdownHtml(false) + '</div>' + actions + '</div>';
    return '<div class="ovl" data-ovl><section class="card L-' + layout + '" role="dialog" aria-modal="true" aria-labelledby="fbA' + it.id + '"><button type="button" class="x" data-close aria-label="' + esc(T.close) + '">' + svg('close', 18) + '</button>' + (layout === 'split' ? '<div class="wrap">' + inner + '</div>' : inner) + '</section></div>';
  };

  Notice.prototype.bannerHtml = function () {
    var it = this.item, T = this.t(), lang = this.lang; var href = it.cta && it.cta.type !== 'none' ? ctaHref(it, this.biz, lang) : null;
    var badge = pickText(it, 'badge', lang); var body = pickText(it, 'body', lang);
    var cd = it.countdown && this.endsMs() ? '<span class="mini" data-mini>' + this.countdownHtml(true) + '</span>' : '';
    return '<div class="banner" role="region" aria-label="' + esc(T.region) + '"><div class="lead"><span class="ic">' + svg(this.kind, 20) + '</span><div class="tx"><b>' + esc((badge ? badge + ' · ' : '') + pickText(it, 'title', lang)) + '</b>' + (body ? '<span class="bd">' + esc(body.replace(/\*\*/g, '').replace(/\s+/g, ' ').slice(0, 140)) + '</span>' : '') + '</div></div>' + cd +
      (href ? '<a class="pill" data-cta href="' + esc(href) + '">' + esc(ctaLabel(it, lang)) + svg('arrow', 15) + '</a>' : '') + '<button type="button" class="x" data-close aria-label="' + esc(T.close) + '">' + svg('close', 16) + '</button></div>';
  };

  Notice.prototype.cornerHtml = function () {
    var it = this.item, T = this.t(), lang = this.lang; var href = it.cta && it.cta.type !== 'none' ? ctaHref(it, this.biz, lang) : null;
    var badge = pickText(it, 'badge', lang); var body = pickText(it, 'body', lang);
    var thumb = it.image_url ? '<img src="' + esc(this.imgUrl(200)) + '" alt="">' : svg(this.kind, 26);
    return '<aside class="corner" role="region" aria-label="' + esc(T.region) + '"><button type="button" class="x" data-close aria-label="' + esc(T.close) + '">' + svg('close', 16) + '</button><div class="row"><div class="thumb">' + thumb + '</div><div style="min-width:0"><div class="kk">' + esc(badge ? badge + ' · ' + T.kind[this.kind] : T.kind[this.kind]) + '</div><h3>' + esc(pickText(it, 'title', lang)) + '</h3>' + (body ? '<p>' + esc(body.replace(/\*\*/g, '')) + '</p>' : '') +
      (it.countdown && this.endsMs() ? '<div class="mini" data-mini>' + esc(T.endsIn) + ' ' + this.countdownHtml(true) + '</div>' : '') +
      (href ? '<a class="go" data-cta href="' + esc(href) + '">' + esc(ctaLabel(it, lang)) + svg('arrow', 15) + '</a>' : '') + '</div></div></aside>';
  };

  Notice.prototype.mount = function (host, mode) {
    var self = this; self.mode = mode; var html = mode === 'banner' ? self.bannerHtml() : mode === 'corner' ? self.cornerHtml() : self.popupHtml();
    var wrap = document.createElement('div'); wrap.innerHTML = html; self.el = wrap.firstElementChild; host.appendChild(self.el);
    self.bind(); self.tick();
    if (mode === 'popup') { self.prevFocus = document.activeElement; if (!self.ctx.contained) lockScroll(true); requestAnimationFrame(function () { self.el.classList.add('on'); var f = self.el.querySelector('.card'); if (f && !self.ctx.contained) try { f.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }); }
    else if (mode === 'corner') requestAnimationFrame(function () { requestAnimationFrame(function () { self.el.classList.add('on'); }); });
    if (mode === 'banner') self.ctx.measureBanner();
    if (!self.ctx.preview) self.ctx.track(self.item, 'view');
  };

  Notice.prototype.bind = function () {
    var self = this, el = self.el;
    el.addEventListener('click', function (e) {
      var tgt = e.target.closest ? e.target.closest('[data-close],[data-cta],[data-copy],[data-l]') : null;
      if (e.target === el && self.mode === 'popup') { self.close(); return; }       // click on the dark backdrop
      if (!tgt) return;
      if (tgt.hasAttribute('data-close')) { self.close(); }
      else if (tgt.hasAttribute('data-l')) { self.setLang(tgt.getAttribute('data-l')); }
      else if (tgt.hasAttribute('data-copy')) { self.copy(tgt); }
      else if (tgt.hasAttribute('data-cta')) { self.click(e, tgt); }
    });
    if (self.mode === 'popup') {
      self.onKey = function (e) {
        if (e.key === 'Escape') { e.stopPropagation(); self.close(); return; }
        if (e.key !== 'Tab') return;
        var f = [].slice.call(self.el.querySelectorAll('a[href],button:not([disabled])')).filter(function (n) { return n.offsetParent !== null || n === self.ctx.shadow.activeElement; });
        if (!f.length) return; var first = f[0], last = f[f.length - 1], act = self.ctx.shadow.activeElement;
        if (e.shiftKey && (act === first || !act)) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && act === last) { e.preventDefault(); first.focus(); }
      };
      document.addEventListener('keydown', self.onKey, true);
    }
  };

  Notice.prototype.setLang = function (l) {
    if (l !== 'en' && l !== 'sw') return; this.lang = l; LS.set('fbbms_ann_lang', l);
    var old = this.el, host = old.parentNode, mode = this.mode; var on = old.classList.contains('on');
    var wrap = document.createElement('div'); wrap.innerHTML = this.popupHtml(); var neu = wrap.firstElementChild; if (on) neu.classList.add('on');
    host.replaceChild(neu, old); this.el = neu; this.bind(); this.tick();
    var b = neu.querySelector('[data-l="' + l + '"]'); if (b && !this.ctx.contained) try { b.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    void mode;
  };

  Notice.prototype.copy = function (btn) {
    var self = this, code = btn.getAttribute('data-copy'), T = self.t();
    var done = function () { var s = btn.querySelector('span'); btn.classList.add('done'); if (s) s.textContent = T.copied; setTimeout(function () { btn.classList.remove('done'); if (s) s.textContent = T.copy; }, 2200); };
    try { if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(code).then(done, fallback); return; } } catch (e) { /* use fallback */ }
    fallback();
    function fallback() { try { var ta = document.createElement('textarea'); ta.value = code; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:-1000px;opacity:0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); done(); } catch (e) { /* nothing more to try */ } }
  };

  Notice.prototype.click = function (e, a) {
    var self = this, href = a.getAttribute('href'); if (self.ctx.preview) { e.preventDefault(); return; }
    self.ctx.track(self.item, 'click');
    var ev = new CustomEvent('fbbms-announce-cta', { bubbles: true, cancelable: true, detail: { id: self.item.id, type: self.item.cta && self.item.cta.type, href: href } });
    if (!document.dispatchEvent(ev)) { e.preventDefault(); self.close(); return; }           // the website handled it itself
    if (href && href.charAt(0) === '#') {                                                       // a section on this page
      e.preventDefault(); self.close();
      setTimeout(function () { var t = null; try { t = document.querySelector(href); } catch (x) { /* bad selector */ } if (t && t.scrollIntoView) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); else location.hash = href; }, 60);
    } else if (/^https?:/i.test(href) && href.indexOf(location.origin) !== 0) {
      a.target = '_blank'; a.rel = 'noopener'; setTimeout(function () { if (self.mode === 'popup') self.close(); }, 50);
    } else { setTimeout(function () { self.close(); }, 50); }
  };

  Notice.prototype.tick = function () {
    var self = this; clearInterval(self.timer); if (!self.item.countdown || !self.endsMs()) return;
    var run = function () {
      if (self.closed) return; var L = self.left();
      if (L <= 0) { clearInterval(self.timer); self.close(true); return; }
      var cd = self.el.querySelector('[data-cd]'); if (cd) cd.innerHTML = self.countdownHtml(false);
      var mi = self.el.querySelector('[data-mini]'); if (mi) mi.innerHTML = (self.mode === 'corner' ? esc(self.t().endsIn) + ' ' : '') + self.countdownHtml(true);
    };
    self.timer = setInterval(run, 1000);
  };

  Notice.prototype.close = function (silent) {
    var self = this; if (self.closed) return; self.closed = true; clearInterval(self.timer);
    if (self.onKey) document.removeEventListener('keydown', self.onKey, true);
    var el = self.el; var finish = function () { if (el && el.parentNode) el.parentNode.removeChild(el); if (self.mode === 'popup') { if (!self.ctx.contained) lockScroll(false); if (self.prevFocus && self.prevFocus.focus && !self.ctx.contained) try { self.prevFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ } } if (self.mode === 'banner') self.ctx.measureBanner(); if (self.ctx.onClosed) self.ctx.onClosed(self, !!silent); };
    if (!el) return finish();
    if (self.mode === 'banner') { el.classList.add('out'); setTimeout(finish, 240); }
    else { el.classList.remove('on'); setTimeout(finish, 230); }
  };

  var locked = 0, prevOverflow = '';
  function lockScroll(on) {
    var h = document.documentElement;
    if (on) { if (!locked++) { prevOverflow = h.style.overflow; h.style.overflow = 'hidden'; } }
    else if (locked > 0 && !--locked) h.style.overflow = prevOverflow;
  }

  /* ───────────── page controller ───────────── */
  function Controller(cfg) { this.cfg = cfg; this.notices = []; }

  Controller.prototype.build = function (biz, contained) {
    var self = this; self.biz = biz;
    self.host = document.createElement('div'); self.host.setAttribute('data-fbbms-announce', '');
    self.shadow = self.host.attachShadow ? self.host.attachShadow({ mode: 'open' }) : null; if (!self.shadow) return false;
    var style = document.createElement('style'); style.textContent = CSS; self.shadow.appendChild(style);
    self.root = document.createElement('div'); self.root.className = 'root' + (contained ? ' contained' : ''); self.shadow.appendChild(self.root);
    var pal = palette(biz, self.cfg); Object.keys(pal.vars).forEach(function (k) { self.root.style.setProperty(k, pal.vars[k]); });
    self.contained = !!contained; return true;
  };

  Controller.prototype.ctxFor = function () {
    var self = this;
    return {
      cfg: self.cfg, biz: self.biz, shadow: self.shadow, skew: self.skew || 0, contained: self.contained, preview: self.preview,
      track: function (item, type) { self.track(item, type); },
      measureBanner: function () { self.measureBanner(); },
      onClosed: function (n, silent) { self.notices = self.notices.filter(function (x) { return x !== n; }); if (n.mode === 'popup') self.afterPopup(); }
    };
  };

  Controller.prototype.measureBanner = function () {
    if (this.contained) return; var b = this.root && this.root.querySelector('.banner'); var h = b ? Math.round(b.getBoundingClientRect().height) : 0;
    document.documentElement.style.setProperty('--fbbms-banner-h', h + 'px');
    if (b && !this._ro && window.ResizeObserver) { var s = this; this._ro = new ResizeObserver(function () { s.measureBanner(); }); this._ro.observe(b); }
  };

  Controller.prototype.track = function (item, type) {
    if (this.preview || !this.cfg.api || !this.cfg.slug) return;
    try { fetch(this.cfg.api + '/public/' + encodeURIComponent(this.cfg.slug) + '/announcements/' + item.id + '/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: type }), keepalive: true }).catch(function () { /* counters are best-effort */ }); } catch (e) { /* ignore */ }
  };

  var DAY = 864e5;
  function eligible(item, slug) {
    var key = 'fbbms_ann:' + slug + ':' + item.id + ':' + (item.rev || 1); var f = item.frequency || 'once';
    if (f === 'always') return key;
    if (f === 'session') return SS.get(key) ? null : key;
    var v = LS.get(key); if (f === 'daily') return (v && Date.now() - Number(v) < DAY) ? null : key;
    return v ? null : key;
  }
  function remember(item, key) { var f = item.frequency || 'once'; if (f === 'always') return; (f === 'session' ? SS : LS).set(key, String(Date.now())); }

  /** Picks what to show: the best eligible notice for each of the three places (banner, pop-up, corner card). */
  Controller.prototype.run = function (items) {
    var self = this; var slot = { banner: null, popup: null, corner: null };
    items.forEach(function (it) { var d = slot[it.display] !== undefined ? it.display : 'popup'; if (slot[d]) return; var k = eligible(it, self.cfg.slug); if (k) slot[d] = { it: it, key: k }; });
    self.slot = slot;
    if (slot.banner) self.show(slot.banner, 'banner');
    if (slot.popup) setTimeout(function () { if (!self.dead) self.show(slot.popup, 'popup'); }, Math.max(0, Number(slot.popup.it.delay) || 0) * 1000);
    else if (slot.corner) setTimeout(function () { if (!self.dead) self.show(slot.corner, 'corner'); }, Math.max(1, Number(slot.corner.it.delay) || 0) * 1000);
  };
  Controller.prototype.afterPopup = function () { var s = this; if (s.slot && s.slot.corner && !s.slot.corner.shown && !s.dead) setTimeout(function () { if (!s.dead) s.show(s.slot.corner, 'corner'); }, 700); };
  Controller.prototype.show = function (entry, mode) {
    if (entry.shown) return; entry.shown = true; remember(entry.it, entry.key);
    var n = new Notice(entry.it, this.ctxFor()); this.notices.push(n); n.mount(this.root, mode);
  };
  Controller.prototype.destroy = function () {
    this.dead = true; this.notices.slice().forEach(function (n) { n.closed = true; clearInterval(n.timer); if (n.onKey) document.removeEventListener('keydown', n.onKey, true); if (n.mode === 'popup' && !n.ctx.contained) lockScroll(false); });
    if (this._ro) this._ro.disconnect(); if (this.host && this.host.parentNode) this.host.parentNode.removeChild(this.host);
    if (!this.contained) document.documentElement.style.setProperty('--fbbms-banner-h', '0px');
  };

  /* ───────────── start ───────────── */
  var live = null;
  function readConfig() {
    var s = document.currentScript || document.querySelector('script[src*="fbbms-announce"],script[src*="announcements.js"][data-slug]');
    var c = Object.assign({}, window.FBBMS_ANNOUNCE || {});
    if (s) {
      ['slug', 'api', 'lang', 'theme'].forEach(function (k) { var v = s.getAttribute('data-' + k); if (v && c[k] == null) c[k] = v; });
      if (!c.api && s.src) { try { c.api = new URL(s.src).origin + '/api'; } catch (e) { /* ignore */ } }
    }
    c.api = c.api ? String(c.api).replace(/\/+$/, '') : ''; return c;
  }
  function init(over) {
    var cfg = Object.assign(readConfig(), over || {}); if (!cfg.slug || !cfg.api) { return Promise.resolve(false); }
    if (/[?&]fb_noannounce=1/.test(location.search)) return Promise.resolve(false);
    if (live) live.destroy(); var ctl = live = new Controller(cfg);
    var ac = window.AbortController ? new AbortController() : null; var to = setTimeout(function () { if (ac) ac.abort(); }, 9000);
    return fetch(cfg.api + '/public/' + encodeURIComponent(cfg.slug) + '/announcements', { headers: { Accept: 'application/json' }, signal: ac ? ac.signal : undefined })
      .then(function (r) { clearTimeout(to); return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.items || !d.items.length || ctl !== live) return false;
        ctl.skew = d.server_time ? new Date(d.server_time).getTime() - Date.now() : 0;
        var ready = function () { if (ctl !== live || !ctl.build(d.business || {}, false)) return; document.body.insertBefore(ctl.host, document.body.firstChild); ctl.run(d.items); };
        if (document.body) ready(); else document.addEventListener('DOMContentLoaded', ready);
        return true;
      }).catch(function () { clearTimeout(to); return false; });                               // the website must never be affected by this widget
  }

  /** Draws one notice inside a box (used by the FBBMS admin "Preview"). item uses the public API shape. */
  function preview(item, o) {
    o = o || {}; if (!o.mount) return null; if (o.mount.__fbbms) o.mount.__fbbms.destroy();
    var cfg = { theme: o.theme || 'dark', lang: o.lang, headingFont: o.headingFont, bodyFont: o.bodyFont, zIndex: 5 };
    var ctl = new Controller(cfg); ctl.preview = true; ctl.skew = 0;
    if (!ctl.build(o.business || {}, true)) return null;
    ctl.host.style.cssText = 'display:block;position:absolute;inset:0;overflow:hidden;pointer-events:auto'; if (o.mode === 'banner') ctl.host.style.cssText = 'display:block;position:relative';
    if (getComputedStyle(o.mount).position === 'static') o.mount.style.position = 'relative'; o.mount.appendChild(ctl.host);
    var mode = o.mode === 'banner' || o.mode === 'corner' ? o.mode : 'popup';
    var n = new Notice(Object.assign({ id: 0, rev: 1, kind: 'announcement', layout: 'center', cta: { type: 'none' } }, item), ctl.ctxFor()); ctl.notices.push(n);
    if (mode === 'popup') { n.ctx = Object.assign({}, n.ctx, { onClosed: function () { /* keep the frame tidy */ } }); }
    n.mount(ctl.root, mode); o.mount.__fbbms = ctl;
    return { destroy: function () { ctl.destroy(); o.mount.__fbbms = null; } };
  }

  window.FBBMSAnnounce = { version: VERSION, init: init, preview: preview, destroy: function () { if (live) { live.destroy(); live = null; } } };

  var auto = readConfig(); var s0 = document.currentScript;
  if (auto.slug && auto.api && !(window.FBBMS_ANNOUNCE && window.FBBMS_ANNOUNCE.autoStart === false) && !(s0 && s0.getAttribute('data-manual') != null)) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { init(); }); else init();
  }
})();
