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
  const stations=window.EJ18Stations;
  const stationField=document.getElementById('station'),stationSpecs=document.getElementById('station-spec');
  const assemblyButton=document.getElementById('animate-assembly');
  let station=null,assemblyRunning=false,assemblyTime=0;
  for(const [type,label] of [['motor','Motor forjado'],['kit','Turbo e instalação']]){
    const options=document.createElement('optgroup');
    options.label=label;
    for(const [key,item] of Object.entries(stations))if(item.type===type)options.append(new Option(item.title,key));
    stationField.append(options);
  }
  const sets = {
    interno:['bloco','camisas','virabrequim','bronzinas','bielas','pistoes','aneis','juntas','cabecotes','comando','valvulas','tampas','sincronismo','bombaoleo','bombaagua','oleo','transmissao','admissao'],
    turbo:['bloco','cabecotes','admissao','coleta','turbo','ar','arrefecimento','bombaagua','oleo'],
    sistemas:['bloco','admissao','injetores','bomba','ecu','arrefecimento','oleo','transmissao'],
    todos:Object.keys(catalog)
  };
  const accessoryIds=['turbo','arrefecimento'];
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
  const cylinders=document.getElementById('cylinders');
  const accessoryNote=document.getElementById('accessory-note');
  const benchFlowNote=document.getElementById('bench-flow-note');
  const benchFlowPanel=document.getElementById('bench-flow-panel');
  const benchFlowItem=document.getElementById('bench-flow-item');
  const benchGate=document.getElementById('bench-gate');
  const benchKit=document.getElementById('bench-kit'),benchWhole=document.getElementById('bench-whole');
  const benchSource=document.getElementById('bench-flow-source');
  const inspectionPicker=document.getElementById('inspection-picker');
  const inspectionField=document.getElementById('engine-detail-item');
  const manualPanel=document.getElementById('manual-detail');
  const angleLabel=document.getElementById('angle-label');
  const phaseColors=['expansao','escape','admissao','compressao'];
  const indicators = new Map(cycle.fire.map(number=>{
    const label=document.createElement('span');
    label.setAttribute('role','listitem');
    cylinders.append(label);
    return [number,label];
  }));
  let view='explodido', running=false, angle=0, accessoryTime=0, showDimensions=false, officialECU=false, ecuRequested=false, ecuFailed=false;
  let flowBench,benchFlowTime=0,benchGateMode='auto',benchGateOutput=null;
  let benchExploded=false,benchFullView=false;
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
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
    const choices=station?.type==='motor'?station.parts:view==='acessorios'&&id==='turbo'?accessoryIds:sets[id];
    field.replaceChildren(...choices.map(key=>new Option(
      view==='comparar'?catalog[key].name.replace(/ forjadas?/i,''):catalog[key].name,key)));
    systemPicker.value=id;
    showDetails(station?.type==='motor'?choices[0]:{interno:'pistoes',turbo:'turbo',sistemas:'injetores',todos:'bloco'}[id]);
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
  renderer.toneMappingExposure = .93;
  const scene = new THREE.Scene();
  renderer.setClearColor(0x202526,0);
  const v = (x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
  const camera = new THREE.PerspectiveCamera(37,1,2,9500);
  const controls = new THREE.OrbitControls(camera,canvas);
  controls.enableDamping = true;
  controls.minDistance = 100;
  controls.maxDistance = 4300;
  scene.add(new THREE.HemisphereLight(0xe5ebf0,0x3d443e,.48));
  for (const [x,y,z,color,power] of [[420,600,350,0xffefd9,1.04],[-520,240,-330,0xbccfff,.74]]) {
    const light = new THREE.DirectionalLight(color,power);
    light.position.set(x,y,z);
    scene.add(light);
  }
  // Small overhead reflection panels give the steel and rubber different responses.
  const lightCard=document.createElement('canvas');
  lightCard.width=256;lightCard.height=128;
  const reflection=lightCard.getContext('2d');
  reflection.fillStyle='#383d40';
  reflection.fillRect(0,0,256,128);
  for(const [x,y,w,h,color] of [[17,28,62,27,'#e0e6eb'],[146,19,78,35,'#fff5e6'],[100,54,29,15,'#939fa6']]){
    reflection.fillStyle=color;reflection.fillRect(x,y,w,h);
  }
  const roomMap=new THREE.CanvasTexture(lightCard);
  roomMap.mapping=THREE.EquirectangularReflectionMapping;
  roomMap.encoding=THREE.sRGBEncoding;
  const pmrem=new THREE.PMREMGenerator(renderer);
  scene.environment=pmrem.fromEquirectangular(roomMap).texture;
  roomMap.dispose();
  pmrem.dispose();
  const grid=new THREE.GridHelper(2200,44,0x5f756a,0x334541);
  grid.position.y=-170;
  grid.material.transparent=true;
  grid.material.opacity=.28;
  scene.add(grid);
  const {root,objects,rig,computer,timingCover,moveEngine,moveAccessories,mesh,box,cyl,bore,extrude,hole}=makeEJ18Geometry();
  scene.add(root,rig);
  const manualRows=new Map(),manualOptions=new Map();
  let manualPart=null;
  const diagramPages={distribuicao:21,cabecotes:22,valvulas:23,bloco:24,rotativo:25};
  for(const {id,node} of objects)node.traverse(part=>{
    if(!part.userData.manual)return;
    if(!manualOptions.has(id))manualOptions.set(id,[]);
    manualOptions.get(id).push(part);
  });
  fetch('manual-pecas-motor.html').then(response=>{
    if(!response.ok)throw Error(response.status);
    return response.text();
  }).then(html=>{
    const appendix=new DOMParser().parseFromString(html,'text/html');
    for(const row of appendix.querySelectorAll('tbody tr[id]'))manualRows.set(row.id,row);
    syncInspectionChoices();
    if(manualPart){showManualPart(manualPart);return;}
    if(view!=='explodido')return;
    const requested=initial.get('detalhe');
    const cylinder=initial.get('cilindro');
    const part=(manualOptions.get(selected)||[]).find(({userData:{manual}})=>
      manual.row===requested&&(!cylinder||manual.instance?.split(' · ')[0]==='Cilindro '+cylinder));
    if(part)selectManualPart(part);
  }).catch(()=>{});
  function inspectionName(part){
    const {row,instance}=part.userData.manual;
    const description=manualRows.get(row)?.cells[1].textContent.trim()||'Chamada '+row.split('-').at(-1);
    return instance?description+' · '+instance:description;
  }
  function syncInspectionChoices(){
    const entries=manualOptions.get(selected)||[];
    inspectionPicker.hidden=view!=='explodido'||!entries.length;
    inspectionField.replaceChildren(new Option('Conjunto completo',''),
      ...entries.map(part=>new Option(inspectionName(part),String(part.id))));
    if(manualPart)inspectionField.value=String(manualPart.id);
  }
  function showManualPart(part){
    manualPart=part;
    manualPanel.hidden=!part;
    document.getElementById('ficha').hidden=!!part;
    inspectionField.value=part?String(part.id):'';
    if(!part)return;
    const {row}=part.userData.manual;
    const entry=manualRows.get(row);
    const [section,number]=row.split('-');
    document.getElementById('manual-detail-name').textContent=inspectionName(part);
    document.getElementById('manual-detail-call').textContent='Chamada '+number+' · página '+diagramPages[section]+' do PDF';
    const fit=document.getElementById('manual-detail-fit');
    fit.replaceChildren(...[...(entry?.cells[2].childNodes||[])].map(node=>node.cloneNode(true)));
    const link=document.createElement('a');
    link.className='btn';
    link.href='manual-pecas-motor.html#'+row;
    link.textContent='Abrir no catálogo Subaru';
    document.getElementById('manual-detail-links').replaceChildren(link);
  }
  function selectManualPart(part){
    stopAssembly();
    showManualPart(part);
    frame({detail:!!part,preserve:true});
  }
  inspectionField.onchange=()=>selectManualPart((manualOptions.get(selected)||[]).find(part=>String(part.id)===inspectionField.value));
  document.getElementById('manual-detail-back').onclick=()=>selectManualPart(null);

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
    sideBySide.traverse(item=>{
      if(item.userData.compareGeometry)item.geometry.dispose();
      if(item.userData.compareMaterial)item.material.dispose();
    });
    sideBySide.clear();
  }
  function comparisonPiston(side){
    const sample=new THREE.Group();
    const metal=side==='original'?comparisonSurfaces.original:comparisonSurfaces.planned;
    function keep(part,material=metal){
      part.material.color.lerp(material.color,.65);
      part.userData.compareGeometry=true;
      part.userData.compareMaterial=true;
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
      const tone=side==='original'?comparisonSurfaces.original:comparisonSurfaces.planned;
      sample.traverse(item=>{
        if(!item.isMesh)return;
        item.material=item.material.clone();
        item.material.emissive.setHex(0);
        item.material.color.lerp(tone.color,.34);
        item.userData.compareMaterial=true;
      });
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
    const stationMotor=station?.type==='motor';
    rig.visible=view==='ciclo'&&!isolated&&!stationMotor;
    timingCover.visible=(view==='montado'&&!isolated)||t>.12;
    output.value=slider.value+'%';
    for(const {node,id,origin,travel} of objects) {
      node.position.copy(origin).addScaledVector(travel,t);
      const eligible=stationMotor?station.parts.includes(id):sets[system].includes(id);
      const showPump=stationMotor&&['bombaoleo','bombaagua'].includes(id)&&station.parts[0]===id;
      const showCasing=!cut||!covered.has(id)||showPump;
      node.visible=(view==='acessorios'?id===selected:view!=='comparar'&&eligible)&&
        (isolated?id===selected:showCasing&&(id!=='camisas'||t>.06||stationMotor&&view==='ciclo')&&
          (stationMotor||system!=='interno'||id!=='admissao'||view==='montado'||selected==='admissao'));
    }
    for(const {node,id} of objects)if(id==='cabecotes'||id==='bloco')node.traverse(mesh=>{
      if(!mesh.userData.cutHousing)return;
      const transparent=!isolated&&((cut&&id==='cabecotes')||(t>.12&&t<.8&&id==='bloco'&&selected!=='bloco'));
      mesh.material.transparent=transparent;
      mesh.material.opacity=transparent?(id==='bloco'?.52:.25):1;
      mesh.material.depthWrite=!transparent;
    });
    drawCycle(view==='ciclo'?angle:0);
    traceTravel();
    refreshDimensions();
  }
  focus=id=>{
    showManualPart(null);
    showDetails(id);
    syncInspectionChoices();
    if(id==='ecu')loadOfficialECU();
    document.querySelector('.pick').scrollTop=0;
    if(view==='comparar'){
      rebuildComparison();
      frame();
      return;
    }
    for(const {node,id:key} of objects)node.traverse(object=>{
      if(object.isMesh)object.material.emissive.setHex(key===id&&view!=='acessorios'?0x140d05:0x000000);
    });
    if(view==='acessorios'){applyPositions();frame();}
    else if(isolated||id==='camisas'||view==='explodido'){applyPositions();if(isolated)frame({preserve:true});}
    else {traceTravel();refreshDimensions();}
  };
  function frame({detail=false,preserve=false,axis=null}={}) {
    scene.updateMatrixWorld(true);
    const isFlow=view==='fluxos';
    const flowItem=isFlow&&(flowBench.parts.get(benchFlowItem.value)||flowBench.pipes.get(benchFlowItem.value));
    const visible=isFlow?[]:objects.filter(({node})=>node.visible);
    const selection=detail?visible.filter(({id})=>id===selected):visible;
    const subpart=view==='explodido'&&manualPart;
    const boxes=subpart?[new THREE.Box3().setFromObject(subpart)]:
      (selection.length?selection:visible).map(({node})=>new THREE.Box3().setFromObject(node));
    if(rig.visible&&!detail&&!subpart)boxes.push(new THREE.Box3().setFromObject(rig));
    if(view==='comparar'&&sideBySide.userData.bounds)boxes.push(sideBySide.userData.bounds);
    if(isFlow){
      if(flowItem)boxes.push(new THREE.Box3().setFromObject(flowItem.model));
      else if(station?.type==='kit'){
        for(const id of station.parts)boxes.push(new THREE.Box3().setFromObject(flowBench.parts.get(id).model));
      }
      else{
        const expand=benchExploded?230:0;
        boxes.push(new THREE.Box3(v(-660-expand,-240-expand,(benchFullView?-3100:-756)-expand),v(605+expand,290+expand,620+expand)));
      }
    }
    const bounds=new THREE.Box3().makeEmpty();
    for(const box of boxes)bounds.union(box);
    const center=bounds.getCenter(v());
    const direction=axis||(preserve
      ? camera.position.clone().sub(controls.target).normalize()
      : (flowItem?.id==='gate'?v(-1,.22,.8):flowItem?.id==='turbo'||flowItem?.id==='radiator'||view==='acessorios'?v(.4,.42,-1.65):
        isFlow?v(-.42,1.13,.92):view==='comparar'?v(.15,.51,1.68):v(.86,.94,system==='interno'?1.69:1.35)).normalize());
    const right=v(0,1,0).cross(direction).normalize();
    const up=direction.clone().cross(right);
    const tan=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
    let distance=subpart?16:100;
    for(const {min,max} of boxes){
      for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z]){
        const delta=v(x,y,z).sub(center);
        distance=Math.max(distance,delta.dot(direction)+Math.max(
          Math.abs(delta.dot(right))/(tan*camera.aspect*.87),Math.abs(delta.dot(up))/(tan*.82)));
      }
    }
    controls.target.copy(center);
    controls.minDistance=subpart?10:100;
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
    const spread=view==='explodido'?Number(slider.value)/100:0;
    moveEngine(value,spread,view==='ciclo'?showCylinderPhase:undefined);
    if(view==='ciclo'){
      angleInput.value=Math.round(value);
      degrees.value=Math.round(value)+'°';
    }
  }
  function showCylinderPhase(number,motion,piston){
    const phase=Math.floor(motion.phase/180),indicator=indicators.get(number);
    if(indicator.dataset.phase!==String(phase)){
      indicator.dataset.phase=phase;
      indicator.className=phaseColors[phase];
      indicator.textContent='Cil. '+number+' · '+motion.name;
    }
    piston.traverse(mesh=>{if(mesh.isMesh)mesh.material.emissive.setHex(phase===0&&motion.phase<40?0x74320f:0x000000);});
  }
  function setupBenchFlow(){
    if(flowBench)return;
    flowBench=makeHarumiEngineBay();
    flowBench.root.position.set(0,-500,-1500);
    scene.add(flowBench.root);
    document.getElementById('bench-flow-legend').append(flowBench.legend());
  }
  function updateBenchChoices(){
    const allowed=station?.type==='kit'?station.parts:null;
    const allowedPipes=allowed?flowBench.stationPipes(allowed):null;
    const filter=allowed?station.filter:'all';
    const partsGroup=document.createElement('optgroup'),pipesGroup=document.createElement('optgroup');
    partsGroup.label='Peças';pipesGroup.label='Tubos e mangueiras';
    for(const item of flowBench.parts.values())if(!allowed||allowed.includes(item.id))partsGroup.append(new Option(item.name,item.id));
    for(const item of flowBench.pipes.values())if((!allowedPipes||allowedPipes.has(item.id))&&(filter==='all'||item.system===filter)){
      pipesGroup.append(new Option(item.name,item.id));
    }
    benchFlowItem.replaceChildren(new Option('Conjunto completo',''),partsGroup,pipesGroup);
  }
  function selectBenchFlow(id){
    const item=flowBench.parts.get(id)||flowBench.pipes.get(id);
    benchFlowItem.value=item?.id||'';
    const kitStation=station?.type==='kit'?station:null;
    flowBench.select(benchFlowItem.value,kitStation?.filter||'all',kitStation?.parts||null);
    document.getElementById('bench-flow-title').textContent=item?.name||station?.title||'Fluxos do EJ18';
    document.getElementById('bench-flow-details').textContent=item?.curve?
      item.from.label+' → '+item.to.label+'. '+item.details:item?.details||'Toque em uma peça ou tubo para enquadrar e inspecionar.';
    document.getElementById('bench-flow-cofre').href='../showroom.html?modo=raio-x&cofre=ej18'+(item?'&item='+encodeURIComponent(item.id):'');
    benchSource.hidden=!item?.source;
    if(item?.source)benchSource.href=item.source;
    benchGate.replaceChildren();
    benchGateOutput=null;
    if(item?.id==='gate'){
      const gate=flowBench.gateControls(benchGateMode,value=>{
        benchGateMode=value;
        flowBench.flow.visible=true;
        updateBenchFlow();
      });
      benchGateOutput=gate.querySelector('output');
      benchGate.append(gate);
    }
    updateBenchFlow();
    frame();
  }
  function updateBenchFlow(){
    flowBench.updateGateState(benchGateOutput,flowBench.animate(benchFlowTime,benchGateMode));
  }
  benchFlowItem.onchange=()=>selectBenchFlow(benchFlowItem.value);
  benchKit.onclick=()=>{
    benchExploded=!benchExploded;
    benchKit.setAttribute('aria-pressed',String(benchExploded));
    benchKit.textContent=benchExploded?'Montar conjunto':'Explodir conjunto';
    flowBench.setExploded(benchExploded);
    updateBenchFlow();
    frame();
  };
  benchWhole.onclick=()=>{
    benchFullView=!benchFullView;
    benchWhole.setAttribute('aria-pressed',String(benchFullView));
    benchWhole.textContent=benchFullView?'Enquadrar o cofre':'Ver do cofre ao tanque';
    selectBenchFlow('');
  };
  function setRunning(value){
    running=value;
    play.textContent=value?'Pausar':'Rodar';
    if(view==='fluxos'&&value)flowBench.flow.visible=true;
  }
  function setView(next,flowItem=''){
    const leavingAccessories=view==='acessorios'&&next!=='acessorios';
    const previousPart=selected;
    view=next;
    stopAssembly();
    showManualPart(null);
    const isFlow=next==='fluxos';
    if(isFlow){setupBenchFlow();updateBenchChoices();}
    if(flowBench)flowBench.root.visible=isFlow;
    root.visible=!isFlow;
    grid.position.y=isFlow?-277:-170;
    document.getElementById('motor-parts').hidden=isFlow;
    benchFlowPanel.hidden=!isFlow;
    document.querySelector('.motor-showroom').dataset.view=next;
    document.getElementById('system-picker-row').hidden=station?.type==='motor';
    benchWhole.hidden=station?.type==='kit';
    assemblyButton.hidden=!station||next!=='explodido';
    const compare=next==='comparar';
    document.getElementById('compare-labels').hidden=!compare;
    document.getElementById('compare-note').hidden=!compare;
    sideBySide.visible=compare;
    if(!compare)disposeComparison();
    if(next==='ciclo'&&system!=='interno')setChoices('interno');
    if(next==='acessorios'){
      setChoices('turbo');
      if(accessoryIds.includes(previousPart))selected=previousPart;
    }else if(leavingAccessories){
      setChoices(system);
      if(sets[system].includes(previousPart))selected=previousPart;
    }
    setIsolation(false);
    views.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.view===next)));
    cyclePanel.hidden=next!=='ciclo'&&next!=='acessorios'&&!isFlow;
    angleLabel.hidden=angleInput.hidden=degrees.hidden=cylinders.hidden=next!=='ciclo';
    accessoryNote.hidden=next!=='acessorios';
    benchFlowNote.hidden=!isFlow;
    explodePanel.hidden=next!=='explodido';
    setRunning(!cyclePanel.hidden&&!reducedMotion.matches);
    applyPositions();
    if(isFlow){
      selectBenchFlow(flowItem);
      return;
    }
    focus(selected);
    frame();
  }
  views.forEach(button=>button.addEventListener('click',()=>setView(button.dataset.view)));
  function openStation(key,desired){
    station=stations[key]||null;
    stationField.value=station?key:'';
    stationSpecs.hidden=!station;
    const fromKit=station?.type==='kit';
    views.forEach(button=>{
      button.hidden=!!station&&(fromKit||['acessorios','fluxos'].includes(button.dataset.view));
    });
    document.querySelector('.seg[aria-label="Vista da bancada"]').hidden=fromKit;
    if(station){
      stationSpecs.open=!matchMedia('(max-width: 700px)').matches;
      const data=document.getElementById('station-values');
      data.replaceChildren(...station.values.flatMap(([label,value])=>{
        const term=document.createElement('dt'),def=document.createElement('dd');
        term.textContent=label;def.textContent=value;
        return [term,def];
      }));
      document.getElementById('station-check').textContent=station.check;
      document.getElementById('station-sources').replaceChildren(...station.sources.map(([label,url])=>{
        const a=document.createElement('a');
        a.href=url;a.textContent=label;
        return a;
      }));
    }
    setChoices('interno');
    if(fromKit){
      setView('fluxos',desired||(key==='wastegate'?'gate':''));
      return;
    }
    const start=station&&['explodido','montado','corte','ciclo','comparar'].includes(desired)?desired:'explodido';
    setView(start);
  }
  stationField.onchange=()=>{
    const key=stationField.value;
    const url=new URL(location.href);
    for(const param of ['vista','item','peca','detalhe','cilindro','cotas'])url.searchParams.delete(param);
    if(key)url.searchParams.set('bancada',key);
    else url.searchParams.delete('bancada');
    history.replaceState(null,'',url);
    openStation(key);
  };
  function stopAssembly(){
    assemblyRunning=false;
    assemblyButton.setAttribute('aria-pressed','false');
    assemblyButton.textContent='Animar montagem';
  }
  assemblyButton.onclick=()=>{
    if(assemblyRunning){stopAssembly();return;}
    const current=slider.value;
    showManualPart(null);
    slider.value=100;
    applyPositions();
    frame();
    slider.value=current;
    applyPositions();
    assemblyTime=Math.acos(1-2*Number(current)/100);
    assemblyRunning=true;
    assemblyButton.setAttribute('aria-pressed','true');
    assemblyButton.textContent='Pausar montagem';
  };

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
    if((view==='ciclo'&&id!=='interno')||(view==='acessorios'&&id!=='turbo')){setView('montado');return;}
    applyPositions();
    focus(selected);
    frame();
  };
  document.getElementById('reset').addEventListener('click',()=>{showManualPart(null);frame();});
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
  slider.addEventListener('input',()=>{stopAssembly();applyPositions();});
  slider.addEventListener('change',()=>frame({preserve:true}));
  let pointer;
  canvas.addEventListener('pointerdown',event=>{pointer=v(event.clientX,event.clientY);});
  canvas.addEventListener('pointerup',event=>{
    if(view==='comparar'||!pointer||pointer.distanceTo(v(event.clientX,event.clientY))>6)return;
    const rect=canvas.getBoundingClientRect();
    const ray=new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2),camera);
    if(view==='fluxos'){
      const hit=ray.intersectObjects(flowBench.root.children.filter(node=>node.visible&&node!==flowBench.flow),true).find(({object})=>{
        for(let node=object;node!==flowBench.root;node=node.parent)if(!node.visible)return false;
        return object.userData.engineBay;
      });
      selectBenchFlow(hit?.object.userData.engineBay||'');
      if(hit&&!reducedMotion.matches)setRunning(true);
      return;
    }
    const hit=ray.intersectObjects(objects.filter(o=>o.node.visible).map(o=>o.node),true).find(({object})=>{
      for(let node=object;node!==root;node=node.parent)if(!node.visible)return false;
      return true;
    });
    if(!hit)return;
    let object=hit.object;
    while(object.parent!==root)object=object.parent;
    const match=objects.find(item=>item.node===object);
    if(match){
      focus(match.id);
      let detail=hit.object;
      while(detail!==root&&!detail.userData.manual)detail=detail.parent;
      if(view==='explodido'&&detail!==root)selectManualPart(detail);
      else frame({detail:true,preserve:true});
    }
  });
  const initial=new URLSearchParams(location.search);
  const startPart=initial.get('peca');
  if(Object.hasOwn(catalog,startPart)){
    if(!sets.interno.includes(startPart))setChoices(sets.turbo.includes(startPart)?'turbo':'sistemas');
    showDetails(startPart);
  }
  const startView=initial.get('vista');
  const startStation=initial.get('bancada');
  if(Object.hasOwn(stations,startStation))openStation(startStation,stations[startStation].type==='kit'?initial.get('item')||'':startView);
  else if(views.some(button=>button.dataset.view===startView))setView(startView,initial.get('item')||'');
  if(view!=='fluxos'){applyPositions();focus(selected);}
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
    if(running&&view==='acessorios'){
      accessoryTime+=seconds*Number(speed.value);
      moveAccessories(accessoryTime);
    }
    if(running&&view==='fluxos'){
      benchFlowTime+=seconds*Number(speed.value);
      updateBenchFlow();
    }
    if(assemblyRunning){
      assemblyTime+=seconds*.87;
      const amount=String(Math.round((1-Math.cos(assemblyTime))*50));
      if(slider.value!==amount){slider.value=amount;applyPositions();}
    }
    controls.update();
    renderer.render(scene,camera);
  }
  requestAnimationFrame(animate);
})();
