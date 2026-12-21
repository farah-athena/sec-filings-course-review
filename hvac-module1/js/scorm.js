/* Minimal SCORM 1.2 runtime wrapper. Works standalone (no LMS) for the public preview. */
(function () {
  function findAPI(w) { for (var i = 0; w && i < 12; i++) { try { if (w.API) return w.API; } catch (e) { return null; } if (w.parent === w) break; w = w.parent; } return null; }
  var api = findAPI(window); if (!api) { try { var o = window.opener; for (var j = 0; o && j < 3 && !api; j++) { api = findAPI(o); o = o.opener; } } catch (e) {} }
  var started = Date.now(), open = false, finished = false;
  function call(fn) { try { var a = [].slice.call(arguments, 1); return api ? String(api[fn].apply(api, a)) : ''; } catch (e) { return ''; } }
  var S = window.SCORM = {
    available: !!api,
    init: function () { if (!api || open) return false; open = call('LMSInitialize', '') === 'true'; if (open) { var st = call('LMSGetValue', 'cmi.core.lesson_status'); if (!st || st === 'not attempted') call('LMSSetValue', 'cmi.core.lesson_status', 'incomplete'); call('LMSCommit', ''); } return open; },
    get: function (k) { return open ? call('LMSGetValue', k) : ''; },
    set: function (k, v) { return open ? call('LMSSetValue', k, String(v)) === 'true' : false; },
    commit: function () { return open ? call('LMSCommit', '') === 'true' : false; },
    status: function () { return open ? call('LMSGetValue', 'cmi.core.lesson_status') : ''; },
    save: function (loc, data) { if (!open) return; S.set('cmi.core.lesson_location', String(loc)); var s = JSON.stringify(data); if (s.length <= 4096) S.set('cmi.suspend_data', s); S.commit(); },
    load: function () { if (!open) return null; try { var s = S.get('cmi.suspend_data'); return s ? JSON.parse(s) : null; } catch (e) { return null; } },
    score: function (raw, passed) { if (!open) return; S.set('cmi.core.score.min', '0'); S.set('cmi.core.score.max', '100'); S.set('cmi.core.score.raw', String(Math.round(raw)));
      var cur = S.status(); if (passed) S.set('cmi.core.lesson_status', 'passed'); else if (cur !== 'passed') S.set('cmi.core.lesson_status', 'incomplete'); S.commit(); },
    finish: function () { if (!open || finished) return; finished = true; var t = Math.round((Date.now() - started) / 1000);
      var hh = Math.floor(t / 3600), mm = Math.floor(t % 3600 / 60), ss = t % 60, p = function (n) { return (n < 10 ? '0' : '') + n; };
      S.set('cmi.core.session_time', (hh < 10 ? '000' : hh < 100 ? '00' : '0') + hh + ':' + p(mm) + ':' + p(ss));
      S.set('cmi.core.exit', S.status() === 'passed' ? '' : 'suspend'); S.commit(); call('LMSFinish', ''); open = false; }
  };
  window.addEventListener('pagehide', S.finish); window.addEventListener('beforeunload', S.finish);
})();
