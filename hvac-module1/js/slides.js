/* HVAC Module 1, high-end build: the ten screens.
   Each screen is { id, title, render(ctx) }. ctx comes from app.js. */
(function () {
  'use strict';
  var H = function (html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  var q = function (el, s) { return el.querySelector(s); };
  var qa = function (el, s) { return Array.prototype.slice.call(el.querySelectorAll(s)); };
  var url = function (p) { return new URL(p, document.baseURI).href; };
  var REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var text = function (id) { return (window.CLIPS[id] || {}).text || ''; };
  var GLB = window.HVAC_GLB || 'assets/outdoor-unit.glb';
  var COL = { hot: '#e5484d', warm: '#f59e0b', cold: '#0ea5e9', cool: '#6366f1' };

  /* load the shared 3D model once */
  var three = null;
  function load3D() { if (!three) three = import(url('js/split3d.js')); return three; }

  /* animation loop helper that stops when the screen changes */
  function loop(ctx, fn) {
    var id, last = performance.now();
    function f(now) { if (!ctx.is()) return; fn(Math.min((now - last) / 1000, 0.05), now); last = now; id = requestAnimationFrame(f); }
    id = requestAnimationFrame(f); ctx.onLeave(function () { cancelAnimationFrame(id); });
  }
  /* canvas sized to its box, redrawn on resize */
  function canvas(ctx, box) {
    var c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); box.appendChild(c);
    var g = c.getContext('2d');
    function fit() { var r = { width: box.clientWidth, height: box.clientHeight }, d = Math.min((devicePixelRatio || 1) * (window.STAGE_SCALE || 1), 2.5); c.width = Math.max(1, r.width * d); c.height = Math.max(1, r.height * d); g.setTransform(d, 0, 0, d, 0, 0); c._w = r.width; c._h = r.height; }
    fit(); var ro = new ResizeObserver(fit); ro.observe(box); ctx.onLeave(function () { ro.disconnect(); });
    return { c: c, g: g, w: function () { return c._w; }, h: function () { return c._h; } };
  }
  /* SVG keyboard buttons */
  function svgButton(el, fn) {
    el.setAttribute('role', 'button'); el.setAttribute('tabindex', '0');
    el.addEventListener('click', fn);
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(e); } });
  }

  /* house cutaway used on screens 2 and 3 (2D animation) */
  function houseSVG() {
    return '<svg class="house" viewBox="0 0 640 360" role="img" aria-label="Cutaway of a home: warm room air enters the indoor unit, the refrigerant carries the heat through copper lines, and the outdoor unit releases it outside.">' +
      '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dbeafe"/><stop offset="1" stop-color="#f1f5f9"/></linearGradient></defs>' +
      '<rect x="0" y="0" width="640" height="360" fill="url(#sky)"/>' +
      '<rect x="0" y="40" width="360" height="290" fill="#ffffff"/><rect x="0" y="40" width="360" height="12" fill="#e2e8f0"/>' +
      '<rect x="356" y="40" width="14" height="290" fill="#c9d1da"/>' +
      '<rect x="0" y="322" width="640" height="38" fill="#cbd5e1"/>' +
      '<rect x="40" y="250" width="150" height="50" rx="10" fill="#64748b"/><rect x="40" y="226" width="150" height="34" rx="10" fill="#94a3b8"/>' +
      '<rect x="200" y="80" width="140" height="44" rx="12" fill="#f4f6f8"/><rect x="210" y="114" width="120" height="6" rx="3" fill="#b8c0c9"/>' +
      '<g id="hs-out"><rect x="450" y="230" width="130" height="92" rx="8" fill="#e9ecef"/><circle cx="500" cy="276" r="32" fill="#2b3a48"/><g class="spin" style="transform-origin:500px 276px"><path d="M500 248v56M472 276h56" stroke="#9aa7b4" stroke-width="7" stroke-linecap="round"/></g><rect x="540" y="244" width="30" height="64" rx="4" fill="#cfd6dd"/></g>' +
      '<path id="liq" d="M540 318 L540 330 L380 330 L380 100 L340 100" fill="none" stroke="#c8794a" stroke-width="6"/>' +
      '<path id="suc" d="M340 112 L392 112 L392 320 L560 320" fill="none" stroke="#c8794a" stroke-width="8" opacity=".9"/>' +
      '<text x="20" y="30" fill="#475569" font-size="14" font-weight="700">Inside 75°F</text><text x="470" y="30" fill="#475569" font-size="14" font-weight="700">Outside 95°F</text>' +
      '<g id="dots"></g></svg>';
  }

  var SLIDES = [];

  /* ---------- one shared 3D room that carries on across the opening screens ---------- */
  var world = null;
  function getWorld() {
    if (!world) {
      var content = document.getElementById('content'), host = document.createElement('div');
      host.className = 'world'; content.insertBefore(host, content.firstChild);
      var w = world = { host: host, api: null, onWake: null };
      w.ready = load3D().then(function (m) {
        if (!m.webglOK()) throw new Error('no webgl');
        w.api = m.mount(host, { mode: 'entry', glb: GLB, onWake: function () { if (w.onWake) w.onWake(); } });
        return w.api;
      });
      w.ready.catch(function () { host.classList.add('flat'); });
    }
    return world.ready;
  }
  function dropWorld() {
    if (!world) return; var w = world; world = null;
    w.host.classList.add('leaving');
    setTimeout(function () { if (w.api) w.api.dispose(); w.host.remove(); }, 520);
  }
  /* canvas drawing helpers for the floating 3D panels */
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function wrap(g, txt, x, y, maxW, lh, maxLines) {
    var words = txt.split(' '), line = '', n = 0;
    for (var k = 0; k < words.length; k++) {
      var test = line ? line + ' ' + words[k] : words[k];
      if (g.measureText(test).width > maxW && line) { g.fillText(line, x, y + n * lh); line = words[k]; n++; if (n >= maxLines - 1) { line = words.slice(k).join(' '); break; } }
      else line = test;
    }
    g.fillText(line, x, y + n * lh);
  }
  function icon(g, d, x, y, size, col) { g.save(); g.translate(x, y); g.scale(size / 24, size / 24); g.fillStyle = col; g.fill(new Path2D(d)); g.restore(); }
  var ICONS = {
    heat: 'M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0zM11.5 4a.5.5 0 0 1 .5.5V15.6a3 3 0 1 1-1 0V4.5a.5.5 0 0 1 .5-.5z',
    loop: 'M12 4V1L8 5l4 4V6a6 6 0 0 1 6 6h2a8 8 0 0 0-8-8zm0 16a6 6 0 0 1-6-6H4a8 8 0 0 0 8 8v3l4-4-4-4z',
    fan: 'M12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM12 2c3.3 0 4 3 2.5 4.8-.8.9-1 1.9-.9 2.7.5.2.9.6 1.2 1 3.9-1.9 7.2-.4 7.2 2.4 0 3.4-3.1 3.6-4.6 1.8-.8-.9-1.8-1.1-2.6-1-.2.5-.6.9-1 1.2 1.9 3.9.4 7.1-2.4 7.1-3.4 0-3.6-3.1-1.8-4.6.9-.8 1.1-1.8 1-2.6-.5-.2-.9-.6-1.2-1-3.9 1.9-7.2.4-7.2-2.4 0-3.4 3.1-3.6 4.6-1.8.8.9 1.8 1.1 2.6 1 .2-.5.6-.9 1-1.2C7.6 5.2 8.7 2 12 2z',
    shield: 'M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5zm-1.2 14.2-3.5-3.5 1.4-1.4 2.1 2.1 4.9-4.9 1.4 1.4z',
    wrench: 'M22.7 19 13.6 9.9c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z'
  };
  var FONT = 'Inter, system-ui, sans-serif', HFONT = 'Jakarta, Inter, system-ui, sans-serif';
  function fontsReady() { return (document.fonts && document.fonts.load) ? Promise.all([document.fonts.load('800 40px Jakarta'), document.fonts.load('600 30px Inter')]).catch(function () {}) : Promise.resolve(); }
  /* ============ 1. Welcome: walk into the room and switch on the AC ============ */
  SLIDES.push({ id: 'welcome', title: 'Welcome', world: true, full: true, render: function (ctx) {
    var el = H('<div class="welcome">' +
      '<div class="tag glass rise"><span class="kicker">HVAC Fundamentals · Module 1</span><h2>The Refrigeration Cycle</h2></div>' +
      '<div class="panel glass" hidden><div class="rise">' +
      '<div class="say"><img src="assets/guide-avatar.jpg" alt=""><p><b>Carlos Rivera · your guide</b>Feel that cool air? Let’s follow the heat out of this room.</p></div>' +
      '<h2>Find out where the heat goes</h2>' +
      '<p class="why">Every cooling call you’ll run starts with this loop.</p>' +
      '</div></div></div>');
    ctx.el.appendChild(el);
    var panel = q(el, '.panel'), started = false;
    function reveal() { q(el, '.tag').hidden = true; panel.hidden = false; }
    function begin() {
      if (started || !ctx.is()) return; started = true;
      if (window.APP && APP.unlock) APP.unlock();
      ctx.hint('Listen to Carlos.');
      var shownAt = performance.now() + (REDUCE ? 0 : 1400);
      setTimeout(function () { if (ctx.is()) reveal(); }, REDUCE ? 0 : 1400);
      ctx.say('s1').then(function () {
        if (!ctx.is()) return;
        ctx.done('Moving on to your learning goals.');
        // the card has been read: move on by itself to Learning Objectives
        var wait = Math.max(1500, 7000 - (performance.now() - shownAt));
        setTimeout(function () { if (ctx.is()) APP.go(ctx.i + 1); }, wait);
      });
    }
    function flat() {
      var b = H('<button type="button" class="btn primary" style="position:absolute;left:50%;top:45%;transform:translateX(-50%);pointer-events:auto">Meet your guide</button>');
      el.appendChild(b);
      b.addEventListener('click', function () { b.remove(); begin(); });
      ctx.hint('Select Meet your guide.');
    }
    getWorld().then(function (api) {
      if (!ctx.is()) return;
      world.onWake = begin; ctx.onLeave(function () { if (world) world.onWake = null; });
      if (api.isOn()) { api.setView('wake', 1800); reveal(); started = true; ctx.done(); return; }
      ctx.hint('Tap the air conditioner to switch it on.');
      var hot = q(world.host, '.ac-hot');
      if (hot && !hot.dataset.shown) { hot.dataset.shown = 1; hot.classList.add('wait'); setTimeout(function () { hot.classList.remove('wait'); }, REDUCE ? 0 : 3600); }
    }).catch(flat);
  } });

  /* ============ 2. Learning objectives: floating panels in the room ============ */
  SLIDES.push({ id: 'objectives', title: 'Learning objectives', world: true, full: true, render: function (ctx) {
    var O = [
      ['heat', 'Explain', 'how an AC moves heat out of a room.'],
      ['loop', 'Trace', 'the refrigerant around the cycle.'],
      ['fan', 'Identify', 'the parts of an outdoor unit.'],
      ['shield', 'Spot', 'the main safety hazards on a job.'],
      ['wrench', 'Use', 'the cycle to troubleshoot a simple fault.']
    ];
    var el = H('<div class="objx"><ol class="sr-only">' + O.map(function (o) { return '<li>' + o[1] + ' ' + o[2] + '</li>'; }).join('') + '</ol></div>');
    ctx.el.appendChild(el);
    var boards = [], start = performance.now();
    function next() {
      var played = performance.now() - start > 8000;
      ctx.done('Moving on to a quick check.');
      setTimeout(function () { if (ctx.is()) APP.go(ctx.i + 1); }, played ? 1800 : 9000);
    }
    function flat() {
      el.innerHTML = '<div class="glass objflat rise"><p class="kicker">Learning objectives</p><h2>By the end of this module, you’ll be able to</h2><ol>' +
        O.map(function (o) { return '<li><b>' + o[1] + '</b> ' + o[2] + '</li>'; }).join('') + '</ol></div>';
    }
    ctx.hint('Listen to Carlos.');
    Promise.all([getWorld(), fontsReady()]).then(function (r) {
      var api = r[0]; if (!ctx.is()) return;
      if (!api.isOn()) api.wake();
      api.setView('objectives', 2400);
      ctx.onLeave(function () { api.clearBoards(boards.concat(titleB ? [titleB] : [])); });
      var titleB = null, title = api.board({ view: 'objectives', x: 0, y: 0.64, d: 2, w: 1.74, h: 0.22, draw: function (g, W, H) {
        rr(g, 0, 0, W, H, 40); g.fillStyle = '#1d4ed8'; g.fill();
        g.fillStyle = '#bfdbfe'; g.font = '700 30px ' + FONT; g.fillText('LEARNING OBJECTIVES', 40, 50);
        g.fillStyle = '#ffffff'; g.font = '800 42px ' + HFONT; g.fillText('By the end of this module, you’ll be able to', 40, 104);
      } });
      title.show(600); titleB = title;
      var pos = [[-0.98, 0.2], [0, 0.2], [0.98, 0.2], [-0.49, -0.26], [0.49, -0.26]];
      O.forEach(function (o, i) {
        boards.push(api.board({ view: 'objectives', x: pos[i][0], y: pos[i][1], d: 2, w: 0.9, h: 0.4, draw: function (g, W, H) {
          rr(g, 0, 0, W, H, 44); g.fillStyle = '#ffffff'; g.fill();
          g.fillStyle = '#eef3ff'; g.beginPath(); g.arc(104, H / 2, 70, 0, 7); g.fill();
          icon(g, ICONS[o[0]], 60, H / 2 - 44, 88, '#1d4ed8');
          g.fillStyle = '#94a3b8'; g.font = '700 28px ' + FONT; g.fillText('0' + (i + 1), 214, 100);
          g.fillStyle = '#1d4ed8'; g.font = '800 54px ' + HFONT; g.fillText(o[1], 214, 162);
          g.fillStyle = '#334155'; g.font = '600 36px ' + FONT; wrap(g, o[2], 214, 218, W - 250, 46, 3);
        } }));
      });
      var on = function (n) { return function () { boards[n] && boards[n].show(0); }; };
      ctx.say('s2b', { o1: on(0), o2: on(1), o3: on(2), o4: on(3), o5: on(4) }, { from: 8.6 }).then(function () {
        if (!ctx.is()) return;
        boards.forEach(function (b, i) { b.show(i * 250); });
        next();
      });
    }).catch(function () { flat(); ctx.say('s2b', null, { from: 8.6 }).then(function () { if (ctx.is()) ctx.done(); }); });
  } });

  /* ============ 3. Quick check: where does the heat go? ============ */
  SLIDES.push({ id: 'predict', title: 'Quick check', world: true, full: true, render: function (ctx) {
    var A = ['It’s destroyed by the cold coil.', 'It’s carried to the outdoors.', 'It’s stored inside the unit.'];
    var el = H('<div class="check">' +
      '<div class="q glass rise"><span class="kicker">Quick check</span><h2>When the AC cools this room, where does the heat go?</h2></div>' +
      '<div class="sr-only" role="radiogroup" aria-label="Your answer">' + A.map(function (t, i) { return '<button type="button" role="radio" aria-checked="false" data-i="' + i + '">' + 'ABC'[i] + '. ' + t + '</button>'; }).join('') + '</div>' +
      '<div class="cue-anchor" data-cue="answer" data-cue-label="Tap an answer card"></div>' +
      '<div class="fbk glass" hidden aria-live="polite"></div></div>');
    ctx.el.appendChild(el);
    var boards = [], picked = false, api = null;
    function drawAns(i) { return function (g, W, H, st) {
      var ok = st.mark === 'right', bad = st.mark === 'wrong', dim = st.mark === 'dim';
      rr(g, 0, 0, W, H, 44); g.fillStyle = ok ? '#ecfdf3' : bad ? '#fef2f2' : '#ffffff'; g.fill();
      g.lineWidth = 10; g.strokeStyle = ok ? '#22c55e' : bad ? '#f87171' : '#dbe4f0'; rr(g, 5, 5, W - 10, H - 10, 40); g.stroke();
      g.globalAlpha = dim ? 0.45 : 1;
      g.fillStyle = ok ? '#16a34a' : bad ? '#dc2626' : '#1d4ed8'; g.beginPath(); g.arc(96, H / 2, 54, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.font = '800 52px ' + HFONT; g.textAlign = 'center'; g.fillText(ok ? '✓' : bad ? '✕' : 'ABC'[i], 96, H / 2 + 18); g.textAlign = 'left';
      g.fillStyle = '#0f172a'; g.font = '700 44px ' + HFONT; wrap(g, A[i], 180, H / 2 - 10, W - 210, 54, 2);
    }; }
    function answer(i) {
      if (picked) return; picked = true;
      boards.forEach(function (b) { b.o.attract = false; }); var ca = q(el, '.cue-anchor'); if (ca) ca.remove();
      var right = i === 1;
      boards.forEach(function (b, k) { b.redraw({ mark: k === 1 ? 'right' : (k === i ? 'wrong' : 'dim') }); });
      if (boards[i]) boards[i].pulse();
      qa(el, '[role=radio]').forEach(function (b) { b.setAttribute('aria-checked', +b.dataset.i === i); b.disabled = true; });
      var f = q(el, '.fbk');
      f.innerHTML = '<div class="say"><img src="assets/guide-avatar.jpg" alt=""><p><b>' + (right ? 'Right!' : 'Good guess, but not quite.') + '</b>' +
        (right ? 'An AC doesn’t make cold. It carries heat from inside to the outdoors.' : 'Heat can’t be destroyed or stored for long. The AC carries it outdoors. Watch it go.') + '</p></div>';
      f.hidden = false; f.classList.add('pop');
      ctx.hint('Watch the heat leave the room.');
      setTimeout(function () {
        if (!ctx.is() || !api) return;
        boards.forEach(function (b, k) { if (k !== 1) b.hide(); });
        api.setHeat(true);
        api.callout('indoor', 'Room heat goes in here', 5000);
        setTimeout(function () { if (ctx.is()) api.callout('outdoor', 'Heat comes out here', 6000); }, 1800);
      }, REDUCE ? 0 : 1600);
      ctx.say('s2b', null, { to: 8.6 }).then(function () { if (ctx.is()) ctx.done('Select Next to continue.'); });
    }
    qa(el, '[role=radio]').forEach(function (b) { b.addEventListener('click', function () { answer(+b.dataset.i); }); });
    function flat() {
      var ca0 = q(el, '.cue-anchor'); if (ca0) ca0.remove();
      var box = H('<div class="glass ansflat rise" data-cue="answer" data-cue-label="Tap an answer" data-cue-pos="side">' + A.map(function (t, i) { return '<button type="button" class="opt" data-i="' + i + '"><span class="l">' + 'ABC'[i] + '</span><span>' + t + '</span></button>'; }).join('') + '</div>');
      el.appendChild(box);
      qa(box, '.opt').forEach(function (b) { b.addEventListener('click', function () { qa(box, '.opt').forEach(function (x) { x.disabled = true; if (+x.dataset.i === 1) x.classList.add('right'); }); if (+b.dataset.i !== 1) b.classList.add('wrong'); answer(+b.dataset.i); }); });
    }
    ctx.say('s2a');
    ctx.hint('Tap the answer you think is right.');
    Promise.all([getWorld(), fontsReady()]).then(function (r) {
      api = r[0]; if (!ctx.is()) return;
      if (!api.isOn()) api.wake();
      api.setView('check', 2600);
      ctx.onLeave(function () { api.clearBoards(boards); api.setHeat(false); });
      var xs = [-1.18, 0, 1.18];
      A.forEach(function (t, i) {
        var b = api.board({ view: 'check', x: xs[i], y: -0.5, d: 2.2, w: 1.08, h: 0.4, draw: drawAns(i), attract: true, onClick: function () { answer(i); } });
        boards.push(b); b.show(1600 + i * 220);
      });
    }).catch(flat);
  } });
  /* ============ 3. Heat flow and the pressure trick (simulator) ============ */
  // Approximate R-410A saturation pressures (psig) by temperature (°F). Training values: always use a current PT chart in the field.
  var PT = [[0, 48], [10, 62], [20, 78], [30, 97], [40, 118], [50, 142], [60, 170], [70, 201], [80, 236], [90, 274], [100, 317], [110, 365], [120, 418], [130, 476]];
  function satT(psi) { for (var i = 1; i < PT.length; i++) if (psi <= PT[i][1]) { var a = PT[i - 1], b = PT[i]; return a[0] + (psi - a[1]) / (b[1] - a[1]) * (b[0] - a[0]); } return 130; }
  SLIDES.push({ id: 'heat', title: 'Heat flow and pressure', world: true, room: 'room', heat: true, render: function (ctx) {
    var el = H('<div class="slide"><div><p class="kicker">Simulator</p><h2 class="h2">Make the refrigerant cold inside and hot outside</h2>' +
      '<div class="steps3" style="margin-top:10px" aria-label="Progress"><span data-p="0" class="on">1 Indoor coil</span><span data-p="1">2 Outdoor coil</span><span data-p="2">3 The pressure trick</span></div></div>' +
      '<div class="two"><div class="viz sim" id="sim"></div><div class="card ctrl" id="ctrl"></div></div></div>');
    ctx.el.appendChild(el);
    var cv = canvas(ctx, q(el, '#sim')), ctrl = q(el, '#ctrl');
    var part = 0, coil = 90, psi = 220, goalC = 0, parts = [{ air: 75, where: 'room air', want: 'below' }, { air: 95, where: 'outdoor air', want: 'above' }];
    var P = []; for (var k = 0; k < 90; k++) P.push({ x: Math.random(), y: Math.random(), v: 0.3 + Math.random() * 0.7 });
    var bubbles = []; for (k = 0; k < 40; k++) bubbles.push({ x: Math.random(), y: Math.random(), r: 2 + Math.random() * 4 });
    function step(n) { qa(el, '.steps3 span').forEach(function (s, i) { s.className = i < n ? 'done' : i === n ? 'on' : ''; }); }
    function uiFlow() {
      var p = parts[part];
      ctrl.innerHTML = '<label for="coil">Refrigerant temperature in the ' + (part ? 'outdoor' : 'indoor') + ' coil</label>' +
        '<input type="range" id="coil" min="20" max="140" step="1" value="' + coil + '" aria-valuetext="' + coil + ' degrees">' +
        '<div class="readout"><div><span>' + (part ? 'Outdoor air' : 'Room air') + '</span><b>' + p.air + '°F</b></div><div><span>Coil refrigerant</span><b id="cv">' + coil + '°F</b></div></div>' +
        '<p id="flowtxt" class="note"></p><button type="button" class="btn primary" id="chk" data-cue-pos="side">Check</button><div class="fb" id="fb3" role="status"></div>';
      var r = q(ctrl, '#coil');
      r.addEventListener('input', function () { coil = +r.value; q(ctrl, '#cv').textContent = coil + '°F'; r.setAttribute('aria-valuetext', coil + ' degrees'); flowTxt(); var f3 = q(ctrl, '#fb3'); if (f3 && /\bno\b/.test(f3.className)) f3.className = 'fb'; });
      q(ctrl, '#chk').addEventListener('click', check);
      flowTxt();
      ctx.hint(part ? 'Set the outdoor coil so its heat can leave, then select Check.' : 'Drag the slider so the coil pulls heat out of the room, then select Check.');
    }
    function flowTxt() { var p = parts[part], d = p.air - coil; q(ctrl, '#flowtxt').textContent = d > 0 ? 'Heat flows from the ' + p.where + ' into the refrigerant.' : d < 0 ? 'Heat flows from the refrigerant into the ' + p.where + '.' : 'Same temperature: no heat flows.'; }
    function check() {
      var p = parts[part], ok = p.want === 'below' ? coil < p.air - 5 : coil > p.air + 5, fb = q(ctrl, '#fb3');
      fb.className = 'fb show ' + (ok ? 'ok' : 'no');
      if (!ok) { fb.innerHTML = '<strong>Not quite.</strong> Heat only flows from warmer to cooler. Set the coil clearly ' + (p.want === 'below' ? 'colder' : 'hotter') + ' than the ' + p.where + '.'; ctx.say('s3w'); return; }
      fb.innerHTML = '<strong>Yes.</strong> ' + (part ? 'The refrigerant is hotter than the outdoor air, so it dumps its heat outside.' : 'The coil is colder than the room, so heat flows into the refrigerant.');
      q(ctrl, '#chk').disabled = true;
      if (part === 0) { ctx.say('s3b').then(function () {}); setTimeout(function () { if (!ctx.is()) return; part = 1; coil = 60; step(1); uiFlow(); }, 1600); }
      else { setTimeout(function () { if (!ctx.is()) return; part = 2; step(2); uiPressure(); }, 1400); }
    }
    function uiPressure() {
      ctx.say('s3c');
      ctrl.innerHTML = '<p><b id="goal"></b></p><label for="psi">Pressure on the refrigerant</label>' +
        '<input type="range" id="psi" min="50" max="470" step="1" value="' + psi + '">' +
        '<div class="readout"><div><span>Pressure</span><b id="pv"></b></div><div><span>Boiling point here</span><b id="bv"></b></div></div>' +
        '<p id="ptxt" class="note"></p><button type="button" class="btn primary" id="chk" data-cue-pos="side">Check</button><div class="fb" id="fb3" role="status"></div>' +
        '<p class="note">Values are approximate for R-410A. In the field, read a current pressure–temperature chart.</p>';
      var r = q(ctrl, '#psi'); r.addEventListener('input', function () { psi = +r.value; pTxt(); var f3 = q(ctrl, '#fb3'); if (f3 && /\bno\b/.test(f3.className)) f3.className = 'fb'; }); pTxt();
      q(ctrl, '#chk').addEventListener('click', function () {
        var t = satT(psi), fb = q(ctrl, '#fb3'), ok = goalC === 0 ? t >= 30 && t <= 50 : t >= 105 && t <= 125;
        fb.className = 'fb show ' + (ok ? 'ok' : 'no');
        if (!ok) { fb.innerHTML = goalC === 0 ? '<strong>Try again.</strong> Aim for a boiling point around 40°F: well below the 75°F room, but above freezing so the coil doesn’t ice up.' : '<strong>Try again.</strong> Aim for a condensing point around 110°F: hotter than the 95°F outdoor air.'; ctx.say('s3w'); return; }
        if (goalC === 0) { fb.innerHTML = '<strong>Low side set.</strong> At about ' + Math.round(psi) + ' psig the refrigerant boils near ' + Math.round(t) + '°F and soaks up room heat.'; goalC = 1; setTimeout(function () { if (ctx.is()) { fb.className = 'fb'; pTxt(); ctx.hint('Set the pressure so it condenses near 110°F, then select Check.'); } }, 1800); }
        else { fb.innerHTML = '<strong>High side set.</strong> Squeezed to about ' + Math.round(psi) + ' psig, it condenses near ' + Math.round(t) + '°F and gives its heat to the 95°F air. That’s the whole trick.'; q(ctrl, '#chk').disabled = true; step(3); ctx.done(); }
      });
      ctx.hint('Set the pressure so it boils near 40°F, then select Check.');
    }
    function pTxt() {
      var t = satT(psi);
      q(ctrl, '#goal').textContent = goalC === 0 ? 'Goal 1: make it boil at about 40°F inside a 75°F room.' : 'Goal 2: make it condense at about 110°F next to 95°F outdoor air.';
      q(ctrl, '#pv').textContent = Math.round(psi) + ' psig'; q(ctrl, '#bv').textContent = Math.round(t) + '°F';
      q(ctrl, '#psi').setAttribute('aria-valuetext', Math.round(psi) + ' psig, boiling point ' + Math.round(t) + ' degrees');
      var amb = goalC === 0 ? 75 : 95;
      q(ctrl, '#ptxt').textContent = t < amb ? 'Boiling point is below the ' + amb + '°F air: the liquid boils and absorbs heat.' : 'Boiling point is above the ' + amb + '°F air: the vapor condenses and releases heat.';
    }
    loop(ctx, function (dt) {
      var g = cv.g, w = cv.w(), h = cv.h(); g.clearRect(0, 0, w, h);
      if (part < 2) {
        var p = parts[part], d = p.air - coil, dir = Math.sign(d), sp = Math.min(Math.abs(d) / 40, 1.4);
        var lg = g.createLinearGradient(0, 0, w, 0), ca = d > 0 ? COL.warm : COL.cold, cb = d > 0 ? COL.cold : COL.hot;
        lg.addColorStop(0, part ? '#fff7ed' : '#fefce8'); lg.addColorStop(1, coil < 60 ? '#e0f2fe' : '#fee2e2');
        g.fillStyle = lg; g.fillRect(0, 0, w, h);
        g.fillStyle = '#c8794a'; for (var y = h * 0.2; y < h * 0.85; y += h * 0.08) g.fillRect(w * 0.62, y, w * 0.32, 6);
        g.font = '700 15px Inter,sans-serif'; g.fillStyle = '#0f172a';
        g.fillText((part ? 'Outdoor air ' : 'Room air ') + p.air + '°F', 14, 24); g.fillText('Coil ' + coil + '°F', w * 0.64, 24);
        P.forEach(function (o) {
          if (!REDUCE) o.x += dir * dt * 0.25 * o.v * sp; if (o.x > 1) o.x = 0; if (o.x < 0) o.x = 1;
          var c = o.x < 0.55 ? ca : cb; g.globalAlpha = dir ? 0.85 : 0.25; g.fillStyle = c;
          g.beginPath(); g.arc(o.x * w, h * 0.15 + o.y * h * 0.75, 3 + o.v * 2, 0, 7); g.fill();
        });
        g.globalAlpha = 1;
        if (dir) { g.strokeStyle = '#0f172a'; g.lineWidth = 3; var ax = w * 0.5, ay = h * 0.92; g.beginPath(); g.moveTo(ax - 40 * dir, ay); g.lineTo(ax + 40 * dir, ay); g.lineTo(ax + 28 * dir, ay - 8); g.moveTo(ax + 40 * dir, ay); g.lineTo(ax + 28 * dir, ay + 8); g.stroke(); g.fillStyle = '#0f172a'; g.fillText('heat', ax - 14, ay - 12); }
      } else {
        // vessel on the left, PT curve on the right
        var t = satT(psi), amb = goalC === 0 ? 75 : 95, boil = t < amb;
        g.fillStyle = '#f8fafc'; g.fillRect(0, 0, w, h);
        var vx = w * 0.06, vw = w * 0.34, vy = h * 0.16, vh = h * 0.7, lvl = vy + vh * (boil ? 0.55 : 0.35);
        g.strokeStyle = '#475569'; g.lineWidth = 3; g.strokeRect(vx, vy, vw, vh);
        g.fillStyle = boil ? 'rgba(87,211,255,.45)' : 'rgba(255,159,67,.45)'; g.fillRect(vx + 2, lvl, vw - 4, vy + vh - lvl - 2);
        bubbles.forEach(function (b) {
          if (boil) { if (!REDUCE) b.y -= dt * 0.4; if (b.y < 0) b.y = 1; g.strokeStyle = '#0284c7'; g.beginPath(); g.arc(vx + 8 + b.x * (vw - 16), lvl + b.y * (vy + vh - lvl - 8), b.r, 0, 7); g.stroke(); }
          else { if (!REDUCE) b.y += dt * 0.3; if (b.y > 1) b.y = 0; g.fillStyle = '#c2410c'; g.beginPath(); g.arc(vx + 8 + b.x * (vw - 16), vy + 6 + b.y * (lvl - vy - 6), b.r * 0.6, 0, 7); g.fill(); }
        });
        g.fillStyle = '#0f172a'; g.font = '700 14px Inter,sans-serif'; g.fillText(boil ? 'Boiling: absorbs heat' : 'Condensing: releases heat', vx, vy - 10);
        g.font = '12px Inter,sans-serif'; g.fillStyle = '#475569'; g.fillText('Surrounding air ' + amb + '°F', vx, vy + vh + 18);
        var cx = w * 0.5, cw = w * 0.46, cy = h * 0.12, ch = h * 0.72;
        var X = function (T) { return cx + (T / 130) * cw; }, Y = function (p) { return cy + ch - (p / 480) * ch; };
        g.strokeStyle = '#cbd5e1'; g.lineWidth = 1; g.strokeRect(cx, cy, cw, ch);
        g.strokeStyle = '#1d4ed8'; g.lineWidth = 3; g.beginPath(); PT.forEach(function (r, i) { var a = X(r[0]), b = Y(r[1]); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke();
        g.setLineDash([4, 4]); g.strokeStyle = '#d97706'; g.beginPath(); g.moveTo(X(amb), cy); g.lineTo(X(amb), cy + ch); g.stroke(); g.setLineDash([]);
        g.fillStyle = '#d97706'; g.fillText(amb + '°F air', X(amb) + 4, cy + 14);
        g.fillStyle = '#0f172a'; g.beginPath(); g.arc(X(t), Y(psi), 7, 0, 7); g.fill();
        g.fillStyle = '#475569'; g.fillText('Boiling point (°F) →', cx + cw - 128, cy + ch + 18); g.save(); g.translate(cx - 8, cy + ch); g.rotate(-Math.PI / 2); g.fillText('Pressure (psig) →', 0, 0); g.restore();
      }
    });
    ctx.say('s3a'); uiFlow();
  } });

  /* ============ 4. Walk the loop: shared 3D model, VR, 2D fallback ============ */
  function loop2D(cur) {
    var pos = [[300, 300], [90, 160], [300, 40], [510, 160]], names = ['Compressor', 'Condenser coil', 'Expansion valve', 'Evaporator coil'];
    return '<svg viewBox="0 -30 600 400" role="img" aria-label="Refrigeration loop diagram. The current stop is highlighted.">' +
      '<path d="M300 300 C140 300 90 220 90 160 C90 90 180 40 300 40 C420 40 510 90 510 160 C510 230 450 300 300 300" fill="none" stroke="#cbd5e1" stroke-width="10"/>' +
      '<path d="M300 300 C140 300 90 220 90 160 C90 90 180 40 300 40" fill="none" stroke="' + COL.hot + '" stroke-width="5"/>' +
      '<path d="M300 40 C420 40 510 90 510 160 C510 230 450 300 300 300" fill="none" stroke="' + COL.cold + '" stroke-width="5"/>' +
      pos.map(function (p, i) { var on = i === cur; return '<g class="' + (on ? 'hl' : '') + '"><circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (on ? 30 : 22) + '" fill="' + (on ? '#16a34a' : '#ffffff') + '" stroke="#1d4ed8" stroke-width="3"/><text x="' + p[0] + '" y="' + (p[1] + 6) + '" text-anchor="middle" font-weight="800" font-size="18" fill="' + (on ? '#ffffff' : '#0f172a') + '">' + (i + 1) + '</text><text x="' + p[0] + '" y="' + (p[1] + (i === 2 ? -40 : 52)) + '" text-anchor="middle" font-size="14" fill="#0f172a">' + names[i] + '</text></g>'; }).join('') +
      '<text x="20" y="30" fill="' + COL.hot + '" font-size="13" font-weight="700">High-pressure side</text><text x="460" y="30" fill="' + COL.cold + '" font-size="13" font-weight="700">Low-pressure side</text></svg>';
  }
  SLIDES.push({ id: 'loop3d', title: 'Walk the loop in 3D', full: true, render: function (ctx) {
    var ST = [
      { n: 'Compressor', c: COL.hot, s: 'Squeezes cool vapor into hot gas', p: '≈ 365 psig', t: '≈ 160°F', job: 'On the job, you’ll hear it as a steady hum from the outdoor unit.' },
      { n: 'Condenser coil', c: COL.warm, s: 'Hot gas gives up heat and turns to warm liquid', p: '≈ 365 psig', t: '≈ 110°F', job: 'Dirty fins here are one of the most common causes of weak cooling.' },
      { n: 'Expansion valve', c: COL.cold, s: 'Pressure drops and the liquid turns cold', p: '≈ 118 psig', t: '≈ 40°F', job: 'Frost near it can mean the system is low on charge or airflow.' },
      { n: 'Evaporator coil', c: COL.cool, s: 'Cold refrigerant soaks up room heat and boils to vapor', p: '≈ 118 psig', t: '≈ 40°F', job: 'A dirty filter starves this coil of air, so it can’t pick up room heat.' }
    ];
    var short = ['Compressor', 'Condenser', 'Expansion valve', 'Evaporator'];
    var el = H('<div class="walk"><div class="scene" id="scene4" tabindex="0" aria-label="3D cutaway of a home with a ductless split system: the indoor unit inside, the outdoor unit outside, joined by the refrigerant lines."></div>' +
      '<div class="head glass rise"><span class="kicker">Your turn · 3D walk-through</span><h2>Follow the refrigerant around the loop</h2></div>' +
      '<div class="tools glass" hidden><button type="button" class="tool" id="t-x" aria-pressed="false">X-ray</button><button type="button" class="tool" id="t-ride" aria-pressed="false">Ride along</button><button type="button" class="tool" id="t-home">Reset view</button><button type="button" class="tool" id="t-vr" hidden>Enter VR</button></div>' +
      '<div class="detail glass" hidden aria-live="polite"></div>' +
      '<div class="stepper glass" hidden role="group" aria-label="The four stops">' +
      short.map(function (n, i) { return '<button type="button" class="stp" data-k="' + i + '" disabled><span class="n">' + (i + 1) + '</span>' + n + '</button>'; }).join('') +
      '</div></div>');
    ctx.el.appendChild(el);
    var api = null, nextK = 0, looked = false, host = q(el, '#scene4'), det = q(el, '.detail'), stp = qa(el, '.stp'), xrayDone = false;

    function paintSteps(cur) {
      if (api && api.setNext) api.setNext(nextK < 4 ? nextK : -1);
      stp.forEach(function (b, i) {
        b.className = 'stp' + (i < nextK ? ' done' : '') + (i === nextK && nextK < 4 ? ' next' : '') + (i === cur ? ' cur' : '');
        b.disabled = i > nextK;
        b.querySelector('.n').textContent = i < nextK && i !== cur ? '✓' : (i + 1);
      });
    }
    function startStops() {
      if (looked || !ctx.is()) return; looked = true;
      q(el, '.stepper').hidden = false; q(el, '.stepper').classList.add('fade-in');
      if (api) api.upTo(0);
      paintSteps(-1);
      ctx.hint('Tap stop 1, the compressor.');
    }
    function show(k) {
      var s = ST[k];
      det.hidden = false; det.classList.remove('pop'); void det.offsetWidth; det.classList.add('pop');
      det.innerHTML = '<p class="kicker">Stop ' + (k + 1) + ' of 4</p><div class="name"><i style="background:' + s.c + '"></i><h3>' + s.n + '</h3></div>' +
        '<p class="state">' + s.s + '.</p>' +
        '<div class="stats"><div class="stat"><span>Pressure</span><b>' + s.p + '</b></div><div class="stat"><span>Temperature</span><b>' + s.t + '</b></div></div>' +
        '<div class="say"><img src="assets/guide-avatar.jpg" alt=""><p><b>Carlos</b>' + s.job + '</p></div>';
    }
    function recap() {
      paintSteps(-1);
      det.classList.remove('pop'); void det.offsetWidth; det.classList.add('pop');
      det.innerHTML = '<div class="recap"><p class="kicker">Recap</p><h3>The loop in four moves</h3><div class="flowline">' +
        '<div><i style="background:' + COL.hot + '"></i>Compressor squeezes: hot gas</div>' +
        '<div><i style="background:' + COL.warm + '"></i>Condenser releases heat: warm liquid</div>' +
        '<div><i style="background:' + COL.cold + '"></i>Valve drops pressure: cold mix</div>' +
        '<div><i style="background:' + COL.cool + '"></i>Evaporator absorbs room heat: cool vapor</div></div>' +
        '<div class="say"><img src="assets/guide-avatar.jpg" alt=""><p><b>Carlos</b>Heat goes in at the evaporator and out at the condenser. That’s the whole job.</p></div></div>';
      if (api) { q(el, '.tools').hidden = false; q(el, '.tools').classList.add('fade-in'); ctx.hint('Turn on X-ray to see inside the units.'); }
      else ctx.done('Select Next to build the loop yourself.');
    }
    function choose(k) {
      if (k > nextK || !looked) return;
      if (api) api.select(k); else host.innerHTML = '<div class="fallback2d">' + loop2D(k) + '</div>';
      show(k);
      var first = k === nextK;
      if (first) { nextK++; if (api) api.upTo(Math.min(nextK, 3)); }
      paintSteps(k);
      var p = ctx.say('s4_' + (k + 1));
      if (first && nextK === 4) { ctx.hint('Listen to Carlos.'); p.then(function () { if (ctx.is()) recap(); }); }
      else if (nextK < 4) ctx.hint('Tap stop ' + (nextK + 1) + ', the ' + ST[nextK].n.toLowerCase() + '.');
    }
    stp.forEach(function (b) { b.addEventListener('click', function () { choose(+b.dataset.k); }); });
    host.addEventListener('keydown', function (e) { if (/^Arrow/.test(e.key)) startStops(); });

    function fallback() {
      host.innerHTML = '<div class="fallback2d">' + loop2D(-1) + '</div>';
      looked = false; ctx.say('s4', null, { to: 9.0 }).then(function () { if (ctx.is()) startStops(); });
    }
    load3D().then(function (m) {
      if (!ctx.is()) return;
      if (!m.webglOK()) return fallback();
      api = m.mount(host, { mode: 'walk', glb: GLB, keyTarget: host, onPick: choose, onLook: startStops, stops: false,
        onXR: function (on) { q(el, '#t-vr').textContent = on ? 'Exit VR' : 'Enter VR'; } });
      ctx.onLeave(function () { api.dispose(); });
      api.upTo(-1); startStops();
      var tg = function (id, fn) { var b = q(el, id); b.addEventListener('click', function () { var on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); fn(on); }); };
      tg('#t-x', function (on) { api.setXray(on); if (on && !xrayDone && nextK === 4) { xrayDone = true; ctx.done('Select Next to build the loop yourself.'); } });
      tg('#t-ride', function (on) { api.setRide(on); });
      q(el, '#t-home').addEventListener('click', function () { api.home(); });
      api.xrSupported().then(function (ok) {
        if (!ok || !ctx.is()) return;
        var vr = q(el, '#t-vr'); vr.hidden = false;
        vr.addEventListener('click', function () { if (api.inVR()) { api.exitVR(); return; } api.enterVR().catch(function () { ctx.toast('VR could not start on this device. The 3D view works here.'); }); });
      });
      ctx.say('s4', {
        iu: function () { api.callout('indoor', 'Indoor unit'); },
        ou: function () { api.callout('outdoor', 'Outdoor unit'); },
        ln: function () { api.callout('lines', 'Copper lines'); }
      });
    }).catch(fallback);
  } });
  /* ============ 5. Build the loop (pipe builder with run and fail states) ============ */
  SLIDES.push({ id: 'build', title: 'Build the loop', world: true, room: 'room', render: function (ctx) {
    var ORDER = ['Compressor', 'Condenser coil', 'Expansion valve', 'Evaporator coil'];
    // what would go wrong if this part came next, by how many parts are already placed
    var WHY = [
      { _: 'Start at the compressor: it’s the pump that drives the loop.' },
      { 'Expansion valve': 'Not yet. Hot gas would reach the valve before it gives up its heat outdoors, so nothing gets cold.', 'Evaporator coil': 'Not yet. Hot gas would go straight to the indoor coil and heat the room.' },
      { 'Evaporator coil': 'Not yet. The warm liquid needs its pressure dropped first, or it can’t get cold enough to soak up room heat.' },
      {}
    ];
    var pos = [[240, 70], [410, 240], [240, 410], [70, 240]];
    var el = H('<div class="slide"><div><p class="kicker">Practice</p><h2 class="h2">Build the refrigerant loop, then run it</h2></div>' +
      '<div class="two"><div class="viz" style="padding:10px"><svg class="loop" viewBox="0 0 480 480" role="img" aria-label="Empty refrigerant loop with four slots" id="lsvg">' +
      '<circle cx="240" cy="240" r="170" fill="none" stroke="#cbd5e1" stroke-width="14"/><circle id="ring" cx="240" cy="240" r="170" fill="none" stroke="#c8794a" stroke-width="6" opacity="0"/>' +
      '<g id="flow"></g>' + pos.map(function (p, i) { return '<g data-s="' + i + '"><circle cx="' + p[0] + '" cy="' + p[1] + '" r="46" fill="#f8fafc" stroke="#cbd5e1" stroke-width="3" stroke-dasharray="6 5"/><text x="' + p[0] + '" y="' + (p[1] + 5) + '" text-anchor="middle" fill="#64748b" font-size="15">Slot ' + (i + 1) + '</text></g>'; }).join('') +
      '<text id="hiP" x="380" y="80" fill="' + COL.hot + '" font-weight="700" font-size="14" opacity="0">High pressure</text><text id="loP" x="20" y="420" fill="' + COL.cold + '" font-weight="700" font-size="14" opacity="0">Low pressure</text></svg></div>' +
      '<div class="card"><div class="tray" data-cue="next part" data-cue-label="Tap the next part">' + ['Evaporator coil', 'Compressor', 'Expansion valve', 'Condenser coil'].map(function (n) { return '<button type="button" class="part" data-n="' + n + '">' + n + '</button>'; }).join('') + '</div>' +
      '<div class="fb" id="fb5" role="status"></div><button type="button" class="btn primary" id="run" style="margin-top:12px" disabled>Run the system</button></div></div></div>');
    ctx.el.appendChild(el);
    var n = 0, running = false, svg = q(el, '#lsvg');
    function place(name) {
      var p = pos[n], g = q(svg, '[data-s="' + n + '"]');
      g.innerHTML = '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="46" fill="#ffffff" stroke="#16a34a" stroke-width="3"/><text x="' + p[0] + '" y="' + (p[1] - 2) + '" text-anchor="middle" fill="#0f172a" font-size="13" font-weight="700">' + name.split(' ')[0] + '</text>' + (name.split(' ')[1] ? '<text x="' + p[0] + '" y="' + (p[1] + 14) + '" text-anchor="middle" fill="#0f172a" font-size="13" font-weight="700">' + name.split(' ')[1] + '</text>' : '');
      n++; svg.setAttribute('aria-label', 'Refrigerant loop with ' + n + ' of 4 parts placed: ' + ORDER.slice(0, n).join(', '));
    }
    qa(el, '.part').forEach(function (b) { b.addEventListener('click', function () {
      if (b.classList.contains('placed')) return;
      var name = b.dataset.n, fb = q(el, '#fb5');
      if (name === ORDER[n]) { b.classList.add('placed'); b.disabled = true; place(name); fb.className = 'fb'; if (n === 4) { q(el, '#run').disabled = false; ctx.hint('Select Run the system.'); } else ctx.hint('Slot ' + (n + 1) + ': tap the next part the refrigerant reaches.'); }
      else {
        b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
        var why = WHY[n][name] || WHY[n]._ || 'Not that one yet. Think about where the refrigerant goes next.';
        fb.className = 'fb show no'; fb.textContent = why; ctx.say('s5w');
      }
    }); });
    var dots = []; var flowG = q(svg, '#flow');
    for (var k = 0; k < 36; k++) { var c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('r', '6'); flowG.appendChild(c); dots.push({ c: c, a: k / 36 }); c.setAttribute('opacity', '0'); }
    loop(ctx, function (dt) {
      if (!running) return;
      dots.forEach(function (d) {
        d.a = (d.a + dt * (REDUCE ? 0 : 0.08)) % 1; var ang = -Math.PI / 2 + d.a * Math.PI * 2;
        var col = d.a < 0.25 ? COL.hot : d.a < 0.5 ? COL.warm : d.a < 0.75 ? COL.cold : COL.cool;
        d.c.setAttribute('cx', 240 + 170 * Math.cos(ang)); d.c.setAttribute('cy', 240 + 170 * Math.sin(ang)); d.c.setAttribute('fill', col); d.c.setAttribute('opacity', '1');
      });
    });
    q(el, '#run').addEventListener('click', function () {
      running = true; this.disabled = true; q(svg, '#ring').setAttribute('opacity', '1'); q(svg, '#hiP').setAttribute('opacity', '1'); q(svg, '#loP').setAttribute('opacity', '1');
      var fb = q(el, '#fb5'); fb.className = 'fb show ok'; fb.innerHTML = '<strong>It runs.</strong> Compressor, condenser, expansion valve, evaporator, and back again. Red is the high-pressure side, blue the low-pressure side.';
      ctx.say('s5b').then(function () { if (ctx.is()) ctx.done(); });
    });
    ctx.say('s5a'); ctx.hint('Tap the compressor first.');
  } });

  /* ============ 6. Outdoor unit in 3D/AR, then a fault hunt ============ */
  var HS = [
    { n: 'Condenser coil', p: '-0.396m 0.43m 0.07m', nr: '-1m 0m 0.4m', xy: [70, 120] },
    { n: 'Fan and motor', p: '-0.12m 0.45m 0.17m', nr: '0m 0m 1m', xy: [180, 110] },
    { n: 'Compressor', p: '0.27m 0.24m 0.06m', nr: '0m 0m 1m', xy: [330, 210] },
    { n: 'Expansion valve', p: '0.205m 0.27m 0.095m', nr: '0m 0m 1m', xy: [290, 170] },
    { n: 'Service valves', p: '0.46m 0.13m 0.06m', nr: '0.4m 0m 1m', xy: [420, 250] },
    { n: 'Electrical box', p: '0.28m 0.53m 0.13m', nr: '0m 0m 1m', xy: [360, 80] }
  ];
  var FAULTS = [
    { t: 'The customer says the unit hums but blows no air outside. Where do you look first?', a: 1, f: 'The fan and motor. No airflow across the coil means no heat leaves.' },
    { t: 'You notice an oily stain on the ground under the line connections. Where is the likely source?', a: 4, f: 'The service valves and line connections. Oil there can mean a refrigerant leak, so report it to a certified tech.' },
    { t: 'Cooling is weak and the fins are packed with cottonwood fluff. Which part is affected?', a: 0, f: 'The condenser coil. Blocked fins can’t pass air, so the refrigerant can’t shed its heat.' }
  ];
  function posterSVG() {
    return '<svg class="poster" viewBox="0 0 480 320" role="img" aria-label="Drawing of an outdoor unit with its service panel removed">' +
      '<rect x="40" y="40" width="400" height="240" rx="14" fill="#e9ecef"/><rect x="40" y="40" width="22" height="240" fill="#9aa7b4"/>' +
      Array.from({ length: 16 }, function (_, i) { return '<rect x="64" y="' + (52 + i * 14) + '" width="10" height="8" fill="#b9c4cf"/>'; }).join('') +
      '<circle cx="180" cy="160" r="90" fill="#2b3a48"/><path d="M180 80v160M100 160h160" stroke="#9aa7b4" stroke-width="12" stroke-linecap="round"/><circle cx="180" cy="160" r="14" fill="#5f6b78"/>' +
      '<rect x="290" y="50" width="140" height="220" fill="#cfd6dd"/><rect x="330" y="60" width="70" height="50" rx="4" fill="#5f6b78"/><path d="M362 70l-10 18h12l-8 16" stroke="#d97706" stroke-width="3" fill="none"/>' +
      '<ellipse cx="330" cy="215" rx="34" ry="44" fill="#4b5966"/><rect x="282" y="160" width="20" height="26" rx="4" fill="#7d8d9c"/>' +
      '<circle cx="415" cy="240" r="9" fill="#c8794a"/><circle cx="415" cy="262" r="9" fill="#c8794a"/></svg>';
  }
  SLIDES.push({ id: 'outdoor', title: 'Outdoor unit up close', world: true, room: 'outside', render: function (ctx) {
    var el = H('<div class="slide"><div class="two"><div class="viz mv" id="mvbox"></div>' +
      '<div class="card"><p class="kicker" id="k6">Explore</p><h3 id="h6" style="margin:4px 0 8px">Outdoor unit, panel off</h3><p id="p6" class="lead" style="font-size:16px">Six parts do the work out here.</p>' +
      '<div class="opts" id="hslist" style="margin-top:12px">' + HS.map(function (h, i) { return '<button type="button" class="opt" data-h="' + i + '"' + (i ? ' disabled' : '') + '><span class="l">' + (i + 1) + '</span><span>' + h.n + '</span></button>'; }).join('') + '</div>' +
      '<div class="fb" id="fb6" role="status"></div></div></div></div>');
    ctx.el.appendChild(el);
    var box = q(el, '#mvbox'), posterOn = false, next = 0, mode = 'explore', fault = FAULTS[Math.floor(Math.random() * FAULTS.length)], solved = false;
    var mvHTML = '<model-viewer id="mv" src="' + GLB + '" alt="3D model of a ductless air-conditioner outdoor unit with its service panel removed, showing the fan, condenser coil, compressor, expansion valve, service valves and electrical box." camera-controls touch-action="pan-y" ar ar-modes="webxr scene-viewer quick-look" ar-scale="fixed" shadow-intensity="0.9" exposure="1.05" environment-image="neutral" camera-orbit="-22deg 74deg 1.6m">' +
      HS.map(function (h, i) { return '<button type="button" class="hs' + (i ? ' locked' : '') + '" slot="hotspot-' + (i + 1) + '" data-h="' + i + '" data-position="' + h.p + '" data-normal="' + h.nr + '"><i>' + (i + 1) + '</i>' + h.n + '</button>'; }).join('') +
      '<button slot="ar-button" class="btn primary ar-btn">View in your space</button></model-viewer>';
    var intro = 0; // 0 not started, 1 Carlos is speaking, 2 done
    function playIntro() { intro = 1; ctx.say(posterOn ? 's6n' : 's6').then(function () { intro = 2; }); }
    function usePoster(why) {
      posterOn = true; if (intro === 1 && ctx.is()) playIntro();
      box.innerHTML = posterSVG() + HS.map(function (h, i) { return '<button type="button" class="hs' + (i ? ' locked' : '') + '" data-h="' + i + '" style="position:absolute;left:' + (h.xy[0] / 480 * 100) + '%;top:' + (h.xy[1] / 320 * 100) + '%;transform:translate(-50%,-50%)"><i>' + (i + 1) + '</i>' + h.n + '</button>'; }).join('');
      wireHotspots(); if (why) q(el, '#p6').textContent = why;
    }
    function wireHotspots() { qa(box, '.hs').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); pick(+b.dataset.h); }); }); }
    function mark() { qa(el, '[data-h]').forEach(function (b) { var i = +b.dataset.h; b.classList.toggle('done', i < next); if (b.classList.contains('hs')) b.classList.toggle('locked', mode === 'explore' && i > next); else b.disabled = mode === 'explore' ? i > next : solved; }); }
    function pick(i) {
      if (mode === 'explore') {
        if (i > next) { ctx.toast('Open label ' + (next + 1) + ', the ' + HS[next].n.toLowerCase() + ', first.'); return; }
        q(el, '#h6').textContent = (i + 1) + '. ' + HS[i].n; q(el, '#p6').textContent = text('s6_' + (i + 1));
        ctx.say('s6_' + (i + 1));
        if (i === next) next++;
        mark();
        if (next === HS.length) setTimeout(startHunt, 600); else ctx.hint('Open label ' + (next + 1) + ', the ' + HS[next].n.toLowerCase() + '.');
      } else if (!solved) {
        var fb = q(el, '#fb6');
        qa(el, '[data-h="' + i + '"]').forEach(function (b) { b.classList.add(i === fault.a ? 'right' : 'wrong'); });
        if (i === fault.a) { solved = true; fb.className = 'fb show ok'; fb.innerHTML = '<strong>Found it.</strong> ' + fault.f; qa(box, '.hs').forEach(function (b) { b.classList.toggle('fault', +b.dataset.h === fault.a); }); mark(); ctx.done(); }
        else { fb.className = 'fb show no'; fb.innerHTML = '<strong>Look again.</strong> The ' + HS[i].n.toLowerCase() + ' isn’t the best match for that symptom.'; }
      }
    }
    function startHunt() {
      if (!ctx.is()) return;
      mode = 'hunt'; q(el, '#k6').textContent = 'Fault hunt'; q(el, '#h6').textContent = 'Find the part'; q(el, '#p6').textContent = fault.t;
      qa(el, '[data-h]').forEach(function (b) { b.disabled = false; b.classList.remove('locked'); });
      var hl = q(el, '#hslist'); hl.dataset.cue = 'which part'; hl.dataset.cueLabel = 'Tap a part'; hl.dataset.cuePos = 'below'; ctx.hint('Which part is it? Select it on the unit or in the list.');
    }
    qa(el, '#hslist .opt').forEach(function (b) { b.addEventListener('click', function () { pick(+b.dataset.h); }); });
    // model-viewer, with a drawn poster if it can't load
    box.innerHTML = '<div style="display:grid;place-items:center;height:100%" class="note">Loading the 3D unit…</div>';
    var timer = setTimeout(function () { if (ctx.is() && !customElements.get('model-viewer')) usePoster('The 3D unit didn’t load here, so you’re seeing a drawing. The labels work the same way.'); }, 9000);
    ctx.onLeave(function () { clearTimeout(timer); });
    var cv = document.createElement('canvas'), hasGL = false; try { hasGL = !!(cv.getContext('webgl2') || cv.getContext('webgl')); } catch (e) {}
    if (!hasGL) { clearTimeout(timer); usePoster('This device can’t show the 3D unit, so you’re seeing a drawing. The labels work the same way.'); }
    else import(url('vendor/model-viewer.min.js')).then(function () { return customElements.whenDefined('model-viewer'); }).then(function () {
      if (!ctx.is() || posterOn) return; clearTimeout(timer);
      box.innerHTML = mvHTML; var mv = q(box, '#mv'); wireHotspots(); mark();
      mv.addEventListener('error', function () { usePoster('The 3D unit didn’t load here, so you’re seeing a drawing. The labels work the same way.'); });
      setTimeout(function () { if (ctx.is() && mv.canActivateAR === false) { var b = q(mv, '.ar-btn'); if (b) b.hidden = true; } }, 1500);
    }).catch(function () { usePoster(); });
    playIntro(); ctx.hint('Open label 1, the condenser coil.');
    mark();
  } });

  /* ============ 7. Hazard scene and PPE kit-up ============ */
  SLIDES.push({ id: 'safety', title: 'Safety first', world: true, room: 'outside', render: function (ctx) {
    var HZ = [{ n: 'Pressure', xy: [470, 250] }, { n: 'Electricity', xy: [520, 150] }, { n: 'Refrigerant', xy: [250, 255] }, { n: 'Protection', xy: [120, 150] }];
    var KIT = [['Safety glasses', 1, 'Shields your eyes from refrigerant spray.'], ['Work gloves', 1, 'Protects against frostbite and hot lines.'], ['Open-toe sandals', 0, 'Leaves your feet exposed. Wear closed, sturdy shoes.'], ['Loose jewellery', 0, 'Can snag on a fan or conduct electricity. Take it off.']];
    var el = H('<div class="slide"><div><p class="kicker">Hazard hunt</p><h2 class="h2">Stay safe around the outdoor unit</h2></div><div class="two">' +
      '<div class="viz"><svg class="scene7" viewBox="0 0 640 400" id="s7">' +
      '<rect width="640" height="400" fill="#e0f2fe"/><rect y="320" width="640" height="80" fill="#cbd5e1"/><rect x="0" y="40" width="40" height="280" fill="#c9d1da"/>' +
      '<rect x="380" y="210" width="210" height="110" rx="8" fill="#e9ecef"/><circle cx="440" cy="265" r="38" fill="#2b3a48"/><rect x="500" y="125" width="60" height="50" rx="4" fill="#5f6b78"/><path d="M528 133l-9 16h11l-7 15" stroke="#d97706" stroke-width="3" fill="none"/>' +
      '<path d="M380 300 H40" stroke="#c8794a" stroke-width="7"/><circle cx="470" cy="300" r="9" fill="#c8794a"/>' +
      '<rect x="225" y="225" width="50" height="95" rx="16" fill="#7aa7c7"/><text x="250" y="280" text-anchor="middle" font-size="13" font-weight="800" fill="#f8fafc">R-410A</text>' +
      '<g id="tech"><circle cx="120" cy="120" r="24" fill="#d8b49a"/><rect x="92" y="148" width="56" height="100" rx="14" fill="#2c6e9e"/><rect x="96" y="248" width="20" height="72" fill="#334"/><rect x="124" y="248" width="20" height="72" fill="#334"/>' +
      '<rect id="ppe-g" x="104" y="112" width="34" height="10" rx="4" fill="#1d4ed8" opacity="0"/><circle id="ppe-h1" cx="88" cy="232" r="11" fill="#16a34a" opacity="0"/><circle id="ppe-h2" cx="152" cy="232" r="11" fill="#16a34a" opacity="0"/></g>' +
      HZ.map(function (h, i) { return '<g class="hz" data-cue="warning marker" data-cue-label="Tap a marker" data-z="' + i + '" aria-label="Hazard: ' + h.n + '"><circle class="ring" cx="' + h.xy[0] + '" cy="' + h.xy[1] + '" r="30"/><text x="' + h.xy[0] + '" y="' + (h.xy[1] + 6) + '" text-anchor="middle" font-weight="800" font-size="18" fill="#92400e">!</text></g>'; }).join('') +
      '</svg></div><div class="card"><h3 id="h7">Four hazards</h3><p id="p7" class="lead" style="font-size:16px;margin-top:6px">Each warning marker hides one.</p><p class="note" id="c7" style="margin-top:8px">0 of 4 found</p>' +
      '<div id="kitbox" hidden style="margin-top:14px"><div class="kit" data-cue="wear" data-cue-label="Tap what you’d wear" style="margin-top:8px">' + KIT.map(function (k, i) { return '<button type="button" data-k="' + i + '" aria-pressed="false">' + k[0] + '</button>'; }).join('') + '</div><div class="fb" id="fb7" role="status"></div></div></div></div></div>');
    ctx.el.appendChild(el);
    var seen = {}, cnt = 0, kit = {};
    qa(el, '.hz').forEach(function (g) {
      svgButton(g, function () {
        var i = +g.dataset.z; g.classList.add('done');
        if (!q(el, '#kitbox').hidden) return;
        q(el, '#h7').textContent = HZ[i].n; q(el, '#p7').textContent = text('s7_' + (i + 1));
        if (!seen[i]) { seen[i] = 1; cnt++; q(el, '#c7').textContent = cnt + ' of 4 found'; }
        var last = cnt === 4;
        ctx.say('s7_' + (i + 1)).then(function () { if (!last || !ctx.is() || !q(el, '#kitbox').hidden) return; q(el, '#h7').textContent = 'Kit up'; q(el, '#p7').hidden = true; q(el, '#c7').hidden = true; q(el, '#kitbox').hidden = false; ctx.hint('Choose the two items you’d wear.'); });
        if (!last) ctx.hint('Find the other warning markers.');
      });
    });
    qa(el, '.kit button').forEach(function (b) { b.addEventListener('click', function () {
      var k = KIT[+b.dataset.k], fb = q(el, '#fb7');
      if (!k[1]) { b.classList.add('no'); fb.className = 'fb show no'; fb.textContent = k[2]; return; }
      kit[b.dataset.k] = 1; b.classList.add('on'); b.setAttribute('aria-pressed', 'true');
      if (b.dataset.k === '0') q(el, '#ppe-g').setAttribute('opacity', '1'); else { q(el, '#ppe-h1').setAttribute('opacity', '1'); q(el, '#ppe-h2').setAttribute('opacity', '1'); }
      fb.className = 'fb show ok'; fb.textContent = k[2];
      if (!(kit[0] && kit[1])) ctx.hint('Choose one more item you’d wear.');
      if (kit[0] && kit[1]) { fb.innerHTML = '<strong>Kitted up.</strong> Glasses and gloves on. Your trainer confirms the full procedure in Month 4.'; ctx.done(); }
    }); });
    ctx.say('s7'); ctx.hint('Select a warning marker in the scene.');
  } });

  /* ============ 8. Branching service call ============ */
  SLIDES.push({ id: 'call', title: 'Your first service call', world: true, room: 'room', render: function (ctx) {
    var D = [
      { q: 'What’s the most likely cause?', o: [['A clogged indoor filter is choking the airflow.', 0, 'A dirty filter cuts indoor airflow, but the indoor fan is blowing fine. The clue is outside.'], ['The outdoor fan has stopped, so heat can’t leave.', 1, 'The compressor runs, but no air crosses the condenser. Heat can’t leave, so the air inside stays warm.'], ['The thermostat was switched to Heat by mistake.', 0, 'Clue 1 says it’s set to Cool, 72°F.'], ['The system has been overcharged with refrigerant.', 0, 'Nothing points to that, and you can’t judge charge by touch. Look at the fan.']], y: 's8_1y', n: 's8_1n' },
      { q: 'What’s your next step?', o: [['Spin the fan blades by hand to get them moving.', 0, 'Unsafe. Never reach into a unit that has power.'], ['Add refrigerant to bring the pressures back down.', 0, 'Refrigerant isn’t the problem, and only certified techs may handle it.'], ['Report it so a qualified tech isolates power first.', 1, 'A qualified tech isolates the power, then checks the fan motor and its capacitor.'], ['Set the thermostat lower so it runs a bit harder.', 0, 'It’s already running. A lower setpoint won’t move air across the condenser.']], y: 's8_2y', n: 's8_2n' }];
    var CL = [
      ['Thermostat', 'Set to Cool, 72°F. The room is 81°F. The indoor fan is blowing.', '<svg viewBox="0 0 200 96"><rect x="60" y="8" width="80" height="80" rx="16" fill="#e9ecef"/><text x="100" y="52" text-anchor="middle" font-size="26" font-weight="800" fill="#0f172a">81°</text><text x="100" y="72" text-anchor="middle" font-size="11" fill="#2c6e9e">COOL · SET 72</text></svg>'],
      ['Indoor unit', 'Air from the vents feels warm, about the same as the room.', '<svg viewBox="0 0 200 96"><rect x="30" y="14" width="140" height="34" rx="10" fill="#f4f6f8"/><path d="M60 58q8 10 0 20M100 58q8 10 0 20M140 58q8 10 0 20" stroke="#f59e0b" stroke-width="4" fill="none"/></svg>'],
      ['Outdoor unit', 'The compressor is humming, but the outdoor fan isn’t spinning. The cabinet top feels very hot.', '<svg viewBox="0 0 200 96"><g class="hum"><rect x="40" y="10" width="120" height="80" rx="8" fill="#e9ecef"/><circle cx="90" cy="50" r="30" fill="#2b3a48"/><path d="M90 24v52M64 50h52" stroke="#9aa7b4" stroke-width="6" stroke-linecap="round"/></g><path d="M150 8q5-6 0-12M165 8q5-6 0-12" stroke="#e5484d" stroke-width="3" fill="none" transform="translate(0,14)"/></svg>']];
    var el = H('<div class="slide"><div><p class="kicker">Service call simulation</p><h2 class="h2">“It’s running, but it’s blowing warm air.”</h2>' +
      '<div class="timeline" style="margin-top:10px"><span data-t="0" class="on">Arrive</span><span data-t="1">Gather clues</span><span data-t="2">Diagnose</span><span data-t="3">Act</span><span data-t="4">Report</span></div></div>' +
      '<div class="clues">' + CL.map(function (c, i) { return '<button type="button" class="clue" data-cue="clue" data-cue-label="Tap a clue" data-cue-pos="below" data-c="' + i + '" aria-expanded="false"><b>Clue ' + (i + 1) + ': ' + c[0] + '</b><span aria-hidden="true">' + c[2] + '</span><span class="body">' + c[1] + '</span></button>'; }).join('') + '</div>' +
      '<div class="card" id="dec" hidden><h3 id="dq"></h3><div class="opts" data-cue="choose one answer" data-cue-label="Tap an answer" role="group" aria-labelledby="dq" style="margin-top:10px"></div><div class="fb" id="fb8" role="status"></div></div>' +
      '<div class="card" id="rep" hidden><h3>Call report</h3><p style="margin-top:6px">Symptom: warm air, compressor running. Finding: outdoor fan not turning, so the condenser can’t reject heat. Action: reported; a qualified tech isolates power, then tests the fan motor and capacitor.</p></div></div>');
    ctx.el.appendChild(el);
    var opened = 0, di = 0, tl = function (n) { qa(el, '.timeline span').forEach(function (s, i) { s.classList.toggle('on', i === n); }); };
    qa(el, '.clue').forEach(function (b) { b.addEventListener('click', function () {
      if (b.classList.contains('open')) return; b.classList.add('open'); b.setAttribute('aria-expanded', 'true'); opened++; tl(1);
      if (opened === 3) { tl(2); showD(); } else ctx.hint('Open the other clues.');
    }); });
    function showD() {
      var d = D[di], box = q(el, '#dec'), opts = q(box, '.opts'), fb = q(el, '#fb8');
      box.hidden = false; q(el, '.clues').classList.add('compact'); q(box, '#dq').textContent = d.q; fb.className = 'fb';
      opts.innerHTML = d.o.map(function (o, i) { return '<button type="button" class="opt" data-i="' + i + '"><span class="l">' + 'ABCD'[i] + '</span><span>' + o[0] + '</span></button>'; }).join('');
      qa(opts, '.opt').forEach(function (b) { b.addEventListener('click', function () {
        var o = d.o[+b.dataset.i]; qa(opts, '.opt').forEach(function (x) { x.classList.remove('wrong'); });
        if (o[1]) {
          b.classList.add('right'); qa(opts, '.opt').forEach(function (x) { x.disabled = true; }); fb.className = 'fb ok show'; fb.innerHTML = '<strong>Correct.</strong> ' + o[2];
          var last = di !== 0;
          ctx.say(d.y).then(function () { if (last && ctx.is()) ctx.done(); });
          if (di === 0) { di = 1; setTimeout(function () { if (ctx.is()) { tl(3); showD(); } }, 2200); }
          else { tl(4); setTimeout(function () { if (ctx.is()) { q(el, '#dec').hidden = true; q(el, '#rep').hidden = false; } }, 2200); }
        } else { b.classList.add('wrong'); fb.className = 'fb no show'; fb.innerHTML = '<strong>What would happen:</strong> ' + o[2]; ctx.say(d.n); }
      }); });
      ctx.hint(d.q + ' Choose one answer.');
      setTimeout(function () { var f = q(opts, '.opt'); f && f.focus(); }, 60);
    }
    ctx.say('s8'); ctx.hint('Open all three clues.');
  } });

  /* ============ 9. Knowledge check ============ */
  var QZ = [
    { q: 'Heat always flows…', o: ['from a warmer object to a cooler one.', 'from a cooler object to a warmer one.', 'only while a fan is pushing the air.', 'from low pressure toward high pressure.'], a: 0, f: 'Heat moves from warmer to cooler. That’s why the indoor coil must be colder than the room.' },
    { q: 'Which order does the refrigerant follow?', fig: 'loop', o: ['Compressor, evaporator, valve, condenser', 'Compressor, condenser, valve, evaporator', 'Condenser, compressor, evaporator, valve', 'Evaporator, condenser, compressor, valve'], a: 1, f: 'Compressor, condenser, expansion valve, evaporator, and back to the compressor.' },
    { q: 'What leaves the compressor?', o: ['A low-pressure, cold liquid', 'A high-pressure, cold liquid', 'A high-pressure, hot gas', 'A low-pressure, cool vapor'], a: 2, f: 'The compressor squeezes cool, low-pressure vapor into a hot, high-pressure gas.' },
    { q: 'What is the main job of the outdoor fan?', fig: 'fan', o: ['Blow cold air into the home', 'Push refrigerant through the lines', 'Cool the compressor’s oil supply', 'Move outdoor air across the coil'], a: 3, f: 'The outdoor fan moves air across the condenser coil so the refrigerant can reject its heat.' },
    { q: 'You see oily residue at a service valve, and you aren’t certified yet. What do you do?', o: ['Report it so a certified tech checks for a leak', 'Tighten the valve while the system is running', 'Top up the refrigerant from a spare cylinder', 'Ignore it, since oil at a valve is normal'], a: 0, f: 'Oily residue can mean a refrigerant leak. Report it; only certified techs handle refrigerant.' },
    { q: 'An outdoor coil is clogged with dirt and leaves. What symptom do you expect?', fig: 'coil', o: ['Colder air than normal inside the home', 'Weak cooling, because heat can’t leave the coil', 'The indoor fan stops turning completely', 'The thermostat switches itself over to Heat'], a: 1, f: 'A blocked condenser can’t reject heat well, so the system cools poorly.' }
  ];
  var FIG = {
    loop: '<svg class="qfig" viewBox="0 0 300 120" aria-hidden="true"><ellipse cx="150" cy="60" rx="120" ry="46" fill="none" stroke="#cbd5e1" stroke-width="8"/>' + [[150, 14], [270, 60], [150, 106], [30, 60]].map(function (p, i) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="14" fill="#ffffff" stroke="#1d4ed8" stroke-width="2"/><text x="' + p[0] + '" y="' + (p[1] + 5) + '" text-anchor="middle" fill="#0f172a" font-weight="800" font-size="13">?</text>'; }).join('') + '</svg>',
    fan: '<svg class="qfig" viewBox="0 0 300 120" aria-hidden="true"><rect x="80" y="10" width="140" height="100" rx="10" fill="#e9ecef"/><circle cx="135" cy="60" r="38" fill="#2b3a48"/><g class="spin" style="transform-origin:135px 60px"><path d="M135 26v68M101 60h68" stroke="#9aa7b4" stroke-width="7" stroke-linecap="round"/></g><path d="M40 40h30M40 60h30M40 80h30M230 40h30M230 60h30M230 80h30" stroke="#f59e0b" stroke-width="4"/></svg>',
    coil: '<svg class="qfig" viewBox="0 0 300 120" aria-hidden="true"><rect x="70" y="10" width="160" height="100" rx="8" fill="#e9ecef"/>' + Array.from({ length: 12 }, function (_, i) { return '<rect x="80" y="' + (16 + i * 8) + '" width="140" height="3" fill="#b9c4cf"/>'; }).join('') + '<ellipse cx="120" cy="50" rx="18" ry="9" fill="#8a6b3c"/><ellipse cx="180" cy="80" rx="22" ry="10" fill="#6d5a2e"/><ellipse cx="150" cy="30" rx="14" ry="7" fill="#9b7a42"/></svg>'
  };
  SLIDES.push({ id: 'quiz', title: 'Knowledge check', world: true, room: 'room', render: function (ctx) {
    var el = H('<div class="slide"><div class="qbox card" id="qb"></div></div>'); ctx.el.appendChild(el);
    var box = q(el, '#qb'), idx = 0, right = 0, sel = -1;
    function intro() {
      box.innerHTML = '<p class="kicker">6 questions · pass mark 80%</p><h2 class="h2" style="margin:6px 0 10px">Check what you’ve learned</h2><p class="lead">You can retake it as many times as you need.</p><button type="button" class="btn primary" id="go" data-cue-pos="side" style="margin-top:14px">Start</button>';
      q(box, '#go').addEventListener('click', function () { idx = 0; right = 0; show(); });
      ctx.hint('Select Start.');
    }
    function show() {
      var it = QZ[idx]; sel = -1;
      box.innerHTML = '<div class="qdots" aria-hidden="true">' + QZ.map(function (_, i) { return '<i class="' + (i <= idx ? 'on' : '') + '"></i>'; }).join('') + '</div><p class="kicker" style="margin-top:8px">Question ' + (idx + 1) + ' of ' + QZ.length + '</p><h3 id="qq" style="font-size:22px;margin:6px 0 4px">' + it.q + '</h3>' + (it.fig ? FIG[it.fig] : '') +
        '<div class="opts' + (it.fig ? ' two-col' : '') + '" data-cue="choose an answer" data-cue-label="Tap an answer" data-cue-pos="side" role="radiogroup" aria-labelledby="qq" style="margin-top:10px">' + it.o.map(function (o, i) { return '<button type="button" class="opt" role="radio" aria-checked="false" data-i="' + i + '"><span class="l">' + 'ABCD'[i] + '</span><span>' + o + '</span></button>'; }).join('') + '</div>' +
        '<div class="qfoot"><button type="button" class="btn primary" id="sub" data-cue-pos="side" disabled>Check answer</button><div class="fb" id="fb9" role="status"></div></div>';
      var opts = qa(box, '.opt'), sub = q(box, '#sub');
      opts.forEach(function (b) { b.addEventListener('click', function () { if (sub.dataset.st) return; sel = +b.dataset.i; opts.forEach(function (x) { x.setAttribute('aria-checked', x === b); }); sub.disabled = false; ctx.hint('Select Check answer.'); }); });
      sub.addEventListener('click', function () {
        if (!sub.dataset.st) {
          sub.dataset.st = '1'; var ok = sel === it.a, fb = q(box, '#fb9'); if (ok) right++;
          opts.forEach(function (x, i) { x.disabled = true; if (i === it.a) x.classList.add('right'); else if (i === sel) x.classList.add('wrong'); });
          fb.className = 'fb show ' + (ok ? 'ok' : 'no'); fb.innerHTML = '<strong>' + (ok ? 'Correct.' : 'Not quite.') + '</strong> ' + it.f;
          sub.textContent = idx < QZ.length - 1 ? 'Continue' : 'See my score'; sub.focus(); ctx.hint('Select ' + sub.textContent + '.');
        } else { idx++; if (idx < QZ.length) show(); else end(); }
      });
      opts[0].focus(); ctx.hint('Choose an answer.');
    }
    function end() {
      var pct = Math.round(right / QZ.length * 100), pass = pct >= 80;
      ctx.store.quiz = { pct: pct, pass: pass }; ctx.save();
      try { SCORM.score(pct, pass); } catch (e) {}
      box.innerHTML = '<p class="kicker">Your score</p><p class="score">' + pct + '%</p><p class="lead">' + right + ' of ' + QZ.length + ' correct. ' + (pass ? (window.SCORM && SCORM.available ? 'You passed, and your score has been saved.' : 'You passed.') : 'You need 80% to pass. Review the feedback and try again.') + '</p><button type="button" class="btn ' + (pass ? 'ghost' : 'primary') + '" id="re" data-cue-pos="side" style="margin-top:12px">Retake</button>';
      q(box, '#re').addEventListener('click', function () { idx = 0; right = 0; show(); });
      ctx.say(pass ? 's9p' : 's9f').then(function () { if (!ctx.is()) return; if (pass) ctx.done(); else ctx.hint('Select Retake.'); });
    }
    if (ctx.store.quiz && ctx.store.quiz.pass) { right = Math.round(ctx.store.quiz.pct / 100 * QZ.length); end(); }
    else { intro(); ctx.say('s9'); }
  } });

  /* ============ 10. Wrap-up: label warm-up, recap, badge ============ */
  SLIDES.push({ id: 'wrap', title: 'You followed the heat', world: true, room: 'room', heat: true, render: function (ctx) {
    var L = ['Compressor', 'Condenser coil', 'Expansion valve', 'Evaporator coil'];
    var pos = [[400, 230], [240, 60], [80, 230], [240, 380]];
    var el = H('<div class="slide"><div><p class="kicker">Module 1 complete</p><h2 class="h2">You followed the heat</h2></div><div class="two">' +
      '<div class="viz" style="padding:10px"><svg viewBox="0 0 480 440" role="img" aria-label="Refrigeration cycle diagram with four label slots" id="cyc" data-cue="slot" data-cue-label="Tap its slot">' +
      '<path d="M400 230 C400 120 330 60 240 60" stroke="' + COL.hot + '" stroke-width="8" fill="none"/><path d="M240 60 C150 60 80 120 80 230" stroke="' + COL.warm + '" stroke-width="8" fill="none"/>' +
      '<path d="M80 230 C80 330 150 380 240 380" stroke="' + COL.cold + '" stroke-width="8" fill="none"/><path d="M240 380 C330 380 400 330 400 230" stroke="' + COL.cool + '" stroke-width="8" fill="none"/>' +
      '<text x="240" y="205" text-anchor="middle" fill="' + COL.hot + '" font-weight="700" font-size="14">High-pressure side (top)</text><text x="240" y="255" text-anchor="middle" fill="' + COL.cold + '" font-weight="700" font-size="14">Low-pressure side (bottom)</text>' +
      pos.map(function (p, i) { return '<g class="slot" data-s="' + i + '" aria-label="Empty label slot ' + (i + 1) + '"><rect x="' + (p[0] - 72) + '" y="' + (p[1] - 18) + '" width="144" height="36" rx="18"/><text x="' + p[0] + '" y="' + (p[1] + 5) + '" text-anchor="middle" fill="#64748b" font-size="15">Slot ' + (i + 1) + '</text></g>'; }).join('') +
      '</svg></div><div class="card"><div id="warm"><h3>Label the cycle</h3><p class="note" style="margin:4px 0 10px">The red side leaves the compressor.</p><div class="labels" data-cue="label" data-cue-label="Tap a label" data-cue-pos="below">' + L.map(function (l, i) { return '<button type="button" data-l="' + i + '" aria-pressed="false">' + l + '</button>'; }).join('') + '</div><div class="fb" id="fb10" role="status"></div></div>' +
      '<div id="after" class="after" hidden><div style="display:flex;gap:14px;align-items:center"><svg class="badge" viewBox="0 0 140 140" aria-hidden="true"><circle cx="70" cy="70" r="62" fill="#f8fafc" stroke="#1d4ed8" stroke-width="6"/><path d="M70 30a40 40 0 1 1-1 0" stroke="' + COL.hot + '" stroke-width="8" fill="none" stroke-dasharray="125 300"/><path d="M70 110a40 40 0 0 1 0-80" stroke="' + COL.cold + '" stroke-width="8" fill="none"/><text x="70" y="78" text-anchor="middle" font-size="20" font-weight="800" fill="#0f172a">M1</text></svg><div><b>Refrigeration Cycle badge</b><p class="note">Earned for completing Module 1.</p></div></div>' +
      '<div><h3>Assignment: Refrigeration Cycle Diagram</h3><p class="note">Draw and label the loop yourself. Your trainer scores it on five criteria:</p><ol class="rubric"><li>All four components, correctly placed</li><li>Direction of flow</li><li>High- and low-pressure sides marked</li><li>Refrigerant state at each point</li><li>Neat, readable labels</li></ol></div>' +
      '<p class="note"><b>Coming up in Month 4:</b> prove these skills on real equipment with your trainer.</p></div></div></div></div>');
    ctx.el.appendChild(el);
    var pick = -1, placed = 0;
    qa(el, '.labels button').forEach(function (b) { b.addEventListener('click', function () { if (b.classList.contains('used')) return; pick = +b.dataset.l; qa(el, '.labels button').forEach(function (x) { x.classList.toggle('sel', x === b); x.setAttribute('aria-pressed', x === b); }); ctx.hint('Now select the slot for ' + L[pick].toLowerCase() + '.'); }); });
    qa(el, '.slot').forEach(function (g) { svgButton(g, function () {
      var s = +g.dataset.s, fb = q(el, '#fb10'); if (g.classList.contains('ok')) return;
      if (pick < 0) { ctx.toast('Pick a label first.'); return; }
      if (pick !== s) { fb.className = 'fb show no'; fb.textContent = 'Not there. Follow the colours: red leaves the compressor, blue returns to it.'; return; }
      g.classList.add('ok'); q(g, 'text').textContent = L[s]; q(g, 'text').setAttribute('fill', '#0f172a'); g.setAttribute('aria-label', L[s]);
      var b = q(el, '[data-l="' + s + '"]'); b.classList.add('used'); b.classList.remove('sel'); b.disabled = true; pick = -1; placed++; fb.className = 'fb'; if (placed < 4) ctx.hint('Pick the next label.');
      if (placed === 4) { q(el, '#warm').hidden = true; q(el, '#after').hidden = false; fb.className = 'fb show ok'; fb.textContent = 'All four in place.'; ctx.hint('Listen to Carlos.'); ctx.say('s10').then(function () { if (ctx.is()) ctx.done('Select Finish to complete the module.'); }); }
    }); });
    ctx.hint('Listen to Carlos.');
    ctx.say('s10w').then(function () { if (ctx.is() && placed < 4) ctx.hint('Pick a label.'); });
  } });

  SLIDES.forEach(function (s) {
    var r = s.render;
    if (s.room) s.render = function (ctx) {
      // the same 3D room stays behind the screen; the activity floats in glass panels in front of it
      ctx.el.classList.add('inroom');
      var held = false;
      ctx.el.addEventListener('pointerdown', function () { held = true; });
      window.addEventListener('pointerup', function () { held = false; });
      if (!REDUCE) ctx.el.addEventListener('pointermove', function (e) {
        if (held) return; // never move a panel while something is being dragged
        var r = ctx.el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        ctx.el.style.setProperty('--py', (x * 4).toFixed(2) + 'deg'); ctx.el.style.setProperty('--px', (-y * 3).toFixed(2) + 'deg');
      });
      getWorld().then(function (api) { if (!ctx.is()) return; api.wake(); api.setView(s.room, 2400); api.setHeat(!!s.heat); }).catch(function () { ctx.el.classList.remove('inroom'); });
      return r(ctx);
    };
    else if (!s.world) s.render = function (ctx) { dropWorld(); return r(ctx); };
  });
  window.SLIDES = SLIDES;
})();
