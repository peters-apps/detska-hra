/* ==========================================================
   core.js — sdílené části balíčku miniher (styl Bimi Boo)
   · úvodní obrazovka se startem (odemčení zvuku pro iOS)
   · hlavní menu s velkými obrázkovými kartami her (bez textu)
   · tlačítko Domeček (zpět do menu) vlevo nahoře během hraní
   · zvukový engine (Web Audio API)
   · nápovědná ručička a konfety
   · třídicí engine: přetahování do cílů, kola 1–12, finále
   Hry se registrují přes Core.registerGame({...}) v souborech games/*.js.
   ========================================================== */
(function () {
  'use strict';

  var Core = window.Core = {};

  /* ---------- Konstanty a stav ---------- */
  Core.PALETTE = ['#ff595e', '#ff924c', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93',
                  '#f15bb5', '#00bbf9', '#00c49a'];
  Core.FESTIVE = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#f15bb5', '#00bbf9', '#ffffff'];
  Core.TOTAL_ROUNDS = 12;
  Core.W = 0;
  Core.H = 0;
  Core.S = 150;             // velikost přetahovaného tvaru (px), počítá layout()

  var stage = document.getElementById('stage');
  var hand = document.getElementById('hand');
  var canvas = document.getElementById('confetti');
  var ctx2d = canvas.getContext('2d');
  var menuEl = document.getElementById('menu');
  var homeBtn = document.getElementById('homeBtn');
  var startBtn = document.getElementById('startBtn');

  var games = [];
  var current = null;   // právě hraná hra (null = jsme v menu)
  var session = 0;      // mění se při každém startu/zastavení; staré časovače se ignorují

  /* ---------- Pomocné funkce ---------- */
  function mk(cls) {
    var d = document.createElement('div');
    d.className = cls;
    return d;
  }
  Core.shuffle = function (a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  };
  Core.shade = function (hex, f) {
    var n = parseInt(hex.slice(1), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
    else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
    return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')';
  };
  // počet drop zón (cílů) podle kola: 1–3 → 3, 4–6 → 5, 7–9 → 7, 10–12 → 9
  Core.slotCount = function (r) {
    return r <= 3 ? 3 : r <= 6 ? 5 : r <= 9 ? 7 : 9;
  };
  Core.setPos = function (el, x, y, size) {
    el.style.transform = 'translate(' + (x - size / 2) + 'px,' + (y - size / 2) + 'px)';
  };
  // Dotyk: spolehlivé klepnutí i na iPadu (document potlačuje emulované kliknutí)
  Core.tap = function (el, fn) {
    var last = 0;
    el.addEventListener('touchend', function (e) {
      e.preventDefault();
      last = Date.now();
      fn();
    }, { passive: false });
    el.addEventListener('click', function () {
      if (Date.now() - last > 800) fn();
    });
  };

  /* ---------- Tvarová knihovna (SVG, viewBox 0 0 100 100) ---------- */
  Core.shapeMarkup = function (shape, attrs) {
    if (shape === 'circle') return '<circle cx="50" cy="50" r="44" ' + attrs + '/>';
    if (shape === 'square') return '<rect x="7" y="7" width="86" height="86" rx="16" ' + attrs + '/>';
    if (shape === 'rectangle') return '<rect x="4" y="24" width="92" height="52" rx="12" ' + attrs + '/>';
    if (shape === 'heart') {
      return '<path d="M50 90 C 22 70, 4 52, 4 32 C 4 15, 17 5, 31 5 C 40 5, 47 10, 50 18 ' +
             'C 53 10, 60 5, 69 5 C 83 5, 96 15, 96 32 C 96 52, 78 70, 50 90 Z" ' + attrs + '/>';
    }
    if (shape === 'star') {
      var pts = [];
      for (var k = 0; k < 10; k++) {
        var r = k % 2 ? 20 : 46, a = k * Math.PI / 5 - Math.PI / 2;
        pts.push((50 + Math.cos(a) * r).toFixed(1) + ',' + (50 + Math.sin(a) * r).toFixed(1));
      }
      return '<polygon points="' + pts.join(' ') + '" stroke-linejoin="round" ' + attrs + '/>';
    }
    // triangle
    return '<polygon points="50,9 93,87 7,87" stroke-linejoin="round" ' + attrs + '/>';
  };
  // mrkající oči, líčka a úsměv; cy = výška očí
  Core.faceMarkup = function (cy) {
    // každý tvar má jiný posun, aby nemrkaly všechny najednou
    var delay = (-Math.random() * 4.5).toFixed(2);
    return '' +
      '<g class="blink" style="animation-delay:' + delay + 's">' +
        '<circle cx="38" cy="' + cy + '" r="5.5" fill="#2b2b3a"/>' +
        '<circle cx="62" cy="' + cy + '" r="5.5" fill="#2b2b3a"/>' +
        '<circle cx="39.8" cy="' + (cy - 2) + '" r="1.8" fill="#fff"/>' +
        '<circle cx="63.8" cy="' + (cy - 2) + '" r="1.8" fill="#fff"/>' +
      '</g>' +
      '<circle cx="30" cy="' + (cy + 9) + '" r="5" fill="#ff8fab" opacity=".55"/>' +
      '<circle cx="70" cy="' + (cy + 9) + '" r="5" fill="#ff8fab" opacity=".55"/>' +
      '<path d="M42 ' + (cy + 9) + ' Q50 ' + (cy + 17) + ' 58 ' + (cy + 9) + '" stroke="#2b2b3a" stroke-width="3.5" fill="none" stroke-linecap="round"/>';
  };
  // tančící postava: tělo (vnitřní SVG v souřadnicích 0–100) + ručičky a nožičky, které se kmitají
  Core.dancerSVG = function (body, bottom) {
    var b = bottom;
    var limb = 'stroke="#2b2b3a" stroke-width="6" stroke-linecap="round" fill="none"';
    return '<svg viewBox="0 0 100 150" aria-hidden="true">' +
      '<g class="d-arm d-arm-l" style="transform-origin:12px 56px"><path d="M12 56 L-6 88" ' + limb + '/></g>' +
      '<g class="d-arm d-arm-r" style="transform-origin:88px 56px"><path d="M88 56 L106 88" ' + limb + '/></g>' +
      '<g class="d-leg d-leg-l" style="transform-origin:40px ' + (b - 4) + 'px"><path d="M40 ' + (b - 4) + ' L30 142" ' + limb + '/></g>' +
      '<g class="d-leg d-leg-r" style="transform-origin:60px ' + (b - 4) + 'px"><path d="M60 ' + (b - 4) + ' L70 142" ' + limb + '/></g>' +
      '<g>' + body + '</g>' +
      '</svg>';
  };

  /* ---------- Rozvržení ---------- */
  function layout() {
    Core.W = window.innerWidth;
    Core.H = window.innerHeight;
    Core.S = Math.floor(Math.min(Core.W / 4.3, Core.H / 3.6, 260));
    var dpr = window.devicePixelRatio || 1;
    canvas.width = Core.W * dpr;
    canvas.height = Core.H * dpr;
    canvas.style.width = Core.W + 'px';
    canvas.style.height = Core.H + 'px';
    ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    sorterLayout();
  }

  /* ---------- Zvukový engine (Web Audio API) ---------- */
  var actx = null;
  // AudioContext se vytvoří jen jednou; před každým zvukem se probudí, pokud je suspended
  function audio() {
    if (!actx) {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      actx = new C();
    }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }
  Core.audio = audio;
  // Odemčení na iOS: volá se pouze z klepnutí na startovací tlačítko
  Core.unlockAudio = function () {
    var a = audio();
    if (!a) return;
    var b = a.createBuffer(1, 1, 22050), src = a.createBufferSource();
    src.buffer = b; src.connect(a.destination); src.start(0);
  };
  // Po probuzení iPadu / návratu do popředí znovu probudit AudioContext
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && actx && actx.state === 'suspended') actx.resume();
  });
  function tone(freq, start, dur, vol, type) {
    var a = actx; if (!a) return;
    var o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(a.destination);
    o.start(start); o.stop(start + dur + 0.05);
  }
  // měkký "blop" při uchopení: nízký sinus, výška mírně klesne
  function playPick() {
    if (!audio()) return;
    var t = actx.currentTime;
    var o = actx.createOscillator(), g = actx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(260, t);
    o.frequency.exponentialRampToValueAtTime(130, t + 0.16);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.28, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g); g.connect(actx.destination);
    o.start(t); o.stop(t + 0.22);
  }
  // xylofon / marimba: základní tón + krátký vyšší harmonický, rychle doznívá
  function marimba(freq, start, vol, dur) {
    var a = actx; if (!a) return;
    var o = a.createOscillator(), g = a.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(a.destination);
    o.start(start); o.stop(start + dur + 0.05);

    var h = a.createOscillator(), hg = a.createGain();
    h.type = 'sine';
    h.frequency.setValueAtTime(freq * 4, start);
    hg.gain.setValueAtTime(0.0001, start);
    hg.gain.exponentialRampToValueAtTime(vol * 0.25, start + 0.003);
    hg.gain.exponentialRampToValueAtTime(0.0001, start + dur * 0.2);
    h.connect(hg); hg.connect(a.destination);
    h.start(start); h.stop(start + dur * 0.2 + 0.05);
  }
  // veselý marimbový akord: 3 tóny rychle za sebou (freqs = 4 tóny akordu)
  Core.playChord = function (freqs) {
    if (!audio()) return;
    var c = freqs, t = actx.currentTime + 0.01;
    for (var i = 0; i < 3; i++) {
      marimba(c[i], t + i * 0.065, 0.2 + i * 0.02, 0.7);
    }
  };
  // radostná dětská fanfára: „ta-ta-ta-TAAA“ a na konci akord s basou
  Core.playFanfare = function () {
    if (!audio()) return;
    var t = actx.currentTime + 0.02;
    var melody = [
      [523.25, 0.00, 0.12], [523.25, 0.13, 0.12], [523.25, 0.26, 0.12],
      [659.25, 0.40, 0.12], [783.99, 0.54, 0.12], [1046.5, 0.72, 0.5]
    ];
    melody.forEach(function (n) {
      marimba(n[0], t + n[1], 0.22, n[2] + 0.5);
      tone(n[0] / 2, t + n[1], n[2] + 0.1, 0.05, 'triangle');
    });
    var tc = t + 1.0;
    [523.25, 659.25, 783.99, 1046.5].forEach(function (f) {
      marimba(f, tc, 0.13, 1.0);
    });
    tone(130.81, tc, 1.0, 0.12, 'sine');
    tone(1567.98, tc, 0.5, 0.03, 'sine');
  };
  // úvodní jingle po klepnutí na Play
  Core.playStartJingle = function () {
    var a = audio();
    if (!a) return;
    var t = a.currentTime + 0.05;
    tone(783.99, t, 0.25, 0.15, 'triangle');
    tone(1046.5, t + 0.14, 0.4, 0.15, 'triangle');
  };

  /* ---------- Konfety ---------- */
  var particles = [], confettiRunning = false;
  Core.burst = function (x, y, count, colors, spread) {
    for (var i = 0; i < count; i++) {
      var ang = Math.random() * Math.PI * 2;
      var sp = (Math.random() * 0.7 + 0.3) * spread;
      particles.push({
        x: x, y: y,
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - spread * 0.6,
        r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.4,
        s: Math.random() * 8 + 7,
        c: colors[Math.floor(Math.random() * colors.length)],
        round: Math.random() < 0.35,
        life: 1
      });
    }
    if (!confettiRunning) { confettiRunning = true; requestAnimationFrame(tick); }
  };
  // hvězdičky kolem správně vloženého tvaru
  function sparkle(x, y, color) {
    var n = 9, S = Core.S;
    for (var i = 0; i < n; i++) {
      var ang = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      var sp = 4.5 + Math.random() * 3;
      particles.push({
        x: x + Math.cos(ang) * S * 0.4, y: y + Math.sin(ang) * S * 0.4,
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 2,
        r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
        s: 16 + Math.random() * 10,
        c: i % 3 === 0 ? '#ffffff' : (i % 3 === 1 ? '#ffd34d' : color),
        star: true, round: false, life: 1.2
      });
    }
    if (!confettiRunning) { confettiRunning = true; requestAnimationFrame(tick); }
  }
  function starPath(r) {
    ctx2d.beginPath();
    for (var k = 0; k < 10; k++) {
      var rad = k % 2 ? r * 0.45 : r, a = k * Math.PI / 5 - Math.PI / 2;
      ctx2d.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx2d.closePath(); ctx2d.fill();
  }
  function tick() {
    var W = Core.W, H = Core.H;
    ctx2d.clearRect(0, 0, W, H);
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.vy += p.star ? 0.12 : 0.35; p.vx *= 0.985; p.vy *= 0.985;
      p.x += p.vx; p.y += p.vy; p.r += p.vr;
      p.life -= p.star ? 0.012 : 0.009;
      if (p.life <= 0 || p.y > H + 40) { particles.splice(i, 1); continue; }
      ctx2d.save();
      ctx2d.globalAlpha = Math.min(1, p.life * 2);
      ctx2d.translate(p.x, p.y); ctx2d.rotate(p.r);
      ctx2d.fillStyle = p.c;
      if (p.star) starPath(p.s / 2);
      else if (p.round) { ctx2d.beginPath(); ctx2d.arc(0, 0, p.s / 2, 0, Math.PI * 2); ctx2d.fill(); }
      else ctx2d.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      ctx2d.restore();
    }
    if (particles.length) requestAnimationFrame(tick);
    else { confettiRunning = false; ctx2d.clearRect(0, 0, W, H); }
  }

  /* ---------- Nápověda: bílá ručička po 5 s nečinnosti ---------- */
  var lastActivity = Date.now();
  var hintAnims = [], ghost = null, hinting = false;
  var hintSource = null;   // funkce hry: vrátí { from, to, size, markup } nebo null

  function poke() {
    lastActivity = Date.now();
    if (hinting) stopHint();
  }
  function stopHint() {
    hintAnims.forEach(function (a) { try { a.cancel(); } catch (e) {} });
    hintAnims = [];
    if (ghost) { ghost.remove(); ghost = null; }
    hand.style.opacity = 0;
    hinting = false;
  }
  // ručička ukáže, kam přetáhnout předmět: duch předmětu se přesune do jamky
  function showHint(h) {
    if (!hand.animate) return;
    var S = Core.S, p = h.from, s = h.to;
    hinting = true;

    ghost = mk('ghost');
    ghost.style.width = ghost.style.height = h.size + 'px';
    ghost.innerHTML = h.markup;
    stage.appendChild(ghost);

    // špička ukazováčku je v bodě (49, 4) z viewBoxu 100×130
    var hw = S * 0.62, hh = hw * 1.3;
    var tipX = hw * 0.49, tipY = hh * 0.03;
    var off = S * 0.08;
    hand.style.width = hw + 'px';
    hand.style.height = hh + 'px';
    hand.style.transformOrigin = tipX + 'px ' + tipY + 'px';
    function hp(x, y, sc) {
      return 'translate(' + (x - tipX + off) + 'px,' + (y - tipY + off) + 'px) scale(' + sc + ')';
    }
    function gp(x, y, sc) {
      return 'translate(' + (x - h.size / 2) + 'px,' + (y - h.size / 2) + 'px) scale(' + sc + ')';
    }
    var dur = 2800, easing = 'ease-in-out';
    var a1 = hand.animate([
      { offset: 0,    opacity: 0, transform: hp(p.x, p.y + S * 0.35, 1) },
      { offset: 0.12, opacity: 1, transform: hp(p.x, p.y, 1) },
      { offset: 0.22, opacity: 1, transform: hp(p.x, p.y, 0.85) },
      { offset: 0.72, opacity: 1, transform: hp(s.x, s.y, 0.85), easing: easing },
      { offset: 0.82, opacity: 1, transform: hp(s.x, s.y, 1) },
      { offset: 1,    opacity: 0, transform: hp(s.x, s.y - S * 0.2, 1) }
    ], { duration: dur, fill: 'forwards' });
    var a2 = ghost.animate([
      { offset: 0,    opacity: 0,   transform: gp(p.x, p.y, 1) },
      { offset: 0.22, opacity: 0,   transform: gp(p.x, p.y, 1) },
      { offset: 0.28, opacity: 0.7, transform: gp(p.x, p.y, 1.08), easing: easing },
      { offset: 0.72, opacity: 0.7, transform: gp(s.x, s.y, 1.08) },
      { offset: 0.85, opacity: 0,   transform: gp(s.x, s.y, 1) },
      { offset: 1,    opacity: 0,   transform: gp(s.x, s.y, 1) }
    ], { duration: dur, fill: 'forwards' });
    hintAnims = [a1, a2];
    a1.onfinish = function () {
      if (!hinting) return;
      stopHint();
      lastActivity = Date.now() - 2000; // další ukázka zhruba za 3 s, pokud dítě stále nic nedělá
    };
  }
  setInterval(function () {
    if (hintSource && !hinting && Date.now() - lastActivity > 5000) {
      var spec = hintSource();
      if (spec) showHint(spec);
    }
  }, 250);

  /* ---------- Třídicí engine (přetahování do cílů, kola, finále) ----------
     Hra předá config: makeRound(kolo) → { pieces: [{key,color,markup,chord}],
     slots: [{key,markup}] } a dancers() → [{body, bottom}] pro finále.
     Předmět se zapadne do cíle se stejným key. */
  var cfg = null, round = 1;
  var slots = [], pieces = [], dancers = [], placedCount = 0;
  var roundActive = false, sorterOn = false, drag = null;
  var lastTouch = 0;
  var FESTIVE_COLORS = Core.FESTIVE;

  // časovač, který se po stop() nebo novém startu ignoruje
  function after(ms, fn) {
    var s = session;
    setTimeout(function () { if (s === session) fn(); }, ms);
  }

  // rozmístění cílů: 3 v jedné řadě; 5, 7, 9 ve dvou řadách (3+2, 4+3, 5+4)
  function slotLayout(n) {
    var W = Core.W, H = Core.H, S = Core.S;
    var rows = n <= 3 ? [n] : n <= 5 ? [3, n - 3] : n <= 7 ? [4, n - 4] : [5, n - 5];
    var maxCols = Math.max.apply(null, rows);
    var size = rows.length === 1 ? S : Math.min(S, H * 0.165, W / (maxCols * 1.2));
    var ys = rows.length === 1 ? [H * 0.29] : [H * 0.2, H * 0.4];
    var out = [];
    rows.forEach(function (cnt, r) {
      for (var c = 0; c < cnt; c++) {
        var fx = cnt === 1 ? 0.5 : 0.2 + 0.6 * c / (cnt - 1);
        out.push({ x: W * fx, y: ys[r], size: size });
      }
    });
    return out;
  }
  function sorterLayout() {
    if (!sorterOn) return;
    var W = Core.W, H = Core.H;
    var cols = [W * 0.2, W * 0.5, W * 0.8], botY = H * 0.76;
    var sl = slotLayout(slots.length);
    slots.forEach(function (s, i) {
      s.x = sl[i].x; s.y = sl[i].y; s.size = sl[i].size;
      s.el.style.width = s.el.style.height = s.size + 'px';
      Core.setPos(s.el, s.x, s.y, s.size);
    });
    pieces.forEach(function (p, i) {
      // přetahovaný tvar má přesně stejnou velikost jako jeho cíl nahoře
      p.size = p.slot.size;
      p.homeX = cols[i]; p.homeY = botY;
      p.el.style.width = p.el.style.height = p.size + 'px';
      if (p.placed) { p.x = p.slot.x; p.y = p.slot.y; }
      else if (!p.dragging) { p.x = p.homeX; p.y = p.homeY; }
      Core.setPos(p.el, p.x, p.y, p.size);
    });
    placeDancers();
  }
  function placeDancers() {
    if (!dancers.length) return;
    var W = Core.W, H = Core.H, S = Core.S;
    var D = Math.min(S * 1.1, W / (dancers.length + 0.8), H * 0.3);
    dancers.forEach(function (d, i) {
      var x = W * (i + 0.5) / dancers.length, y = H * 0.5;
      d.style.width = D + 'px';
      d.style.height = (D * 1.5) + 'px';
      d.style.transform = 'translate(' + (x - D / 2) + 'px,' + (y - D * 0.75) + 'px)';
    });
  }

  function newRound() {
    stage.querySelectorAll('.slot, .piece').forEach(function (n) { n.remove(); });
    slots = []; pieces = []; placedCount = 0;

    var r = cfg.makeRound(round);
    // všechny cíle se vytvoří a vykreslí najednou, bez zpoždění
    r.slots.forEach(function (s) {
      var el = mk('slot');
      el.innerHTML = s.markup;
      stage.appendChild(el);
      slots.push({ el: el, key: s.key, x: 0, y: 0, size: Core.S });
    });
    r.pieces.forEach(function (d) {
      var el = mk('piece appear');
      el.innerHTML = '<div class="inner">' + d.markup + '</div>';
      stage.appendChild(el);
      var p = {
        el: el, key: d.key, color: d.color, markup: d.markup, chord: d.chord,
        placed: false, dragging: false,
        x: 0, y: 0, homeX: 0, homeY: 0, size: Core.S,
        slot: slots.filter(function (s) { return s.key === d.key; })[0]
      };
      el._piece = p;
      pieces.push(p);
    });
    sorterLayout();
    after(1000, function () {
      stage.querySelectorAll('.appear').forEach(function (n) { n.classList.remove('appear'); });
    });
    roundActive = true;
    poke();
  }

  /* ---------- Přetahování ---------- */
  function startDrag(p, x, y, id) {
    if (!sorterOn || drag || !p || p.placed || !roundActive) return false;
    poke();
    audio();
    p.dragging = true;
    p.el.style.transition = 'none';
    p.el.classList.add('dragging');
    drag = { piece: p, id: id, offX: x - p.x, offY: y - p.y };
    playPick();
    return true;
  }
  function moveDrag(x, y) {
    var p = drag.piece;
    p.x = Math.max(p.size * 0.3, Math.min(Core.W - p.size * 0.3, x - drag.offX));
    p.y = Math.max(p.size * 0.3, Math.min(Core.H - p.size * 0.3, y - drag.offY));
    Core.setPos(p.el, p.x, p.y, p.size);
    poke();
  }
  function endDrag(cancelled) {
    var p = drag.piece;
    drag = null;
    p.dragging = false;
    p.el.classList.remove('dragging');
    var s = p.slot;
    var d = Math.hypot(p.x - s.x, p.y - s.y);
    // dosah zapadnutí: podle velikosti jamky (menší jamky v kole s více řadami)
    var reach = (s.size + p.size) * 0.3;
    if (!cancelled && d < reach) {
      // magnetické zapadnutí
      p.placed = true;
      p.x = s.x; p.y = s.y;
      p.el.style.transition = 'transform .18s cubic-bezier(.2,.9,.3,1.2)';
      p.el.classList.add('placed');
      Core.setPos(p.el, p.x, p.y, p.size);
      s.el.classList.add('pop');
      Core.playChord(p.chord);
      Core.burst(s.x, s.y, 45, [p.color, Core.shade(p.color, 0.4), '#ffffff', '#ffca3a'], 9);
      sparkle(s.x, s.y, p.color);
      placedCount++;
      if (placedCount === pieces.length) finishRound();
    } else {
      // plynulý návrat domů
      p.x = p.homeX; p.y = p.homeY;
      p.el.style.transition = 'transform .5s cubic-bezier(.34,1.4,.5,1)';
      Core.setPos(p.el, p.x, p.y, p.size);
    }
    poke();
  }
  function pieceFromTarget(t) {
    var el = t && t.closest ? t.closest('.piece') : null;
    return el ? el._piece : null;
  }
  // Při dotyku mimo tvar (např. palec na okraji) zkusíme najít nejbližší tvar pod prstem
  function pieceAt(x, y) {
    var best = null, bd = Core.S * 0.6;
    pieces.forEach(function (p) {
      if (p.placed) return;
      var d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) { bd = d; best = p; }
    });
    return best;
  }
  // tlačítka (Domeček, karty menu) nesmí spouštět přetahování
  function isUI(t) {
    return !!(t && t.closest && t.closest('button'));
  }

  // Dotyk – sledujeme vždy jen JEDEN prst, ostatní ignorujeme
  document.addEventListener('touchstart', function (e) {
    e.preventDefault();
    lastTouch = Date.now();
    audio();
    poke();
    if (!sorterOn || drag || isUI(e.target)) return;
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i];
      var p = pieceFromTarget(t.target) || pieceAt(t.clientX, t.clientY);
      if (p && startDrag(p, t.clientX, t.clientY, t.identifier)) break;
    }
  }, { passive: false });

  document.addEventListener('touchmove', function (e) {
    e.preventDefault();
    if (!drag) return;
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i];
      if (t.identifier === drag.id) { moveDrag(t.clientX, t.clientY); break; }
    }
  }, { passive: false });

  function touchEnd(e, cancelled) {
    e.preventDefault();
    lastTouch = Date.now();
    audio();
    if (!drag) return;
    for (var i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === drag.id) { endDrag(cancelled); break; }
    }
  }
  document.addEventListener('touchend', function (e) { touchEnd(e, false); }, { passive: false });
  document.addEventListener('touchcancel', function (e) { touchEnd(e, true); }, { passive: false });

  // Myš (ignoruje emulované události po dotyku)
  function fromTouch() { return Date.now() - lastTouch < 800; }
  document.addEventListener('mousedown', function (e) {
    if (fromTouch() || e.button !== 0 || isUI(e.target)) return;
    e.preventDefault();
    poke();
    if (!sorterOn) return;
    var p = pieceFromTarget(e.target) || pieceAt(e.clientX, e.clientY);
    if (p) startDrag(p, e.clientX, e.clientY, 'mouse');
  });
  document.addEventListener('mousemove', function (e) {
    if (fromTouch() || !drag || drag.id !== 'mouse') return;
    moveDrag(e.clientX, e.clientY);
  });
  document.addEventListener('mouseup', function (e) {
    if (fromTouch() || !drag || drag.id !== 'mouse') return;
    endDrag(false);
  });
  window.addEventListener('blur', function () { if (drag) endDrag(true); });

  /* ---------- Konec kola a finále ---------- */
  function finishRound() {
    roundActive = false;
    stopHint();
    after(450, function () {
      Core.playFanfare();
      Core.burst(Core.W * 0.25, Core.H * 0.45, 70, FESTIVE_COLORS, 14);
      Core.burst(Core.W * 0.75, Core.H * 0.45, 70, FESTIVE_COLORS, 14);
      after(350, function () { Core.burst(Core.W * 0.5, Core.H * 0.35, 90, FESTIVE_COLORS, 16); });
      pieces.forEach(function (p, i) {
        after(i * 150, function () {
          p.el.firstChild.style.animation = 'none';
          void p.el.offsetWidth;
          p.el.firstChild.style.animation = 'wiggle .6s ease-out';
        });
      });
    });
    // po fanfáře 2 s pauza, pak zmizení a další kolo (nebo finále po posledním kole)
    after(450 + 2000, function () {
      stage.querySelectorAll('.slot, .piece').forEach(function (n) {
        n.firstChild.style.animation = '';
        n.classList.add('vanish');
      });
      after(420, function () {
        if (round >= Core.TOTAL_ROUNDS) { finale(); return; }
        round++;
        newRound();
      });
    });
  }

  function finale() {
    stage.querySelectorAll('.slot, .piece').forEach(function (n) { n.remove(); });
    slots = []; pieces = []; dancers = [];

    var bravo = document.createElement('div');
    bravo.id = 'bravo';
    bravo.textContent = 'Bravo!';
    document.body.appendChild(bravo);

    cfg.dancers().forEach(function (d, i) {
      var el = mk('dancer');
      el.style.setProperty('--d', (-i * 0.12).toFixed(2) + 's');
      el.innerHTML = '<div class="dance">' + Core.dancerSVG(d.body, d.bottom) + '</div>';
      stage.appendChild(el);
      dancers.push(el);
    });
    placeDancers();

    Core.playFanfare();
    var n = 0;
    var iv = setInterval(function () {
      Core.burst(Math.random() * Core.W, Math.random() * Core.H * 0.6, 40, FESTIVE_COLORS, 13);
      if (++n >= 14) clearInterval(iv);
    }, 450);
    after(9000, function () {
      clearInterval(iv);
      dancers.forEach(function (d) { d.remove(); });
      dancers = [];
      bravo.remove();
      round = 1;
      newRound();
    });
  }

  // nápověda: vybere nepoložený předmět a ukáže, kam patří
  function hintSpec() {
    if (!roundActive || drag) return null;
    var todo = pieces.filter(function (p) { return !p.placed && !p.dragging; });
    if (!todo.length) return null;
    var p = todo[Math.floor(Math.random() * todo.length)];
    return { from: { x: p.x, y: p.y }, to: { x: p.slot.x, y: p.slot.y }, size: p.size, markup: p.markup };
  }

  Core.sorter = {
    start: function (c) {
      session++;
      cfg = c;
      round = 1;
      drag = null;
      sorterOn = true;
      hintSource = hintSpec;
      newRound();
    },
    stop: function () {
      session++;
      sorterOn = false;
      roundActive = false;
      drag = null;
      hintSource = null;
      stopHint();
      stage.querySelectorAll('.slot, .piece, .dancer').forEach(function (n) { n.remove(); });
      var b = document.getElementById('bravo');
      if (b) b.remove();
      slots = []; pieces = []; dancers = []; cfg = null;
    }
  };

  /* ---------- Mráčky ---------- */
  function cloudSVG() {
    return '<svg viewBox="0 0 200 100" aria-hidden="true">' +
      '<rect x="22" y="66" width="158" height="26" rx="13" fill="#e3f3ff"/>' +
      '<g fill="#fff"><circle cx="58" cy="62" r="34"/><circle cx="104" cy="44" r="44"/><circle cx="146" cy="62" r="30"/></g>' +
      '</svg>';
  }
  function clouds() {
    for (var i = 0; i < 3; i++) {
      var c = mk('cloud');
      c.innerHTML = cloudSVG();
      var w = 120 + Math.random() * 100;
      c.style.width = w + 'px'; c.style.height = (w * 0.5) + 'px';
      c.style.top = (4 + i * 8 + Math.random() * 4) + '%';
      c.style.animationDuration = (45 + Math.random() * 30) + 's';
      c.style.animationDelay = (-Math.random() * 60) + 's';
      document.body.insertBefore(c, stage);
    }
  }

  /* ---------- Menu a hry ---------- */
  function renderMenu() {
    menuEl.innerHTML = '';
    games.forEach(function (g, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'card';
      b.setAttribute('aria-label', g.label);
      b.style.background = g.bg;
      b.style.animationDelay = (i * 0.12) + 's';
      b.innerHTML = '<div class="art">' + g.card() + '</div>';
      menuEl.appendChild(b);
      Core.tap(b, function () { openGame(g); });
    });
  }
  function showMenu() {
    renderMenu();
    menuEl.classList.remove('hidden');
  }
  function openGame(g) {
    if (current) return;
    current = g;
    menuEl.classList.add('hidden');
    homeBtn.classList.add('show');
    g.start();
  }
  function goHome() {
    if (current) { current.stop(); current = null; }
    stopHint();
    homeBtn.classList.remove('show');
    showMenu();
  }

  // hra se zaregistruje v games/*.js: { id, label, bg, card(), start(), stop() }
  Core.registerGame = function (g) { games.push(g); };
  Core.showMenu = showMenu;
  Core.goHome = goHome;

  /* ---------- Start: klepnutí odemkne zvuk a ukáže menu ---------- */
  var started = false;
  function startApp(e) {
    if (started) return;
    started = true;
    if (e && e.type === 'touchend') e.preventDefault(); // zabrání emulovanému kliku
    startBtn.classList.add('hiding');
    Core.unlockAudio();
    Core.playStartJingle();
    setTimeout(function () { startBtn.remove(); showMenu(); }, 350);
  }
  startBtn.addEventListener('touchend', startApp, { passive: false });
  startBtn.addEventListener('click', startApp);

  homeBtn.innerHTML =
    '<svg viewBox="0 0 100 100" aria-hidden="true">' +
    '<polygon points="50,12 92,48 8,48" fill="#fff" stroke="#fff" stroke-width="6" stroke-linejoin="round"/>' +
    '<rect x="22" y="46" width="56" height="42" rx="5" fill="#fff"/>' +
    '<rect x="42" y="62" width="16" height="26" rx="3" fill="#ff924c"/>' +
    '</svg>';
  Core.tap(homeBtn, goHome);

  /* ---------- Inicializace ---------- */
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (ev) {
    document.addEventListener(ev, function (e) { e.preventDefault(); }, { passive: false });
  });
  document.addEventListener('dblclick', function (e) { e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', function () { setTimeout(layout, 300); });
  // iPadOS: změna velikosti viewportu (lišty, otočení) nemusí vyvolat resize okna
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', layout);
  }
  layout();
  clouds();

  /* ---------- PWA ---------- */
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('service-worker.js').catch(function () {});
    });
  }
})();
