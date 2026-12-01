/* Aviso quando a IA local e pausada por calor (e quando volta). Consulta /linux/thermal.
   - Mudanca de estado: aviso passageiro em #message (8 s).
   - Condicao ativa (pausada, parando ou falha): selo fixo #thermal-badge, com texto (nao so cor), ate a condicao acabar.
   "IA pausada" so aparece quando o servidor CONFIRMOU a parada (paused); antes disso e "parando". */
(function () {
  'use strict';
  var last = null;
  function say(text) {
    var m = document.getElementById('message'); if (!m) return;
    m.textContent = text; m.hidden = false; clearTimeout(say.t); say.t = setTimeout(function () { m.hidden = true; }, 8000);
  }
  function badge(text) {
    var b = document.getElementById('thermal-badge');
    if (!text) { if (b) b.hidden = true; return; }
    if (!b) {
      b = document.createElement('div');
      b.id = 'thermal-badge'; b.setAttribute('role', 'status');
      b.style.cssText = 'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:9000;padding:6px 12px;' +
        'border-radius:999px;background:#5a3a22;color:#f6e3cf;font:600 14px system-ui,sans-serif;pointer-events:none;' +
        'max-width:90vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
      document.body.appendChild(b);
    }
    b.textContent = text; b.hidden = false;
  }
  function kind(j) { return j.paused ? 'paused' : (j.stopping ? 'stopping' : 'on'); }
  function poll() {
    fetch('/linux/thermal').then(function (r) { return r.json(); }).then(function (j) {
      if (!j || j.ok !== true) return;
      var k = kind(j), t = j.tempC != null ? ' (' + j.tempC + ' °C)' : '';
      if (k !== last) {
        if (k === 'paused') say('IA pausada por calor' + t + '. Volta sozinha quando a placa esfriar.');
        else if (k === 'stopping') say('Placa quente' + t + ': pausando a IA.');
        else if (last === 'paused') say('IA religada: a placa esfriou.');
      }
      last = k;
      if (k === 'paused') badge('IA pausada por calor' + t);
      else if (k === 'stopping') badge(j.error ? 'Calor: ' + j.error : 'Pausando a IA por calor' + t);
      else badge(j.error ? 'Controle térmico: ' + j.error : '');
    }).catch(function () { /* servidor indisponivel: tenta de novo */ });
  }
  function start() { poll(); setInterval(poll, 15000); window.addEventListener('hl-resync', poll); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
