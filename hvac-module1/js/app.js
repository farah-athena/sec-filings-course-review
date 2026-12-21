/* HVAC Module 1, high-end build: player shell.
   Narration with captions, Next gating, menu, progress saved to localStorage and the SCORM bookmark. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var KEY = 'hvac-m1-highend-v1';
  var audio = new Audio();
  audio.preload = 'auto';

  var st = { i: 0, max: 0, done: {}, quiz: null };
  var cur = null;          // current slide context
  var clip = null;         // current clip object
  var marks = [];          // pending narration marks
  var ccOn = true, muted = false, unlocked = false;
  var REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function save() {
    var data = { i: st.i, max: st.max, done: st.done, quiz: st.quiz, t: Date.now() };
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* storage may be blocked */ }
    try { SCORM.save(st.i, data); } catch (e) {}
  }
  function load() {
    var d = null;
    try { d = SCORM.load(); } catch (e) {}
    if (!d) { try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; } }
    return d;
  }

  function fmt(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function toast(msg) { var t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 3200); }
  function live(msg) { var l = $('live'); l.textContent = ''; setTimeout(function () { l.textContent = msg; }, 30); }
  /* one instruction at a time, in the footer */
  var hintWant = '', hintShown = null, voLocked = false;
  function hint(msg) {
    hintWant = msg || '';
    // while Carlos is talking, the one instruction is to listen; the task's own instruction shows when he finishes
    var changed = msg !== hintShown; hintShown = msg;
    if (changed) { cueTapped = []; hint.n = (hint.n || 0) + 1; }
    showHint(voLocked && !/^(Listen|Watch|Select (Next|Finish)|Moving)/.test(hintWant) ? 'Listen to Carlos.' : hintWant);
    clearCue(); setTimeout(autoCue, 350);
  }
  /* ---------- "click here": a pulsing ring and a pointing hand on the one thing to tap ---------- */
  var cueEl = null, cueTarget = null, cueTapped = [];
  function cueVisible(e) {
    if (!e || !document.contains(e) || e.disabled || e.getAttribute('aria-disabled') === 'true') return false;
    if (e.closest('.sr-only,[hidden],.gone,.wait')) return false;
    var r = e.getBoundingClientRect(); return r.width > 0 || r.height > 0 || e.classList.contains('cue-anchor');
  }
  function findTarget(msg) {
    var m = (msg || '').toLowerCase();
    if (!m || /^(listen|watch|moving)/.test(m)) return null;
    if (/^select (next|finish)/.test(m)) return $('b-next');
    var root = $('content'); if (!root) return null;
    var els = Array.prototype.slice.call(root.querySelectorAll('button,[role=radio],input[type=range],[data-cue]')).filter(function (e) { return cueTapped.indexOf(e) < 0 && cueVisible(e); });
    for (var i = 0; i < els.length; i++) if (els[i].dataset.cue && m.indexOf(els[i].dataset.cue) >= 0) return els[i];
    if (/^(set|drag|move|slide)\b/.test(m)) { for (var j = 0; j < els.length; j++) if (els[j].type === 'range') return els[j]; }
    var best = null, bl = 0;
    els.forEach(function (e) {
      if (e.type === 'range' || e.dataset.cue) return;
      var t = (e.getAttribute('aria-label') || e.textContent || '').replace(/[✓→←]/g, '').replace(/^\s*\d+\s*/, '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (t.length >= 3 && m.indexOf(t) >= 0 && t.length > bl) { best = e; bl = t.length; }
    });
    return best;
  }
  function clearCue() { if (cueTarget) cueTarget.classList.remove('tap-here'); cueTarget = null; if (cueEl) cueEl.hidden = true; }
  function onCueTap(e) { var t = e.currentTarget; t.removeEventListener('click', onCueTap); t.removeEventListener('input', onCueTap); if (t._hn === hint.n && (!t.dataset.cue || t.tagName === 'BUTTON')) cueTapped.push(t); if (t === cueTarget) clearCue(); setTimeout(autoCue, 250); }
  function autoCue() {
    if (voLocked) { clearCue(); return; }
    var t = findTarget(hintWant);
    if (t !== cueTarget) {
      clearCue();
      if (!t) return;
      cueTarget = t; t._hn = hint.n; t.classList.add('tap-here');
      t.addEventListener(t.type === 'range' ? 'input' : 'click', onCueTap);
    }
    placeCue();
  }
  function placeCue() {
    if (!cueEl) { cueEl = document.createElement('div'); cueEl.id = 'tap-cue'; cueEl.setAttribute('aria-hidden', 'true'); cueEl.hidden = true; cueEl.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M9 11.24V7.5a2.5 2.5 0 0 1 5 0v3.74a4.5 4.5 0 0 0 5.5 4.38l.5-.12V18a4 4 0 0 1-4 4h-3.6a4 4 0 0 1-3.2-1.6L5 15.9l1.2-1.2a1.6 1.6 0 0 1 2.2 0L9 15.3z"/></svg><span></span>'; $('stage').appendChild(cueEl); }
    if (!cueTarget || voLocked || !cueVisible(cueTarget) || ($('menu') && !$('menu').hidden) || ($('resume') && !$('resume').hidden)) { cueEl.hidden = true; return; }
    var st = $('stage').getBoundingClientRect(), r = cueTarget.getBoundingClientRect(), k = window.STAGE_SCALE || 1;
    var x = (r.left + r.width / 2 - st.left) / k, top = (r.top - st.top) / k, pos = cueTarget.dataset.cuePos, rgt = (r.right - st.left) / k;
    var side = pos === 'side' && rgt + 190 <= 1275, below = !side && (pos === 'below' || top < 120 || cueTarget.type === 'range');
    cueEl.querySelector('span').textContent = cueTarget.dataset.cueLabel || (cueTarget === $('b-next') ? 'Click ' + ($('b-next').textContent.replace(/[^A-Za-z ]/g,'').trim() || 'Next') : cueTarget.type === 'range' ? 'Drag the dot' : 'Click here');
    cueEl.classList.toggle('below', below); cueEl.classList.toggle('side', side);
    cueEl.style.left = (side ? rgt : Math.max(70, Math.min(1210, x))) + 'px';
    cueEl.style.top = (side ? (r.top + r.height / 2 - st.top) / k : below ? (r.bottom - st.top) / k : top) + 'px';
    cueEl.hidden = false;
  }
  setInterval(function () { if (cueTarget) placeCue(); else if (!voLocked && hintWant) autoCue(); }, 450);
  function showHint(msg) {
    var h = $('hint'), t = $('turn'); msg = msg || '';
    if (h.textContent === msg) return;
    h.textContent = msg; t.classList.remove('swap'); void t.offsetWidth; t.classList.add('swap');
    t.classList.toggle('go', /^Select (Next|Finish)/.test(msg));
  }
  /* scale the 1280x720 stage to fit the player frame, centred, never scrolling */
  function fit() {
    var w = window.innerWidth, h = window.innerHeight, k = Math.min(w / 1280, h / 720), el = $('stage');
    /* a frame taller than 16:9 grows the stage down, so the header and footer meet the frame edges (no empty bands) */
    var H = Math.min(Math.max(720, Math.floor(h / k)), 1280);
    window.STAGE_SCALE = k;
    el.style.height = H + 'px';
    el.style.transform = 'scale(' + k + ')';
    el.style.left = Math.max(0, (w - 1280 * k) / 2) + 'px';
    el.style.top = Math.max(0, (h - H * k) / 2) + 'px';
    /* inside the LMS, its Athena Ask button sits over the frame's bottom-right corner, so Next moves left to stay clear of it */
    var fr = false; try { fr = window.self !== window.top; } catch (e) { fr = true; }
    var bt = document.querySelector('.bottom'); if (bt) bt.style.paddingRight = fr ? Math.round(22 + 100 / k) + 'px' : '';
  }
  /* screens not yet rebuilt: shrink to fit rather than scroll */
  function fitSlide(scr) {
    var sl = scr && scr.querySelector(':scope > .slide'); if (!sl) return;
    sl.style.transform = '';
    var room = scr.clientHeight - 90, need = sl.scrollHeight;
    if (need > room && room > 0) sl.style.transform = 'scale(' + Math.max(0.6, room / need) + ')';
  }

  /* ---------- narration ---------- */
  function setPlayUI() {
    var on = !audio.paused && !audio.ended;
    $('b-play').classList.toggle('on', on);
    $('b-play').setAttribute('aria-label', on ? 'Pause narration' : 'Play narration');
  }
  var tts = null; // speech fallback clock
  function playing() { return tts ? true : !audio.paused; }
  function updateTime() {
    var d = clip ? clip.dur : 0, t = tts ? tts.base + (performance.now() - tts.t0) / 1000 * tts.k : (audio.currentTime || 0);
    if (clip && clip.to && !tts && t >= clip.to && !audio.paused) { audio.pause(); if (audio.onended) audio.onended(); return; }
    $('time').textContent = fmt(t) + ' / ' + fmt(d);
    $('seek').value = d ? Math.round(t / d * 1000) : 0;
    $('seek').setAttribute('aria-valuetext', fmt(t) + ' of ' + fmt(d));
    if (clip && ccOn) {
      var c = null;
      for (var k = 0; k < clip.cues.length; k++) if (clip.cues[k].t <= t + 0.05) c = clip.cues[k];
      var cap = $('cap');
      if (c && playing()) { cap.hidden = false; if (cap.textContent !== c.text) cap.textContent = c.text; } else if (audio.ended) cap.hidden = true;
    }
    for (var m = marks.length - 1; m >= 0; m--) if (t >= marks[m].t) { var fn = marks[m].fn; marks.splice(m, 1); try { fn(); } catch (e) { console.error(e); } }
  }
  /* while Carlos is talking, the screen's activity waits: it unlocks when his line ends */
  function lockVO(on) {
    var c = $('content'); if (!c) return;
    voLocked = !!on; c.classList.toggle('vo-lock', voLocked); hint(hintWant);
    if (on) c.setAttribute('inert', ''); else c.removeAttribute('inert');
  }
  /* say(id) plays a clip and resolves when it ends (or right away if audio can't play). */
  /* say(id, marks, {from, to}) can play part of a clip */
  function say(id, onMark, rng) {
    var c = window.CLIPS[id]; if (!c) return Promise.resolve();
    if (rng) {
      var a = rng.from || 0, b = rng.to || c.dur;
      var cs = c.cues.filter(function (q) { return q.t >= a - 0.05 && q.t < b; });
      c = { src: c.src, dur: c.dur, from: a, to: rng.to, cues: cs, marks: c.marks, text: cs.map(function (q) { return q.text; }).join(' ') };
    }
    clip = c; marks = [];
    if (onMark && c.marks) Object.keys(c.marks).forEach(function (k) { if (onMark[k] && c.marks[k] >= (c.from || 0) - 0.05) marks.push({ t: c.marks[k], fn: onMark[k] }); });
    $('cap').hidden = true; $('seek').disabled = false;
    audio.src = c.src; audio.muted = muted; audio.currentTime = c.from || 0;
    if (c.from) audio.addEventListener('loadedmetadata', function f() { audio.removeEventListener('loadedmetadata', f); if (clip === c && audio.currentTime < c.from) audio.currentTime = c.from; });
    var token = say._n = (say._n || 0) + 1;
    lockVO(true);
    return new Promise(function (res) {
      var finish = function () { if (token !== say._n) return; lockVO(false); marks.slice().forEach(function (m) { try { m.fn(); } catch (e) {} }); marks = []; res(); };
      audio.onended = function () { setPlayUI(); $('cap').hidden = true; finish(); };
      /* if the recording can't load, Carlos's lines are read by the browser's voice */
      audio.onerror = function () { if (token === say._n) speak(c, token, finish); };
      var p = audio.play();
      if (p && p.catch) p.catch(function (err) {
        if (token !== say._n) return;
        setPlayUI();
        if (err && err.name === 'NotAllowedError') { $('b-play').classList.add('wait'); if (ccOn) { $('cap').hidden = false; $('cap').textContent = c.text; } finish(); }
      });
      updateTime();
    });
  }
  /* pick the most natural voice the browser has: Edge "Natural", Google, neural or enhanced voices first */
  var bestVoice = null;
  function pickVoice() {
    if (!('speechSynthesis' in window)) return null;
    var vs = speechSynthesis.getVoices().filter(function (v) { return /^en(-|_|$)/i.test(v.lang); });
    if (!vs.length) return null;
    function score(v) {
      var n = v.name, s = 0;
      if (/natural/i.test(n)) s += 100;
      if (/neural|premium|enhanced/i.test(n)) s += 70;
      if (/google/i.test(n)) s += 50;
      if (/online/i.test(n)) s += 20;
      if (/andrew|guy|christopher|davis|eric|brian|roger|steffan|tony|jason|aaron|evan|tom|alex|daniel/i.test(n)) s += 15; // Carlos is a man
      if (/en[-_]US/i.test(v.lang)) s += 10;
      if (/espeak|compact|novelty|bad news|bells|whisper|zarvox|trinoids|albert|cellos|organ/i.test(n)) s -= 200;
      return s;
    }
    vs.sort(function (a, b) { return score(b) - score(a); });
    return vs[0];
  }
  if ('speechSynthesis' in window) { bestVoice = pickVoice(); speechSynthesis.onvoiceschanged = function () { bestVoice = pickVoice(); }; }
  function speak(c, token, finish) {
    if (!('speechSynthesis' in window) || muted) { if (ccOn) { $('cap').hidden = false; $('cap').textContent = c.text; } finish(); return; }
    speechSynthesis.cancel();
    if (!bestVoice) bestVoice = pickVoice();
    var natural = bestVoice && /natural|neural|premium|enhanced|google/i.test(bestVoice.name);
    // one utterance per sentence gives the short pauses a person makes between thoughts
    var parts = (c.text.match(/[^.!?]+[.!?]+["”’]?|[^.!?]+$/g) || [c.text]).map(function (t) { return t.trim(); }).filter(Boolean);
    var est = c.text.split(/\s+/).length / 2.5 + parts.length * 0.25; // seconds at a relaxed pace
    tts = { t0: performance.now(), base: c.from || 0, k: ((c.to || c.dur) - (c.from || 0)) / est };
    var iv = setInterval(function () { if (token !== say._n) { clearInterval(iv); return; } updateTime(); }, 120);
    function end() { clearInterval(iv); if (token !== say._n) return; tts = null; $('cap').hidden = true; finish(); }
    parts.forEach(function (t, i) {
      var u = new SpeechSynthesisUtterance(t);
      if (bestVoice) { u.voice = bestVoice; u.lang = bestVoice.lang; } else u.lang = 'en-US';
      u.rate = natural ? 0.98 : 0.92; u.pitch = natural ? 1 : 0.95; u.volume = 1;
      if (i === parts.length - 1) u.onend = end;
      u.onerror = function (e) { if (e && e.error === 'interrupted') return; if (i === parts.length - 1) end(); };
      speechSynthesis.speak(u);
    });
  }
  function stopAudio() { say._n = (say._n || 0) + 1; lockVO(false); audio.pause(); tts = null; try { speechSynthesis.cancel(); } catch (e) {} marks = []; $('cap').hidden = true; setPlayUI(); }

  /* ---------- slides ---------- */
  function go(i, opts) {
    var S = window.SLIDES; if (i < 0 || i >= S.length) return;
    var back = cur && i < cur.i;
    if (cur) {
      var old = cur, oldEl = cur.el; old.alive = false;
      oldEl.classList.remove('in'); oldEl.classList.add('out');
      setTimeout(function () { old.cleanup.forEach(function (f) { try { f(); } catch (e) {} }); oldEl.remove(); }, REDUCE ? 0 : 480);
    }
    stopAudio(); clip = null; $('time').textContent = '0:00 / 0:00'; $('seek').value = 0; $('seek').disabled = true;
    st.i = i; st.max = Math.max(st.max, i); save();
    var s = S[i], el = document.createElement('div');
    el.className = 'screen in' + (back ? ' back' : '');
    $('content').insertBefore(el, $('cap'));
    $('scr-title').textContent = s.title;
    document.title = s.title + ' · HVAC Module 1';
    $('prog-txt').textContent = (i + 1) + ' of ' + S.length;
    $('segs').innerHTML = S.map(function (x, k) { return '<i class="' + (k === i ? 'cur' : (st.done[x.id] ? 'done' : '')) + '"></i>'; }).join('');
    $('b-back').disabled = i === 0;
    hint('');
    var ctx = cur = {
      i: i, el: el, alive: true, cleanup: [],
      is: function () { return ctx.alive; },
      say: function (id, m, r) { return ctx.alive ? say(id, m, r) : Promise.resolve(); },
      hint: function (t) { if (ctx.alive) hint(t); },
      toast: toast, live: live,
      done: function (msg) { if (!ctx.alive) return; st.done[s.id] = 1; save(); setNext(); renderMenu(); hint(msg || (i < S.length - 1 ? 'Select Next to continue.' : 'Select Finish to complete the module.')); },
      onLeave: function (f) { ctx.cleanup.push(f); },
      store: st,
      save: save
    };
    setNext();
    renderMenu();
    try { s.render(ctx); } catch (e) { console.error(e); el.innerHTML = '<div class="slide card"><p>This screen could not load. Select Next to continue.</p></div>'; st.done[s.id] = 1; setNext(); }
    if (!s.full) { fitSlide(el); setTimeout(function () { if (ctx.alive) fitSlide(el); }, 700); }
    else { el.classList.add('full'); if (s.world) el.classList.add('onworld'); }
    if (!opts || !opts.quiet) $('content').focus({ preventScroll: true });
    live('Screen ' + (i + 1) + ' of ' + S.length + ': ' + s.title);
  }
  function setNext() {
    var S = window.SLIDES, s = S[st.i], ok = !!st.done[s.id], last = st.i === S.length - 1;
    var b = $('b-next');
    b.innerHTML = (last ? 'Finish' : 'Next') + ' <span aria-hidden="true">→</span>';
    b.setAttribute('aria-disabled', ok ? 'false' : 'true');
    b.classList.toggle('ready', ok);
    b.title = ok ? '' : 'Finish this screen to continue';
  }
  function next() {
    var S = window.SLIDES, s = S[st.i];
    if (!st.done[s.id]) { toast('Almost there: ' + ($('hint').textContent || 'finish this screen first.')); return; }
    if (st.i === S.length - 1) { try { SCORM.finish(); } catch (e) {} toast('Module complete. Your progress is saved.'); clearCue(); hint('Module complete. You can close this window.'); return; }
    go(st.i + 1);
  }

  /* ---------- menu ---------- */
  function renderMenu() {
    var S = window.SLIDES;
    $('menu-list').innerHTML = S.map(function (s, k) {
      var open = k <= st.max || (k === st.max + 1 && st.done[S[st.max].id]);
      return '<li class="' + (st.done[s.id] ? 'done' : '') + '"><button type="button" data-k="' + k + '"' + (k === st.i ? ' aria-current="step"' : '') + (open ? '' : ' disabled') + '><span class="n">' + (st.done[s.id] ? '✓' : k + 1) + '</span><span>' + s.title + (open ? '' : '<span class="sr-only"> (not yet available)</span>') + '</span></button></li>';
    }).join('');
    $('menu-note').textContent = 'Screens open as you finish the one before. Your place is saved on this device' + (SCORM.available ? ' and in your LMS.' : '.');
  }
  function menu(open) {
    $('menu').hidden = !open; $('scrim').hidden = !open; if (cueEl) placeCue();
    $('b-menu').setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) $('menu-close').focus(); else $('b-menu').focus();
  }

  /* ---------- boot ---------- */
  function boot() {
    fit(); window.addEventListener('resize', fit);
    try { SCORM.init(); } catch (e) {}
    $('b-next').addEventListener('click', next);
    $('b-back').addEventListener('click', function () { go(st.i - 1); });
    $('b-play').addEventListener('click', function () {
      unlocked = true; this.classList.remove('wait');
      if (!clip) return;
      if (audio.paused) { if (audio.ended || (clip.to && audio.currentTime >= clip.to)) audio.currentTime = clip.from || 0; audio.play().catch(function () { toast('Narration could not play here. Captions are on.'); }); } else audio.pause();
    });
    $('b-replay').addEventListener('click', function () { unlocked = true; if (!clip) return; audio.currentTime = clip.from || 0; audio.play().catch(function () {}); });
    $('seek').addEventListener('input', function () { if (clip) audio.currentTime = this.value / 1000 * clip.dur; });
    $('b-cc').addEventListener('click', function () { ccOn = !ccOn; this.setAttribute('aria-pressed', ccOn); if (!ccOn) $('cap').hidden = true; toast(ccOn ? 'Captions on' : 'Captions off'); });
    $('b-mute').addEventListener('click', function () { muted = !muted; audio.muted = muted; if (muted) try { speechSynthesis.cancel(); } catch (e) {} this.setAttribute('aria-pressed', muted); this.setAttribute('aria-label', muted ? 'Unmute narration' : 'Mute narration'); });
    ['play', 'pause'].forEach(function (e) { audio.addEventListener(e, setPlayUI); });
    audio.addEventListener('timeupdate', updateTime);
    document.addEventListener('pointerdown', function () { unlocked = true; }, { once: true, capture: true });
    $('b-menu').addEventListener('click', function () { menu(true); });
    $('menu-close').addEventListener('click', function () { menu(false); });
    $('scrim').addEventListener('click', function () { menu(false); });
    $('menu-list').addEventListener('click', function (e) { var b = e.target.closest('button[data-k]'); if (!b || b.disabled) return; menu(false); go(+b.dataset.k); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('menu').hidden) menu(false); });

    var d = load();
    if (d && typeof d.i === 'number' && d.i > 0 && d.i < window.SLIDES.length) {
      st.max = d.max || 0; st.done = d.done || {}; st.quiz = d.quiz || null;
      var dlg = $('resume'), closed = false;
      var close = function (fresh) {
        if (closed) return; closed = true; unlocked = true;
        dlg.hidden = true;
        document.removeEventListener('keydown', onKey, true);
        if (fresh) { st = { i: 0, max: 0, done: {}, quiz: null }; save(); go(0); } else go(d.i);
      };
      var onKey = function (e) { if (e.key === 'Escape') { e.preventDefault(); close(false); } };
      $('resume-p').textContent = 'You were on screen ' + (d.i + 1) + ' of ' + window.SLIDES.length + ', ' + window.SLIDES[d.i].title + '.';
      $('resume-yes').addEventListener('click', function () { close(false); });
      $('resume-no').addEventListener('click', function () { close(true); });
      dlg.addEventListener('click', function (e) { if (e.target === dlg) close(false); });
      document.addEventListener('keydown', onKey, true);
      go(d.i, { quiet: true }); stopAudio();
      dlg.hidden = false; $('resume-yes').focus();
    } else go(0);
  }

  window.APP = { boot: boot, go: go, toast: toast, unlock: function () { unlocked = true; $('b-play').classList.remove('wait'); } };
})();
