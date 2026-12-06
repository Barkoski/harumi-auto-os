/* Installation study for the showroom coordinates, in mm. */
window.makeHarumiEngineBay = () => {
  const {objects,timingCover,moveEngine,moveAccessories,mesh,box,cyl,bore,plate,extrude}=makeEJ18Geometry();
  timingCover.visible=true;
  const root=new THREE.Group(),parts=new Map(),pipes=new Map();
  const flow=new THREE.Group();
  flow.visible=false;
  root.add(flow);
  const particleShape=new THREE.SphereGeometry(1,8,6);
  const v=coords=>new THREE.Vector3(...coords);
  const boxAt=(node,size,center,material)=>box(node,...size,...center,material);
  const translate=(node,coords)=>{node.position.set(...coords);return node;};
  const media={
    intake:{color:0x8cfff1,label:'Ar de admissão'},
    hot:{color:0xffc052,label:'Ar comprimido quente'},
    cold:{color:0x58d0ff,label:'Ar após o intercooler'},
    exhaust:{color:0xff5948,label:'Gases do escape'},
    oil:{color:0xf5e273,label:'Óleo'},
    water:{color:0x989cff,label:'Líquido de arrefecimento'},
    boost:{color:0xe6a8ff,label:'Sinal pneumático'},
    fuel:{color:0x8add7b,label:'Combustível'},
    signal:{color:0xeea8e5,label:'Sinais e comandos'},
    power:{color:0xffab7c,label:'Alimentação elétrica'}
  };
  const systems={air:'Admissão e pressurização',exhaust:'Escape e wastegate',oil:'Lubrificação',water:'Arrefecimento',boost:'Comando de pressão',fuel:'Combustível',electrical:'Injeção e elétrica'};
  function put(id,name,details,model=new THREE.Group(),source){
    root.add(model);
    model.traverse(item=>{if(item.isMesh)item.userData.engineBay=id;});
    parts.set(id,{id,name,details,model,source,origin:model.position.clone()});
    return model;
  }
  function addPort(ports,id,label,xyz){
    ports[id]={label,point:v(xyz),origin:v(xyz)};
    return ports[id];
  }
  const ports={};
  function line(id,system,name,color,from,to,waypoints,radius,details){
    if(!from||!to||!Array.isArray(waypoints))throw new Error('Ligação incompleta: '+id);
    const curve=new THREE.CatmullRomCurve3([from.point,...waypoints.map(v),to.point],false,'centripetal');
    const node=new THREE.Group();
    const segments=Math.max(20,waypoints.length*10,Math.ceil(curve.getLength()/80));
    const pipe=mesh(node,new THREE.TubeGeometry(curve,segments,radius,radius<8?8:14,false),
      system==='exhaust'?'hot':['air','water'].includes(system)?'machined':'rubber');
    pipe.material.color.setHex(media[color].color).multiplyScalar(.44);
    pipe.material.transparent=true;
    const rings=[];
    for(const [i,end] of [from,to].entries()){
      const ring=new THREE.Mesh(new THREE.TorusGeometry(radius+.85,Math.max(.85,radius*.09),6,20),
        new THREE.MeshStandardMaterial({color:0xb3babc,roughness:.39,metalness:.54,transparent:true}));
      ring.position.copy(end.point);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),curve.getTangent(i).normalize());
      node.add(ring);
      rings.push(ring);
    }
    node.traverse(item=>{if(item.isMesh)item.userData.engineBay=id;});
    root.add(node);
    const length=curve.getLength();
    const points=makeTracers(curve,media[color].color,radius);
    pipes.set(id,{id,system,name,details,model:node,from,to,curve,color:media[color].color,length,points,
      surface:pipe,rings,radius,segments,base:curve.points.map(point=>point.clone())});
  }
  function makeTracers(curve,color,radius){
    const points=new THREE.Group();
    flow.add(points);
    const traceMaterial=new THREE.MeshBasicMaterial({color,transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
    for(let i=0;i<Math.max(2,Math.min(9,Math.ceil(curve.getLength()/96)));i++){
      const point=new THREE.Mesh(particleShape,traceMaterial);
      const width=Math.max(3,radius*.22);
      point.scale.set(width,width,width*2.25);
      point.renderOrder=5;
      points.add(point);
    }
    return points;
  }

  const enginePos=[0,530,1440];
  const engine=new THREE.Group();
  translate(engine,enginePos);
  const kept=new Set(['bloco','virabrequim','bronzinas','bielas','pistoes','aneis','juntas',
    'cabecotes','comando','valvulas','tampas','sincronismo','bombaoleo','bombaagua','oleo','transmissao','admissao']);
  for(const item of objects){
    if(kept.has(item.id)){
      engine.add(item.node);
    }else if(!['turbo','arrefecimento','injetores'].includes(item.id)){
      item.node.traverse(child=>{if(child.isMesh){child.geometry.dispose();child.material.dispose();}});
    }
  }
  put('engine','EJ18 forjado · posição no cofre',
    'No corte, os pistões opostos, o virabrequim, as válvulas e o sincronismo trabalham juntos. No carro, a correia fica voltada ao para-choque e o volante ao câmbio.',engine);
  const turbo=translate(objects.find(item=>item.id==='turbo').node,[-430,536,1504]);
  put('turbo','Master Power R4449-2',
    'Carcaça quente .48 monofluxo. T3 embaixo, saída quente 4 × M8, ar comprimido na saída radial da carcaça fria, alimentação de óleo acima e dreno abaixo. Posição no lado do passageiro. Confirmar suportes, calor e folgas no cofre.',turbo);

  const cooler=translate(new THREE.Group(),[0,444,2044]);
  boxAt(cooler,[578,176,58],[0,0,0],'dark');
  for(let y=-82;y<=82;y+=5){
    boxAt(cooler,[572,1.65,1],[0,y,29],'machined');
    boxAt(cooler,[572,1.65,1],[0,y,-29],'alloy');
  }
  for(const side of [-1,1]){
    const tank=new THREE.Shape();
    tank.moveTo(side*287,-85);
    tank.lineTo(side*299,-85);
    tank.quadraticCurveTo(side*317,-65,side*325,-37);
    tank.lineTo(side*325,29);
    tank.quadraticCurveTo(side*317,65,side*299,85);
    tank.lineTo(side*287,85);
    tank.closePath();
    extrude(cooler,tank,59,'alloy',0,0,0,{axis:'z',bevel:2.25});
    cyl(cooler,31.75,28,side*341,-10,0,'machined');
    bore(cooler,30,2,side*355,-10,0,'machined');
    boxAt(cooler,[22,8,44],[side*263,-94,0],'iron');
  }
  put('cooler','Intercooler frontal 2½″',
    'Referência cotada de 710 × 190 × 63,5 mm. Entra ar quente pelo lado do passageiro e sai pelo outro lado para a borboleta. Fica à frente do radiador. Conferir a travessa, o para-choque e o fluxo de ar.',cooler);

  const radiator=objects.find(item=>item.id==='arrefecimento').node;
  translate(radiator,[0,533,1919]);
  for(const [x,y] of [[273,156],[-272,-132]]){
    cyl(radiator,17.5,66,x,y,-35,'alloy','z');
    bore(radiator,17,2,x,y,-68,'machined','z');
  }
  boxAt(radiator,[18,10,14],[159,13,-35],'dark');
  put('radiator','Radiador e ventoinhas',
    'Radiador atrás do intercooler. Núcleo de referência Subaru 670 × 361 × 16 mm. Posições dos bocais no desenho devem ser conferidas com a carcaça instalada.',radiator);

  const airFilter=translate(new THREE.Group(),[-515,665,1157]);
  const filterMedia=new THREE.CylinderGeometry(51,58,104,72,1,true);
  const mediaPoints=filterMedia.getAttribute('position');
  for(let i=0;i<mediaPoints.count;i++){
    const fold=i%73%2?.90:1;
    mediaPoints.setX(i,mediaPoints.getX(i)*fold);
    mediaPoints.setZ(i,mediaPoints.getZ(i)*fold);
  }
  filterMedia.computeVertexNormals();
  filterMedia.rotateX(Math.PI/2);
  mesh(airFilter,filterMedia,'rubber').material.color.setHex(0x713e39);
  cyl(airFilter,59,7,0,0,-55,'rubber','z');
  cyl(airFilter,53,10,0,0,54,'rubber','z');
  cyl(airFilter,35,30,0,0,72,'machined','z');
  const filterLid=new THREE.Group();
  airFilter.add(filterLid);
  box(airFilter,155,5,151,0,-62,0,'rubber');
  box(airFilter,5,127,151,75,0,0,'iron');
  box(airFilter,5,127,151,-75,0,0,'rubber');
  box(filterLid,155,5,151,0,65,0,'rubber');
  for(const x of [-56,56])for(const z of [-63,63])cyl(filterLid,5,9,x,68,z,'machined','y',5,6);
  for(const [z,boreRadius] of [[-75,33],[75,36]]){
    const wall=plate(153,129,10);
    const opening=new THREE.Path();
    opening.absarc(0,0,boreRadius,0,Math.PI*2,true);
    wall.holes.push(opening);
    extrude(airFilter,wall,4,'rubber',0,2,z,{axis:'z',bevel:1});
  }
  box(airFilter,4,132,157,84,0,2,'machined');
  for(const z of [-54,55])cyl(airFilter,6,11,86,-51,z,'iron','x',6,6);
  const snorkel=new THREE.Group();
  airFilter.add(snorkel);
  const lip=plate(107,60,14);
  lip.holes.push(new THREE.Path(plate(94,47,10).getPoints(12).reverse()));
  extrude(snorkel,lip,16,'iron',-182,14,746,{axis:'z',bevel:2});
  bore(snorkel,34,2,0,0,-77,'machined','z');
  put('filter','Captação, caixa fria e filtro',
    'Captação dianteira no lado do passageiro → caixa vedada com anteparo térmico → filtro → compressor. Ao selecionar a caixa, a tampa abre no 3D. Posição e diâmetro ilustrativos. Medir folgas e validar proteção contra água, perda na sucção e acesso para trocar o filtro.',airFilter);

  const gate=translate(new THREE.Group(),[-523,458,1576]);
  const gateHousing=new THREE.Group(),gateSection=new THREE.Group();
  gate.add(gateHousing,gateSection);
  cyl(gateHousing,24,44,0,-1,0,'hot','y');
  cyl(gateHousing,34,24,0,33,0,'iron','y',31,24);
  for(let i=0;i<4;i++)bore(gateHousing,29,1.8,0,27+i*4,0,'machined','y');
  cyl(gateHousing,19,30,0,-7,24,'hot','z');
  bore(gate,18,2,0,-7,39,'machined','z');
  bore(gate,21,2,0,-24,0,'machined','y');
  cyl(gate,4,8,0,48,0,'bronze','y');
  function gateShell(profile,finish){
    const shell=mesh(gateSection,new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),48,Math.PI*.10,Math.PI*1.27),finish);
    shell.material.side=THREE.DoubleSide;
  }
  gateShell([[20,-24],[24,-24],[24,-11],[27,-2],[25,12],[18,19],[15,19],[21,9],[23,-2],[20,-11],[20,-24]],'hot');
  gateShell([[16,19],[28,19],[34,25],[34,39],[29,45],[6,45],[6,42],[26,41],[30,37],[30,26],[26,22],[16,22],[16,19]],'iron');
  bore(gateSection,18,1.7,0,-16,0,'machined','y');
  const poppet=new THREE.Group();
  gateSection.add(poppet);
  cyl(poppet,19,3.5,0,-16,0,'bronze','y');
  cyl(poppet,3.3,42,0,5,0,'machined','y');
  cyl(poppet,22,3,0,24,0,'blue','y');
  const springPath=new THREE.CatmullRomCurve3(Array.from({length:73},(_,i)=>{
    const angle=i/72*Math.PI*8;
    return new THREE.Vector3(11*Math.cos(angle),-i/72*15,11*Math.sin(angle));
  }));
  const spring=mesh(gateSection,new THREE.TubeGeometry(springPath,76,1.15,7,false),'machined',0,41,0);
  const gateGasCurve=new THREE.CatmullRomCurve3([
    [0,-24,0],[0,-13,0],[1,-11,9],[1,-10,22],[0,-7,39]
  ].map(p=>gate.position.clone().add(v(p))));
  const gateGas=makeTracers(gateGasCurve,media.exhaust.color,10);
  put('gate','Wastegate externa',
    'A haste levanta o obturador e comprime a mola. Os gases desviados voltam ao downpipe depois da turbina. Curso e tempo ilustrativos.',gate);

  const recirc=translate(new THREE.Group(),[-474,658,1338]);
  const recircBody=cyl(recirc,18,37,0,0,0,'iron','y',23);
  cyl(recirc,13,31,0,0,-19,'machined','z');
  cyl(recirc,4,9,0,22,0,'bronze','y');
  const recircPiston=cyl(recirc,13,5,0,-13,0,'bronze','y');
  put('recirc','Válvula de recirculação',
    'Retorna o excedente de ar da pressurização à sucção do compressor quando a borboleta fecha. Fixação e sentido dependem da válvula escolhida.',recirc);

  const solenoid=translate(new THREE.Group(),[-587,630,1370]);
  const solenoidBody=boxAt(solenoid,[39,26,31],[0,0,0],'dark');
  boxAt(solenoid,[19,13,12],[0,8,17],'dark');
  const solenoidSpool=cyl(solenoid,5,23,0,0,0,'bronze');
  for(const x of [-14,0,14])cyl(solenoid,3.5,13,x,-18,0,'bronze','y');
  put('control','Solenoide de controle de boost',
    'O caminho de comando está representado em lilás. Validar portas e lógica de falha pela ficha do solenoide e pela configuração da wastegate.',solenoid);

  const p=(id,label,xyz)=>addPort(ports,id,label,xyz);
  p('freshIn','Bocal frontal · captação externa',[-697,679,1903]);
  p('boxIn','Caixa fria · entrada antes do elemento',[-515,665,1080]);
  p('filter','Filtro · bocal',[-515,665,1244]);
  p('compIn','R4449-2 · entrada axial',[-430,536,1440]);
  p('compOut','R4449-2 · saída radial',[-508,566,1472]);
  p('hotIn','Intercooler · lado quente',[-355,434,2044]);
  p('coldOut','Intercooler · lado frio',[355,434,2044]);
  p('throttle','Borboleta · entrada',[-4,662,1570]);
  p('recircIn','Recirculação · entrada',[-474,639,1338]);
  p('recircOut','Recirculação · retorno',[-474,658,1304]);
  p('inletTee','Pré-compressor · retorno',[-478,603,1358]);
  p('ventTee','Pré-compressor · respiro do solenoide',[-500,630,1328]);
  p('recircSignal','Recirculação · referência de pressão',[-474,684,1338]);
  p('manifoldSignal','Coletor de admissão · depois da borboleta',[-45,660,1512]);
  p('coldTee','Tubo frio · derivação',[457,623,1690]);
  p('merge','Coletor · confluência',[-403,404,1531]);
  p('turboHotIn','R4449-2 · flange T3',[-430,480,1531]);
  p('turboHotOut','R4449-2 · saída 4 × M8',[-430,536,1567]);
  p('gateIn','Wastegate · entrada',[-523,434,1576]);
  p('gateOut','Wastegate · saída',[-523,451,1615]);
  p('dumpTee','Downpipe · junção depois da turbina',[-454,402,1667]);
  p('exhaustExit','Escape · saída do cofre',[-139,281,887]);
  p('gallery','Motor · galeria de óleo',[27,552,1568]);
  p('turboOil','R4449-2 · entrada de óleo',[-430,570,1504]);
  p('turboDrain','R4449-2 · dreno de óleo',[-430,507,1504]);
  p('sump','Cárter · ponto proposto de retorno',[-84,422,1476]);
  p('upperRad','Radiador · bocal superior',[273,689,1851]);
  p('lowerRad','Radiador · bocal inferior',[-272,401,1851]);
  p('engineHot','Motor · saída de água',[199,606,1476]);
  p('pump','Bomba d’água · entrada',[-31,444,1538]);
  p('waterTee','Mangueira inferior · derivação',[-187,417,1687]);
  p('turboWaterIn','R4449-2 · entrada de água',[-460,538,1504]);
  p('turboWaterOut','R4449-2 · saída de água',[-400,538,1504]);
  p('returnTee','Mangueira superior · derivação',[242,665,1700]);
  p('boostTee','Pressurização · tomada de comando',[-522,558,1560]);
  p('solIn','Solenoide · alimentação',[-601,606,1370]);
  p('solOut','Solenoide · comando',[-587,606,1370]);
  p('solVent','Solenoide · respiro',[-573,606,1370]);
  cyl(gate,4,8,27,27,0,'bronze','x');
  p('gateSignal','Wastegate · referência inferior',[-492,485,1576]);

  const pipe=(id,system,name,color,from,to,via,r,note)=>
    line(id,system,name,color,ports[from],ports[to],via,r,note);
  pipe('freshAir','air','Bocal frontal → caixa fria','intake','freshIn','boxIn',
    [[-698,679,1828],[-703,682,1652],[-688,708,1433],[-595,740,1324],[-589,729,1136],
      [-640,679,1032],[-561,665,1021],[-518,665,1046]],33,
    'Captação de ar externo com caixa vedada e serviço pela tampa. Confirmar passagem longe do escape, dreno e proteção contra respingos no cofre medido.');
  pipe('suction','air','Filtro → compressor','intake','filter','compIn',
    [[-515,653,1298],[-500,630,1328],[-478,603,1358],[-430,536,1404]],32,'Duto antes da turbina, com acoplamentos e retorno de recirculação antes do compressor. Conferir diâmetro do bocal da peça entregue e restrição do conjunto.');
  pipe('hotcharge','air','Compressor → intercooler','hot','compOut','hotIn',
    [[-548,566,1472],[-559,561,1520],[-522,558,1560],[-548,494,1812],[-487,434,2044]],31.75,'Pressurização quente. Ø2½″ nominal de referência. Conferir diâmetro, raio e acoplamentos.');
  pipe('coldcharge','air','Intercooler → borboleta','cold','coldOut','throttle',
    [[451,434,2044],[505,480,1960],[457,623,1690],[384,670,1648],[96,684,1667],[-4,662,1610]],31.75,'Ar resfriado voltando pelo lado do motorista. Conferir espaço entre duto, radiador e capô.');
  pipe('recircFeed','air','Derivação → válvula de recirculação','cold','coldTee','recircIn',
    [[473,650,1652],[427,708,1525],[89,754,1498],[-260,738,1418],[-474,690,1380]],11,'Ramal ilustrado a partir do lado frio. Validar uma rota mais curta no cofre medido.');
  pipe('recircReturn','air','Recirculação → sucção','intake','recircOut','inletTee',
    [[-474,651,1285],[-508,620,1310]],13,'Retorno antes do compressor. Diâmetro depende da válvula escolhida.');

  for(const [i,[side,z]] of [[1,1508],[-1,1470],[1,1395],[-1,1357]].entries()){
    const runner=p('head'+i,'Cabeçote · escape do cilindro '+(i+1),[side*237,469,z]);
    line('runner'+i,'exhaust','Cilindro '+(i+1)+' → coletor','exhaust',runner,ports.merge,
      [[side*237,418,z],[side*224,392,z+13],[-147,388,z+32],[-328,400,1504]],16,
      'Primário do coletor. Encaixe no cabeçote e união antes da turbina. Medir agregado, semieixos e curso dos coxins.');
  }
  pipe('upPipe','exhaust','Coletor → flange T3','exhaust','merge','turboHotIn',
    [[-430,413,1531],[-430,445,1531]],25,'Alimentação da turbina pelo coletor. Prever suporte e proteção térmica.');
  pipe('downpipe','exhaust','Turbina → saída do cofre','exhaust','turboHotOut','exhaustExit',
    [[-430,536,1601],[-439,516,1644],[-454,402,1667],[-469,296,1580],[-450,268,1440],[-139,276,1110]],36,'Downpipe após a saída de quatro fixações. A posição da sonda, catalisador, flexível e suportes deve ser definida no carro.');
  pipe('gateFeed','exhaust','Coletor → wastegate','exhaust','merge','gateIn',
    [[-478,402,1541],[-516,403,1562]],17,'Captação de gases antes da turbina.');
  pipe('gateReturn','exhaust','Wastegate → downpipe','exhaust','gateOut','dumpTee',
    [[-523,445,1648],[-507,425,1670]],17,'Junção após a turbina, longe de mangueiras e materiais sensíveis ao calor.');

  pipe('oilFeed','oil','Galeria → alimentação da turbina','oil','gallery','turboOil',
    [[27,579,1597],[-160,604,1612],[-337,602,1587],[-430,593,1504]],4,'Linha pressurizada, com rota e conexão a confirmar pela ficha do turbo. Manter longe do lado quente.');
  pipe('oilDrain','oil','Turbo → retorno no cárter','oil','turboDrain','sump',
    [[-424,488,1498],[-339,457,1478],[-189,440,1474]],9,'Descida por gravidade. Confirmar saída acima do nível de óleo, sem contraquedas e com folga real.');
  pipe('upper','water','Motor → radiador superior','water','engineHot','upperRad',
    [[226,626,1493],[242,665,1700],[273,689,1813]],17.5,'Mangueira superior do arrefecimento do motor.');
  pipe('lower','water','Radiador inferior → bomba d’água','water','lowerRad','pump',
    [[-272,401,1809],[-187,417,1687],[-95,423,1558]],17.5,'Retorno do radiador para a bomba. Conferir suportes e curso das mangueiras.');
  pipe('turboWaterFeed','water','Circuito de água → centro da turbina','water','waterTee','turboWaterIn',
    [[-224,430,1658],[-385,446,1682],[-502,474,1618],[-495,532,1526]],7,'Derivação de projeto para refrigerar a carcaça central. Sentido e ponto de tomada a validar.');
  pipe('turboWaterReturn','water','Centro da turbina → retorno de água','water','turboWaterOut','returnTee',
    [[-370,558,1529],[-262,609,1568],[14,630,1594],[190,658,1634]],7,'Retorno ilustrado ao circuito de arrefecimento. Confirmar sangria e orientação de entrada e saída.');
  pipe('boostSignal','boost','Tomada de pressão → solenoide','boost','boostTee','solIn',
    [[-551,580,1559],[-583,596,1466],[-601,591,1380]],3,'Mangueira de referência de pressão. Confirmar montagem pelo esquema da válvula escolhida.');
  pipe('gateSignalLine','boost','Solenoide → wastegate','boost','solOut','gateSignal',
    [[-578,578,1390],[-560,575,1504],[-509,542,1571]],3,'Comando ilustrado pela câmara inferior. Conferir as portas na ficha da wastegate escolhida.');
  pipe('boostVent','boost','Solenoide → respiro pré-compressor','boost','solVent','ventTee',
    [[-561,601,1357],[-544,629,1327]],3,'Representação de retorno filtrado. Confirmar se o solenoide escolhido pede esse arranjo e quais portas usa.');
  pipe('bovSignal','boost','Coletor de admissão → recirculação','boost','manifoldSignal','recircSignal',
    [[-143,720,1460],[-312,714,1380],[-463,706,1340]],3,'Referência pós-borboleta para acionar a recirculação. Posição da tomada a confirmar na peça.');

  // One representative path through each fluid passage. The arrows show direction,
  // while parallel passages and heat transfer stay outside the scope of this view.
  const internalTraces=[];
  function internal(partId,color,from,waypoints,to,width){
    const curve=new THREE.CatmullRomCurve3([ports[from].point.clone(),...waypoints.map(v),ports[to].point.clone()]);
    const points=makeTracers(curve,media[color].color,width);
    const system=['intake','hot','cold'].includes(color)?'air':color;
    internalTraces.push({partId,system,curve,points,length:curve.getLength()});
  }
  p('coolerMiddle','Intercooler · centro do núcleo',[0,444,2044]);
  internal('filter','intake','boxIn',[[-515,731,1115],[-515,731,1164],[-515,665,1179],[-515,665,1210]],'filter',9);
  internal('turbo','intake','compIn',[[-430,536,1455],[-436,553,1469],[-463,565,1472]],'compOut',17);
  internal('turbo','exhaust','turboHotIn',[[-430,505,1531],[-430,535,1532],[-430,536,1550]],'turboHotOut',17);
  internal('turbo','oil','turboOil',[[-430,553,1504],[-429,536,1505],[-430,525,1504]],'turboDrain',8);
  internal('cooler','hot','hotIn',[[-305,434,2044],[-270,444,2044]],'coolerMiddle',19);
  internal('cooler','cold','coolerMiddle',[[270,444,2044],[305,434,2044]],'coldOut',19);
  internal('radiator','water','upperRad',[[273,689,1919],[282,661,1919],[35,523,1919],[-270,417,1919]],'lowerRad',14);
  internal('recirc','intake','recircIn',[[-474,646,1338],[-474,658,1321]],'recircOut',8);

  const linked={
    engine:['coldcharge','runner0','runner1','runner2','runner3','oilFeed','oilDrain','upper','lower','bovSignal'],
    turbo:['suction','hotcharge','upPipe','downpipe','oilFeed','oilDrain','turboWaterFeed','turboWaterReturn'],
    cooler:['hotcharge','coldcharge'],
    radiator:['upper','lower'],
    filter:['freshAir','suction','recircReturn'],
    gate:['gateFeed','gateReturn','gateSignalLine'],
    recirc:['recircFeed','recircReturn','bovSignal'],
    control:['boostSignal','gateSignalLine','boostVent']
  };
  const integration=addHarumiTurboSystems({put,p,pipe,translate,box,cyl,bore,plate,extrude,
    existing:objects.filter(item=>item.id==='injetores').map(item=>item.node)});
  for(const [id,connections] of Object.entries(integration.connections))linked[id]=[...(linked[id]||[]),...connections];
  const portGroups={
    engine:'throttle gallery sump engineHot pump head0 head1 head2 head3 manifoldSignal spark1 spark2 spark3 spark4 engineGround loads',
    turbo:'compIn compOut turboHotIn turboHotOut turboOil turboDrain turboWaterIn turboWaterOut',
    filter:'freshIn boxIn filter',cooler:'hotIn coldOut coolerMiddle',radiator:'upperRad lowerRad fanPlug',
    gate:'gateIn gateOut gateSignal',recirc:'recircIn recircOut recircSignal',control:'solIn solOut solVent solPlug',
    ft470:'ft ftPower ftMap',firewall:'fwIn fwOut',power:'relay pumpRelay fanRelay neg pos',tank:'pumpOut tankReturn pumpPlug pumpMass',
    fuelFilter:'filterIn filterOut',rails:'railLeft railLeftOut railRight railRightOut injector1 injector2 injector3 injector4',
    regulator:'regIn regReturn regVac regSensor',ignition:'coilIn coilOut1 coilOut2 coilOut3 coilOut4',
    engineSensors:'ckp cmp tps iat clt knock oilSensor',wideband:'lambda',escapeFinal:'flexIn flexOut exhaustExit',
    catalyst:'catIn catOut'
  };
  const spreadVectors={
    turbo:[-260,122,20],filter:[-210,210,-55],cooler:[0,-82,270],radiator:[106,172,141],
    gate:[-260,-79,189],recirc:[-50,237,-30],control:[-245,285,-105],
    ft470:[-151,170,-129],firewall:[-94,90,7],power:[260,116,18],tank:[-80,-133,-168],
    fuelFilter:[-204,-20,-100],rails:[0,255,0],regulator:[311,134,-118],ignition:[21,310,-172],
    engineSensors:[130,160,-86],wideband:[-242,-85,144],escapeFinal:[-60,-100,20],catalyst:[145,-92,-32]
  };
  const ownedPorts=new Map(),zero=new THREE.Vector3();
  for(const [id,keys] of Object.entries(portGroups)){
    if(!spreadVectors[id])continue;
    for(const key of keys.split(' '))ownedPorts.set(ports[key],id);
  }
  let exploded=false;
  function setExploded(value){
    if(exploded===value)return;
    exploded=value;
    const offset=id=>exploded&&spreadVectors[id]?v(spreadVectors[id]):zero;
    for(const [id,part] of parts)part.model.position.copy(part.origin).add(offset(id));
    for(const port of Object.values(ports))port.point.copy(port.origin).add(offset(ownedPorts.get(port)));
    gateGas.position.copy(offset('gate'));
    for(const trace of internalTraces)trace.points.position.copy(offset(trace.partId));
    for(const pipe of pipes.values()){
      const {curve,base,from,to,surface,rings,radius,segments}=pipe;
      const startOffset=offset(ownedPorts.get(from)),endOffset=offset(ownedPorts.get(to));
      const last=base.length-1;
      curve.points=base.map((point,i)=>point.clone().add(startOffset.clone().lerp(endOffset,i/last)));
      curve.updateArcLengths();
      pipe.length=curve.getLength();
      surface.geometry.dispose();
      surface.geometry=new THREE.TubeGeometry(curve,segments,radius,radius<8?8:14,false);
      rings.forEach((ring,index)=>{
        ring.position.copy(curve.getPoint(index));
        ring.quaternion.setFromUnitVectors(tracerAxis,curve.getTangent(index));
      });
    }
  }
  let selection='',systemFilter='all',stationParts=null;
  const engineCovers=new Set(['bloco','juntas','tampas','oleo','bombaoleo','bombaagua','admissao']);
  function relevant(id){
    if(selection)return selection===id||linked[selection]?.includes(id);
    return !stationParts||stationParts.some(part=>linked[part]?.includes(id));
  }
  function select(id,system='all',allowedParts=null){
    selection=id;systemFilter=system;
    stationParts=allowedParts;
    const partSelected=parts.has(id);
    for(const part of parts.values()){
      part.model.visible=partSelected?part.id===id:(!stationParts||stationParts.includes(part.id));
    }
    timingCover.visible=id!=='engine';
    for(const item of objects)if(engineCovers.has(item.id)){
      if(item.node.parent===engine)item.node.visible=id!=='engine';
    }
    for(const {node,id:partId} of objects)if(partId==='cabecotes')node.traverse(child=>{
      if(!child.userData.cutHousing)return;
      child.material.transparent=id==='engine';
      child.material.opacity=id==='engine'?.22:1;
      child.material.depthWrite=id!=='engine';
    });
    gateHousing.visible=id!=='gate';
    filterLid.position.set(0,id==='filter'?43:0,id==='filter'?-28:0);
    filterLid.rotation.x=id==='filter'?-.35:0;
    gateSection.visible=id==='gate';
    recircBody.visible=id!=='recirc';
    recircPiston.visible=id==='recirc';
    solenoidBody.visible=id!=='control';
    solenoidSpool.visible=id==='control';
    for(const pipe of pipes.values()){
      const show=(systemFilter==='all'||pipe.system===systemFilter)&&(!partSelected&&!stationParts||relevant(pipe.id));
      pipe.model.visible=show;
      const opacity=relevant(pipe.id)?1:.17;
      pipe.model.traverse(child=>{
        if(child.isMesh){child.material.opacity=opacity;child.material.depthWrite=opacity===1;}
      });
    }
  }
  function trace(points,curve,length,seconds){
    points.children.forEach((particle,index)=>{
      const fraction=(seconds*215/length+index/points.children.length)%1;
      curve.getPointAt(fraction,particle.position);
      particle.quaternion.setFromUnitVectors(tracerAxis,curve.getTangentAt(fraction,tangent));
    });
  }
  const tracerAxis=new THREE.Vector3(0,0,1),tangent=new THREE.Vector3();
  function animate(seconds,override='auto'){
    moveAccessories(seconds);
    integration.animate(seconds);
    if(selection==='engine')moveEngine(seconds*115%720);
    const phase=seconds%8;
    const opening=override==='open'?1:override==='closed'?0:
      THREE.MathUtils.smoothstep(phase,2,3)-THREE.MathUtils.smoothstep(phase,5,6);
    poppet.position.y=opening*10;
    spring.scale.y=1-opening*.56;
    const recircOpening=THREE.MathUtils.smoothstep(phase,6,6.25)-THREE.MathUtils.smoothstep(phase,7,7.4);
    recircPiston.position.y=recircOpening*10;
    solenoidSpool.position.x=opening*8-4;
    for(const {id,model,curve,length,points} of pipes.values()){
      const bypass=id==='gateFeed'||id==='gateReturn';
      const recirculation=id==='recircFeed'||id==='recircReturn';
      points.visible=model.visible&&relevant(id)&&(!bypass||opening>.04)&&(!recirculation||recircOpening>.04);
      if(!points.visible)continue;
      const bidirectional=id==='ftLoom'||id==='mainLoom';
      trace(points,curve,length,bidirectional?Math.min(phase,8-phase):seconds);
    }
    gateGas.visible=selection==='gate'&&opening>.04&&(systemFilter==='all'||systemFilter==='exhaust');
    if(gateGas.visible)trace(gateGas,gateGasCurve,gateGasCurve.getLength(),seconds);
    for(const {partId,system,curve,points,length} of internalTraces){
      points.visible=parts.get(partId)?.model.visible&&(selection===partId||stationParts?.includes(partId))&&
        (systemFilter==='all'||systemFilter===system)&&(partId!=='recirc'||recircOpening>.04);
      if(points.visible)trace(points,curve,length,seconds);
    }
    return opening;
  }
  function legend(){
    const list=document.createElement('ul');
    list.className='ej18-flow-legend';
    for(const {color,label} of Object.values(media)){
      const item=document.createElement('li'),dot=document.createElement('i');
      dot.style.backgroundColor='#'+color.toString(16).padStart(6,'0');
      item.append(dot,label);
      list.append(item);
    }
    return list;
  }
  function gateControls(mode,onChange){
    const controls=document.createElement('div'),label=document.createElement('label');
    const select=document.createElement('select'),output=document.createElement('output');
    controls.className='ej18-gate-controls';
    select.className='ej18-gate-mode';
    select.setAttribute('aria-label','Comando da wastegate');
    select.replaceChildren(new Option('Ciclo automático','auto'),new Option('Manter aberta','open'),new Option('Manter fechada','closed'));
    select.value=mode;
    select.onchange=()=>onChange(select.value);
    label.append(select);
    controls.append(label,output);
    return controls;
  }
  function updateGateState(output,opening){
    if(!output)return;
    const state=opening>.96?'Aberta':opening<.04?'Fechada':'Em movimento';
    if(output.value!==state)output.value=state;
  }
  select('');
  const stationPipes=ids=>new Set(ids.flatMap(id=>linked[id]||[]));
  return {root,parts,pipes,systems,ports,flow,animate,select,legend,gateControls,updateGateState,setExploded,stationPipes};
};
