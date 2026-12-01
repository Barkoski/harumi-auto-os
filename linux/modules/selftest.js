/* Checar a central: botao em Ajustes que roda o autoteste (plugins/selftest.py) e mostra a lista de itens.
   Roda SO quando o botao e tocado; depois do toque consulta o resultado a cada 1,5 s por no maximo 30 s. */
(function () {
  'use strict';
  var ICON = { ok: '✓', aviso: '!', falta: '✕', erro: '✕' };
  var LABEL = { ok: 'OK', aviso: 'Atenção', falta: 'Não ligado', erro: 'Com problema' };
  var btn, sum, list, note, polling = null;

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function api(path, body) {
    var opt = body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
    return fetch(path, opt).then(function (r) { return r.json().catch(function () { return {}; }); }).catch(function () { return null; });
  }

  function when(ts) {
    var d = new Date(ts * 1000);
    return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  function render(j) {
    list.textContent = '';
    if (!j || j.estado === 'nunca' || !j.itens) {
      sum.textContent = j && j.rodando ? 'Checando…' : 'A central ainda não foi checada.';
      return;
    }
    var r = j.resumo || {};
    var bad = (r.falta || 0) + (r.erro || 0), warn = r.aviso || 0;
    sum.textContent = (j.rodando ? 'Checando de novo… Último resultado: ' : '') +
      (bad ? bad + ' item(ns) pedem ação' : (warn ? 'Tudo certo, com ' + warn + ' aviso(s)' : 'Tudo certo')) +
      ' · ' + (r.ok || 0) + ' ok · ' + when(j.fim);
    j.itens.forEach(function (it) {
      var st = ICON[it.status] ? it.status : 'erro';
      var li = el('li', 'hl-st-item hl-st-' + st); li.tabIndex = 0;
      var icon = el('span', 'hl-st-icon', ICON[st]); icon.setAttribute('aria-hidden', 'true');
      var head = el('div', 'hl-st-head', it.nome);
      head.appendChild(el('span', 'hl-st-tag', LABEL[st]));
      li.appendChild(icon); li.appendChild(head);
      li.appendChild(el('p', 'hl-st-txt', it.texto));
      if (it.o_que_fazer && st !== 'ok') li.appendChild(el('p', 'hl-st-fix', 'O que fazer: ' + it.o_que_fazer));
      if (it.codigo && st !== 'ok') li.appendChild(el('p', 'hl-st-cod', 'Teste da matriz: ' + it.codigo));
      list.appendChild(li);
    });
  }

  function stopPoll() { if (polling) { clearTimeout(polling); polling = null; } }
  function done() { btn.disabled = false; btn.textContent = 'Checar a central'; }

  function poll(t0) {
    api('/linux/selftest').then(function (j) {
      if (j) render(j);
      if (j && !j.rodando) { done(); return; }
      if (Date.now() - t0 > 30000) { done(); note.textContent = 'A checagem está demorando mais que o normal. Toque de novo em instantes.'; return; }
      polling = setTimeout(function () { poll(t0); }, 1500);
    });
  }

  function run() {
    stopPoll(); btn.disabled = true; btn.textContent = 'Checando…'; note.textContent = '';
    api('/linux/selftest-run', {}).then(function (j) {
      if (!j || !j.ok) { done(); note.textContent = 'Não consegui falar com a central. Tente de novo.'; return; }
      poll(Date.now());
    });
  }

  function build() {
    var box = el('div', 'hl-st');
    box.appendChild(el('p', 'hl-st-note', 'Confere serviços, IA, mapas, câmeras, GPS, som e disco. Leva até 20 segundos e só roda quando você toca no botão.'));
    btn = el('button', 'hl-st-btn', 'Checar a central'); btn.type = 'button'; btn.addEventListener('click', run);
    sum = el('p', 'hl-st-sum', 'A central ainda não foi checada.'); sum.setAttribute('role', 'status');
    note = el('p', 'hl-st-note', ''); note.setAttribute('role', 'alert');
    list = el('ul', 'hl-st-list');
    box.appendChild(btn); box.appendChild(sum); box.appendChild(note); box.appendChild(list);
    return box;
  }

  function start() {
    var L = window.harumiLinux;
    if (!L || !L.addSettingsSection) return;
    L.addSettingsSection('Checar a central', build());
    api('/linux/selftest').then(function (j) { if (j) render(j); if (j && j.rodando) { btn.disabled = true; btn.textContent = 'Checando…'; poll(Date.now()); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
