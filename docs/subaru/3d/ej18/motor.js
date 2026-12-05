(() => {
  const canvas = document.getElementById('motor');
  const status = document.getElementById('estado');
  const field = document.getElementById('peca');
  const slider = document.getElementById('explode');
  const output = document.getElementById('nivel');
  const catalog = window.EJ18Parts;
  const factory=window.EJ18OEM;
  const build=window.EJ18Build;
  const compareData=document.getElementById('compare-data');
  const systemPicker=document.getElementById('sistema');
  const dimensionsButton=document.getElementById('show-dimensions');
  const sets = {
    interno:['bloco','camisas','virabrequim','bronzinas','bielas','pistoes','aneis','juntas','cabecotes','comando','valvulas','tampas','sincronismo','bombaoleo','bombaagua','oleo','transmissao','admissao'],
    turbo:['bloco','cabecotes','admissao','coleta','turbo','ar','arrefecimento','bombaagua','oleo'],
    sistemas:['bloco','admissao','injetores','bomba','ecu','arrefecimento','oleo','transmissao'],
    todos:Object.keys(catalog)
  };
  let system = 'interno', selected = 'pistoes', isolated = false;
  const dimensionIds=new Set(['camisas','pistoes','virabrequim','bombaoleo','bombaagua','arrefecimento']);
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
  let view='explodido', running=false, angle=0, showDimensions=false, officialECU=false, ecuRequested=false, ecuFailed=false;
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
    const source=factory[id];
    document.getElementById('oem').hidden=!source;
    if(source){
      document.getElementById('oem-titulo').textContent=source.geometry;
      const rows=source.rows.flatMap(([label,value])=>{
        const term=document.createElement('dt'),def=document.createElement('dd');
        term.textContent=label;def.textContent=value;
        return [term,def];
      });
      document.getElementById('oem-medidas').replaceChildren(...rows);
      document.getElementById('oem-fontes').replaceChildren(...source.sources.map(([label,url])=>{
        const anchor=document.createElement('a');
        anchor.textContent=label;anchor.href=url;
        return anchor;
      }));
    }
    const comparing=view==='comparar';
    compareData.hidden=!comparing;
    document.getElementById('compare-action').textContent=build[id][0];
    document.getElementById('compare-spec').textContent=build[id][1];
    const original=document.getElementById('compare-original');
    const before={
      turbo:'EJ18 aspirado. Sem turbina, flange de turbo ou wastegate de fábrica.',
      ar:'EJ18 aspirado. Sem intercooler na admissão original.',
      coleta:'Coletor e escape do EJ18 aspirado. Confirmar referência pelo chassi.',
      injetores:'Injeção multiponto Subaru. Confirmar código gravado, comprimento e diâmetros de assentamento.',
      bomba:'Manual de 1993: descarga de referência de 250,1 kPa e vazão superior a 80 L/h a 12 V na condição de teste.',
      ecu:'ECU original Subaru. Confirmar o código na etiqueta e a revisão do chicote.'
    }[id];
    original.hidden=!before;
    original.textContent=before?'Original: '+before:'';
    if(comparing&&source){
      document.getElementById('oem-titulo').textContent=build[id][2]==='added'||build[id][2]==='reference'
        ? 'Referência da peça do projeto'
        : 'Original Subaru · medidas e códigos';
    }
    dimensionsButton.hidden=!dimensionIds.has(id);
    if(id==='ecu'){
      const title=document.getElementById('oem-titulo');
      title.textContent=officialECU?'STL público da FuelTech · FT470':ecuFailed?'FT470 · STL externo indisponível, carcaça de referência':'FT470 · carregando o STL público da FuelTech';
    }
  }
  function setChoices(id) {
    system=id;
    field.replaceChildren(...sets[id].map(key=>new Option(
      view==='comparar'?catalog[key].name.replace(/ forjadas?/i,''):catalog[key].name,key)));
    systemPicker.value=id;
    showDetails({interno:'pistoes',turbo:'turbo',sistemas:'injetores',todos:'bloco'}[id]);
  }
  setChoices(system);
  let focus = showDetails;
  let setSystem = setChoices;
  field.addEventListener('change',()=>focus(field.value));
  systemPicker.addEventListener('change',()=>setSystem(systemPicker.value));
  let renderer;
  try { renderer = new THREE.WebGLRenderer({canvas,antialias:true,alpha:true}); }
  catch {
    status.textContent = 'Visualização 3D indisponível neste navegador. As fichas continuam acessíveis ao lado.';
    for(const id of ['explode','reset','detail','isolate'])document.getElementById(id).disabled=true;
    for(const button of [...views,...document.querySelectorAll('.tools button'),dimensionsButton])button.disabled=true;
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .84;
  const scene = new THREE.Scene();
  renderer.setClearColor(0x202526,0);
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
    const valves=group('valvulas',[side*234,0,middle],[side*309,101,0]);
    const camPack=group('comando',[side*261,11,middle],[side*323,66,-34]);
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
        valves.add(valve);
        cyl(valve,y<0?12:13,3,-40*side,0,0,'machined');
        cyl(valve,y<0?2.973:2.978,y<0?98.2:98,-side*8,0,0,'iron');
        for(let j=0;j<7;j++)bore(valve,8,.9,(19+j*4)*side,0,0,'iron');
        cyl(valve,9,3,47*side,0,0,'machined');
        valveGroup.push({valve,intake:y>0});
      }
      cyl(head,20,8,3*side,-61,z,'iron','y');
      cyl(head,19,9,3*side,61,z,'dark','y');
    }
    const cam=new THREE.Group();
    camPack.add(cam);sprockets.push({node:cam,ratio:.5});
    cyl(cam,10,199,0,0,0,'iron','z');
    for(const [z,r] of [[-81,18.97],[0,18.72],[81,15.97]])cyl(cam,r,14,0,0,side*z,'machined','z');
    for(const [i,z] of [-90,-63,-48,-30,30,48,63,90].entries()){
      const profile=new THREE.Shape();
      profile.moveTo(0,-14);
      profile.bezierCurveTo(16,-14,17,7,8,14);
      profile.quadraticCurveTo(0,22.8,-8,14);
      profile.bezierCurveTo(-17,7,-16,-14,0,-14);
      const lobe=extrude(cam,profile,8,'machined',0,0,z,{axis:'z',bevel:.4});
      lobe.rotateZ(i*Math.PI/2);
    }
    for(const z of [-112,-75,0,75,112])for(const y of [-44,44])lug(head,-33*side,y,z);
    for(const y of [-28,28]){
      cyl(valves,11,202,25*side,y,0,'machined','z');
      for(const z of [-74,-39,39,74]){
        const rocker=box(valves,35,9,10,24*side,y,z,'iron');
        rocker.rotation.z=Math.sign(y)*.35*side;
      }
    }
    for(let j=0;j<3;j++)box(head,31,2,193,2*side,52-j*8,0,'machined');

    const cover=group('tampas',[side*279,0,middle],[side*339,14,0]);
    extrude(cover,plate(215,108,21),25,'iron',0,1,0,{bevel:5});
    extrude(cover,plate(214,107,20),4,'machined',-12*side,1,0);
    if(side===-1){
      tube(cover,[[5,43,54],[-1,56,59],[-14,76,55],[-20,85,42]],9,'iron');
      cyl(cover,17,9,-20,87,42,'dark','y',17,18);
      for(const x of [-8,0,8])box(cover,3,2,24,x-20,92,42,'iron');
    }else{
      tube(cover,[[6,47,-70],[12,64,-74],[22,67,-74]],6,'iron');
    }
    extrude(cover,plate(199,86,13),5,'dark',14*side,1,0,{bevel:2});
    for(const y of [-28,-17,-6,5,16,27])box(cover,4,3,161,20*side,y,0,'alloy');
    for(const z of [-90,-45,45,90])for(const y of [-42,42])lug(cover,13*side,y,z,'x','machined');

    for(const [i,station] of stations.entries()) {
      const number=numbers[i];
      const pose=cycle.pose(number,side,0);
      const piston=group('pistoes',[pose.smallEnd+side*7,0,station],[side*91,16,0]);
      const skirt=new THREE.LatheGeometry([
        [39.7,-23],[43.94,-19],[43.94,6],[43.93,8],[42.8,9],[42.8,11],
        [43.92,12],[43.92,15],[42.8,16],[42.8,18],[43.925,19],[43.925,25],[41,27],[0,27]
      ].map(([r,y])=>new THREE.Vector2(r,y)),64);
      skirt.rotateZ(-side*Math.PI/2);
      mesh(piston,skirt,'machined');
      cyl(piston,27,1.2,26.2*side,0,0,'alloy');
      for(const z of [-16,16])for(const y of [-15,15]){
        const pocket=cyl(piston,9,.6,26.6*side,y,z,'iron','x',8,18);
        pocket.scale.y=.65;
      }
      for(const z of [-30,30])cyl(piston,15,10,-7*side,0,z,'alloy','z');
      cyl(piston,11.5,67,-7*side,0,0,'iron','z');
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
  const timingCover=new THREE.Group();
  timing.add(timingCover);
  for(const x of [-261,261]){
    extrude(timingCover,plate(107,111,41),11,'dark',x,10,25,{axis:'z',bevel:3});
    bore(timingCover,39,2.5,x,10,31,'iron','z');
    for(const y of [-28,-17,-6])box(timingCover,59,2,1.8,x,y,32,'iron');
  }
  extrude(timingCover,plate(437,70,26),9,'dark',0,-12,24,{axis:'z',bevel:3});
  for(const x of [-160,-130,116,160])box(timingCover,15,2,2,x,-27,30,'iron');

  const oil=group('oleo',[0,-93,0],[0,-66,0]);
  box(oil,189,9,238,0,0,0,'iron');
  const sump=new THREE.ExtrudeGeometry(plate(194,152,24),{depth:1,bevelEnabled:false});
  sump.rotateX(Math.PI/2);
  mesh(oil,sump,'dark',0,-53,0);
  const body=new THREE.BoxGeometry(167,50,206);
  const pos=body.attributes.position;
  for(let i=0;i<pos.count;i++)if(pos.getY(i)<0){pos.setX(i,pos.getX(i)*.83);pos.setZ(i,pos.getZ(i)*.88);}
  body.computeVertexNormals();
  mesh(oil,body,'dark',0,-26,0);
  for(const x of [-71,-52,-33,-14,5,24,43,62])box(oil,5,6,176,x,-55,0,'iron');
  tube(oil,[[21,39,104],[13,24,44],[7,20,-22],[0,7,-39]],7,'bronze');
  cyl(oil,25,5,0,9,-39,'machined','y');
  cyl(oil,40,70,-74,-17,86,'dark','y');
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    const rib=box(oil,5,7,3,-74+39*Math.cos(a),-48,86+39*Math.sin(a),'iron');
    rib.rotation.y=-a;
  }
  const oilCasting=new THREE.Shape();
  oilCasting.moveTo(-46,-59);oilCasting.lineTo(-50,-39);
  oilCasting.quadraticCurveTo(-68,-34,-55,-24);oilCasting.lineTo(-51,-12);
  oilCasting.quadraticCurveTo(-63,5,-51,17);oilCasting.lineTo(-43,32);
  oilCasting.quadraticCurveTo(-45,53,-30,53);oilCasting.lineTo(-17,49);
  oilCasting.quadraticCurveTo(0,62,16,48);oilCasting.lineTo(34,51);
  oilCasting.quadraticCurveTo(48,52,47,33);oilCasting.lineTo(55,18);
  oilCasting.quadraticCurveTo(67,10,55,-5);oilCasting.lineTo(49,-21);
  oilCasting.quadraticCurveTo(68,-31,53,-42);oilCasting.lineTo(40,-47);
  oilCasting.lineTo(34,-66);oilCasting.lineTo(17,-65);oilCasting.lineTo(12,-49);
  oilCasting.lineTo(-16,-49);oilCasting.lineTo(-25,-64);oilCasting.closePath();
  hole(oilCasting,0,0,37);
  const oilBolts=[[-46,-33],[-44,9],[-31,43],[34,43],[49,10],[47,-33],[-13,-42]];
  for(const [x,y] of oilBolts)hole(oilCasting,x,y,4);
  const pumpOil=group('bombaoleo',[0,0,122],[0,-28,185]);
  extrude(pumpOil,oilCasting,12,'alloy',0,0,0,{axis:'z',bevel:2.8});
  tube(pumpOil,[[31,-52,-2],[44,-49,-2],[60,-44,-3]],8,'alloy');
  cyl(pumpOil,7,11,62,-44,-3,'iron','x',7,6);
  for(const [x,y] of oilBolts)bore(pumpOil,5.2,1.25,x,y,7.5,'machined','z');
  for(const x of [-30,-15,0,15,30])box(pumpOil,6,13,7,x,-47,4,'alloy');
  const gerotor=(inside,count,root,tip)=>{
    const profile=inside?new THREE.Path():new THREE.Shape();
    for(let i=0;i<=count*16;i++){
      const angle=Math.PI*2*i/(count*16)*(inside?-1:1);
      const r=root+(tip-root)*(.5+.5*Math.cos(count*angle));
      const x=r*Math.cos(angle),y=r*Math.sin(angle);
      if(i)profile.lineTo(x,y);else profile.moveTo(x,y);
    }
    profile.closePath();return profile;
  };
  const ring=new THREE.Shape();
  ring.absarc(0,0,39,0,2*Math.PI,false);
  ring.holes.push(gerotor(true,10,29,33));
  extrude(pumpOil,ring,9,'iron',0,0,9,{axis:'z'});
  const gear=gerotor(false,9,24.5,28.4);
  hole(gear,0,0,19);
  extrude(pumpOil,gear,9,'machined',0,0,9,{axis:'z'});
  const pumpWater=group('bombaagua',[-87,-40,107],[-40,-45,142]);
  const pumpBack=plate(104,89,28);
  for(const [x,y] of [[-34,-28],[34,-28],[-34,28],[34,28]])hole(pumpBack,x,y,4);
  extrude(pumpWater,pumpBack,18,'alloy',0,0,0,{axis:'z',bevel:5});
  cyl(pumpWater,38,5,0,0,-12,'machined','z');
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    const blade=box(pumpWater,24,5,7,23*Math.cos(a),23*Math.sin(a),-16,'machined');
    blade.rotation.z=a+.44;
  }
  cyl(pumpWater,30,14,0,0,17,'iron','z');
  bore(pumpWater,27,2,0,0,24,'machined','z');
  tube(pumpWater,[[32,-22,0],[52,-30,-3],[56,-46,-9]],15,'alloy');
  lug(oil,58,-38,-103,'z');

  const drive=group('transmissao',[0,0,-143],[0,0,-140]);
  cyl(drive,120,18,0,0,0,'iron','z');
  cyl(drive,107,7,0,0,-13,'machined','z');
  bore(drive,119,3.5,0,0,-4,'iron','z');
  const clutch=new THREE.Shape();
  clutch.absarc(0,0,107.5,0,2*Math.PI,false);
  hole(clutch,0,0,75);
  extrude(drive,clutch,3.5,'hot',0,0,-22,{axis:'z'});
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12;
    const tooth=box(drive,2,3,9,12*Math.cos(a),12*Math.sin(a),-27,'machined');
    tooth.rotation.z=a;
  }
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
    tube(exhaust,[[side*232,15,z],[side*230,-19,z],[side*135,-40,z],[96,-37,105],[202,-15,142],[268,22,173]],14,'hot');
    box(exhaust,46,5,45,side*232,18,z,'iron');
  }
  tube(exhaust,[[268,81,210],[299,63,225],[337,15,228],[316,-64,153],[307,-71,-133]],26,'hot');
  tube(exhaust,[[206,-21,144],[217,-21,179],[222,-4,187]],15,'hot');
  cyl(exhaust,19,30,222,5,187,'hot','y');
  cyl(exhaust,27,16,222,27,187,'iron','y',25);
  bore(exhaust,23,2.4,222,36,187,'machined','y');

  const charger=group('turbo',[268,3,146],[125,69,81]);
  function scrollHousing(z,material,reverse){
    const shape=new THREE.Shape();
    for(let i=0;i<=64;i++){
      const fraction=i/64;
      const theta=(reverse?-1:1)*fraction*Math.PI*2-.6;
      const radius=(reverse?36:38)+fraction*(reverse?14:20);
      const x=Math.cos(theta)*radius,y=Math.sin(theta)*radius;
      if(i)shape.lineTo(x,y);else shape.moveTo(x,y);
    }
    shape.quadraticCurveTo(55,-30,36,-22);
    shape.closePath();
    hole(shape,0,0,reverse?24.75:22);
    extrude(charger,shape,reverse?28:25,material,0,0,z,{axis:'z',bevel:4});
  }
  function wheel(z,radius,blades,splitters){
    const wheelGroup=new THREE.Group();
    charger.add(wheelGroup);
    wheelGroup.position.z=z;
    cyl(wheelGroup,6.5,6,0,0,0,'machined','z',9);
    for(let i=0;i<blades;i++){
      const angle=i*Math.PI*2/blades;
      for(const splitter of splitters?[false,true]:[false]){
        const blade=new THREE.Shape(),span=splitter?radius*.56:radius*.78;
        blade.moveTo(splitter?radius*.36:5,0);
        blade.quadraticCurveTo(span*.96,0,radius,8);
        blade.quadraticCurveTo(radius*.66,2,splitter?radius*.36:5,2.3);
        blade.closePath();
        const foil=extrude(wheelGroup,blade,4,'machined',0,0,0,{axis:'z'});
        foil.rotation.z=angle+(splitter?Math.PI/blades:0);
      }
    }
  }
  scrollHousing(-31,'alloy',false);
  scrollHousing(28,'hot',true);
  wheel(-47,22.025,6,true);
  wheel(51,24.75,10,false);
  bore(charger,30.8,4,0,0,-56,'machined','z');
  bore(charger,34,2.7,0,0,-63,'machined','z');
  tube(charger,[[-33,28,-32],[-50,30,-32],[-74,30,-32]],31,'alloy');
  bore(charger,33,2,-78,30,-32,'machined');
  // T3 inlet, external wastegate, and separate four-bolt hot-side outlet.
  const inlet=plate(108,70,6);
  const throat=plate(57,39,6);
  inlet.holes.push(throat);
  for(const x of [-43,43])for(const y of [-22,22])hole(inlet,x,y,5);
  const inletFlange=extrude(charger,inlet,10,'hot',0,-51,27,{axis:'z',bevel:1});
  inletFlange.rotation.x=Math.PI/2;
  const outlet=plate(94,91,15);
  hole(outlet,0,0,31);
  for(const x of [-34,34])for(const y of [-34,34])hole(outlet,x,y,4.3);
  extrude(charger,outlet,9,'iron',0,0,58,{axis:'z',bevel:1.5});
  bore(charger,29.8,1.4,0,0,63,'machined','z');
  cyl(charger,23,44,0,0,0,'iron','z');
  for(const z of [-14,-5,5,14])bore(charger,24,1.8,0,0,z,'iron','z');
  for(const x of [-24,24]){
    cyl(charger,8,11,x,2,0,'machined','x',8,6);
    bore(charger,5.5,1.3,x*1.25,2,0,'bronze');
  }
  cyl(charger,6.5,12,0,28,0,'bronze','y',6.5,6);
  cyl(charger,9,10,0,-24,0,'machined','y');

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
  tube(air,[[189,-14,0],[215,-15,-69],[220,34,-156],[188,72,-206]],21,'alloy');
  tube(air,[[-189,-14,0],[-215,-18,-61],[-102,38,-118],[-4,105,-188]],21,'alloy');
  const rad=heatExchanger('arrefecimento',[0,5,289],[0,-20,164],670,361,16,'iron');
  for(const x of [-345,345])box(rad,21,349,22,x,0,0,'rubber');
  for (const x of [-164,164]) {
    bore(rad,157,3,x,0,-15,'rubber','z');
    cyl(rad,36,15,x,0,-16,'dark','z');
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2;
      const blade=box(rad,94,32,5,x+96*Math.cos(a),96*Math.sin(a),-16,'rubber');
      blade.rotation.z=a+.32;
    }
  }
  for (const {side,stations} of banks) {
    const rail=group('injetores',[side*222,57,(stations[0]+stations[1])/2],[side*112,66,0]);
    box(rail,19,19,166,0,20,0,'blue');
    for (const z of [-56.5,56.5]) {
      cyl(rail,7,72,0,-13,z,'dark','y',5);
      cyl(rail,9,24,0,-4,z,'bronze','y');
      box(rail,10,15,13,8,-10,z,'blue');
      for(const y of [-49,23])bore(rail,6.55,.7,0,y,z,'green','y');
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

  async function loadOfficialECU(){
    if(ecuRequested)return;
    ecuRequested=true;
    const title=document.getElementById('oem-titulo');
    try{
      const response=await fetch('https://cdn.shopify.com/s/files/1/0013/0698/4500/files/FT470_CAD_Public_261006.zip');
      if(!response.ok)throw new Error('CAD indisponível');
      const zip=await JSZip.loadAsync(await response.arrayBuffer());
      const stl=Object.values(zip.files).find(entry=>!entry.dir&&/\.stl$/i.test(entry.name));
      if(!stl)throw new Error('STL indisponível');
      const geometry=new THREE.STLLoader().parse(await stl.async('arraybuffer'));
      geometry.computeBoundingBox();
      geometry.center();
      computer.traverse(node=>{
        if(node.isMesh){node.geometry.dispose();node.material.dispose();}
      });
      computer.clear();
      mesh(computer,geometry,'iron');
      officialECU=true;
      if(selected==='ecu')focus('ecu');
    }catch{
      ecuFailed=true;
      if(selected==='ecu')title.textContent='FT470 · STL externo indisponível, carcaça de referência';
    }
  }

  const measures = new THREE.Group();
  scene.add(measures);
  const dimensionLine=new THREE.LineBasicMaterial({color:0xffd58b,depthTest:false,transparent:true,opacity:.95});
  const dimensions={
    camisas:{a:[43, -43.95, 0],b:[43,43.95,0],shift:[0,0,61],text:'Ø87,9 mm'},
    pistoes:{a:[7,-43.94,0],b:[7,43.94,0],shift:[0,0,52],text:'Ø87,88 mm (B)'},
    virabrequim:{a:[-37.5,0,91],b:[37.5,0,91],shift:[0,75,0],text:'75 mm · curso'},
    bombaoleo:{a:[0,-39,14],b:[0,39,14],shift:[72,0,18],text:'Ø78 mm'},
    bombaagua:{a:[-38,0,-12],b:[38,0,-12],shift:[0,63,0],text:'Ø76 mm · impulsor'},
    arrefecimento:{a:[-335,181,8],b:[335,181,8],shift:[0,35,0],text:'670 mm · núcleo'}
  };
  function refreshDimensions(){
    for(const child of measures.children){
      if(child.isLine)child.geometry.dispose();
      if(child.isSprite){child.material.map.dispose();child.material.dispose();}
    }
    measures.clear();
    if(!showDimensions||view==='ciclo'||view==='comparar'||!dimensions[selected])return;
    const target=objects.find(item=>item.id===selected&&item.node.visible)?.node;
    if(!target)return;
    scene.updateMatrixWorld(true);
    const {a,b,shift,text}=dimensions[selected];
    const first=target.localToWorld(v(...a)),second=target.localToWorld(v(...b));
    const offset=v(...shift);
    const markA=first.clone().add(offset),markB=second.clone().add(offset);
    const tick=offset.clone().normalize().multiplyScalar(4);
    const geometry=new THREE.BufferGeometry().setFromPoints([
      first,markA,second,markB,markA,markB,
      markA.clone().sub(tick),markA.clone().add(tick),
      markB.clone().sub(tick),markB.clone().add(tick)
    ]);
    const lines=new THREE.LineSegments(geometry,dimensionLine);
    lines.renderOrder=20;measures.add(lines);
    const label=document.createElement('canvas');
    label.width=390;label.height=62;
    const ctx=label.getContext('2d');
    ctx.fillStyle='#202526';ctx.fillRect(0,0,label.width,label.height);
    ctx.strokeStyle='#ffd58b';ctx.strokeRect(2,2,label.width-4,label.height-4);
    ctx.font='500 29px monospace';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle='#ffd58b';ctx.fillText(text,195,31);
    const texture=new THREE.CanvasTexture(label);
    texture.encoding=THREE.sRGBEncoding;
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthTest:false,transparent:true}));
    sprite.position.copy(markA).lerp(markB,.5).addScaledVector(offset.normalize(),13);
    const width=selected==='arrefecimento'?118:57;
    sprite.scale.set(width,width*62/390,1);sprite.renderOrder=21;measures.add(sprite);
  }
  dimensionsButton.onclick=()=>{
    showDimensions=!showDimensions;
    dimensionsButton.setAttribute('aria-pressed',String(showDimensions));
    refreshDimensions();
  };
  const sideBySide=new THREE.Group();
  scene.add(sideBySide);
  const comparisonSurfaces={
    original:new THREE.MeshStandardMaterial({color:0x8c9da1,metalness:.25,roughness:.52}),
    planned:new THREE.MeshStandardMaterial({color:0xbdb08f,metalness:.3,roughness:.48}),
    detail:new THREE.MeshStandardMaterial({color:0x536469,metalness:.34,roughness:.51})
  };
  function disposeComparison(){
    sideBySide.traverse(item=>{if(item.userData.compareGeometry)item.geometry.dispose();});
    sideBySide.clear();
  }
  function comparisonPiston(side){
    const sample=new THREE.Group();
    const metal=side==='original'?comparisonSurfaces.original:comparisonSurfaces.planned;
    function keep(part,material=metal){
      part.material.dispose();
      part.material=material;
      part.userData.compareGeometry=true;
      return part;
    }
    // Nominal envelope only. The skirt and crown options are diagrams of the two constructions.
    keep(cyl(sample,43.94,17,0,14,0,'machined','y',42.8));
    for(const y of [9,14,18])keep(bore(sample,43.26,.68,0,y,0,'iron','y'),comparisonSurfaces.detail);
    for(const start of [-1.03,Math.PI-1.03]){
      const skirt=new THREE.CylinderGeometry(43.4,40.8,37,36,1,true,start,2.06);
      keep(mesh(sample,skirt,'machined',0,-11,0));
      skirt.rotateY(Math.PI/2);
    }
    const boss=new THREE.Shape();
    boss.absarc(0,0,19,0,Math.PI*2,false);
    hole(boss,0,0,11.5);
    for(const z of [-31,31]){
      keep(extrude(sample,boss,11,'machined',0,-10,z,{axis:'z',bevel:1.6}));
      keep(bore(sample,11.6,1.1,0,-10,z+Math.sign(z)*6,'iron','z'),comparisonSurfaces.detail);
    }
    for(const x of [-16,16])keep(box(sample,9,19,42,x,-4,0,'machined'));
    if(side==='planned'){
      keep(bore(sample,28,1,0,22.7,0,'iron','y'),comparisonSurfaces.detail);
      for(const x of [-15,15])for(const z of [-15,15]){
        const valve=keep(cyl(sample,8,.65,x,22.7,z,'iron','y'),comparisonSurfaces.detail);
        valve.scale.z=.78;
      }
    }
    return sample;
  }
  function samplePart(id,side){
    const source=objects.find(item=>item.id===id)?.node;
    if(!source)return null;
    const sample=id==='pistoes'?comparisonPiston(side):source.clone();
    sample.visible=true;sample.position.set(0,0,0);sample.rotation.set(0,0,0);
    if(id!=='turbo'&&id!=='pistoes'){
      sample.traverse(item=>{if(item.isMesh)item.material=side==='original'?comparisonSurfaces.original:comparisonSurfaces.planned;});
    }
    if(id==='bielas'&&side==='planned'){
      for(const y of [-6.5,6.5]){
        const rib=box(sample,69,3,12,-63,y,0,'iron');
        rib.material.dispose();rib.material=comparisonSurfaces.detail;rib.userData.compareGeometry=true;
      }
    }
    if(id==='camisas'&&side==='planned'){
      const lip=bore(sample,49,2.7,-42,0,0,'iron');
      lip.material.dispose();lip.material=comparisonSurfaces.detail;lip.userData.compareGeometry=true;
    }
    if(id==='pistoes')sample.rotation.y=.37;
    if(id==='camisas')sample.rotation.y=.72;
    const center=new THREE.Box3().setFromObject(sample).getCenter(v());
    sample.position.sub(center);
    const cradle=new THREE.Group();
    cradle.add(sample);
    return cradle;
  }
  function rebuildComparison(){
    disposeComparison();
    if(view!=='comparar')return;
    const kind=build[selected][2];
    const original=kind==='added'||kind==='reference'?null:samplePart(selected,'original');
    const planned=samplePart(selected,'planned');
    if(!planned)return;
    const size=new THREE.Box3().setFromObject(planned).getSize(v());
    const gap=Math.max(60,Math.max(size.x,size.z)*.74);
    planned.position.x=gap;
    sideBySide.add(planned);
    if(original){original.position.x=-gap;sideBySide.add(original);}
    const caption=document.querySelector('#compare-labels span');
    caption.textContent=kind==='added'?'Original · sem esta peça':kind==='reference'?'Original · modelo indisponível':'EJ18 original';
    const fittedHalf=size.clone().multiplyScalar(.5);
    sideBySide.userData.bounds=new THREE.Box3(
      v(-gap-fittedHalf.x,-fittedHalf.y,-fittedHalf.z),v(gap+fittedHalf.x,fittedHalf.y,fittedHalf.z));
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
    const covered=new Set(['bloco','juntas','tampas','oleo','bombaoleo','bombaagua']);
    rig.visible=view==='ciclo'&&!isolated;
    timingCover.visible=view==='montado'&&!isolated;
    output.value=slider.value+'%';
    for(const {node,id,origin,travel} of objects) {
      node.position.copy(origin).addScaledVector(travel,t);
      node.visible=view!=='comparar'&&sets[system].includes(id)&&
        (isolated?id===selected:(!cut||!covered.has(id))&&(id!=='camisas'||(view==='explodido'&&id===selected))&&
          (system!=='interno'||id!=='admissao'||view==='montado'||selected==='admissao'));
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
    refreshDimensions();
  }
  focus=id=>{
    showDetails(id);
    if(id==='ecu')loadOfficialECU();
    document.querySelector('.pick').scrollTop=0;
    if(view==='comparar'){
      rebuildComparison();
      frame();
      return;
    }
    for(const {node,id:key} of objects)node.traverse(object=>{
      if(object.isMesh)object.material.emissive.setHex(key===id?0x322607:0x000000);
    });
    if(isolated||id==='camisas'||view==='explodido'){applyPositions();if(isolated)frame({preserve:true});}
    else {traceTravel();refreshDimensions();}
  };
  function frame({detail=false,preserve=false,axis=null}={}) {
    scene.updateMatrixWorld(true);
    const visible=objects.filter(({node})=>node.visible);
    const selection=detail?visible.filter(({id})=>id===selected):visible;
    const boxes=(selection.length?selection:visible).map(({node})=>new THREE.Box3().setFromObject(node));
    if(rig.visible&&!detail)boxes.push(new THREE.Box3().setFromObject(rig));
    if(view==='comparar'&&sideBySide.userData.bounds)boxes.push(sideBySide.userData.bounds);
    const bounds=new THREE.Box3().makeEmpty();
    for(const box of boxes)bounds.union(box);
    const center=bounds.getCenter(v());
    const direction=axis||(preserve
      ? camera.position.clone().sub(controls.target).normalize()
      : (view==='comparar'?v(.15,.51,1.68):v(.86,.94,system==='interno'?1.69:1.35)).normalize());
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
    document.querySelector('.motor-showroom').dataset.view=next;
    const compare=next==='comparar';
    document.getElementById('compare-labels').hidden=!compare;
    document.getElementById('compare-note').hidden=!compare;
    sideBySide.visible=compare;
    if(!compare)disposeComparison();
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
  const axes={front:v(0,.015,1).normalize(),side:v(1,.015,0).normalize(),top:v(0,1,.015).normalize()};
  for(const button of document.querySelectorAll('[data-camera]'))button.onclick=()=>frame({axis:axes[button.dataset.camera]});
  document.getElementById('spin').onclick=event=>{
    controls.autoRotate=!controls.autoRotate;
    event.currentTarget.setAttribute('aria-pressed',String(controls.autoRotate));
  };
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
    if(view==='comparar'||!pointer||pointer.distanceTo(v(event.clientX,event.clientY))>6)return;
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
  const initial=new URLSearchParams(location.search);
  const startPart=initial.get('peca');
  if(Object.hasOwn(catalog,startPart)){
    if(!sets.interno.includes(startPart))setChoices(sets.turbo.includes(startPart)?'turbo':'sistemas');
    showDetails(startPart);
  }
  const startView=initial.get('vista');
  if(views.some(button=>button.dataset.view===startView))setView(startView);
  applyPositions();
  focus(selected);
  if(initial.get('cotas')==='1'&&dimensionIds.has(selected))dimensionsButton.click();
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
