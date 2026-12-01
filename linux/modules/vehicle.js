/* Harumi OS: painel lateral no estilo das centrais modernas (velocidade grande, proximidade, motor, bateria, pneus)
   e a aba do carro com todos os modulos de hardware. Dados reais de /linux/vehicle (plugins/vehicle.py),
   dos eventos hl-fix (GPS) e hl-status (placa, internet, IA). Sem dado, mostra "—" e o que falta instalar. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function icon(id) {
    var s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use');
    s.setAttribute('class', 'ck-ico'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    u.setAttribute('href', '#' + id); s.appendChild(u); return s;
  }
  function svg(tag, attrs) { var e = document.createElementNS(NS, tag); Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); }); return e; }
  function post(path, body) {
    return fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); });
  }
  function notify(t) { var m = document.getElementById('message'); if (m) { m.textContent = t; m.hidden = false; setTimeout(function () { m.hidden = true; }, 4000); } }

  // Icones proprios (mesmo traco dos icones ck-*): termometro, conta-giros, bateria, pneu, gravacao, radar.
  var ICONS = {
    'hl-temp': '<path d="M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0z"/><path d="M12 9v7"/>',
    'hl-rpm': '<path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4-5"/>',
    'hl-battery': '<rect x="3" y="7" width="18" height="12" rx="2"/><path d="M7 7V5h3v2M14 7V5h3v2M7 13h4M15 11v4M13 13h4"/>',
    'hl-tire': '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 4v5M12 15v5M4 12h5M15 12h5"/>',
    'hl-rec': '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/><circle cx="9.5" cy="12" r="2" fill="currentColor"/>',
    'hl-radar': '<path d="M5 19a10 10 0 0 1 0-14M8 16a6 6 0 0 1 0-8"/><path d="M19 19a10 10 0 0 0 0-14M16 16a6 6 0 0 0 0-8"/><circle cx="12" cy="12" r="1.5"/>'
  };
  function sprite() {
    var s = svg('svg', { 'aria-hidden': 'true', focusable: 'false' }); s.setAttribute('hidden', '');
    Object.keys(ICONS).forEach(function (id) {
      var sym = svg('symbol', { id: id, viewBox: '0 0 24 24' });
      var g = svg('g', { fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
      // conteudo fixo deste arquivo (nao vem de fora): monta os elementos a partir do texto acima
      var tmp = new DOMParser().parseFromString('<svg xmlns="' + NS + '">' + ICONS[id] + '</svg>', 'image/svg+xml').documentElement;
      // importNode COPIA o no; por isso percorre uma lista fixa (um while em tmp.firstChild nunca terminaria).
      Array.prototype.slice.call(tmp.childNodes).forEach(function (n) { g.appendChild(document.importNode(n, true)); });
      sym.appendChild(g); s.appendChild(sym);
    });
    document.body.appendChild(s);
  }

  var V = null, fixAt = 0, fixSrc = '', status = {};
  var pane, P = {}, grid, G = {};

  /* ---------- Painel lateral ---------- */
  function buildPane() {
    pane = el('aside', 'hl-pane'); pane.id = 'hl-pane'; pane.setAttribute('aria-label', 'Painel do motorista');
    var head = el('div', 'hl-pane-head');
    head.appendChild(el('strong', '', 'Subaru Impreza')); head.appendChild(el('span', '', '1993 · EJ18'));
    pane.appendChild(head);

    var hero = el('div', 'hl-pane-speed');
    P.speed = el('b', '', '—'); hero.appendChild(P.speed);
    var u = el('div', 'hl-pane-unit'); u.appendChild(el('span', '', 'km/h')); P.src = el('span', 'hl-pane-src', 'sem GPS'); u.appendChild(P.src);
    hero.appendChild(u); pane.appendChild(hero);

    pane.appendChild(buildProx());

    var tiles = el('div', 'hl-pane-tiles');
    P.agua = qtile(tiles, 'hl-temp', 'Água');
    P.rpm = qtile(tiles, 'hl-rpm', 'Rotação');
    P.bat = qtile(tiles, 'hl-battery', 'Bateria');
    P.pneus = qtile(tiles, 'hl-tire', 'Pneus');
    pane.appendChild(tiles);

    var chips = el('div', 'hl-pane-chips');
    P.gps = chip(chips, 'ck-compass', 'GPS'); P.net = chip(chips, 'ck-wifi', 'Internet');
    P.ia = chip(chips, 'ck-harumi', 'IA'); P.placa = chip(chips, 'ck-settings', 'Placa');
    pane.appendChild(chips);

    var open = el('button', 'hl-pane-open'); open.type = 'button';
    open.appendChild(icon('ck-car')); open.appendChild(el('span', '', 'Painel do carro'));
    open.addEventListener('click', function () { var b = document.querySelector('.hl-dock-car'); if (b) b.click(); });
    pane.appendChild(open);
    document.body.appendChild(pane);
  }
  function qtile(box, ico, label) {
    var t = el('div', 'hl-qtile'); var i = el('span', 'hl-qtile-ico'); i.appendChild(icon(ico)); t.appendChild(i);
    var tx = el('div', 'hl-qtile-text'); tx.appendChild(el('span', '', label)); var v = el('b', '', '—'); tx.appendChild(v);
    var m = el('small', 'hl-qtile-meta', ''); tx.appendChild(m); t.appendChild(tx);
    box.appendChild(t); return { box: t, v: v, m: m, label: label };
  }
  function chip(box, ico, label) {
    var c = el('span', 'hl-chip'); c.appendChild(icon(ico)); var t = el('span', '', label); c.appendChild(t);
    box.appendChild(c); return { box: c, t: t, label: label };
  }
  // f = {text, meta, state} de fresh(): o estado aparece em texto tambem (sem sensor, aguardando, ha 20 s), nao so na cor
  function setQ(q, f) {
    q.v.textContent = f.text; q.m.textContent = f.state === 'ok' ? '' : f.meta; q.box.dataset.state = f.state;
    q.box.setAttribute('aria-label', q.label + ': ' + f.text + (f.state === 'ok' ? '' : ', ' + f.meta));
  }
  var COMPACT = window.matchMedia('(min-width:900px) and (max-width:1279px), (min-width:900px) and (max-height:760px)');
  function setChip(c, text, state) {
    // na tela pequena o icone ja diz o que e: mostra so o valor (o leitor de tela recebe o texto completo)
    c.t.textContent = COMPACT.matches ? text : c.label + ' · ' + text;
    c.box.setAttribute('aria-label', c.label + ': ' + text); c.box.dataset.state = state || '';
  }

  // Vista de cima (esquematica) com 4 setores de proximidade: frente, tras, esquerda, direita.
  function buildProx() {
    var wrap = el('div', 'hl-prox');
    var s = svg('svg', { viewBox: '0 0 200 240', 'class': 'hl-prox-svg', role: 'img', 'aria-label': 'Sensores de proximidade' });
    P.zones = {
      frente: svg('path', { d: 'M60 52 Q100 18 140 52', 'class': 'zone' }),
      tras: svg('path', { d: 'M60 188 Q100 222 140 188', 'class': 'zone' }),
      esq: svg('path', { d: 'M48 70 Q30 120 48 170', 'class': 'zone' }),
      dir: svg('path', { d: 'M152 70 Q170 120 152 170', 'class': 'zone' })
    };
    Object.keys(P.zones).forEach(function (k) { s.appendChild(P.zones[k]); });
    s.appendChild(svg('rect', { x: 66, y: 58, width: 68, height: 124, rx: 22, 'class': 'body' }));
    s.appendChild(svg('rect', { x: 74, y: 84, width: 52, height: 26, rx: 8, 'class': 'glass' }));
    s.appendChild(svg('rect', { x: 74, y: 140, width: 52, height: 22, rx: 8, 'class': 'glass' }));
    wrap.appendChild(s);
    P.proxNote = el('p', 'hl-prox-note', 'Proximidade: sem sensor');
    wrap.appendChild(P.proxNote);
    return wrap;
  }

  /* ---------- Frescor das leituras ----------
     Cada leitura mostra valor, unidade, origem e frescor. Sem sensor, aguardando a primeira leitura e leitura antiga
     sao estados diferentes, com texto (nao so cor). Se o sensor parar de responder, a ultima leitura continua na tela
     com "ultima leitura ha N s". */
  var seen = {};
  function age(ms) {
    var s = Math.round(ms / 1000);
    return s < 60 ? s + ' s' : s < 3600 ? Math.round(s / 60) + ' min' : Math.round(s / 3600) + ' h';
  }
  // installed: o sensor existe; text: valor formatado (null = sem leitura agora). Devolve {text, meta, state}.
  function fresh(key, installed, text) {
    var now = Date.now();
    if (text != null) { seen[key] = { text: text, at: now }; return { text: text, meta: 'agora', state: 'ok' }; }
    var s = seen[key];
    if (s && now - s.at > 2000) return { text: s.text, meta: 'última leitura há ' + age(now - s.at), state: 'stale' };
    if (s) return { text: s.text, meta: 'agora', state: 'ok' };
    if (!installed) return { text: '—', meta: 'sem sensor', state: 'none' };
    return { text: '—', meta: 'aguardando 1ª leitura', state: 'wait' };
  }
  function readings(v) {
    var mo = v.motor || {}, bat = v.bateria || {}, pn = v.pneus || {}, prox = v.proximidade || {};
    var ecu = mo.estado === 'conectado', tpms = !!pn.pneus || pn.estado === 'conectado';
    var r = {
      rpm: fresh('rpm', ecu, mo.rpm != null ? mo.rpm + ' rpm' : null),
      agua: fresh('agua', ecu, mo.aguaC != null ? mo.aguaC + ' °C' : null),
      kmh: fresh('kmh', ecu, mo.kmh != null ? mo.kmh + ' km/h' : null),
      bat: fresh('bat', !!bat.estado && bat.estado !== 'nao_instalado', bat.volts != null ? bat.volts.toFixed(1).replace('.', ',') + ' V' : null),
      prox: fresh('prox', prox.estado === 'conectado', prox.setores ? 'ativa' : null),
      pneus: {}
    };
    var tires = ['de', 'dd', 'te', 'td'].map(function (k) {
      r.pneus[k] = fresh('pn-' + k, tpms, pn.pneus && pn.pneus[k] != null ? pn.pneus[k] + ' psi' : null);
      return r.pneus[k];
    });
    var okT = tires.filter(function (x) { return x.state === 'ok'; }).length;
    r.pneuResumo = okT === 4 ? { text: 'ok', meta: 'agora', state: 'ok' } : { text: tires[0].state === 'stale' ? '?' : '—', meta: tires[0].meta, state: tires[0].state };
    if (bat.volts != null && bat.estado && bat.estado !== 'ok') { r.bat.state = 'warn'; r.bat.meta = 'tensão ' + lab(bat.estado); }
    return r;
  }

  /* ---------- Aba do carro: uso diario em cima, configuracao recolhida embaixo ---------- */
  function section(parent, title, ico, cls) {
    var c = el('section', 'hl-vcard' + (cls ? ' ' + cls : '')); var h = el('h3'); h.appendChild(icon(ico)); h.appendChild(el('span', '', title));
    c.appendChild(h); var body = el('div', 'hl-vbody'); c.appendChild(body); parent.appendChild(c); return body;
  }
  function row(body, label) {
    var r = el('div', 'hl-vrow'); r.appendChild(el('span', '', label)); var v = el('b', '', '—'); r.appendChild(v); body.appendChild(r); return v;
  }
  // Linha de leitura: rotulo e origem a esquerda; valor e frescor a direita (duas linhas fixas: a tela nao pula).
  function rrow(body, label, origem) {
    var r = el('div', 'hl-vread'); var l = el('div', 'hl-vread-l'); l.appendChild(el('span', '', label)); l.appendChild(el('small', '', origem));
    var rt = el('div', 'hl-vread-r'); var v = el('b', '', '—'), m = el('small', '', '—'); rt.appendChild(v); rt.appendChild(m);
    r.appendChild(l); r.appendChild(rt); body.appendChild(r); return { box: r, v: v, m: m };
  }
  function setR(x, f) { x.v.textContent = f.text; x.m.textContent = f.meta; x.box.dataset.state = f.state; }
  function note(body) { var n = el('p', 'hl-vnote'); body.appendChild(n); return n; }
  function portSelect(body, key, label) {
    var lab = el('label', 'hl-vsel'); lab.appendChild(el('span', '', label));
    var s = el('select'); s.addEventListener('change', function () {
      post('/linux/vehicle-set', { chave: key, valor: s.value || null }).then(function (j) { if (j.ok) render(j); else notify(j.erro || 'Erro'); });
    });
    lab.appendChild(s); body.appendChild(lab); return s;
  }
  function fillPorts(s, ports, cur) {
    if (document.activeElement === s) return; // nao refaz a lista enquanto o motorista escolhe
    s.textContent = '';
    var o = el('option', '', ports.length ? 'Escolher porta…' : 'Nenhuma porta USB-serial'); o.value = ''; s.appendChild(o);
    ports.forEach(function (p) { var op = el('option', '', p.id + ' (' + p.dev + ')'); op.value = p.id; if (p.id === cur) op.selected = true; s.appendChild(op); });
    s.disabled = !ports.length;
  }
  function buildGrid(carView) {
    var stage = carView.querySelector('.hl-carview-stage'); if (stage) stage.hidden = true;
    grid = el('div', 'hl-vgrid'); carView.appendChild(grid);
    var daily = el('div', 'hl-vdaily'); grid.appendChild(daily);

    var m = section(daily, 'Motor', 'hl-temp');
    G.rpm = rrow(m, 'Rotação', 'ECU · SSM1'); G.agua = rrow(m, 'Água', 'ECU · SSM1'); G.kmhEcu = rrow(m, 'Velocidade', 'ECU · SSM1');

    var b = section(daily, 'Bateria', 'hl-battery');
    G.volts = rrow(b, 'Tensão', 'medidor I2C');

    var t = section(daily, 'Pneus', 'hl-tire');
    G.pneus = {};
    [['de', 'Dianteiro esq.'], ['dd', 'Dianteiro dir.'], ['te', 'Traseiro esq.'], ['td', 'Traseiro dir.']].forEach(function (p) { G.pneus[p[0]] = rrow(t, p[1], 'TPMS Bluetooth'); });

    var p = section(daily, 'Proximidade', 'hl-radar');
    G.prox = rrow(p, 'Sensores', 'radar / ré');

    var d = section(daily, 'Dashcam', 'hl-rec');
    G.dState = row(d, 'Estado');
    var dbtn = el('button', 'hl-vbtn'); dbtn.type = 'button'; dbtn.textContent = 'Ligar gravação'; G.dBtn = dbtn;
    dbtn.addEventListener('click', function () {
      var on = !(V && V.dashcam && V.dashcam.gravando);
      dbtn.disabled = true;
      post('/linux/vehicle-dashcam', { on: on }).then(function (j) { dbtn.disabled = false; if (j.ok) render(j); else notify(j.erro || 'Erro'); })
        .catch(function () { dbtn.disabled = false; notify('Sem resposta da central.'); });
    });
    d.appendChild(dbtn);

    var sys = section(daily, 'Sistema', 'ck-settings');
    G.sGps = row(sys, 'GPS'); G.sNet = row(sys, 'Internet'); G.sIa = row(sys, 'IA local'); G.sPlaca = row(sys, 'Temperatura da placa');

    // Configuracao: portas, papeis das cameras e instrucoes de instalacao. Fechada por padrao.
    var cfgBox = el('details', 'hl-vconfig'); var sum = el('summary'); sum.appendChild(icon('ck-settings')); sum.appendChild(el('span', '', 'Configurar hardware'));
    cfgBox.appendChild(sum); var cg = el('div', 'hl-vconfig-grid'); cfgBox.appendChild(cg); grid.appendChild(cfgBox);
    var cm = section(cg, 'Cabo do motor (SSM1)', 'hl-temp'); G.ssmSel = portSelect(cm, 'ssm1_port', 'Porta do cabo'); G.mNote = note(cm);
    var cb = section(cg, 'Medidor da bateria', 'hl-battery'); G.batSensor = row(cb, 'Sensor'); G.bNote = note(cb);
    var ct = section(cg, 'Sensores dos pneus', 'hl-tire'); G.tNote = note(ct);
    var cc = section(cg, 'Câmeras (ré, 360°, dashcam)', 'ck-camera'); G.camList = el('div', 'hl-vcams'); cc.appendChild(G.camList); G.cNote = note(cc);
    var cd = section(cg, 'Gravações da dashcam', 'hl-rec'); G.dUse = row(cd, 'Espaço usado'); G.dNote = note(cd);
    G.dNote.textContent = 'Grava em blocos de 1 minuto e apaga os mais antigos ao chegar no limite, deixando 1 GB livre no disco. Fica só na placa.';
    var cp = section(cg, 'Sensor de proximidade', 'hl-radar'); G.radarSel = portSelect(cp, 'radar_port', 'Porta do sensor'); G.pNote = note(cp);
    var mic = section(cg, 'Microfone', 'ck-mic'); G.micState = row(mic, 'Estado'); G.micList = note(mic);
  }

  /* ---------- Atualizacao ---------- */
  var LABEL = { nao_instalado: 'não instalado', detectado: 'adaptador detectado', conectado: 'conectado', ok: 'ok',
    aguardando_sensores: 'aguardando sensores', sem_bluetooth: 'sem Bluetooth', baixa: 'baixa', alta: 'alta', erro: 'erro' };
  function lab(s) { return LABEL[s] || s || '—'; }
  function render(v) {
    // O resumo (a cada 5 s) nao traz cameras, microfones nem o uso da dashcam: junta com o ultimo inventario.
    if (!v.cameras) {
      var prev = V || {};
      v = Object.assign({}, prev, v, { dashcam: Object.assign({}, prev.dashcam || {}, v.dashcam || {}) });
    }
    V = v;
    try { window.dispatchEvent(new CustomEvent('hl-vehicle', { detail: v })); } catch (e) { /* sem ouvintes */ }
    var r = readings(v), prox = v.proximidade || {};
    setQ(P.agua, r.agua); setQ(P.rpm, r.rpm); setQ(P.bat, r.bat); setQ(P.pneus, r.pneuResumo);
    P.proxNote.textContent = prox.setores ? 'Proximidade: ativa' : prox.estado === 'nao_instalado' ? 'Proximidade: sem sensor' : 'Proximidade: ' + lab(prox.estado);
    if (!grid) return;
    setR(G.rpm, r.rpm); setR(G.agua, r.agua); setR(G.kmhEcu, r.kmh); setR(G.volts, r.bat); setR(G.prox, r.prox);
    Object.keys(G.pneus).forEach(function (k) { setR(G.pneus[k], r.pneus[k]); });
    var mo = v.motor || {}, bat = v.bateria || {}, pn = v.pneus || {}, dc = v.dashcam || {};
    G.dState.textContent = dc.gravando ? 'gravando' : dc.erro ? dc.erro : 'parada';
    G.dBtn.textContent = dc.gravando ? 'Parar gravação' : 'Ligar gravação';
    G.dBtn.setAttribute('aria-pressed', dc.gravando ? 'true' : 'false');
    G.mNote.textContent = mo.nota || '';
    G.batSensor.textContent = bat.sensor || 'não instalado';
    G.bNote.textContent = bat.volts == null ? 'Instale um medidor INA219/INA226 (I2C) ligado ao 12 V. Normal: 12,4–12,7 V desligado; 13,8–14,6 V com o motor ligado.' : (bat.detalhe || '');
    G.tNote.textContent = pn.nota || '';
    G.pNote.textContent = prox.nota || '';
    if (v.seriais) { fillPorts(G.ssmSel, v.seriais, mo.porta); fillPorts(G.radarSel, v.seriais, prox.porta); }
    if (v.cameras) renderCams(v.cameras);
    if (dc.usadoMB != null) G.dUse.textContent = dc.usadoMB + ' MB de ' + (dc.limiteGB || 8) + ' GB · ' + (dc.arquivos || 0) + ' blocos' + (dc.livreGB != null ? ' · ' + dc.livreGB + ' GB livres no disco' : '');
    if (v.microfone) {
      var mic = v.microfone;
      G.micState.textContent = lab(mic.estado);
      G.micList.textContent = mic.fontes && mic.fontes.length ? 'Entradas: ' + mic.fontes.join(', ') : 'Nenhum microfone encontrado. Sugestão: microfone de lapela USB no teto, perto do retrovisor.';
    }
  }
  var camSig = '';
  function renderCams(cams) {
    var sig = JSON.stringify(cams);
    // sem mudanca, ou o motorista esta escolhendo um papel agora: nao refaz a lista (mantem o foco)
    if (sig === camSig || (document.activeElement && G.camList.contains(document.activeElement))) return;
    camSig = sig;
    G.camList.textContent = '';
    if (!cams.length) { G.cNote.textContent = 'Nenhuma câmera USB encontrada. O kit 360° entra por uma placa de captura USB; a câmera de ré e a dashcam, por USB.'; return; }
    G.cNote.textContent = 'Escolha o papel de cada câmera.';
    cams.forEach(function (c) {
      var lab = el('label', 'hl-vsel'); lab.appendChild(el('span', '', c.nome + ' (' + (c.porta ? 'USB ' + c.porta : c.dev) + ')' + (c.ambigua ? ' · escolha de novo: há duas câmeras iguais' : '')));
      var s = el('select');
      [['nenhum', 'Sem uso'], ['re', 'Câmera de ré'], ['360', 'Visão 360°'], ['dashcam', 'Dashcam']].forEach(function (o) {
        var op = el('option', '', o[1]); op.value = o[0]; if (o[0] === c.papel) op.selected = true; s.appendChild(op);
      });
      s.addEventListener('change', function () {
        post('/linux/vehicle-set', { chave: 'cam_role', valor: { id: c.id, papel: s.value } }).then(function (j) { if (j.ok) { camSig = ''; s.blur(); render(j); } else notify(j.erro || 'Erro'); });
      });
      lab.appendChild(s); G.camList.appendChild(lab);
    });
  }
  function renderStatus() {
    var gpsOk = Date.now() - fixAt < 15000;
    setChip(P.gps, gpsOk ? (fixSrc === 'simulacao' ? 'simulação' : 'ok') : 'sem sinal', gpsOk ? (fixSrc === 'simulacao' ? 'warn' : 'ok') : 'wait');
    setChip(P.net, status.online === false ? 'sem conexão' : status.online ? 'online' : 'verificando', status.online ? 'ok' : 'wait');
    setChip(P.ia, status.llm === false ? 'carregando' : status.llm ? 'pronta' : '—', status.llm ? 'ok' : 'wait');
    setChip(P.placa, status.tempC != null ? status.tempC + ' °C' : '—', status.tempC >= 80 ? 'warn' : status.tempC != null ? 'ok' : 'wait');
    if (!gpsOk) { P.speed.textContent = '--'; P.speed.classList.add('none'); P.src.textContent = 'sem GPS'; }
    if (grid) {
      G.sGps.textContent = gpsOk ? (fixSrc === 'simulacao' ? 'simulação' : 'com sinal') : 'sem sinal';
      G.sNet.textContent = status.online === false ? 'sem conexão · mapa local' : status.online ? 'online' : 'verificando';
      G.sIa.textContent = status.llm === false ? 'carregando' : status.llm ? 'pronta · Qwen 2B' : '—';
      G.sPlaca.textContent = status.tempC != null ? status.tempC + ' °C' : '—';
    }
  }

  /* Consulta: o resumo leve a cada 5 s (so com a tela visivel). O inventario completo (cameras, microfones, portas,
     uso da dashcam) so ao abrir a aba do carro ou quando a assinatura dos dispositivos muda com a aba aberta. */
  var devSig = null, busy = false, needFull = true;
  function carOpen() { var cv = document.getElementById('hl-carview'); return !!(grid && cv && !cv.hidden); }
  function fetchVehicle(full) {
    if (busy) { if (full) needFull = true; return; }
    busy = true;
    fetch(full ? '/linux/vehicle' : '/linux/vehicle?resumo=1').then(function (r) { return r.json(); }).then(function (j) {
      busy = false;
      if (!j.ok) return;
      var changed = devSig !== null && j.dispositivos !== devSig;
      devSig = j.dispositivos;
      if (full) needFull = false; else if (changed) needFull = true;
      render(j);
      if (!full && needFull && carOpen()) fetchVehicle(true);
    }).catch(function () { busy = false; });
  }
  function poll() { if (!document.hidden) fetchVehicle(false); }
  function watchCarView(cv) {
    if (!window.MutationObserver) return;
    new MutationObserver(function () { if (!cv.hidden) fetchVehicle(true); })
      .observe(cv, { attributes: true, attributeFilter: ['hidden'] });
  }

  function start() {
    document.body.classList.add('hl-tesla');
    sprite(); buildPane();
    var tries = 0;
    (function waitCar() {
      var cv = document.getElementById('hl-carview');
      if (cv && !grid) { buildGrid(cv); watchCarView(cv); if (V) render(V); renderStatus(); if (!cv.hidden) fetchVehicle(true); return; }
      if (++tries < 40) setTimeout(waitCar, 250);
    })();
    window.addEventListener('hl-fix', function (e) {
      var f = e.detail || {}, v = Number.isFinite(f.speedMps) ? f.speedMps : f.speed;
      fixAt = Date.now(); fixSrc = f.fonte || '';
      if (Number.isFinite(v)) { P.speed.textContent = Math.round(v * 3.6); P.speed.classList.remove('none'); }
      P.src.textContent = fixSrc === 'simulacao' ? 'GPS · simulação' : 'GPS';
      renderStatus();
    });
    window.addEventListener('hl-status', function (e) { status = e.detail || {}; renderStatus(); });
    renderStatus(); poll();
    document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); });
    window.addEventListener('hl-resync', function () { if (carOpen()) fetchVehicle(true); else poll(); });
    // Tela de 7": o mini-player de musica vai para o pe do painel lateral (como nas centrais modernas) e volta
    // para o lugar original na tela grande.
    var mq = window.matchMedia('(min-width:900px) and (max-width:1279px), (min-width:900px) and (max-height:760px)');
    var home = null;
    function placeMini() {
      var m = document.getElementById('hl-mini'); if (!m) return false;
      // espera o linux-mcu.js colocar o player na fileira de baixo (#hl-bottom-cards) antes de guardar o lugar original
      if (!home && m.parentNode !== pane && (!m.parentNode || m.parentNode.id !== 'hl-bottom-cards')) return false;
      if (!home && m.parentNode !== pane) home = { parent: m.parentNode, next: m.nextSibling };
      if (mq.matches) { if (m.parentNode !== pane) pane.appendChild(m); }
      else if (home && m.parentNode === pane) home.parent.insertBefore(m, home.next && home.next.parentNode === home.parent ? home.next : null);
      return true;
    }
    (function waitMini(n) { if (!placeMini() && n < 40) setTimeout(function () { waitMini(n + 1); }, 250); })(0);
    if (mq.addEventListener) mq.addEventListener('change', placeMini);
    setInterval(function () { poll(); renderStatus(); }, 5000);
    // O mapa ocupa so a area a direita do painel: avisa o MapLibre que o tamanho mudou.
    setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 300);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
