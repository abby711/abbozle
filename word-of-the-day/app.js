/* Abbozle Word of the Day */
(function () {
  'use strict';

  var WOTD = window.WOTD;
  var FIRST_DAY = new Date(2026, 0, 1);      // earliest day you can browse back to
  var SITE = 'https://abby711.github.io/abbozle/word-of-the-day/';
  var DICT_API = 'https://api.dictionaryapi.dev/api/v2/entries/en/';
  var MW_API = 'https://wordoftheday.freeapi.me/';

  var $ = function (id) { return document.getElementById(id); };
  var viewing = null;   // Date being shown (local midnight)
  var current = null;   // word entry being shown
  var dictInfo = null;  // extra info from the dictionary API for `current`
  var audio = null;

  /* ---------------- Dates ---------------- */

  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function today() { return startOfDay(new Date()); }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function sameDay(a, b) { return a.getTime() === b.getTime(); }
  function iso(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function parseIso(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return d.getMonth() === +m[2] - 1 ? d : null;
  }
  function clampDay(d) {
    var t = today();
    if (!d || d > t) return t;
    if (d < FIRST_DAY) return FIRST_DAY;
    return d;
  }
  var longDate = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  var shortDate = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric' });
  var monthDay = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

  /* ---------------- Storage (optional) ---------------- */

  function load(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ }
  }

  /* ---------------- Toast ---------------- */

  function toast(msg) {
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    $('toasts').appendChild(el);
    setTimeout(function () {
      el.classList.add('fade');
      setTimeout(function () { el.remove(); }, 320);
    }, 1600);
  }

  /* ---------------- Rendering ---------------- */

  // Wraps the word (or a form of it, like "flummoxed") in <mark> inside the example.
  function renderExample(el, sentence, word) {
    el.textContent = '';
    var stem = word.slice(0, Math.max(4, word.length - 3)).replace(/[^a-z]/gi, '');
    var re = new RegExp('\\b' + stem + '[a-z]*', 'i');
    var m = re.exec(sentence);
    if (!m) { el.textContent = sentence; return; }
    el.appendChild(document.createTextNode(sentence.slice(0, m.index)));
    var mark = document.createElement('mark');
    mark.textContent = m[0];
    el.appendChild(mark);
    el.appendChild(document.createTextNode(sentence.slice(m.index + m[0].length)));
  }

  function renderWord(w) {
    var h = $('word');
    h.textContent = '';
    h.setAttribute('aria-label', w.word);
    h.style.setProperty('--len', Math.max(w.word.length, 6));
    w.word.split('').forEach(function (ch, i) {
      var s = document.createElement('span');
      s.textContent = ch;
      s.setAttribute('aria-hidden', 'true');
      s.style.animationDelay = (i * 35) + 'ms';
      h.appendChild(s);
    });
  }

  function render() {
    var t = today();
    var isToday = sameDay(viewing, t);
    current = WOTD.forDate(viewing);
    dictInfo = null;
    stopAudio();

    var dateEl = $('date');
    dateEl.textContent = longDate.format(viewing);
    dateEl.setAttribute('datetime', iso(viewing));
    $('go-today').hidden = isToday;
    $('eyebrow').textContent = isToday ? 'Word of the Day' : 'Word of the Day · ' + monthDay.format(viewing);
    $('prev').disabled = viewing <= FIRST_DAY;
    $('next').disabled = isToday;

    renderWord(current);
    $('say').textContent = current.say;
    $('ipa').textContent = '';
    $('pos').textContent = current.pos;
    $('def').textContent = current.def;
    renderExample($('ex'), current.ex, current.word);
    $('why').textContent = current.why;
    $('related').hidden = true;
    $('synonyms').textContent = '';
    $('lookup').href = 'https://en.wiktionary.org/wiki/' + encodeURIComponent(current.word);
    $('speak').hidden = !('speechSynthesis' in window);

    document.title = current.word + ': Word of the Day | Abbozle';
    $('mw').hidden = !isToday || !$('mw-word').textContent;

    renderRecent(t);
    fetchDictionary(current.word);
  }

  function renderRecent(t) {
    var list = $('recent');
    list.textContent = '';
    for (var i = 0; i < 7; i++) {
      var d = addDays(t, -i);
      if (d < FIRST_DAY) break;
      var w = WOTD.forDate(d);
      var li = document.createElement('li');
      var b = document.createElement('button');
      b.dataset.date = iso(d);
      if (sameDay(d, viewing)) b.setAttribute('aria-current', 'true');
      var dl = document.createElement('span');
      dl.className = 'r-date';
      dl.textContent = i === 0 ? 'Today' : shortDate.format(d);
      var wd = document.createElement('span');
      wd.className = 'r-word';
      wd.textContent = w.word;
      var ps = document.createElement('span');
      ps.className = 'r-pos';
      ps.textContent = w.pos;
      b.append(dl, wd, ps);
      li.appendChild(b);
      list.appendChild(li);
    }
  }

  /* ---------------- Navigation ---------------- */

  function show(d, push) {
    viewing = clampDay(d);
    render();
    var url = sameDay(viewing, today()) ? location.pathname : location.pathname + '?d=' + iso(viewing);
    if (push) history.pushState({ d: iso(viewing) }, '', url);
    else history.replaceState({ d: iso(viewing) }, '', url);
  }

  $('prev').addEventListener('click', function () { show(addDays(viewing, -1), true); });
  $('next').addEventListener('click', function () { show(addDays(viewing, 1), true); });
  $('go-today').addEventListener('click', function () { show(today(), true); });
  $('recent').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-date]');
    if (!b) return;
    show(parseIso(b.dataset.date), true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  window.addEventListener('popstate', function () {
    viewing = clampDay(parseIso(new URLSearchParams(location.search).get('d')));
    render();
  });
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || /input|textarea/i.test(e.target.tagName)) return;
    if (e.key === 'ArrowLeft' && !$('prev').disabled) show(addDays(viewing, -1), true);
    if (e.key === 'ArrowRight' && !$('next').disabled) show(addDays(viewing, 1), true);
  });

  // A tab left open overnight moves on to the new word when you come back to it.
  var lastToday = today();
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    var t = today();
    if (!sameDay(t, lastToday)) {
      var wasToday = sameDay(viewing, lastToday);
      lastToday = t;
      if (wasToday) show(t, false); else render();
      fetchMerriamWebster();
    }
  });

  /* ---------------- Pronunciation ---------------- */

  function stopAudio() {
    if (audio) { audio.pause(); audio = null; }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    $('speak').classList.remove('playing');
  }

  function speakWithVoice(word) {
    if (!('speechSynthesis' in window)) return;
    var u = new SpeechSynthesisUtterance(word);
    u.lang = 'en-US';
    u.rate = 0.85;
    var voices = speechSynthesis.getVoices();
    var v = voices.find(function (x) { return /^en(-|_)US/i.test(x.lang); }) || voices.find(function (x) { return /^en/i.test(x.lang); });
    if (v) u.voice = v;
    u.onend = u.onerror = function () { $('speak').classList.remove('playing'); };
    $('speak').classList.add('playing');
    speechSynthesis.speak(u);
  }

  $('speak').addEventListener('click', function () {
    var btn = $('speak');
    if (btn.classList.contains('playing')) { stopAudio(); return; }
    var word = current.word;
    if (dictInfo && dictInfo.audio) {
      audio = new Audio(dictInfo.audio);
      btn.classList.add('playing');
      audio.onended = function () { btn.classList.remove('playing'); };
      audio.play().catch(function () { audio = null; btn.classList.remove('playing'); speakWithVoice(word); });
    } else {
      speakWithVoice(word);
    }
  });

  /* ---------------- Free Dictionary API: phonetics, audio, similar words ---------------- */

  function parseDictionary(data, word) {
    var info = { ipa: '', audio: '', synonyms: [] };
    if (!Array.isArray(data)) return info;
    var phonetics = [];
    data.forEach(function (entry) {
      if (!info.ipa && entry.phonetic) info.ipa = entry.phonetic;
      (entry.phonetics || []).forEach(function (p) { phonetics.push(p); });
      (entry.meanings || []).forEach(function (m) {
        (m.synonyms || []).forEach(function (s) { info.synonyms.push(s); });
        (m.definitions || []).forEach(function (d) {
          (d.synonyms || []).forEach(function (s) { info.synonyms.push(s); });
        });
      });
    });
    if (!info.ipa) {
      var withText = phonetics.find(function (p) { return p.text; });
      if (withText) info.ipa = withText.text;
    }
    var withAudio = phonetics.filter(function (p) { return /^https:\/\//.test(p.audio || ''); });
    var us = withAudio.find(function (p) { return /-us\.mp3$/.test(p.audio); });
    info.audio = (us || withAudio[0] || {}).audio || '';
    var seen = {};
    info.synonyms = info.synonyms.filter(function (s) {
      var k = String(s).toLowerCase();
      if (k === word || seen[k] || !/^[a-z][a-z' -]{1,30}$/i.test(k)) return false;
      seen[k] = true;
      return true;
    }).slice(0, 6);
    return info;
  }

  function applyDictionary(word, info) {
    if (!current || current.word !== word) return;
    dictInfo = info;
    $('ipa').textContent = info.ipa || '';
    if (info.audio) $('speak').hidden = false;
    var box = $('synonyms');
    box.textContent = '';
    info.synonyms.forEach(function (s) {
      var c = document.createElement('span');
      c.className = 'chip';
      c.textContent = s;
      box.appendChild(c);
    });
    $('related').hidden = info.synonyms.length === 0;
  }

  function fetchWithTimeout(url, ms) {
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, ms) : null;
    return fetch(url, ctrl ? { signal: ctrl.signal } : undefined).finally(function () { clearTimeout(timer); });
  }

  function fetchDictionary(word) {
    var cacheKey = 'abbozle.wotd.dict.' + word;
    var cached = load(cacheKey);
    if (cached && cached.v === 1) { applyDictionary(word, cached.info); return; }
    fetchWithTimeout(DICT_API + encodeURIComponent(word), 8000)
      .then(function (r) {
        if (r.status === 404) return [];
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        var info = parseDictionary(data, word);
        save(cacheKey, { v: 1, info: info });
        applyDictionary(word, info);
      })
      .catch(function () { /* offline or API down: the word still shows, just without extras */ });
  }

  /* ---------------- Merriam-Webster's word of the day (unofficial feed) ---------------- */

  function applyMerriamWebster(mw) {
    if (!mw || !mw.word || !mw.definition) return;
    $('mw-word').textContent = mw.word;
    $('mw-def').textContent = '· ' + mw.definition;
    var mwDate = parseIso(mw.date);
    $('mw-label').textContent = mwDate && !sameDay(mwDate, today())
      ? 'Merriam-Webster’s word for ' + monthDay.format(mwDate)
      : 'Also today on Merriam-Webster';
    var link = /^https:\/\/www\.merriam-webster\.com\//.test(mw.sourceUrl || '') ? mw.sourceUrl : 'https://www.merriam-webster.com/word-of-the-day';
    $('mw-link').href = link;
    $('mw').hidden = !sameDay(viewing, today());
  }

  function fetchMerriamWebster() {
    var cached = load('abbozle.wotd.mw');
    var fresh = cached && cached.fetched && Date.now() - cached.fetched < 3 * 3600 * 1000 && cached.day === iso(today());
    if (fresh) { applyMerriamWebster(cached.data); return; }
    fetchWithTimeout(MW_API, 8000)
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        var mw = {
          word: String(data.word || '').slice(0, 40),
          definition: String(data.definition || '').slice(0, 200),
          date: String(data.date || ''),
          sourceUrl: String(data.sourceUrl || '')
        };
        save('abbozle.wotd.mw', { fetched: Date.now(), day: iso(today()), data: mw });
        applyMerriamWebster(mw);
      })
      .catch(function () { /* unofficial feed unavailable: just leave the box hidden */ });
  }

  /* ---------------- Share ---------------- */

  function share() {
    var url = SITE + (sameDay(viewing, today()) ? '' : '?d=' + iso(viewing));
    var text = 'Abbozle Word of the Day · ' + monthDay.format(viewing) + '\n' +
      current.word + ' (' + current.pos + '): ' + current.def;
    var mobile = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    if (mobile && navigator.share) {
      navigator.share({ title: current.word + ' | Abbozle Word of the Day', text: text, url: url }).catch(function () {});
      return;
    }
    var full = text + '\n' + url;
    var done = function () { toast('Copied to clipboard'); };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(full).then(done, function () { toast('Couldn’t copy. Try again'); });
    } else {
      var ta = document.createElement('textarea');
      ta.value = full;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast('Couldn’t copy. Try again'); }
      ta.remove();
    }
  }
  $('share').addEventListener('click', share);
  $('share-top').addEventListener('click', share);

  /* ---------------- Start ---------------- */

  if ('speechSynthesis' in window) speechSynthesis.getVoices(); // warms up the voice list
  show(parseIso(new URLSearchParams(location.search).get('d')), false);
  fetchMerriamWebster();
})();
