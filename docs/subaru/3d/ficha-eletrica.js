/* Referência do preparador. Dimensões na ordem largura × profundidade × altura. */
window.HarumiTech=(() => {
  const orion='https://www.victronenergy.com/media/pg/Orion_XS_12-12-50A_DC-DC_battery_charger/en/';
  const bikelete='https://www.bikelete.com/produto/kit-4-bateria-bikelete-12v-15ah-ciclo-profundo-bike-eletrica';
  const items={
    bat:['Bikelete ciclo profundo','12 V / 15 Ah por unidade · 151 × 99 × 103 mm totais conforme ficha oficial do kit PN100400.','B01–B04. Conferir modelo, medidas, polaridade, tipo de borne e ficha de carga no lote. Quatro unidades equivalentes em paralelo, com F11–F14 individuais.',bikelete],
    charger:['Victron Orion XS 12/12-50 A','123,1 × 40 × 137,3 mm · quatro furos Ø 4,3 mm em malha 109,3 × 113 mm · IP65 · entrada 9–17 V · ajuste de 1–50 A.','IN+, GND, OUT+ e remoto H–L. Ajustar o perfil e os limites após verificar bateria e alternador. Montar conforme manual, fora do fluxo de exaustão do banco.',orion+'technical-data.html#enclosure-dimensions'],
    opi:['Orange Pi 5 base','RK3588S · placa de 100 × 62 mm · alimentação USB-C 5 V / 4 A.','A altura depende do dissipador e NVMe. Medir 5 V no conector sob carga.', 'http://www.orangepi.org/html/hardWare/computerAndMicrocontrollers/details/Orange-Pi-5.html'],
    fan80:['Noctua NF-A8 5V PWM','80 × 80 × 25 mm sem borrachas · furação 71,5 × 71,5 mm · conector de 4 vias · 5 V.','Duas unidades na caixa da central. Uma insufla e a outra extrai. Confirmar sentido no corpo e pinos GND, +5 V, tacômetro e PWM na ficha.', 'https://www.noctua.at/en/products/nf-a8-5v-pwm/specifications'],
    tela:['Tela do painel','Modelo renderizado de 13,3″ · tela Hamtysan de 10,1″ em avaliação.','Para a Hamtysan candidata, confirmar 1024 × 600, alimentação pela etiqueta, conectores, touch no Ubuntu e medidas com os plugues antes de imprimir o suporte.', 'https://www.mercadolivre.com.br/monitor-hamtysan-raspberry-pi-touchscreen-10-inch-hdmi/p/MLB2064640461'],
    conv:['Conversor automotivo da central','Entrada do banco de 12 V · saída regulada de 5 V.','O anúncio ou carcaça de 10 A não é dimensionamento do ramal. Verificar corrente contínua, proteção contra transientes, queda e teste térmico com a central.'],
    plus:['Barramento positivo B+','Positivo protegido da configuração selecionada e vias para recarga, cargas e térmico.','Selecionar corrente, bornes, capa e capacidade de suportar curto conforme o banco. Modelo dimensional de referência.'],
    minus:['Barramento negativo B−','Quatro retornos equivalentes e uma saída para o lado bateria do shunt.','Reservar o lado bateria para os retornos das quatro unidades.'],
    returns:['Barramento de retornos','Lado sistema do shunt · negativos das cargas, carregador e referência de massa.','Dimensionar retorno e ligação ao veículo antes de usar o chassi.'],
    shunt:['Shunt do banco','Bornes de potência BAT− e SYS−.','Confirmar corrente nominal, interface do monitor e instruções de ligação.'],
    supervisao:['Interface de supervisão CAN','Módulo de referência · J1 telemetria de 4 vias, J2 aviso de 2 vias, J3 extensão de 6 vias.','Valide níveis, referência e proteção de entrada. Dimensione a alimentação pelo regulador do nó traseiro. Usar o F26.','https://www.victronenergy.com/media/pg/SmartShunt/en/interfacing.html'],
    shuntSystem:['Shunt do banco','Borne SYS− no lado das cargas.','O retorno do Orion e dos ramais passa pelo lado sistema.'],
    k01:['Contator de recarga','Contato de potência normalmente aberto · bobina conforme unidade.','Confirmar corrente em DC, supressão da bobina e comando fail-safe. ACC é sinal de chave. Para habilitar recarga, validar sinal de motor rodando.'],
    k20:['Contator das cargas','Contato de potência em DC.','Confirmar comando, corrente de partida e corte após desligamento ordenado da central.'],
    dry:['Relé de contato seco','Contato normalmente aberto para o remoto H–L do Orion.','Usar o diagrama de remoto do fabricante. Validar abertura na perda de motor, falha térmica ou perda de alimentação de controle.',orion+'installation.html'],
    s20:['Chave seccionadora DC','Seccionamento manual do quadro de cargas.','Selecionar tensão, capacidade de condução e seccionamento DC. A recarga e o térmico têm ramais independentes.'],
    cutoff:['Proteção de descarga','Supervisor de subtensão.','Representado como supervisor que mede a tensão e atua no comando de K20. Fechar proteção da derivação, interface e limiar sob carga.'],
    auxbus:['Quadro de distribuição auxiliar','F21–F29 alimentados pelo positivo pós-K20.','Selecionar quadro protegido de nove ou mais vias, conforme corrente, terminais, acesso e fixação.'],
    thermal:['Supervisor térmico','Leitura de temperatura nas carcaças e verificação de fluxo conforme configuração.','Definir sensores, supervisão da falta de alimentação e lógica de bloqueio conforme a ficha da bateria em uso. Alimentação auxiliar própria por F30.'],
    fan:['Exaustor do banco','Vazão e modelo dependem da emissão de gás, dos dutos e da vistoria.','Manter ventilação passiva baixa/alta para fora e separar o ar da cabine. Selecionar equipamento adequado para a posição e risco de hidrogênio.'],
    intake:['Entrada baixa do banco','Tomada de ar protegida.','Confirmar ponto externo, proteção contra água e caminho passivo.'],
    outside:['Saída alta do banco','Descarga externa com caminho livre.','Conferir passagem, posição de descarga e proteção contra água e retorno de gases.'],
    engine:['Sinal do motor','Sinal de habilitação da carga.','O pino do Subaru, forma de onda, corrente admissível e interface são itens de vistoria elétrica.'],
    canFront:['Transceptor CAN dianteiro','Transceptor externo, interface lógica de 3,3 V e terminação de 120 Ω na ponta física.','Confirmar a placa, pinagem e alimentação do transceptor. O ESP32-S3 usa TWAI em CAN clássico.', 'https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/peripherals/twai.html'],
    canRear:['Transceptor CAN traseiro','Transceptor externo, interface lógica de 3,3 V e terminação de 120 Ω na ponta física.','Montar junto do ESP32-S3, com alimentação e retorno do ramal auxiliar local.'],
    canTee:['Derivação CAN no painel','Par principal contínuo e um ramal curto para a interface USB–CAN.','O painel fica entre as duas terminações. Definir a referência de terra conforme os transceptores escolhidos.','https://www.ti.com/lit/an/slla270/slla270.pdf#page=7'],
    canAdapter:['Interface USB–CAN da central','Interface de CAN clássico compatível com SocketCAN, junto à Orange Pi.','Usar derivação curta, com terminação desabilitada nesse ponto intermediário. Confirmar chipset, pinagem e reconhecimento no Linux.','https://www.kernel.org/doc/html/latest/networking/can.html'],
    bt:['TP-Link UB500','14,8 × 18,9 × 6,8 mm na orientação do modelo · USB-A.','Confirmar a revisão na embalagem.','https://www.tp-link.com/us/home-networking/usb-adapter/ub500/v3/'],
    esp:['Espressif ESP32-S3-DevKitC-1 v1.1','Placa 62,74 × 25,4 mm · duas filas de 22 pinos com passo de 2,54 mm.','As duas portas USB ficam no mesmo lado. Altura final depende dos headers. Placas compatíveis podem ter outro formato.','https://dl.espressif.com/dl/schematics/esp_idf/DXF_ESP32-S3-DevKitC-1_V1.1_20220429.pdf'],
    no:['Nó dos sensores','Caixa com ESP32-S3 DevKitC-1.','Registrar pinagem de alimentação, níveis lógicos e cada chicote no diagrama da revisão da placa.'],
    dvr:['DVR 360','Quatro câmeras com chicote do próprio kit.','Confirmar alimentação, conector por câmera, formato CVBS e captura antes de definir ramal e fusível.'],
    us:['JSN-SR04T','Sonda e placa. A interface depende da revisão.','Medir níveis de ECHO antes de conectar ao ESP32 e registrar a versão de todas as placas.'],
    radar:['Hi-Link HLK-LD2451','PCB de 70 × 35 mm · quatro furos nos cantos · seis contatos com passo de 2,54 mm.','A altura depende do conector. A face das antenas precisa ficar voltada para a região de detecção.','https://www.hlktech.com/Goods-245.html'],
    lidar:['Benewake TFmini Plus','35 × 21 × 18,5 mm na orientação do modelo · dois pontos M2 traseiros.','O chicote de 30 cm fica fora do envelope da carcaça. Conferir a pinagem e a folga do cabo na montagem.','https://en.benewake.com/uploadfiles/2023/03/20230331101923876.pdf#page=2']
  };
  const fuse=['Porta-fusível DC','Entrada e saída positivas, protegidas contra contato.','Confirmar formato do porta-fusível, corrente, tensão DC e poder de interrupção com a corrente de curto presumida no ponto.'];
  const references={
    charge:'Alimentador DC. Referência Orion §3.3: 60–70 A no circuito externo indicado no manual e 16 mm² / 6 AWG com trecho <5 m, 4 AWG em 5–10 m. Validar cada trecho, principalmente o lado auxiliar.',
    bank:'Cobre automotivo flexível e terminais equivalentes nos quatro pares. Medir cada trecho e dimensionar a seção, F11–F14 e o poder de interrupção.',
    loads:'Dimensionar pela corrente sustentada, pico, queda de tensão e temperatura. Verificar o positivo protegido e o retorno juntos.',
    returns:'Dimensionar pelo circuito correspondente e seu percurso completo. Nos quatro negativos da bateria, manter resistência equivalente.',
    control:'Chicote de comando. Conferir alimentação, retorno, nível do sinal e conectores conforme o aparelho.',
    thermal:'Usar chicotes distintos para potência do exaustor e sondas. Confirmar corrente, tensão, vazão e compatibilidade do aparelho.',
    data:'Cabo, pares, blindagem e conector conforme a interface e ficha. Confirmar revisão e pinagem.',
    audio:'Áudio ou cabo de alto-falante conforme interface. Verificar blindagem, impedância e retorno.',
    air:'Duto. Medir diâmetro, comprimento, curvas, fixação e sentido de fluxo.'
  };
  const get=id=>items[id]||(/^f\d+$/.test(id)?fuse:null);
  function connection(route){
    const {type,circuit,from,to}=route;
    const a=from.key??from.wrapper?.userData.part[0];
    const b=to.key??to.wrapper?.userData.part[0];
    const has=(key)=>a===key||b===key;
    if(type==='monitor')return '4 vias · VE.Direct no monitor compatível → J1 chaveado. Validar pinagem, níveis e referência conforme o fabricante.';
    if(type==='aviso')return '2 vias · AVISO + retorno de sinal → J2 chaveado. Confirmar a interface elétrica da saída de aviso.';
    if(type==='entradas')return '6 posições de referência · UART TX/RX, GPIO de aviso, 3,3 V, GND e reserva. Validar pinagem e corrente do regulador.';
    if(type==='can')return 'Par trançado automotivo de 120 Ω · CAN-H e CAN-L · bitola e conector conforme o chicote e os módulos';
    if(type==='twai')return 'Chicote local · TX/RX lógicos de 3,3 V e referência GND · VCC pelo regulador local conforme o transceptor';
    if(circuit==='can'&&type==='usb')return 'USB curto da interface CAN até a Orange Pi · plugue conforme adaptador';
    if(type==='rf')return has('tpms')?'Bluetooth · sem cabo':'ESP-NOW · sem cabo';
    if(type==='air')return route.details==='Mangueira de 50 mm'?'Mangueira Ø 50 mm da central':'Duto · verificar diâmetro e encaixe';
    if(type==='usb'){
      if(has('tela'))return 'HDMI para imagem + USB para toque · confirmar o plugue da tela';
      if(has('opi')&&has('hub'))return 'USB 3.0 · USB-A na Orange Pi, plugue do hub conforme modelo';
      return 'USB · conferir tipo de plugue no periférico e no hub';
    }
    if(type==='vid')return has('cap')?'RCA de vídeo composto (CVBS)':'Conector do chicote de câmera do kit 360 · conferir pinagem';
    if(type==='aud'){
      if(has('falante'))return 'Par de alto-falante · bitola e terminais a dimensionar';
      if(has('opi'))return 'P2 (3,5 mm) conforme o esquema · conferir saída da central';
      return 'Cabo de áudio blindado · confirmar P2 / RCA nas duas pontas';
    }
    if(type==='sig'){
      if(has('charger'))return 'Conector remoto de 2 vias do Orion · terminal '+(a==='charger'?from.terminal:to.terminal);
      if(has('us')||has('radar')||has('lidar'))return 'Chicote do sensor · bitola, conector e pinagem conforme revisão';
      if(has('ssm'))return 'Conector SSM1 do Subaru · confirmar pinos no veículo';
      return 'Chicote de sinal · bitola e conector a confirmar';
    }
    if(has('fan80'))return 'Conector Noctua de 4 vias · +5 V e GND nas ligações de energia';
    if(has('opi')&&has('conv'))return 'USB-C de alimentação · 5 V / 4 A · verificar queda sob carga';
    if(has('cam'))return 'Alimentação pelo chicote do kit 360 · bitola e conector conforme versão';
    if(has('tela'))return 'Alimentação da tela · confirmar etiqueta, plugue e corrente';
    if(circuit==='charge'&&!has('alternator')){
      return 'Referência Victron: 16 mm² ou 6 AWG em trecho <5 m, 4 AWG entre 5 e 10 m. Validar o trecho.';
    }
    if(has('charger'))return 'Borne de parafuso GND do Orion · dimensionar o retorno pela corrente e pelo percurso';
    if(has('alternator'))return 'Chicote original Subaru · dados a confirmar no veículo';
    if(has('bat'))return 'Cobre automotivo flexível · bitola e terminal conforme bateria, corrente e trajeto';
    return 'Bitola e terminais a dimensionar no veículo';
  }
  function wire(route){
    if(route.supervision==='proposta')return 'Chicote local de sinal. Dimensionar bitola e confirmar série do conector após selecionar o módulo. Manter o corte por subtensão independente.';
    if(route.type==='can')return 'CAN clássico a 250 kbit/s como ponto inicial de bancada. Terminação de 120 Ω apenas nas duas pontas físicas do tronco.';
    if(route.type==='twai')return 'O ESP32-S3 usa um transceptor externo próximo à placa. Confira TXD, RXD, referência, alimentação e pino de modo no componente escolhido.';
    if(route.circuit==='can'&&route.type==='usb')return 'Interface USB–CAN com suporte a SocketCAN. Confirmar reconhecimento no Linux e corrente da porta.';

    if(route.type==='rf')return 'Sem cabo. Validar alcance e recepção na montagem.';
    if(route.type==='air')return references.air;
    const keys=[route.from.wrapper?.userData.part[0],route.to.wrapper?.userData.part[0]];
    if(route.circuit==='charge'&&keys.includes('alternator'))return 'Circuito original do Subaru. Identificar pela documentação e inspeção do veículo.';
    if(keys.includes('bat')&&window.HarumiWiring?.battery){
      return 'Bateria auxiliar única. Dimensionar o cabo e a proteção pelo trecho, pela corrente e pelo curto presumido.';
    }
    if(route.circuit==='returns'&&keys.includes('bat'))return references.bank;
    if(keys.includes('charger')&&route.type==='ret')return 'GND comum do Orion → lado sistema do shunt via barramento de retornos. Dimensionar para a corrente do carregador.';
    return references[route.circuit];
  }
  function battery(profile){
    return [profile.name,'12 V · '+profile.ah+' Ah (C20) · '+profile.dimensions.join(' × ')+' mm · '+profile.mass,
      'B01. Alimentação auxiliar dedicada. Bateria automotiva de partida com 650 A de CCA. Validar carga e limites de descarga para o modo vigia com a Pioneiro.',profile.source];
  }
  return {items,get,connection,wire,orion,bikelete,battery};
})();
