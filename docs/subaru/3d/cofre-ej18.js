/* Installation study for the showroom coordinates, in mm. */
window.makeHarumiEngineBay = () => {
  const {objects,timingCover,moveAccessories,mesh,box,cyl,bore,extrude}=makeEJ18Geometry();
  timingCover.visible=true;
  const root=new THREE.Group(),parts=new Map(),pipes=new Map();
  const flow=new THREE.Group();
  flow.visible=false;
  root.add(flow);
  const particleShape=new THREE.SphereGeometry(1,8,6);
  const v=coords=>new THREE.Vector3(...coords);
  const boxAt=(node,size,center,material)=>box(node,...size,...center,material);
  const translate=(node,coords)=>{node.position.set(...coords);return node;};
  const pathColors={
    intake:0xadc6c5,hot:0xe49b63,cold:0x69cbdc,exhaust:0xcc7a61,
    oil:0xe8bc57,water:0x81a1ed,boost:0xc19ee1
  };
  const systems={air:'Admissão e pressurização',exhaust:'Escape e wastegate',oil:'Lubrificação',water:'Arrefecimento',boost:'Comando de pressão'};
  function put(id,name,details,model=new THREE.Group()){
    root.add(model);
    model.traverse(item=>{if(item.isMesh)item.userData.engineBay=id;});
    parts.set(id,{id,name,details,model});
    return model;
  }
  function addPort(ports,id,label,xyz){
    ports[id]={label,point:v(xyz)};
    return ports[id];
  }
  const ports={};
  function line(id,system,name,color,from,to,waypoints,radius,details){
    const curve=new THREE.CatmullRomCurve3([from.point,...waypoints.map(v),to.point],false,'centripetal');
    const node=new THREE.Group();
    const pipe=mesh(node,new THREE.TubeGeometry(curve,Math.max(20,waypoints.length*10),radius,radius<8?8:14,false),
      system==='exhaust'?'hot':['air','water'].includes(system)?'machined':'rubber');
    pipe.material.color.setHex(pathColors[color]);
    pipe.material.transparent=true;
    for(const [i,end] of [from,to].entries()){
      const ring=new THREE.Mesh(new THREE.TorusGeometry(radius+.85,Math.max(.85,radius*.09),6,20),
        new THREE.MeshStandardMaterial({color:0xb3babc,roughness:.39,metalness:.54,transparent:true}));
      ring.position.copy(end.point);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),curve.getTangent(i).normalize());
      node.add(ring);
    }
    node.traverse(item=>{if(item.isMesh)item.userData.engineBay=id;});
    root.add(node);
    const points=new THREE.Group();
    flow.add(points);
    const traceMaterial=new THREE.MeshBasicMaterial({color:0xfff6cf,depthTest:false,depthWrite:false});
    const length=curve.getLength();
    for(let i=0;i<Math.max(1,Math.min(4,Math.floor(length/200)));i++){
      const point=new THREE.Mesh(particleShape,traceMaterial);
      point.scale.setScalar(Math.max(4,radius*.27));
      point.renderOrder=5;
      points.add(point);
    }
    pipes.set(id,{id,system,name,details,model:node,from,to,curve,color:pathColors[color],length,points});
  }

  const enginePos=[0,530,1440];
  const engine=new THREE.Group();
  translate(engine,enginePos);
  const kept=new Set(['bloco','virabrequim','bronzinas','bielas','pistoes','aneis','juntas',
    'cabecotes','comando','valvulas','tampas','sincronismo','bombaoleo','bombaagua','oleo','transmissao','admissao','injetores']);
  for(const item of objects){
    if(kept.has(item.id)){
      engine.add(item.node);
    }else if(!['turbo','arrefecimento'].includes(item.id)){
      item.node.traverse(child=>{if(child.isMesh){child.geometry.dispose();child.material.dispose();}});
    }
  }
  put('engine','EJ18 forjado · posição no cofre',
    'Boxer longitudinal com correia voltada ao para-choque e volante voltado ao câmbio. Os internos forjados são mostrados na bancada. Conferir coxins, agregado, árvores e folga sob o capô.',engine);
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
  put('filter','Filtro e entrada de ar',
    'Filtro montado no lado do passageiro. Tomada de retorno da válvula de recirculação entre o filtro e o compressor. Fixação e captação de ar dependem das folgas do cofre.',airFilter);

  const gate=translate(new THREE.Group(),[-523,458,1576]);
  cyl(gate,24,44,0,-1,0,'hot','y');
  cyl(gate,34,24,0,33,0,'iron','y',31,24);
  for(let i=0;i<4;i++)bore(gate,29,1.8,0,27+i*4,0,'machined','y');
  cyl(gate,19,30,0,-7,24,'hot','z');
  bore(gate,18,2,0,-7,39,'machined','z');
  bore(gate,21,2,0,-24,0,'machined','y');
  cyl(gate,4,8,0,48,0,'bronze','y');
  put('gate','Wastegate externa',
    'Deriva gases antes da turbina pelo coletor. A descarga retorna ao downpipe depois da turbina. A pressão de referência chega pelo comando de boost. Diâmetro, mola e flange são definidos pelo preparador.',gate);

  const recirc=translate(new THREE.Group(),[-474,658,1338]);
  cyl(recirc,18,37,0,0,0,'iron','y',23);
  cyl(recirc,13,31,0,0,-19,'machined','z');
  cyl(recirc,4,9,0,22,0,'bronze','y');
  put('recirc','Válvula de recirculação',
    'Retorna o excedente de ar da pressurização à sucção do compressor quando a borboleta fecha. Fixação e sentido dependem da válvula escolhida.',recirc);

  const solenoid=translate(new THREE.Group(),[-587,630,1370]);
  boxAt(solenoid,[39,26,31],[0,0,0],'dark');
  for(const x of [-14,0,14])cyl(solenoid,3.5,13,x,-18,0,'bronze','y');
  put('control','Solenoide de controle de boost',
    'O caminho de comando está representado em lilás. Validar portas e lógica de falha pela ficha do solenoide e pela configuração da wastegate.',solenoid);

  const p=(id,label,xyz)=>addPort(ports,id,label,xyz);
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
  p('gateSignal','Wastegate · referência',[-523,510,1576]);

  const pipe=(id,system,name,color,from,to,via,r,note)=>
    line(id,system,name,color,ports[from],ports[to],via,r,note);
  pipe('suction','air','Filtro → compressor','intake','filter','compIn',
    [[-515,653,1298],[-500,630,1328],[-478,603,1358],[-430,536,1404]],32,'Duto antes da turbina. A recirculação retorna pelo ponto de derivação.');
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
    [[-578,578,1390],[-560,575,1504],[-534,548,1566]],3,'Comando da wastegate. Regular e validar em bancada e no dinamômetro.');
  pipe('boostVent','boost','Solenoide → respiro pré-compressor','boost','solVent','ventTee',
    [[-561,601,1357],[-544,629,1327]],3,'Representação de retorno filtrado. Confirmar se o solenoide escolhido pede esse arranjo e quais portas usa.');
  pipe('bovSignal','boost','Coletor de admissão → recirculação','boost','manifoldSignal','recircSignal',
    [[-143,720,1460],[-312,714,1380],[-463,706,1340]],3,'Referência pós-borboleta para acionar a recirculação. Posição da tomada a confirmar na peça.');

  function animate(seconds,selected){
    moveAccessories(seconds);
    for(const {id,model,curve,length,points} of pipes.values()){
      const bypass=id==='gateFeed'||id==='gateReturn';
      points.visible=model.visible&&(!selected||id===selected)&&(!bypass||seconds%6>=3);
      if(!points.visible)continue;
      points.children.forEach((particle,index)=>{
        curve.getPointAt((seconds*180/length+index/points.children.length)%1,particle.position);
      });
    }
  }
  return {root,parts,pipes,systems,ports,flow,animate};
};
