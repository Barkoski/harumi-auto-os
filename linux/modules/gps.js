/* Modulo GPS: recebe os fixes do plugins/gps.py (gpsd ou simulador) e os entrega a pagina.
   Caminhos de entrada: SSE (harumiGpsFix, via linux-bridge.js) e, de reserva, GET /linux/gps a cada 2 s.
   Saida: window.harumiNav.fix(f) (e o que o mapa usa; o gancho de linux-layout.js ja emite 'hl-fix' nesse caso).
   Se o gancho ainda nao estiver ativo, este modulo emite 'hl-fix' por conta propria. */
(function () {
  'use strict';
  var lastSeq = 0, lastSession = null, oldSessions = [], lastSseAt = 0, lastFixAt = 0, lastSource = null, state = { sim: false, gpsd: false, fonte: null };
  var badge, statusEl, switchEl;

  /* Sem GPS: aviso no mapa com duas acoes claras (usar a ultima regiao conhecida, com a idade dela, ou escolher a
     cidade na busca). A ultima regiao e guardada so neste aparelho, arredondada (~1 km), nunca da simulacao, e
     entra no "Apagar dados" da Privacidade (prefixo hl.). */
  var REGION_KEY = 'hl.lastRegion.v1', savedAt = 0, noGps, noGpsText, useLast, startedAt = Date.now(), dismissed = false;
  function loadRegion() { try { var r = JSON.parse(localStorage.getItem(REGION_KEY)); return r && Number.isFinite(r.lat) && Number.isFinite(r.lon) ? r : null; } catch (e) { return null; } }
  function saveRegion(f) {
    if (f.fonte === 'simulacao' || Date.now() - savedAt < 60000) return;
    savedAt = Date.now();
    try { localStorage.setItem(REGION_KEY, JSON.stringify({ lat: Math.round(f.lat * 100) / 100, lon: Math.round(f.lon * 100) / 100, at: Date.now() })); } catch (e) { /* sem storage */ }
  }
  function ago(ms) {
    var m = Math.round(ms / 60000);
    if (m < 60) return 'há ' + Math.max(1, m) + ' min';
    var h = Math.round(m / 60); if (h < 48) return 'há ' + h + ' h';
    return 'há ' + Math.round(h / 24) + ' dias';
  }
  function buildNoGps() {
    noGps = el('div', 'hl-nogps'); noGps.setAttribute('role', 'status'); noGps.hidden = true;
    noGpsText = el('p', 'hl-nogps-text', 'Sem GPS.');
    var row = el('div', 'hl-nogps-actions');
    useLast = el('button', 'hl-nogps-btn', 'Usar última região'); useLast.type = 'button';
    useLast.addEventListener('click', function () {
      var r = loadRegion(), rm = window.harumiRoadMap;
      if (r && rm && rm.center) rm.center(r.lat, r.lon, 11);
      dismissed = true; renderNoGps();
    });
    var pick = el('button', 'hl-nogps-btn', 'Escolher cidade'); pick.type = 'button';
    pick.addEventListener('click', function () {
      var d = document.getElementById('nav-dest');
      dismissed = true; renderNoGps();
      if (d) { d.focus(); if (window.harumiKeyboard) window.harumiKeyboard.open(d, false); }
    });
    var close = el('button', 'hl-nogps-x', '×'); close.type = 'button'; close.setAttribute('aria-label', 'Fechar aviso sem GPS');
    close.addEventListener('click', function () { dismissed = true; renderNoGps(); });
    row.appendChild(useLast); row.appendChild(pick);
    noGps.appendChild(close); noGps.appendChild(noGpsText); noGps.appendChild(row);
    var host = document.querySelector('#road-map .ck-left');
    (host || document.body).appendChild(noGps);
    if (!host) noGps.classList.add('floating');
  }
  function renderNoGps() {
    if (!noGps) return;
    var fixOk = Date.now() - lastFixAt < 15000;
    if (fixOk) dismissed = false; // GPS voltou: o aviso pode aparecer de novo numa proxima perda
    var show = !fixOk && !dismissed && Date.now() - startedAt > 8000 && !document.body.classList.contains('hl-nav-on');
    var r = loadRegion();
    noGpsText.textContent = r ? 'Sem GPS. O mapa não sabe onde o carro está. Última região conhecida: ' + ago(Date.now() - r.at) + '.'
                              : 'Sem GPS. O mapa não sabe onde o carro está.';
    useLast.hidden = !r;
    if (noGps.hidden === show) noGps.hidden = !show;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  // Deduplica por (sessao, seq). A sessao muda quando o servidor reinicia e o seq recomeca do 1: a primeira posicao da
  // sessao nova e aceita na hora; respostas atrasadas de uma sessao anterior sao descartadas.
  function accept(fix) {
    var s = fix.sessao || null, q = Number.isFinite(fix.seq) ? fix.seq : 0;
    if (s && s !== lastSession) {
      if (oldSessions.indexOf(s) >= 0) return false;
      if (lastSession) { oldSessions.push(lastSession); if (oldSessions.length > 8) oldSessions.shift(); }
      lastSession = s; lastSeq = q;
      return true;
    }
    if (q && q <= lastSeq) return false; // ja aplicado (SSE e polling podem repetir)
    if (q) lastSeq = q;
    return true;
  }

  function apply(fix) {
    if (!fix || !Number.isFinite(fix.lat) || !Number.isFinite(fix.lon)) return;
    if (!accept(fix)) return;
    lastFixAt = Date.now(); lastSource = fix.fonte || null;
    saveRegion(fix);
    var h = Number.isFinite(fix.heading) ? fix.heading : null;
    var f = { lat: fix.lat, lon: fix.lon, speedMps: Number.isFinite(fix.speedMps) ? fix.speedMps : 0,
              heading: h, bearing: h == null ? -1 : h, quality: 'OK', fonte: fix.fonte || null };
    var nav = window.harumiNav;
    if (nav && typeof nav.fix === 'function') {
      // o gancho de linux-layout.js (__hlWrapped) ja dispara 'hl-fix' dentro de nav.fix
      if (!nav.__hlWrapped) window.dispatchEvent(new CustomEvent('hl-fix', { detail: f }));
      try { nav.fix(f); } catch (e) { console.warn('gps nav.fix', e); }
    } else {
      window.dispatchEvent(new CustomEvent('hl-fix', { detail: f }));
    }
    renderBadge(); renderNoGps();
  }

  // Chamada pelo servidor por SSE: {fn:'harumiGpsFix', args:[fix]}
  window.harumiGpsFix = function (fix) { lastSseAt = Date.now(); apply(fix); };

  function renderBadge() {
    if (!badge) return;
    var on = lastSource === 'simulacao' && Date.now() - lastFixAt < 10000;
    badge.hidden = !on;
  }

  function renderStatus() {
    if (!statusEl) return;
    var txt;
    if (state.fonte === 'gpsd') txt = 'Sinal do gpsd (GPS real).';
    else if (state.fonte === 'simulacao') txt = 'Usando o SIMULADOR. A posição não é real.';
    else if (state.gpsd) txt = 'gpsd conectado, aguardando posição (sem fix).';
    else txt = 'Sem sinal: gpsd não encontrado (nova tentativa a cada 30 s).';
    statusEl.textContent = txt;
    if (switchEl) {
      switchEl.setAttribute('aria-checked', state.sim ? 'true' : 'false');
      switchEl.textContent = state.sim ? 'Simulador ligado' : 'Simulador desligado';
      switchEl.classList.toggle('on', !!state.sim);
    }
  }

  function poll() {
    fetch('/linux/gps', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j) return;
      state = { sim: !!j.sim, gpsd: !!j.gpsd, fonte: j.fonte || null };
      // reserva: so aplica por aqui se o SSE esta calado
      if (j.fix && j.fonte && Date.now() - lastSseAt > 3000) apply(j.fix);
      renderStatus(); renderBadge();
    }).catch(function () { /* servidor fora: tenta no proximo ciclo */ });
  }

  function toggleSim() {
    if (!window.HarumiNative || !window.HarumiNative.dispatch) return;
    window.HarumiNative.dispatch('gps.sim', state.sim ? 'off' : 'on');
    setTimeout(poll, 400);
  }

  function build() {
    badge = el('div', 'hl-gps-badge', 'SIMULAÇÃO');
    badge.setAttribute('role', 'status'); badge.hidden = true;
    document.body.appendChild(badge);

    var box = el('div', 'hl-gps-box');
    statusEl = el('p', 'hl-gps-status', 'Verificando o GPS…');
    switchEl = el('button', 'hl-gps-switch', 'Simulador desligado');
    switchEl.type = 'button'; switchEl.setAttribute('role', 'switch'); switchEl.setAttribute('aria-checked', 'false');
    switchEl.addEventListener('click', toggleSim);
    var hint = el('p', 'hl-gps-hint', 'O simulador percorre um trajeto fixo no centro de Londrina, só para testar sem GPS. Enquanto ligado, aparece o selo SIMULAÇÃO no topo.');
    box.appendChild(statusEl); box.appendChild(switchEl); box.appendChild(hint);
    var api = window.harumiLinux;
    if (api && api.addSettingsSection) api.addSettingsSection('GPS', box);

    poll(); setInterval(poll, 2000);
    window.addEventListener('hl-resync', poll);
    setInterval(function () { renderBadge(); renderNoGps(); }, 2000);
    (function waitMap(n) { if (document.querySelector('#road-map .ck-left') || n > 40) { buildNoGps(); renderNoGps(); } else setTimeout(function () { waitMap(n + 1); }, 250); })(0);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
