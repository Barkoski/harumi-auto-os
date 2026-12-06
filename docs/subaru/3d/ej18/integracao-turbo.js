/* Candidate installation topology in the showroom coordinates. Pin numbers follow the chosen loom. */
window.addHarumiTurboSystems=({put,p,pipe,translate,box,cyl,bore,plate,extrude,existing})=>{
  const fuelTech='https://www.fueltech.com.br/products/ft470';
  const pumpSource='https://aftermarket.tiautomotive.com/product/f90000274/';
  const injectors='https://www.fueltech.com.br/products/ft-injector-120-lb-h';
  function item(id,name,description,xyz,build,source){
    const node=translate(new THREE.Group(),xyz);
    build(node);
    put(id,name,description,node,source);
    return node;
  }
  function plug(node,x,y,z,ways=4){
    box(node,ways*4+7,12,13,x,y,z,'dark');
    for(let i=0;i<ways;i++)box(node,1.1,1.7,2,x+(i-(ways-1)/2)*4,y,z+7,'bronze');
  }
  item('ft470','FuelTech FT470','Central na cabine, posição de estudo. Envelope do CAD 143,83 × 149,27 × 45,31 mm com abas e conectores. Fixar fora do calor e da umidade. Conferir pinagem pela revisão do chicote e atribuição no mapa.',[-420,747,787],node=>{
    box(node,135,38,132,0,0,0,'dark');
    box(node,126,2,105,0,20,-5,'iron');
    box(node,98,1.5,61,0,21.7,-5,'blue');
    for(const x of [-64,64])box(node,15,4,137,x,-17,0,'machined');
    box(node,94,19,13,0,-1,68,'dark');
    box(node,12,4,10,0,10,70,'rubber');
    for(const y of [-4,1])for(let i=0;i<22;i++)box(node,1,1.4,2,(i-10.5)*3.7,y,75,'bronze');
  },fuelTech);
  item('firewall','Passagem do chicote no corta-fogo','Conectores e passa-fio vedado entre cabine e motor. O chicote da injeção faz parte do sistema do motor.',[-389,705,950],node=>{
    box(node,65,50,8,0,0,0,'iron');
    bore(node,18,4,0,0,7,'rubber','z');
    plug(node,0,0,8,7);
  });
  item('power','Bateria de partida e proteção da injeção','Alimentação proposta a partir do sistema elétrico do carro, com distribuição protegida, relé principal e relé dedicado da bomba. O banco Pioneiro da Harumi permanece separado. Dimensionar fusíveis, relés, cabos e retornos com as cargas reais.',[486,515,1730],node=>{
    box(node,160,149,222,0,0,0,'dark');
    box(node,163,9,225,0,77,0,'iron');
    for(const x of [-52,52])cyl(node,7,13,x,86,67,x>0?'hot':'machined','y');
    box(node,82,32,92,0,95,-64,'dark');
    for(const x of [-29,0,29])box(node,18,12,32,x,113,-64,'hot');
  });
  let pumpRotor;
  item('tank','Tanque e bomba interna TI F90000274','A bomba 39/50 mm é de instalação interna. A flange, o pescador e as posições no tanque AWD devem ser confirmados. A vazão depende da pressão e da tensão, conforme curva TI.',[-65,360,-1340],node=>{
    const tank=extrude(node,plate(640,440,66),106,'dark',0,0,0,{axis:'z',bevel:5});
    tank.rotation.x=-Math.PI/2;
    tank.material.transparent=true;tank.material.opacity=.35;tank.material.depthWrite=false;
    cyl(node,48,13,0,58,0,'machined','y');
    cyl(node,25,57,0,2,0,'iron','y');
    cyl(node,19.5,52,0,39,0,'machined','y');
    pumpRotor=new THREE.Group();
    pumpRotor.position.y=-30;
    node.add(pumpRotor);
    cyl(pumpRotor,13,6,0,0,0,'bronze','y');
    for(const x of [-7,7])box(pumpRotor,4,2,22,x,-3,0,'iron');
    box(node,49,8,65,0,-28,-12,'gasket');
    cyl(node,5,21,0,66,0,'machined','y');
    cyl(node,5,19,34,64,0,'machined','y');
    plug(node,-30,66,-12,2);
  },pumpSource);
  item('fuelFilter','Filtro de combustível pós-bomba','Filtro de linha compatível com o combustível e a vazão do conjunto. A posição e os terminais são de estudo; manter a linha protegida junto à carroceria.',[-467,325,-718],node=>{
    cyl(node,24,90,0,0,0,'machined','z');
    for(const z of [-50,50])cyl(node,9,14,0,0,z,'iron','z',9,6);
    for(const z of [-6,6])bore(node,24,2,0,0,z,'blue','z');
  });
  const rails=translate(new THREE.Group(),[0,530,1440]);
  for(const node of existing)rails.add(node);
  const injectorLEDs=new Map();
  for(const [id,x,z] of [[1,222,68],[2,-222,30],[3,222,-45],[4,-222,-83]]){
    injectorLEDs.set(id,cyl(rails,4,2,x,13,z,'bronze','y').material);
  }
  put('rails','Flautas e quatro injetores FuelTech','Duas flautas e quatro injetores de referência 120 lb/h, conectores EV1. Confirmar altura útil, O-rings, flautas e assentos no EJ18. O mapa e a pressão diferencial são definidos pelo preparador.',rails,injectors);
  item('regulator','Dosador 1:1 e sensor de pressão','Regulador após as flautas, com retorno ao tanque e referência pós-borboleta. Sensor de pressão em derivação. Confirmar modelo, portas e faixa antes de definir o chicote.',[340,638,1274],node=>{
    cyl(node,23,47,0,0,0,'blue','y',19);
    bore(node,19,2,0,22,0,'machined','y');
    cyl(node,4,12,0,29,0,'bronze','y');
    for(const x of [-26,26])cyl(node,6,14,x,-6,0,'machined','x',6,6);
    cyl(node,6,15,0,-30,0,'machined','y');
    plug(node,15,6,-11,3);
  });
  item('ignition','Bobinas e cabos de ignição','Arranjo de referência com duas saídas por lado. Validar bobina, tipo de acionamento, ordem de ignição e alimentação com o preparador e a revisão da ECU.',[14,685,1304],node=>{
    for(const x of [-44,44]){
      box(node,59,37,64,x,0,0,'dark');
      plug(node,x,0,-33,3);
      for(const z of [-18,18])cyl(node,7,21,x,25,z,'iron','y');
    }
  });
  item('engineSensors','Sensores do EJ18','Marcadores de referência para rotação, sincronismo, borboleta, temperatura do ar e água, pressão de óleo e detonação. Conferir pontos reais, conectores e aterramento de sinal.',[0,530,1440],node=>{
    for(const [x,y,z] of [[10,12,138],[-248,29,-78],[-15,120,112],[93,136,188],[194,73,37],[27,30,128],[64,7,-88]]){
      cyl(node,7,19,x,y-4,z,'bronze','y',7,6);
      plug(node,x,y+9,z,3);
    }
  });
  item('wideband','Bosch LSU 4.2 no downpipe','Sonda wideband após a turbina. Usar conector e circuito da versão escolhida, conforme manual FuelTech. Confirmar posição, temperatura e montagem com o preparador.',[-448,309,1589],node=>{
    cyl(node,9,26,0,4,0,'machined','y',9,6);
    cyl(node,6,24,0,20,0,'iron','y');
    plug(node,0,29,8,6);
  });
  item('escapeFinal','Flexível do escape','Trecho sob o assoalho para desacoplar o movimento do motor. Medir posição, folgas e suportes antes de fabricar.',[-139,281,825],node=>{
    cyl(node,36,122,0,0,0,'hot','z');
    for(let z=-43;z<=43;z+=7)bore(node,37,2,0,0,z,'machined','z');
  });
  item('catalyst','Catalisador e trecho intermediário','Envelope de instalação sob o assoalho. A escolha do catalisador, a localização da sonda e os requisitos de emissão dependem da configuração final.',[-126,280,485],node=>{
    cyl(node,57,208,0,0,0,'hot','z');
    for(const side of [-1,1]){
      cyl(node,36,54,0,0,side*128,'hot','z',54);
      bore(node,35,2,0,0,side*155,'machined','z');
    }
    box(node,107,3,179,0,59,0,'machined');
    for(const z of [-58,0,58])box(node,100,4,5,0,61,z,'iron');
  });

  const ports={
    ft:['FT470 · sinais no conector de 44 vias',[-389,746,862]],
    ftPower:['FT470 · alimentação protegida',[-451,746,862]],
    fwIn:['Corta-fogo · lado cabine',[-389,705,944]],fwOut:['Corta-fogo · lado cofre',[-389,705,966]],
    junction:['Chicote · derivação no motor',[-339,651,1328]],
    relay:['Caixa · relé principal',[451,626,1679]],pumpRelay:['Caixa · relé da bomba',[513,626,1679]],
    neg:['Bateria do carro · negativo',[434,607,1797]],pos:['Bateria do carro · positivo',[538,607,1797]],
    engineGround:['Motor · ponto de massa a confirmar',[215,475,1334]],pumpMass:['Flange do tanque · retorno elétrico da bomba',[-99,425,-1344]],
    fanRelay:['Caixa · relé das ventoinhas',[482,626,1679]],loads:['Chicote do motor · distribuição comutada',[-296,657,1340]],
    pumpOut:['Bomba no tanque · saída',[-65,436,-1340]],pumpPlug:['Tanque · conector da bomba',[-95,426,-1344]],
    tankReturn:['Flange do tanque · retorno',[-31,434,-1340]],filterIn:['Filtro · entrada',[-467,325,-775]],filterOut:['Filtro · saída',[-467,325,-661]],
    railLeft:['Flauta esquerda · entrada',[-222,607,1328]],railLeftOut:['Flauta esquerda · saída',[-222,607,1498]],
    railRight:['Flauta direita · entrada',[222,607,1536]],railRightOut:['Flauta direita · saída',[222,607,1366]],
    regIn:['Dosador · entrada',[307,632,1274]],regReturn:['Dosador · retorno',[340,600,1274]],regVac:['Dosador · referência',[340,673,1274]],
    regSensor:['Dosador · conector do sensor',[355,644,1271]],
    coilIn:['Bobinas · conector primário',[-30,685,1278]],
    ckp:['Sensor de rotação · conector',[10,551,1585]],cmp:['Sincronismo · conector',[-248,568,1369]],tps:['Borboleta · conector',[-15,659,1559]],
    iat:['Temperatura do ar · conector',[93,675,1635]],clt:['Temperatura da água · conector',[194,612,1484]],
    oilSensor:['Pressão de óleo · conector',[27,569,1575]],knock:['Detonação · conector',[64,546,1359]],
    lambda:['LSU 4.2 · conector',[-448,338,1604]],ftMap:['FT470 · bocal MAP',[-425,750,858]],
    solPlug:['Solenoide · conector',[-587,638,1392]],fanPlug:['Ventoinhas · conector de referência',[159,546,1884]]
  };
  for(const [id,[name,xyz]] of Object.entries(ports))p(id,name,xyz);
  p('flexIn','Flexível · entrada',[-139,281,886]);
  p('flexOut','Flexível · saída',[-139,281,764]);
  p('catIn','Catalisador · entrada',[-126,280,640]);
  p('catOut','Catalisador · saída',[-126,280,330]);
  p('tail','Escape central · flange de continuidade',[-128,276,224]);
  const line=(id,system,name,media,from,to,via,radius,details)=>pipe(id,system,name,media,from,to,via,radius,details);
  const fuel=(id,name,from,to,via,details)=>line(id,'fuel',name,'fuel',from,to,via,5.5,details);
  const signal=(id,name,from,to,via,details)=>line(id,'electrical',name,'signal',from,to,via,3.4,details);
  const power=(id,name,from,to,via,details)=>line(id,'electrical',name,'power',from,to,via,4.5,details);
  fuel('tankFeed','Tanque → filtro','pumpOut','filterIn',[[-197,424,-1280],[-455,332,-1110]],'Alimentação pressurizada. Fixação e travessia dependem do assoalho medido.');
  fuel('filterFeed','Filtro → flauta esquerda','filterOut','railLeft',[[-481,329,-500],[-502,343,700],[-446,488,1030],[-330,575,1303]],'Linha de alimentação protegida no percurso da carroceria.');
  fuel('railFuel','Flauta esquerda → flauta direita','railLeftOut','railRight',[[-160,632,1579],[50,652,1594],[215,624,1577]],'Ligação de referência em série. Validar conexões e queda de pressão nas flautas.');
  fuel('regFeed','Flauta direita → dosador','railRightOut','regIn',[[263,622,1336],[284,632,1275]],'O dosador recebe combustível depois das flautas.');
  fuel('tankBack','Dosador → retorno do tanque','regReturn','tankReturn',[[452,538,1231],[502,346,924],[515,337,-613],[392,332,-1135],[167,420,-1344]],'Rota de retorno proposta. Conferir conexões da flange e separação de fontes quentes.');
  line('regVacuum','boost','Coletor → referência do dosador','boost','manifoldSignal','regVac',[[80,701,1499],[291,683,1458]],3,'Referência pós-borboleta do regulador 1:1.');
  line('ftMAP','boost','Coletor → MAP interno da FT470','boost','manifoldSignal','ftMap',[[-135,694,1434],[-376,676,1130],[-433,723,921]],3,'Linha de referência para o MAP interno. Conferir a passagem no corta-fogo.');
  line('exhaustFlex','exhaust','Downpipe → flexível','exhaust','exhaustExit','flexIn',[],36,'Encaixe no flexível sob o carro. Medir a seção e a posição do catalisador.');
  line('flexCatalyst','exhaust','Flexível → catalisador','exhaust','flexOut','catIn',[[-137,280,716]],35,'Trecho antes do catalisador. Validar espaço sob o assoalho.');
  line('exhaustTail','exhaust','Catalisador → escape central','exhaust','catOut','tail',[],33,'Continuidade do escape após o catalisador. A traseira depende do escapamento e dos suportes instalados.');
  signal('ftLoom','FT470 → passagem da cabine','ft','fwIn',[[-389,740,901]],'Chicote de sinais e comandos. A pinagem depende do chicote e do mapa aprovados.');
  signal('mainLoom','Passa-fio → derivação do motor','fwOut','junction',[[-389,697,1070],[-358,660,1221]],'Tronco protegido junto ao corta-fogo, afastado do escape.');
  power('ecuPower','Relé principal → FT470','relay','ftPower',[[346,660,1340],[244,711,1010],[-300,733,940]],'Alimentação protegida da ECU pelo sistema de partida. Validar bitola, proteção e chaveamento.');
  power('protectedFeed','Positivo → entrada protegida','pos','relay',[[521,640,1750],[488,634,1701]],'Distribuição em caixa protegida junto à bateria de partida.');
  power('loadPower','Relé principal → alimentação do chicote do motor','relay','loads',[[293,661,1381],[41,703,1330]],'Distribuição comutada de referência para injetores e ignição. Dimensionar os ramais e proteções com os componentes definidos.');
  power('pumpPower','Relé da bomba → tanque','pumpRelay','pumpPlug',[[558,565,1170],[550,329,775],[543,329,-840],[163,404,-1350]],'Circuito dedicado da bomba, com relé, proteção e desligamento sob comando da ECU.');
  power('pumpGround','Bomba → ponto de massa do veículo','pumpMass','neg',[[-249,408,-1290],[-532,341,-1020],[-540,346,700],[-462,497,1083],[217,592,1452]],'Rota ilustrativa do retorno de potência. O ponto físico e a queda de tensão devem ser confirmados no carro.');
  power('engineMass','Bateria de partida → massa do motor','neg','engineGround',[[414,473,1671],[342,460,1480]],'Modelo da ligação de massa. Supervisione o retorno de potência separado dos retornos de sinal.');
  signal('pumpCmd','Derivação → comando do relé da bomba','junction','pumpRelay',[[352,680,1291],[526,668,1507]],'Saída de comando conforme mapa. Usar relé e proteção conforme circuito escolhido.');
  signal('fanCmd','Derivação → relé das ventoinhas','junction','fanRelay',[[326,636,1380],[382,619,1608]],'Comando das ventoinhas conforme o mapa.');
  power('fanPower','Relé → ventoinhas','fanRelay','fanPlug',[[378,604,1797],[264,572,1881]],'Alimentação protegida das ventoinhas. Confirmar demanda elétrica e conectores.');
  signal('boostCmd','Derivação → solenoide de pressão','junction','solPlug',[[-459,671,1366]],'Saída de comando configurada conforme solenoide e estratégia.');
  signal('coilCmd','Derivação → bobinas','junction','coilIn',[[-221,671,1282],[-142,693,1282]],'Comandos de ignição e ponto de conexão do ramal.');
  signal('lambdaCmd','Sonda wideband → chicote','lambda','junction',[[-477,475,1561],[-426,602,1359]],'Ramal dedicado da LSU 4.2 com sinal, alimentação e aquecimento. Conferir terminais e evitar calor.');
  signal('fuelSense','Pressão de combustível → chicote','regSensor','junction',[[278,661,1264],[64,678,1266]],'Pressão de combustível para log e proteções da ECU.');
  for(const [id,name] of [['ckp','Rotação'],['cmp','Sincronismo'],['tps','Borboleta'],['iat','Temperatura do ar'],['clt','Temperatura da água'],['oilSensor','Pressão de óleo'],['knock','Detonação']]){
    signal(id+'Signal',name+' → chicote',id,'junction',[],'Ramal funcional. Confirmar sensor, polaridade, pinagem e blindagem quando aplicável.');
  }
  for(const [cylinder,x,z] of [[1,233,1508],[2,-211,1470],[3,233,1395],[4,-211,1357]]){
    p('injector'+cylinder,'Injetor '+cylinder+' · EV1',[x,577,z]);
    p('spark'+cylinder,'Vela '+cylinder+' · terminal',[Math.sign(x)*237,627,z]);
    p('coilOut'+cylinder,'Bobina · saída '+cylinder,[cylinder%2?58:-30,720,1304+(cylinder<3?18:-18)]);
    signal('injectorCmd'+cylinder,'Derivação → injetor '+cylinder,'junction','injector'+cylinder,[[x*.7,669,z-45]],'Conector EV1; comando de injeção e alimentação pelo ramal do motor.');
    signal('sparkWire'+cylinder,'Bobina → vela '+cylinder,'coilOut'+cylinder,'spark'+cylinder,[[x*.7,708,z-12]],'Cabo de alta representado por cilindro. Confirmar arquitetura e ordem na montagem.');
  }
  const connections={
    engine:['ckpSignal','cmpSignal','tpsSignal','cltSignal','knockSignal','oilSensorSignal'],
    control:['boostCmd'],radiator:['fanCmd'],
    ft470:['ftLoom','ecuPower','ftMAP'],firewall:['ftLoom','mainLoom'],
    power:['engineMass','protectedFeed','loadPower','ecuPower','pumpPower','pumpGround','pumpCmd','fanCmd','fanPower'],
    tank:['tankFeed','tankBack','pumpPower','pumpGround'],fuelFilter:['tankFeed','filterFeed'],
    rails:['filterFeed','railFuel','regFeed','injectorCmd1','injectorCmd2','injectorCmd3','injectorCmd4'],
    regulator:['regFeed','tankBack','regVacuum','fuelSense'],
    ignition:['coilCmd','sparkWire1','sparkWire2','sparkWire3','sparkWire4'],
    engineSensors:['ckpSignal','cmpSignal','tpsSignal','iatSignal','cltSignal','oilSensorSignal','knockSignal'],
    wideband:['lambdaCmd','downpipe'],escapeFinal:['exhaustFlex','flexCatalyst'],catalyst:['flexCatalyst','exhaustTail']
  };
  function animate(seconds){
    pumpRotor.rotation.y=seconds*11;
    const active=EJ18Cycle.fire[Math.floor(seconds*3)%4];
    for(const [cylinder,material] of injectorLEDs)material.emissive.setHex(cylinder===active?0x447017:0x000000);
  }
  return {connections,animate};
};
