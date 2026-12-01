/* Voz da Harumi: secao em Ajustes (liga/desliga, testar, qualidade) e botao "Parar a fala" enquanto ela fala.
   O servidor (plugins/voice.py) fala com o daemon de voz; se ele nao existir, tudo continua so em texto. */
(function () {
  'use strict';
  var TEST_TEXT = 'Oi, Lucas! Tudo bem por aqui. E você?'; // frase do cache aprovado
  var QUALITY = [{ steps: 24, label: 'Natural (mais lenta)' }, { steps: 12, label: 'Equilibrada' }, { steps: 8, label: 'Rápida' }];
  var tog, stateEl, noteEl, qBtns = [], stopBtn, pollTimer = 0, pollUntil = 0, last = null;

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function api(path, body) {
    var opt = body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
    return fetch(path, opt).then(function (r) { return r.json().catch(function () { return {}; }); }).catch(function () { return null; });
  }

  function stateText(j) {
    if (!j) return 'Voz indisponível — só texto';
    if (j.off) return 'Voz desligada';
    if (j.mode === 'full') return 'Voz pronta';
    if (j.mode === 'cache-only') return 'Só frases prontas';
    return 'Voz indisponível — só texto';
  }

  function paint(j) {
    last = j;
    if (stateEl) stateEl.textContent = stateText(j);
    if (tog && j) {
      tog.setAttribute('aria-checked', j.off ? 'false' : 'true');
      tog.textContent = j.off ? 'Voz desligada' : 'Voz ligada';
    }
    qBtns.forEach(function (b) { b.setAttribute('aria-pressed', j && j.steps === Number(b.dataset.steps) ? 'true' : 'false'); });
    if (stopBtn) stopBtn.hidden = !(j && j.speaking && !j.off);
  }

  function refresh() { return api('/linux/voice').then(function (j) { if (j && j.ok) paint(j); else paint(null); return j; }); }

  /* Botao de parar a fala: so consulta enquanto a Harumi acabou de responder (ate 45 s), nunca em laco permanente. */
  function ensureStop() {
    if (stopBtn) return;
    stopBtn = el('button', 'hl-vc-stop', 'Parar a fala'); stopBtn.type = 'button'; stopBtn.hidden = true;
    stopBtn.addEventListener('click', function () { stopBtn.hidden = true; api('/linux/voice-stop', {}); });
    document.body.appendChild(stopBtn);
  }
  function watch() {
    pollUntil = Date.now() + 45000;
    if (pollTimer) return;
    ensureStop();
    (function tick() {
      refresh().then(function () {
        if (Date.now() > pollUntil && !(last && last.speaking)) { pollTimer = 0; if (stopBtn) stopBtn.hidden = true; return; }
        pollTimer = setTimeout(tick, 1000);
      });
    })();
  }

  function build() {
    var box = el('div', 'hl-vc');
    stateEl = el('p', 'hl-vc-state', 'Verificando a voz…'); stateEl.setAttribute('role', 'status');
    tog = el('button', 'hl-vc-btn', 'Voz ligada'); tog.type = 'button'; tog.setAttribute('role', 'switch'); tog.setAttribute('aria-checked', 'true');
    tog.addEventListener('click', function () {
      var off = tog.getAttribute('aria-checked') === 'true';
      api('/linux/voice-config', { off: off }).then(refresh);
    });
    var test = el('button', 'hl-vc-btn', 'Testar voz'); test.type = 'button';
    test.addEventListener('click', function () { api('/linux/voice-say', { text: TEST_TEXT }).then(function () { setTimeout(watch, 300); }); });
    var stop = el('button', 'hl-vc-btn', 'Parar a fala'); stop.type = 'button';
    stop.addEventListener('click', function () { api('/linux/voice-stop', {}).then(refresh); });
    var qwrap = el('div', 'hl-vc-q'); qwrap.setAttribute('role', 'group'); qwrap.setAttribute('aria-label', 'Qualidade da voz');
    QUALITY.forEach(function (q) {
      var b = el('button', 'hl-vc-btn', q.label); b.type = 'button'; b.dataset.steps = String(q.steps); b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () { api('/linux/voice-config', { steps: q.steps }).then(refresh); });
      qBtns.push(b); qwrap.appendChild(b);
    });
    noteEl = el('p', 'hl-vc-note', 'Mais natural demora mais para começar a falar. Sem a voz, a Harumi continua respondendo por texto.');
    [stateEl, tog, test, stop, qwrap, noteEl].forEach(function (n) { box.appendChild(n); });
    return box;
  }

  function start() {
    var L = window.harumiLinux;
    if (L && L.addSettingsSection) { L.addSettingsSection('Voz da Harumi', build()); refresh(); }
    // mostra o botao de parar quando a Harumi responde
    var prev = window.harumiMessage;
    if (typeof prev === 'function') {
      window.harumiMessage = function (role) {
        var r = prev.apply(this, arguments);
        if (role === 'Harumi') watch();
        return r;
      };
    }
    // tocar no microfone, enviar ou abrir conversa nova corta a fala
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('#listen, #voice-home, #send-question, #ck-chat') : null;
      if (t) api('/linux/voice-stop', {});
    }, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
