(() => {
  const canvas = document.getElementById('motor');
  const status = document.getElementById('estado');
  const field = document.getElementById('peca');
  const slider = document.getElementById('explode');
  const output = document.getElementById('nivel');
  const catalog = window.EJ18Parts;
  const sets = {
    interno:['bloco','camisas','virabrequim','bronzinas','bielas','pistoes','aneis','juntas','cabecotes','tampas','sincronismo','oleo','transmissao'],
    turbo:['bloco','cabecotes','admissao','coleta','turbo','ar','arrefecimento','oleo'],
    sistemas:['bloco','admissao','injetores','bomba','ecu','arrefecimento','oleo','transmissao'],
    todos:Object.keys(catalog)
  };
  let system = 'interno', selected = 'pistoes', isolated = false;
  const tabs = [...document.querySelectorAll('[data-system]')];
  const shortcuts=[...document.querySelectorAll('[data-build-part]')];
  const views = [...document.querySelectorAll('[data-view]')];
  const cycle = window.EJ18Cycle;
  const cyclePanel=document.getElementById('cycle-controls');
  const explodePanel=document.getElementById('exploded-controls');
  const angleInput=document.getElementById('cycle-angle');
  const degrees=document.getElementById('degrees');
  const speed=document.getElementById('cycle-speed');
  const play=document.getElementById('play');
  const phaseColors=['expansao','escape','admissao','compressao'];
  const indicators = new Map(cycle.fire.map(number=>{
    const label=document.createElement('span');
    label.setAttribute('role','listitem');
    document.getElementById('cylinders').append(label);
    return [number,label];
  }));
  let view='explodido', running=false, angle=0;
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const moving=new Map(), sprockets=[];
  function showDetails(id) {
    selected = id;
    field.value = id;
    const part = catalog[id];
    for (const [element,key] of Object.entries({
      nome:'name',situacao:'status',resumo:'summary',encaixe:'fit',dados:'data',validar:'check'
    })) document.getElementById(element).textContent = part[key];
    const link=document.getElementById('fonte');
    link.href=part.section==='compras'?'compras.html#medir':'relatorio.html#'+part.section;
    link.textContent=part.section==='compras'?'Ver na lista de compras':'Ver no relatório';
    document.getElementById('compra-titulo').hidden=document.getElementById('compra').hidden=!part.order;
    document.getElementById('compra').textContent=part.order||'';
    shortcuts.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.buildPart===id)));
  }
  function setChoices(id) {
    system=id;
    field.replaceChildren(...sets[id].map(key=>new Option(catalog[key].name,key)));
    tabs.forEach(tab=>tab.setAttribute('aria-pressed',String(tab.dataset.system===id)));
    showDetails({interno:'pistoes',turbo:'turbo',sistemas:'injetores',todos:'bloco'}[id]);
  }
  setChoices(system);
  let focus = showDetails;
  let setSystem = setChoices;
  field.addEventListener('change',()=>focus(field.value));
  tabs.forEach(tab=>tab.addEventListener('click',()=>setSystem(tab.dataset.system)));
  let renderer;
  try { renderer = new THREE.WebGLRenderer({canvas,antialias:true}); }
  catch {
    status.textContent = 'Visualização 3D indisponível neste navegador. As fichas continuam acessíveis ao lado.';
    for(const id of ['explode','reset','detail','isolate'])document.getElementById(id).disabled=true;
    for(const button of views)button.disabled=true;
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .84;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a2424);
  const v = (x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
  const camera = new THREE.PerspectiveCamera(37,1,2,9500);
  const controls = new THREE.OrbitControls(camera,canvas);
  controls.enableDamping = true;
  controls.minDistance = 100;
  controls.maxDistance = 4300;
  scene.add(new THREE.HemisphereLight(0xeaf6ff,0x526354,1.12));
  for (const [x,y,z,color,power] of [[420,600,350,0xffe5c2,1.36],[-520,240,-330,0xabc8ff,.93]]) {
    const light = new THREE.DirectionalLight(color,power);
    light.position.set(x,y,z);
    scene.add(light);
  }
  const grid=new THREE.GridHelper(2200,44,0x5f756a,0x334541);
  grid.position.y=-170;
  grid.material.transparent=true;
  grid.material.opacity=.28;
  scene.add(grid);
  const root = new THREE.Group();
  scene.add(root);
  const objects = [];
  const materials = {
    alloy:[0x9fa9a6,.42,.48],machined:[0xd0d6cb,.48,.27],iron:[0x4d595e,.47,.48],
    dark:[0x343e40,.35,.62],rubber:[0x272e2d,.04,.86],bronze:[0xbf9456,.48,.42],
    gasket:[0x718b82,.38,.58],hot:[0x9c715d,.44,.52],blue:[0x708faf,.3,.44],green:[0x658e78,.35,.54]
  };
  const palette = Object.fromEntries(Object.entries(materials).map(([name,[color,metalness,roughness]])=>
    [name,new THREE.MeshStandardMaterial({color,metalness,roughness})]));
  function group(id, origin, travel) {
    const node=new THREE.Group();
    node.position.set(...origin);
    root.add(node);
    objects.push({node,id,origin:v(...origin),travel:v(...travel)});
    return node;
  }
  function mesh(parent, geometry, material, x=0,y=0,z=0) {
    const object=new THREE.Mesh(geometry,palette[material].clone());
    object.position.set(x,y,z);
    parent.add(object);
    return object;
  }
  function box(parent,w,h,d,x,y,z,material='alloy') {
    return mesh(parent,new THREE.BoxGeometry(w,h,d),material,x,y,z);
  }
  function cyl(parent,r,length,x,y,z,material='machined',axis='x',end=r,faces=36) {
    const geometry=new THREE.CylinderGeometry(r,end,length,faces);
    if(axis==='x')geometry.rotateZ(-Math.PI/2);
    if(axis==='z')geometry.rotateX(Math.PI/2);
    return mesh(parent,geometry,material,x,y,z);
  }
  function bore(parent,r,t,x,y,z,material='machined',axis='x',arc=2*Math.PI) {
    const geometry=new THREE.TorusGeometry(r,t,10,56,arc);
    if(axis==='x')geometry.rotateY(Math.PI/2);
    if(axis==='y')geometry.rotateX(Math.PI/2);
    return mesh(parent,geometry,material,x,y,z);
  }
  function extrude(parent,shape,thickness,material,x,y,z,options={}) {
    const {axis='x',bevel=0}=options;
    const geometry=new THREE.ExtrudeGeometry(shape,{depth:thickness,curveSegments:22,steps:1,
      bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2});
    geometry.translate(0,0,-thickness/2);
    if(axis==='x')geometry.rotateY(Math.PI/2);
    return mesh(parent,geometry,material,x,y,z);
  }
  function hole(shape,x,y,r) {
    const path=new THREE.Path();
    path.absarc(x,y,r,0,Math.PI*2,true);
    shape.holes.push(path);
  }
  function plate(w,h,r) {
    const shape=new THREE.Shape(),x=-w/2,y=-h/2;
    shape.moveTo(x+r,y);
    shape.lineTo(x+w-r,y);shape.quadraticCurveTo(x+w,y,x+w,y+r);
    shape.lineTo(x+w,y+h-r);shape.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
    shape.lineTo(x+r,y+h);shape.quadraticCurveTo(x,y+h,x,y+h-r);
    shape.lineTo(x,y+r);shape.quadraticCurveTo(x,y,x+r,y);
    return shape;
  }
  function tube(parent,points,r,material) {
    const path=new THREE.CatmullRomCurve3(points.map(point=>v(...point)),false,'centripetal');
    return mesh(parent,new THREE.TubeGeometry(path,36,r,12,false),material);
  }
  function lug(parent,x,y,z,axis='x',material='iron') { return cyl(parent,5,8,x,y,z,material,axis,5,6); }
  const boreRadius=87.9/2;
  const mains=[-106,-64,-8,48,100];
  // +Z is the belt end. Cylinders 1 and 3 share the right bank.
  const banks=[
    {side:-1,stations:[-83,30],numbers:[4,2]},
    {side:1,stations:[-45,68],numbers:[3,1]}
  ];
  const rig=new THREE.Group();
  scene.add(rig);
  const standMaterial=new THREE.MeshStandardMaterial({color:0x354b46,roughness:.63,metalness:.25});
  for(const z of [-127,127]){
    const beam=new THREE.Mesh(new THREE.BoxGeometry(596,16,29),standMaterial);
    beam.position.set(0,-169,z);rig.add(beam);
    for(const x of [-245,245]){
      const post=new THREE.Mesh(new THREE.BoxGeometry(23,101,23),standMaterial);
      post.position.set(x,-111,z);rig.add(post);
    }
  }
  for(const x of [-245,245]){
    const rail=new THREE.Mesh(new THREE.BoxGeometry(34,14,280),standMaterial);
    rail.position.set(x,-64,0);rig.add(rail);
  }
  rig.visible=false;
  for (const {side,stations,numbers} of banks) {
    const middle=(stations[0]+stations[1])/2;
    const block=group('bloco',[side*105,0,middle],[side*124,0,0]);
    const deck=plate(243,132,18);
    for (const offset of [-56.5,56.5])hole(deck,offset,0,boreRadius);
    for (const offset of [-101,0,101])for(const y of [-48,48])hole(deck,offset,y,5);
    extrude(block,deck,103,'alloy',29*side,0,0,{bevel:3});
    extrude(block,deck,8,'machined',82*side,0,0);
    for(const z of [-56.5,56.5]){
      for(const a of [37,67,113,143,214,247,293,326]){
        const direction=cycle.radians(a);
        const y=Math.sin(direction)*55,dz=z+Math.cos(direction)*46;
        cyl(block,3.5,1,86.4*side,y,dz,'iron','x',2.8,9);
      }
      for (let row=0;row<4;row++){
        const gusset=box(block,79,4,13,46*side,67,z-24+row*16,'alloy');
        gusset.rotation.y=side*.13;
      }
    }
    for (const z of [-56.5,56.5]) {
      bore(block,boreRadius+1.5,1.8,86*side,0,z);
      bore(block,boreRadius+.8,2,-22*side,0,z,'iron');
    }
    for (const z of [-101,-72,0,72,101]) {
      box(block,102,8,10,17*side,64,z);
      lug(block,80*side,-51,z);
    }
    for(const z of [-115,0,115])box(block,26,93,11,-25*side,-15,z,'iron');
    for(const z of mains){
      const saddle=new THREE.Shape();
      saddle.absarc(0,0,45,Math.PI/2,-Math.PI/2,side>0);
      saddle.lineTo(0,-31);
      saddle.absarc(0,0,31,-Math.PI/2,Math.PI/2,side<0);
      saddle.closePath();
      extrude(block,saddle,14,'alloy',-105*side,0,z-middle,{axis:'z'});
      box(block,47,16,13,-45*side,37,z-middle,'alloy');
      box(block,47,16,13,-45*side,-37,z-middle,'alloy');
    }

    // A seleção separa as quatro paredes de cilindro. Dimensões externas são ilustrativas.
    // No conjunto, só mostramos as camisas quando selecionadas, para não cobrir pistões/deck.
    for (const z of stations) {
      const sleeve=group('camisas',[side*142,0,z],[side*171,39,0]);
      const ring=new THREE.Shape();
      ring.absarc(0,0,boreRadius+3.8,0,Math.PI*2,false);
      hole(ring,0,0,boreRadius);
      extrude(sleeve,ring,84,'bronze',0,0,0);
      bore(sleeve,boreRadius+2,.8,42*side,0,0,'machined');
    }

    const gasket=group('juntas',[side*195,0,middle],[side*210,0,0]);
    const gasketFace=plate(240,127,14);
    for (const z of [-56.5,56.5])hole(gasketFace,z,0,boreRadius+1);
    for (const z of [-101,0,101])for(const y of [-48,48])hole(gasketFace,z,y,5);
    extrude(gasket,gasketFace,2,'gasket',0,0,0);
    for(const z of [-56.5,56.5])bore(gasket,boreRadius+1,.75,0,0,z,'bronze');

    const head=group('cabecotes',[side*234,0,middle],[side*276,10,0]);
    const casting=extrude(head,plate(238,127,18),58,'alloy',-7*side,0,0,{bevel:4});
    casting.userData.cutHousing=true;
    for (const z of [-56.5,56.5]) {
      const number=numbers[z<0?0:1];
      const valveGroup=[];
      moving.set(number,{valves:valveGroup,side});
      cyl(head,40,2,-38*side,0,z,'iron').userData.cutHousing=true;
      for(const zz of [-17,17])for(const y of [-16,16]) {
        const valve=new THREE.Group();
        valve.position.y=y;valve.position.z=z+zz;
        head.add(valve);
        cyl(valve,y<0?12:13,3,-40*side,0,0,'machined');
        cyl(valve,3,54,-12*side,0,0,'iron');
        valveGroup.push({valve,intake:y>0});
        for(let j=0;j<4;j++)bore(head,7,.75,(7+j*4)*side,y,z+zz,'iron');
      }
      cyl(head,20,8,3*side,-61,z,'iron','y');
      cyl(head,19,9,3*side,61,z,'dark','y');
    }
    const cam=new THREE.Group();
    cam.position.set(27*side,11,0);head.add(cam);sprockets.push({node:cam,ratio:.5});
    cyl(cam,10,199,0,0,0,'iron','z');
    for(const [i,z] of [-90,-63,-48,-30,30,48,63,90].entries()){
      const lobe=cyl(cam,13,8,0,2,z,'machined','z',12);
      lobe.scale.y=1.28;
      lobe.rotateZ(i*Math.PI/2);
    }
    for(const z of [-112,-75,0,75,112])for(const y of [-44,44])lug(head,-33*side,y,z);
    for(let j=0;j<3;j++)box(head,31,2,193,2*side,52-j*8,0,'machined');

    const cover=group('tampas',[side*279,0,middle],[side*339,14,0]);
    extrude(cover,plate(215,108,21),25,'iron',0,1,0,{bevel:5});
    extrude(cover,plate(214,107,20),4,'machined',-12*side,1,0);
    box(cover,27,8,33,1,50,52,'iron');
    cyl(cover,6,23,2,54,52,'dark','y');
    bore(cover,5.5,1,2,65,52,'machined','y');
    extrude(cover,plate(199,86,13),5,'dark',14*side,1,0,{bevel:2});
    for(const y of [-28,-17,-6,5,16,27])box(cover,4,3,161,20*side,y,0,'alloy');
    for(const z of [-90,-45,45,90])for(const y of [-42,42])lug(cover,13*side,y,z,'x','machined');

    for(const [i,station] of stations.entries()) {
      const number=numbers[i];
      const pose=cycle.pose(number,side,0);
      const piston=group('pistoes',[pose.smallEnd+side*7,0,station],[side*91,16,0]);
      cyl(piston,42.8,43,0,0,0);
      cyl(piston,43.3,6,23*side,0,0);
      cyl(piston,27,1.2,26.2*side,0,0,'alloy');
      for(const z of [-16,16])for(const y of [-15,15]){
        const pocket=cyl(piston,9,.6,26.6*side,y,z,'iron','x',8,18);
        pocket.scale.y=.65;
      }
      for(const z of [-30,30])cyl(piston,15,10,-7*side,0,z,'alloy','z');
      cyl(piston,11,67,-7*side,0,0,'iron','z');
      for(const z of [-34,34])bore(piston,9,1.2,-7*side,0,z,'bronze','z');
      for(const x of [7,12,17])bore(piston,42.5,.8,x*side,0,0,'iron');
      const rings=group('aneis',[pose.smallEnd+side*10,0,station],[side*142,32,0]);
      for(const [x,r] of [[4,.8],[9,.9],[14,1.15]])bore(rings,43.2,r,x*side,0,0,'bronze','x',Math.PI*1.95);

      const rod=group('bielas',[pose.pinX,0,station],[side*46,-34,0]);
      Object.assign(moving.get(number),{piston,rings,rod});
      for (const [x,r,d] of [[0,30,20],[118*side,14,19]]) {
        bore(rod,r-3,4,x,0,0,'machined','z');
        bore(rod,r-3,4,x,0,d/2-3,'iron','z');
        bore(rod,r-3,4,x,0,3-d/2,'iron','z');
      }
      const beam = new THREE.Shape();
      const profile=[[22,-18],[48,-11],[94,-8],[108,-10],[108,10],[94,8],[48,11],[22,18]];
      profile.forEach(([x,y],i)=>i?beam.lineTo(x*side,y):beam.moveTo(x*side,y));
      beam.closePath();
      extrude(rod,beam,11,'machined',0,0,0,{axis:'z',bevel:2});
      box(rod,69,6,4,63*side,0,5,'iron');
      for(const y of [-24,24])lug(rod,-13*side,y,0,'x','bronze');
    }
  }
  const crank=group('virabrequim',[0,0,0],[0,0,0]);
  const stations=banks.flatMap(({side,stations,numbers})=>stations.map((z,i)=>({side,z,number:numbers[i]}))).sort((a,b)=>a.z-b.z);
  for(const z of mains) {
    cyl(crank,30,15,0,0,z,'machined','z');
    const shell=group('bronzinas',[0,0,z],[0,88,0]);
    for(const off of [-4,4])bore(shell,30,2,0,0,off,'bronze','z',Math.PI*1.90);
    if(z===-8)bore(shell,34,2,0,0,8,'bronze','z');
  }
  for (const {side,z,number} of stations) {
    const pin=cycle.pose(number,side,0).pinX;
    cyl(crank,26,21,pin,0,z,'machined','z');
    for (const sign of [-1,1]) {
      const web=cyl(crank,35,11,-Math.sign(pin)*7,0,z+sign*16,'iron','z');
      web.scale.x=1.48;
      cyl(crank,26,11,Math.sign(pin)*34,0,z+sign*16,'alloy','z');
    }
    const shell=group('bronzinas',[pin,0,z],[side*32,-73,0]);
    moving.get(number).shell=shell;
    for(const offset of [-7,7])bore(shell,26,1.7,0,0,offset,'bronze','z',Math.PI*1.92);
  }
  cyl(crank,20,47,0,0,125,'machined','z');
  cyl(crank,22,34,0,0,-125,'machined','z');

  const timing=group('sincronismo',[0,0,140],[0,-6,126]);
  for(const [x,y,r] of [[0,0,31],[-261,11,43],[261,11,43],[-97,-34,23],[88,-31,23]]) {
    const pulley=new THREE.Group();
    pulley.position.set(x,y,0);
    timing.add(pulley);
    sprockets.push({node:pulley,ratio:r===31?1:r===43?.5:.8});
    cyl(pulley,r,18,0,0,0,'iron','z');
    cyl(pulley,r-8,5,0,0,11,'alloy','z');
    bore(pulley,r-3,1.5,0,0,14,'machined','z');
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12;
      const tooth=box(pulley,4,4,14,Math.cos(a)*r,Math.sin(a)*r,0,'iron');
      tooth.rotation.z=a;
    }
    lug(pulley,0,0,16,'z');
    box(pulley,4,1.8,2,r-8,0,14,'bronze');
  }
  tube(timing,[[-295,26,0],[-261,56,0],[0,37,0],[261,56,0],[301,20,0],[264,-34,0],[105,-56,0],[0,-33,0],[-98,-58,0],[-261,-34,0],[-295,26,0]],4,'rubber');
  const oil=group('oleo',[0,-93,0],[0,-66,0]);
  box(oil,189,9,238,0,0,0,'iron');
  box(oil,159,53,204,0,-27,0,'dark');
  for(const x of [-71,-52,-33,-14,5,24,43,62])box(oil,5,6,176,x,-55,0,'iron');
  tube(oil,[[21,39,104],[13,24,44],[7,20,-22],[0,7,-39]],7,'bronze');
  cyl(oil,25,5,0,9,-39,'machined','y');
  cyl(oil,32,17,0,66,118,'alloy','z');
  lug(oil,58,-38,-103,'z');

  const drive=group('transmissao',[0,0,-143],[0,0,-140]);
  cyl(drive,120,18,0,0,0,'iron','z');
  cyl(drive,107,7,0,0,-13,'machined','z');
  bore(drive,119,3.5,0,0,-4,'iron','z');
  cyl(drive,80,8,0,0,-22,'hot','z');
  cyl(drive,21,14,0,0,-27,'bronze','z');
  sprockets.push({node:drive,ratio:1});
  for(let i=0;i<12;i++){const a=i*Math.PI/6;lug(drive,94*Math.cos(a),94*Math.sin(a),-19,'z');}

  const intake=group('admissao',[0,128,0],[0,116,0]);
  box(intake,139,40,190,0,2,-4,'alloy');
  for(const z of [-68,-26,16,56])box(intake,132,5,5,0,24,z,'machined');
  for(const {side,stations} of banks)for(const z of stations) {
    tube(intake,[[side*55,0,z],[side*123,14,z],[side*185,-12,z],[side*234,-67,z]],16,'alloy');
    cyl(intake,22,5,side*234,-67,z,'machined','y');
  }
  cyl(intake,31,37,-4,4,108,'alloy','z');
  cyl(intake,24,1,-4,4,128,'iron','z');
  bore(intake,28,3,-4,4,130,'machined','z');

  const exhaust=group('coleta',[0,-78,0],[0,-66,17]);
  for(const {side,stations} of banks)for(const z of stations) {
    tube(exhaust,[[side*232,15,z],[side*230,-19,z],[side*135,-40,z],[96,-37,105],[202,-15,142],[267,44,145]],14,'hot');
    box(exhaust,46,5,45,side*232,18,z,'iron');
  }
  tube(exhaust,[[288,78,159],[323,72,182],[342,10,218],[316,-64,143],[307,-71,-133]],26,'hot');

  const charger=group('turbo',[268,3,146],[125,69,81]);
  function volute(parent,z,material,reverse=false){
    const shape=new THREE.Shape();
    for(let i=0;i<=48;i++){
      const fraction=i/48;
      const theta=(reverse?-1:1)*fraction*Math.PI*2-.55;
      const radius=38+fraction*17;
      const x=Math.cos(theta)*radius,y=Math.sin(theta)*radius;
      if(i)shape.lineTo(x,y);else shape.moveTo(x,y);
    }
    shape.closePath();
    hole(shape,0,0,22);
    extrude(parent,shape,24,material,0,0,z,{axis:'z',bevel:5});
  }
  for(const [z,c] of [[-28,'alloy'],[25,'hot']]) {
    volute(charger,z,c,z>0);
    bore(charger,29,6,0,0,z+(z<0?-14:14),c,'z');
    cyl(charger,21,23,0,0,z+(z<0?-20:20),'iron','z');
    bore(charger,26,3,0,0,z+(z<0?-31:31),'machined','z');
    for(let i=0;i<9;i++){
      const a=i*Math.PI*2/9;
      const vane=box(charger,19,3,3,12*Math.cos(a),12*Math.sin(a),z+(z<0?-33:33),'machined');
      vane.rotation.z=a+.4;
    }
  }
  cyl(charger,19,33,0,0,0,'iron','z');
  cyl(charger,23,48,-53,25,-28,'alloy');
  bore(charger,21,2,-76,25,-28,'machined');
  const flange=plate(77,49,5);
  hole(flange,0,0,18);
  for(const x of [-30,30])for(const y of [-17,17])hole(flange,x,y,4.3);
  const flangeMesh=extrude(charger,flange,7,'hot',0,-48,28,{axis:'z'});
  flangeMesh.rotation.x=Math.PI/2;
  for(const [x,y] of [[-24,-16],[22,-16],[-26,8],[24,10],[0,27]])lug(charger,x,y,48,'z');
  for(const x of [-30,30])for(const z of [10,47])lug(charger,x,-48,z,'y');
  cyl(charger,19,24,30,51,11,'bronze','z');
  tube(charger,[[29,50,21],[40,39,34],[44,26,48]],2.4,'machined');
  tube(charger,[[0,17,0],[0,45,0],[-20,72,-10]],3,'bronze');

  function heatExchanger(id,origin,travel,w,h,depth,material) {
    const node=group(id,origin,travel);
    box(node,w,h,depth,0,0,0,'dark');
    for(let y=-h/2+4;y<h/2;y+=7)box(node,w-8,2,1.4,0,y,depth/2,material);
    box(node,w+5,8,depth+4,0,h/2,0,material);
    box(node,w+5,8,depth+4,0,-h/2,0,material);
    return node;
  }
  const air=heatExchanger('ar',[0,-39,320],[0,28,168],264,106,39,'machined');
  for(const side of [-1,1]) {
    box(air,28,82,41,145*side,0,0,'alloy');
    cyl(air,23,34,173*side,-14,0,'alloy');
    bore(air,21,3,191*side,-14,0,'machined');
  }
  tube(air,[[189,-14,0],[215,-15,-69],[224,22,-132],[217,67,-174]],21,'alloy');
  tube(air,[[-189,-14,0],[-215,-18,-61],[-102,38,-118],[-4,105,-188]],21,'alloy');
  const rad=heatExchanger('arrefecimento',[0,17,256],[0,-20,164],318,199,20,'iron');
  for (const x of [-84,84]) {
    bore(rad,56,4,x,0,-15,'rubber','z');
    cyl(rad,18,15,x,0,-16,'dark','z');
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      const blade=box(rad,34,12,5,x+35*Math.cos(a),35*Math.sin(a),-16,'rubber');
      blade.rotation.z=a+.32;
    }
  }
  for (const {side,stations} of banks) {
    const rail=group('injetores',[side*222,57,(stations[0]+stations[1])/2],[side*112,66,0]);
    box(rail,19,19,166,0,20,0,'blue');
    for (const z of [-56.5,56.5]) {
      cyl(rail,8,41,0,0,z,'dark','y');
      cyl(rail,10,10,0,6,z,'bronze','y');
      box(rail,11,8,13,10,1,z,'blue');
      bore(rail,5,1.4,0,-20,z,'green','y');
    }
    for(const z of [-85,85])lug(rail,0,20,z,'z','machined');
    if(side===1)cyl(rail,19,26,0,27,70,'machined','y');
  }
  const pump=group('bomba',[-312,-38,-195],[-77,26,-50]);
  cyl(pump,25,88,0,4,0,'alloy','z');
  cyl(pump,19,31,0,4,-50,'dark','z');
  for(const x of [-12,12])cyl(pump,3,12,x,4,-69,'bronze','z');
  cyl(pump,8,17,0,4,50,'bronze','z');
  const filter=group('bomba',[-304,0,-62],[-76,0,-24]);
  cyl(filter,18,60,0,0,0,'iron','z');
  tube(filter,[[0,0,-30],[-5,-11,-44],[-14,-15,-90]],5,'rubber');
  tube(filter,[[0,0,30],[10,9,54],[84,62,107]],5,'rubber');

  const computer=group('ecu',[298,83,-180],[91,46,-44]);
  box(computer,128,31,88,0,0,0,'iron');
  box(computer,114,3,74,0,17,0,'dark');
  for(const x of [-45,-34,-23,-12,-1,10,21,32,43])box(computer,3,5,73,x,19,0,'alloy');
  for(const x of [-32,32]){
    box(computer,43,17,13,x,-2,46,'dark');
    for(let i=0;i<9;i++)box(computer,2,2,3,x+(i-4)*4,0,54,'bronze');
  }
  for (const [x,y,z] of [[-190,117,8],[172,-47,-38],[25,39,198]]) {
    const sensor=group('ecu',[x,y,z],[Math.sign(x)*48,24,22]);
    cyl(sensor,10,16,0,0,0,'iron','y',10,6);
    cyl(sensor,5,9,0,-11,0,'bronze','y');
    box(sensor,14,10,19,0,12,4,'dark');
  }

  const guides=new THREE.Group();
  scene.add(guides);
  const guideStyle=new THREE.LineDashedMaterial({color:0xe5c16f,transparent:true,opacity:.65,dashSize:6,gapSize:5,depthTest:false});
  function traceTravel() {
    for(const line of guides.children)line.geometry.dispose();
    guides.clear();
    for(const {node,id,origin,travel} of objects){
      if(view!=='explodido'||!node.visible||id!==selected||travel.lengthSq()===0||slider.value==='0')continue;
      const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([origin,node.position]),guideStyle);
      line.computeLineDistances();
      guides.add(line);
    }
  }
  function applyPositions() {
    const t=view==='explodido'?Number(slider.value)/100:0;
    const cut=view==='corte'||view==='ciclo';
    const covered=new Set(['bloco','juntas','tampas','oleo']);
    rig.visible=view==='ciclo'&&!isolated;
    output.value=slider.value+'%';
    for(const {node,id,origin,travel} of objects) {
      node.position.copy(origin).addScaledVector(travel,t);
      node.visible=sets[system].includes(id)&&
        (isolated?id===selected:(!cut||!covered.has(id))&&(id!=='camisas'||(view==='explodido'&&id===selected)));
    }
    if(cut&&!isolated){
      for(const {node,id} of objects)if(id==='cabecotes'){
        node.traverse(mesh=>{if(mesh.userData.cutHousing){mesh.material.transparent=true;mesh.material.opacity=.25;mesh.material.depthWrite=false;}});
      }
    }else{
      for(const {node,id} of objects)if(id==='cabecotes')node.traverse(mesh=>{
        if(mesh.isMesh){mesh.material.transparent=false;mesh.material.opacity=1;mesh.material.depthWrite=true;}
      });
    }
    drawCycle(view==='ciclo'?angle:0);
    traceTravel();
  }
  focus=id=>{
    showDetails(id);
    for(const {node,id:key} of objects)node.traverse(object=>{
      if(object.isMesh)object.material.emissive.setHex(key===id?0x322607:0x000000);
    });
    if(isolated||id==='camisas'||view==='explodido'){applyPositions();if(isolated)frame({preserve:true});}else traceTravel();
  };
  function frame({detail=false,preserve=false}={}) {
    scene.updateMatrixWorld(true);
    const visible=objects.filter(({node})=>node.visible);
    const selection=detail?visible.filter(({id})=>id===selected):visible;
    const boxes=(selection.length?selection:visible).map(({node})=>new THREE.Box3().setFromObject(node));
    if(rig.visible&&!detail)boxes.push(new THREE.Box3().setFromObject(rig));
    const bounds=new THREE.Box3().makeEmpty();
    for(const box of boxes)bounds.union(box);
    const center=bounds.getCenter(v());
    const direction=preserve
      ? camera.position.clone().sub(controls.target).normalize()
      : v(.86,.78,system==='interno'?1.69:1.35).normalize();
    const right=v(0,1,0).cross(direction).normalize();
    const up=direction.clone().cross(right);
    const tan=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
    let distance=100;
    for(const {min,max} of boxes){
      for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z]){
        const delta=v(x,y,z).sub(center);
        distance=Math.max(distance,delta.dot(direction)+Math.max(
          Math.abs(delta.dot(right))/(tan*camera.aspect*.87),Math.abs(delta.dot(up))/(tan*.82)));
      }
    }
    controls.target.copy(center);
    camera.position.copy(center).addScaledVector(direction,distance);
    controls.update();
  }
  function resize() {
    const {width,height}=canvas.getBoundingClientRect();
    if(!width||!height)return;
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
    frame();
  }
  function drawCycle(value){
    const radians=cycle.radians(value);
    crank.rotation.z=radians;
    for(const {node,ratio} of sprockets)node.rotation.z=radians*ratio;
    for(const [number,{side,piston,rings,rod,shell,valves}] of moving){
      const motion=cycle.pose(number,side,value);
      const spread=view==='explodido'?Number(slider.value)/100:0;
      piston.position.x=motion.smallEnd+side*(7+91*spread);
      rings.position.x=motion.smallEnd+side*(10+142*spread);
      rod.position.x=motion.pinX+side*46*spread;
      rod.position.y=motion.pinY-34*spread;
      rod.rotation.z=motion.rodAngle;
      shell.position.x=motion.pinX+side*32*spread;
      shell.position.y=motion.pinY-73*spread;
      const phase=Math.floor(motion.phase/180);
      for(const {valve,intake} of valves)valve.position.x=-side*(intake?motion.intake:motion.exhaust);
      if(view==='ciclo'){
        const indicator=indicators.get(number);
        if(indicator.dataset.phase!==String(phase)){
          indicator.dataset.phase=phase;
          indicator.className=phaseColors[phase];
          indicator.textContent='Cil. '+number+' · '+motion.name;
        }
        piston.traverse(mesh=>{if(mesh.isMesh)mesh.material.emissive.setHex(phase===0&&motion.phase<40?0x74320f:0x000000);});
      }
    }
    if(view==='ciclo'){
      angleInput.value=Math.round(value);
      degrees.value=Math.round(value)+'°';
    }
  }
  function setRunning(value){
    running=value;
    play.textContent=value?'Pausar':'Rodar';
  }
  function setView(next){
    view=next;
    if(next==='ciclo'&&system!=='interno')setChoices('interno');
    setIsolation(false);
    views.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.view===next)));
    cyclePanel.hidden=next!=='ciclo';
    explodePanel.hidden=next!=='explodido';
    setRunning(next==='ciclo'&&!reducedMotion.matches);
    applyPositions();
    focus(selected);
    frame();
  }
  views.forEach(button=>button.addEventListener('click',()=>setView(button.dataset.view)));
  shortcuts.forEach(button=>button.addEventListener('click',()=>{
    if(system!=='interno')setSystem('interno');
    if(view!=='explodido')setView('explodido');
    focus(button.dataset.buildPart);
    field.focus({preventScroll:true});
    field.scrollIntoView({block:'nearest'});
  }));
  play.addEventListener('click',()=>setRunning(!running));
  angleInput.addEventListener('input',()=>{
    setRunning(false);angle=Number(angleInput.value);drawCycle(angle);
  });
  const isolateButton=document.getElementById('isolate');
  function setIsolation(value) {
    isolated=value;
    isolateButton.setAttribute('aria-pressed',String(value));
    isolateButton.textContent=value?'Mostrar conjunto':'Isolar peça';
  }
  setSystem=id=>{
    setIsolation(false);
    setChoices(id);
    if(view==='ciclo'&&id!=='interno'){setView('montado');return;}
    applyPositions();
    focus(selected);
    frame();
  };
  document.getElementById('reset').addEventListener('click',()=>frame());
  document.getElementById('detail').addEventListener('click',()=>frame({detail:true,preserve:true}));
  isolateButton.addEventListener('click',()=>{
    setIsolation(!isolated);
    applyPositions();
    frame({preserve:true});
  });
  slider.addEventListener('input',applyPositions);
  slider.addEventListener('change',()=>frame({preserve:true}));
  let pointer;
  canvas.addEventListener('pointerdown',event=>{pointer=v(event.clientX,event.clientY);});
  canvas.addEventListener('pointerup',event=>{
    if(!pointer||pointer.distanceTo(v(event.clientX,event.clientY))>6)return;
    const rect=canvas.getBoundingClientRect();
    const ray=new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2),camera);
    const hit=ray.intersectObjects(objects.filter(o=>o.node.visible).map(o=>o.node),true)[0];
    if(!hit)return;
    let object=hit.object;
    while(object.parent!==root)object=object.parent;
    const match=objects.find(item=>item.node===object);
    if(match)focus(match.id);
  });
  applyPositions();
  focus(selected);
  new ResizeObserver(resize).observe(canvas);
  status.hidden=true;
  let last=performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const seconds=Math.max(0,Math.min(.06,(now-last)/1000));
    last=now;
    if(running&&view==='ciclo'){
      angle=cycle.wrap(angle+seconds*110*Number(speed.value),720);
      drawCycle(angle);
    }
    controls.update();
    renderer.render(scene,camera);
  }
  requestAnimationFrame(animate);
})();
