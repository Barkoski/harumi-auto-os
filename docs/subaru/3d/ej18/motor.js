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
    sistemas:['bloco','admissao','injetores','bomba','ecu','arrefecimento','oleo','transmissao']
  };
  let system = 'interno', selected = 'pistoes', isolated = false;
  const tabs = [...document.querySelectorAll('[data-system]')];
  const shortcuts = [...document.querySelectorAll('[data-build-part]')];
  function showDetails(id) {
    selected = id;
    field.value = id;
    const part = catalog[id];
    for (const [element,key] of Object.entries({
      nome:'name',situacao:'status',resumo:'summary',encaixe:'fit',dados:'data',validar:'check'
    })) document.getElementById(element).textContent = part[key];
    document.getElementById('fonte').href = 'relatorio.html#'+part.section;
    for (const id of ['compra-titulo','compra']) document.getElementById(id).hidden = !part.order;
    document.getElementById('compra').textContent = part.order;
    shortcuts.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.buildPart===id)));
  }
  function setChoices(id) {
    system=id;
    field.replaceChildren(...sets[id].map(key=>new Option(catalog[key].name,key)));
    tabs.forEach(tab=>tab.setAttribute('aria-pressed',String(tab.dataset.system===id)));
    showDetails({interno:'pistoes',turbo:'turbo',sistemas:'injetores'}[id]);
  }
  setChoices(system);
  let focus = showDetails;
  let setSystem = setChoices;
  field.addEventListener('change',()=>focus(field.value));
  shortcuts.forEach(button=>button.addEventListener('click',()=>{
    if(system!=='interno')setSystem('interno');
    focus(button.dataset.buildPart);
    field.focus({preventScroll:true});
    field.scrollIntoView({block:'nearest'});
  }));
  tabs.forEach(tab=>tab.addEventListener('click',()=>setSystem(tab.dataset.system)));
  let renderer;
  try { renderer = new THREE.WebGLRenderer({canvas,antialias:true}); }
  catch {
    status.textContent = 'Visualização 3D indisponível neste navegador. As fichas continuam acessíveis ao lado.';
    for(const id of ['explode','reset','detail','isolate'])document.getElementById(id).disabled=true;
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
  const banks=[{side:-1,stations:[-83,30]}, {side:1,stations:[-45,68]}];
  for (const {side,stations} of banks) {
    const middle=(stations[0]+stations[1])/2;
    const block=group('bloco',[side*105,0,middle],[side*124,0,0]);
    const deck=plate(243,132,18);
    for (const offset of [-56.5,56.5])hole(deck,offset,0,boreRadius);
    for (const offset of [-101,0,101])for(const y of [-48,48])hole(deck,offset,y,5);
    extrude(block,deck,103,'alloy',29*side,0,0,{bevel:3});
    extrude(block,deck,8,'machined',82*side,0,0);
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
    extrude(head,plate(238,127,18),58,'alloy',-7*side,0,0,{bevel:4});
    for (const z of [-56.5,56.5]) {
      cyl(head,40,2,-38*side,0,z,'iron');
      for(const zz of [-17,17])for(const y of [-16,16]) {
        cyl(head,y<0?12:13,3,-40*side,y,z+zz,'machined');
        cyl(head,4,32,14*side,y,z+zz,'iron');
        for(let j=0;j<4;j++)bore(head,7,.75,(7+j*4)*side,y,z+zz,'iron');
      }
      cyl(head,20,8,3*side,-61,z,'iron','y');
      cyl(head,19,9,3*side,61,z,'dark','y');
    }
    cyl(head,10,199,27*side,11,0,'iron','z');
    for(const z of [-90,-63,-48,-30,30,48,63,90])cyl(head,13,8,27*side,13,z,'machined','z',12);
    for(const z of [-112,-75,0,75,112])for(const y of [-44,44])lug(head,-33*side,y,z);
    for(let j=0;j<3;j++)box(head,31,2,193,2*side,52-j*8,0,'machined');

    const cover=group('tampas',[side*279,0,middle],[side*339,14,0]);
    extrude(cover,plate(215,108,17),25,'iron',0,1,0,{bevel:5});
    extrude(cover,plate(199,86,13),5,'dark',14*side,1,0,{bevel:2});
    for(const y of [-28,-17,-6,5,16,27])box(cover,4,3,161,20*side,y,0,'alloy');
    for(const z of [-90,-45,45,90])for(const y of [-42,42])lug(cover,13*side,y,z,'x','machined');

    for(const station of stations) {
      const piston=group('pistoes',[side*163,0,station],[side*91,16,0]);
      cyl(piston,42.8,43,0,0,0);
      cyl(piston,43.3,6,23*side,0,0);
      cyl(piston,27,1.2,26.2*side,0,0,'alloy');
      cyl(piston,11,67,-7*side,0,0,'iron','z');
      for(const z of [-34,34])bore(piston,9,1.2,-7*side,0,z,'bronze','z');
      for(const x of [7,12,17])bore(piston,42.5,.8,x*side,0,0,'iron');
      const rings=group('aneis',[side*166,0,station],[side*142,32,0]);
      for(const [x,r] of [[4,.8],[9,.9],[14,1.15]])bore(rings,43.2,r,x*side,0,0,'bronze','x',Math.PI*1.95);

      const rod=group('bielas',[side*37.5,0,station],[side*46,-34,0]);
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
  const stations=banks.flatMap(({side,stations})=>stations.map(z=>({side,z}))).sort((a,b)=>a.z-b.z);
  for(const z of mains) {
    cyl(crank,30,15,0,0,z,'machined','z');
    const shell=group('bronzinas',[0,0,z],[0,88,0]);
    for(const off of [-4,4])bore(shell,30,2,0,0,off,'bronze','z',Math.PI*1.90);
    if(z===-8)bore(shell,34,2,0,0,8,'bronze','z');
  }
  for (const {side,z} of stations) {
    cyl(crank,26,21,side*37.5,0,z,'machined','z');
    for (const sign of [-1,1]) {
      const web=cyl(crank,35,11,side*-7,0,z+sign*16,'iron','z');
      web.scale.x=1.48;
      cyl(crank,26,11,side*34,0,z+sign*16,'alloy','z');
    }
    const shell=group('bronzinas',[side*37.5,0,z],[side*32,-73,0]);
    for(const offset of [-7,7])bore(shell,26,1.7,0,0,offset,'bronze','z',Math.PI*1.92);
  }
  cyl(crank,20,47,0,0,125,'machined','z');
  cyl(crank,22,34,0,0,-125,'machined','z');

  const timing=group('sincronismo',[0,0,140],[0,-6,126]);
  for(const [x,y,r] of [[0,0,31],[-261,11,43],[261,11,43],[-97,-34,23],[88,-31,23]]) {
    cyl(timing,r,18,x,y,0,'iron','z');
    cyl(timing,r-8,5,x,y,11,'alloy','z');
    bore(timing,r-3,1.5,x,y,14,'machined','z');
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12;
      const tooth=box(timing,4,4,14,x+Math.cos(a)*r,y+Math.sin(a)*r,0,'iron');
      tooth.rotation.z=a;
    }
    lug(timing,x,y,16,'z');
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
  for(const [z,c] of [[-28,'alloy'],[25,'hot']]) {
    cyl(charger,59,28,0,0,z,c,'z');
    bore(charger,43,14,0,0,z,c,'z');
    cyl(charger,28,23,0,0,z+(z<0?-20:20),'iron','z');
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
  box(charger,80,9,55,0,-48,28,'hot');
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
      if(!node.visible||id!==selected||travel.lengthSq()===0||slider.value==='0')continue;
      const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([origin,node.position]),guideStyle);
      line.computeLineDistances();
      guides.add(line);
    }
  }
  function applyPositions() {
    const t=Number(slider.value)/100;
    output.value=slider.value+'%';
    for(const {node,id,origin,travel} of objects) {
      node.position.copy(origin).addScaledVector(travel,t);
      node.visible=sets[system].includes(id)&&(!isolated||id===selected)&&(id!=='camisas'||id===selected);
    }
    traceTravel();
  }
  focus=id=>{
    const changedSleeve = (selected==='camisas') !== (id==='camisas');
    showDetails(id);
    for(const {node,id:key} of objects)node.traverse(object=>{
      if(object.isMesh)object.material.emissive.setHex(key===id?0x322607:0x000000);
    });
    if(isolated||changedSleeve){applyPositions();frame({preserve:true});}else traceTravel();
  };
  function frame({detail=false,preserve=false}={}) {
    scene.updateMatrixWorld(true);
    const boxes=objects.filter(({node,id})=>node.visible&&(!detail||id===selected))
      .map(({node})=>new THREE.Box3().setFromObject(node));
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
  const isolateButton=document.getElementById('isolate');
  function setIsolation(value) {
    isolated=value;
    isolateButton.setAttribute('aria-pressed',String(value));
    isolateButton.textContent=value?'Mostrar conjunto':'Isolar peça';
  }
  setSystem=id=>{
    setIsolation(false);
    setChoices(id);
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
  function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene,camera);
  }
  animate();
})();
