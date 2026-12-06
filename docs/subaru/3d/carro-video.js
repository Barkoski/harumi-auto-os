/* Subaru wagon reconstructed from the owner's rotating video, in showroom millimetres. */
window.makeSubaruVideoModel = ({mat,B,CY,CAR}) => {
// ===== carro =====
const paint = new THREE.MeshPhysicalMaterial({
  color: new THREE.Color(0x090909).convertSRGBToLinear(),
  metalness: .38, roughness: .18, clearcoat: .84, clearcoatRoughness: .13, envMapIntensity:.57
});
const glass = new THREE.MeshPhysicalMaterial({
  color: new THREE.Color(0x454e4c).convertSRGBToLinear(), metalness: .12, roughness: .21,
  clearcoat: .55, clearcoatRoughness: .22, transparent:true, opacity:.52, depthWrite:false
});
const trim = mat(0x242727, {roughness: .72, metalness: .02});
const gap = mat(0x302125, {roughness: .8, metalness: 0});
const rubber = mat(0x222321, {roughness: .88, metalness: 0});
const tread = mat(0x191b1a, {roughness: .96, metalness: 0});
const alloy = mat(0xb8b9b3, {roughness: .36, metalness: .73});
const brake = mat(0x565759, {roughness: .54, metalness: .53});
const headlamp = mat(0xe2dfca, {roughness: .24, metalness: .31});
const amber = mat(0xce742b, {roughness: .25, metalness: .16});
const tail = mat(0x8f2024, {roughness: .24, metalness: .26});
const carMats = [paint, glass, trim, gap, rubber, tread, alloy, brake, headlamp, amber, tail];
carMats.slice(2).forEach(material => material.color.convertSRGBToLinear());
const rimWhite=new THREE.MeshStandardMaterial({color:new THREE.Color(0xe8e8e1).convertSRGBToLinear(),roughness:.25,metalness:.23});
const blackMesh=new THREE.MeshStandardMaterial({color:0x090b0a,roughness:.72});
const fogLens=new THREE.MeshPhysicalMaterial({color:0xd5ccaa,metalness:.13,roughness:.23,clearcoat:.8});
const clearLens=new THREE.MeshPhysicalMaterial({
  color:0xb9c0bc,roughness:.16,clearcoat:.78,transparent:true,opacity:.27,depthWrite:false
});
carMats.push(rimWhite,blackMesh,fogLens,clearLens);
const edgeMat = new THREE.LineBasicMaterial({color: 0xbacbd4, transparent: true, opacity: 0});
const proc = new THREE.Group();
const interior = new THREE.Group();
// With +Z toward the nose, the driver's right is -X when looking forward.
const driverSide=-1;
interior.scale.x=driverSide;
const hood=new THREE.Group(),driverDoor=new THREE.Group();
const hoodSurface=new THREE.Group(),driverSurface=new THREE.Group();
hood.name='Capô com tomada de ar';
driverDoor.name='Porta dianteira direita';
hood.position.set(0,858,952);
driverDoor.position.set(driverSide*769,448,942);
hoodSurface.position.copy(hood.position).negate();
driverSurface.position.copy(driverDoor.position).negate();
hood.add(hoodSurface);driverDoor.add(driverSurface);
proc.add(hood,driverDoor,interior);

function v(x, y, z) {
  return new THREE.Vector3(x, y, z);
}
function part(node,id) {
  node.userData.carPart=id;
  return node;
}
function sideKey(x){return x*driverSide>0?'d':'e';}
function doorKey(side,z){return 'porta-'+sideKey(side)+(z>-315?'d':'t');}
part(hood,'cofre');
part(driverDoor,'porta-dd');
part(interior,'cabine');
function artwork(width,height,draw,settings={}){
  const bitmap=document.createElement('canvas');
  bitmap.width=width;bitmap.height=height;
  draw(bitmap.getContext('2d'));
  const map=new THREE.CanvasTexture(bitmap);
  map.encoding=THREE.sRGBEncoding;map.anisotropy=4;
  const material=new THREE.MeshStandardMaterial({
    map,roughness:.67,transparent:true,alphaTest:.12,depthWrite:false,side:THREE.DoubleSide,...settings
  });
  carMats.push(material);
  return material;
}
const windowArt=artwork(512,128,ctx=>{
  ctx.fillStyle='#f0f0e9';ctx.textAlign='center';
  ctx.font='bold 52px "Yu Gothic", "Hiragino Kaku Gothic ProN", "Noto Sans CJK JP", sans-serif';
  ctx.fillText('生きるために走る',256,64,482);
  ctx.font='italic 700 21px sans-serif';
  ctx.fillText('DRIVE TO LIVE',256,94);
},{side:THREE.FrontSide});
const sponsorArt=artwork(256,420,ctx=>{
  ctx.fillStyle='#efeee8';ctx.textBaseline='middle';
  for(const [label,y,size] of [['STi',47,92],['SUBARU',121,49],['RAYS',195,65],['BLITZ',268,60]]){
    ctx.font='italic 900 '+size+'px sans-serif';
    ctx.fillText(label,9,y,233);
  }
  ctx.font='900 51px sans-serif';
  for(const [i,letter] of [...'HKS'].entries()){
    ctx.fillStyle='#eeede8';ctx.fillRect(14+i*76,318,69,71);
    ctx.fillStyle='#202220';ctx.fillText(letter,22+i*76,355);
  }
},{side:THREE.FrontSide});
const mountainArt=artwork(512,176,ctx=>{
  ctx.fillStyle='#ecece5';
  ctx.font='bold 60px "Yu Gothic", sans-serif';
  ctx.fillText('峠',12,130,72);
  ctx.strokeStyle='#e4e4dd';ctx.lineWidth=4;
  ctx.beginPath();
  for(const [i,[x,y]] of [[93,149],[219,23],[303,108],[339,69],[464,150],[93,149]].entries()){
    if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);
  }
  ctx.stroke();
  function snow(points){
    ctx.beginPath();
    points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.closePath();ctx.fill();
  }
  snow([[174,68],[219,23],[270,75],[244,62],[248,83],[229,70],[215,88],[209,63],[193,75]]);
  snow([[306,102],[339,69],[385,113],[353,99],[355,116],[339,102],[326,116],[327,99]]);
},{side:THREE.FrontSide});
const honeycomb=artwork(512,112,ctx=>{
  ctx.fillStyle='#090a09';ctx.fillRect(0,0,512,112);
  ctx.strokeStyle='#383a37';ctx.lineWidth=2.5;
  for(let col=-1;col<22;col++)for(let row=-1;row<6;row++){
    ctx.beginPath();
    for(let side=0;side<6;side++){
      const a=side*Math.PI/3;
      const x=col*24+15*Math.cos(a),y=row*26+(col%2)*13+15*Math.sin(a);
      if(side)ctx.lineTo(x,y);else ctx.moveTo(x,y);
    }
    ctx.closePath();ctx.stroke();
  }
},{transparent:false,depthWrite:true});
function windowDecal(side,at){
  skin(windowArt,10,5,(u,t)=>at(.15+.71*(side>0?1-u:u),.147+.245*t).add(v(side*7,0,0)));
}

// Seções longitudinais em mm: z, meia largura, altura e largura do ombro.
// A origem e os eixos dos pontos do Raio-X são compartilhados com a carroceria.
const stations = [
  [-2175, 710, 862, 660], [-2110, 789, 868, 724], [-1960, 828, 892, 769],
  [-1500, 835, 876, 784], [-900, 831, 867, 776], [-260, 815, 863, 760],
  [420, 820, 860, 762], [890, 827, 861, 772], [1260, 846, 843, 780],
  [1730, 836, 805, 764], [2020, 816, 766, 733], [2120, 786, 746, 709],
  [2175, 738, 724, 655]
];

function profile(z) {
  const i = stations.findIndex(s => s[0] >= z);
  if (i <= 0) return i === 0 ? stations[0] : stations[stations.length - 1];
  const a = stations[i - 1], b = stations[i];
  const span = b[0] - a[0], t = (z - a[0]) / span;
  const before = stations[Math.max(0, i - 2)], after = stations[Math.min(stations.length - 1, i + 1)];
  return a.map((n, j) => {
    const m0 = span * (b[j] - before[j]) / (b[0] - before[0]);
    const m1 = span * (after[j] - a[j]) / (after[0] - a[0]);
    return THREE.MathUtils.lerp(n, b[j], t * t * (3 - 2 * t))
      + t * (1 - t) * ((1 - t) * m0 - t * m1);
  });
}

function sill(z) {
  const d = Math.min(Math.abs(z - 1260), Math.abs(z + 1260));
  const arch = d < 334 ? 293 + 353 * Math.sqrt(1 - (d / 334) ** 2) : 142;
  const ends = Math.max(0, (Math.abs(z) - 1730) / 445);
  const low = 116 + ends ** 2 * 60;
  // O arco só substitui a soleira do lado interno da abertura vertical.
  return Math.max(low, arch);
}

function flank(xSign, z, y, offset = 0) {
  const [, width, shoulderY, shoulderX] = profile(z);
  let x;
  if (y > shoulderY - 125) {
    const t = THREE.MathUtils.clamp((shoulderY - y) / 125, 0, 1);
    x = THREE.MathUtils.lerp(shoulderX, width, Math.sin(t * Math.PI / 2));
  } else {
    const t = THREE.MathUtils.clamp((shoulderY - 125 - y) / (shoulderY - 355), 0, 1);
    const flare=Math.exp(-(((z-1260)/386)**2))+Math.exp(-(((z+1260)/386)**2));
    const skirt=15*Math.exp(-(((y-188)/62)**2))*(1-Math.min(1,flare));
    x = width - 49 * t ** 2 + flare*12*Math.sin(Math.PI*t) + skirt;
  }
  return v(xSign * (x + offset), y, wrapCorner(z, 1));
}

function skin(material, columns, rows, point, reverse = false, parent = proc) {
  const positions = [], indices = [], uv=[];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      const p = point(i / columns, j / rows);
      positions.push(p.x, p.y, p.z);
      uv.push(i/columns,j/rows);
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const a = j * (columns + 1) + i, b = a + 1, c = a + columns + 1, d = c + 1;
      indices.push(...(reverse ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

function piping(material, points, radius, parent=proc) {
  const curve = new THREE.CatmullRomCurve3(points);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(6, points.length * 2), radius, 7, false), material);
  parent.add(mesh);
  return mesh;
}

function strip(material, a, b, height, side,parent=proc,width=19) {
  skin(material, 32, 2, (u, t) => {
    const z = THREE.MathUtils.lerp(a, b, u);
    return flank(side, z, height(z) + (t - .5) * width, 3);
  }, side > 0,parent);
}

function wrapCorner(z, x) {
  const end = Math.max(0, (Math.abs(z) - 1840) / 335);
  return z - Math.sign(z) * 76 * end ** 2 * Math.abs(x) ** 3;
}
function deck(z, u) {
  const [, , y, x] = profile(z);
  return v(x * u, y + 33 * (1 - u * u), wrapCorner(z, u));
}
const rearDeck = skin(paint, 24, 12, (u, t) => deck(THREE.MathUtils.lerp(-2175,-2040,t),2*u-1),true);
const cowl=skin(trim,24,12,(u,t)=>deck(THREE.MathUtils.lerp(905,952,t),2*u-1),true);
const hoodWidth=t=>.87+.087*Math.sin(t*Math.PI);
const hoodTop=skin(paint,28,36,(u,t)=>deck(THREE.MathUtils.lerp(952,2175,t),hoodWidth(t)*(2*u-1)),true,hoodSurface);
skin(trim,24,32,(u,t)=>deck(THREE.MathUtils.lerp(952,2175,t),hoodWidth(t)*(2*u-1)).add(v(0,-14,0)),false,hoodSurface);
for(const side of [-1,1]){
  piping(trim,[[210,1085],[430,1285],[498,1510],[415,1790],[285,2010]].map(([x,z])=>
    deck(z,side*x/profile(z)[3]).add(v(0,-23,0))),15,hoodSurface);
}
for(const z of [1015,2042]){
  piping(trim,Array.from({length:15},(_,i)=>deck(z,(i/7-1)*.8).add(v(0,-22,0))),13,hoodSurface);
}
part(B(hoodSurface,102,28,28,-51,712,2117,brake),'cofre');
for(const side of [-1,1]){
  skin(paint,8,36,(u,t)=>deck(THREE.MathUtils.lerp(952,2175,t),side*THREE.MathUtils.lerp(hoodWidth(t)+.005,1,u)),side>0);
  piping(gap,Array.from({length:18},(_,i)=>{
    const t=i/17;
    return deck(THREE.MathUtils.lerp(952,2175,t),side*hoodWidth(t)).add(v(0,2,0));
  }),2,hoodSurface);
  skin(trim,16,8,(u,t)=>{
    const z=THREE.MathUtils.lerp(957,2060,u),fender=deck(z,side*.89);
    const inset=126+46*Math.sin(u*Math.PI);
    return fender.add(v(-side*t*inset,-8-t*211,0));
  },side<0);
  const wheelTub=skin(trim,40,12,(u,t)=>{
    const a=u*Math.PI,base=v(side*THREE.MathUtils.lerp(600,796,t),312+378*Math.sin(a),1260+367*Math.cos(a));
    base.y+=Math.sin(t*Math.PI)*45*Math.sin(a);
    return base;
  },side<0);
  part(wheelTub,'cofre');
  // Torre do amortecedor e saia interna fecham a vista do pneu pelo cofre.
  const tower=new THREE.Mesh(new THREE.LatheGeometry([
    [110,0],[104,22],[88,63],[82,96],[76,117],[63,128],[0,128]
  ].map(([r,y])=>new THREE.Vector2(r,y)),44),paint);
  tower.position.set(side*704,623,1254);
  proc.add(part(tower,'cofre'));
  part(CY(proc,55,11,'y',side*704,756,1254,trim,undefined,36),'cofre');
  part(CY(proc,18,14,'y',side*704,766,1254,brake,undefined,24),'cofre');
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3+.15;
    part(CY(proc,7,8,'y',side*704+55*Math.cos(a),757,1254+55*Math.sin(a),alloy,undefined,6),'cofre');
  }
}
part(softBox(proc,1250,49,80,0,688,2058,trim,16),'cofre');
part(softBox(proc,111,18,84,0,716,2048,brake,9),'cofre');

for (const side of [-1, 1]) {
  const zones=[[-2175,-1120,'lateral-'+sideKey(side)],[-1120,-315,doorKey(side,-712)],
    [-312,942,doorKey(side,650)],[945,2175,'lateral-'+sideKey(side)]];
  for(const [a,b,id] of zones){
    const parent=id==='porta-dd'?driverSurface:proc;
    part(skin(paint,Math.ceil((b-a)/17),19,(u,t)=>{
      const z=THREE.MathUtils.lerp(a,b,u);
      return flank(side,z,THREE.MathUtils.lerp(sill(z),profile(z)[2],t));
    },side>0,parent),id);
  }

  // Borda interna escura revela a espessura do paralama na caixa da roda.
  for (const axle of [-1260, 1260]) {
    skin(trim, 36, 2, (u, t) => {
      const a = Math.PI * u, z = axle + 334 * Math.cos(a), y = 293 + 353 * Math.sin(a);
      const p = flank(side, z, y);
      return v(p.x - side * t * 150, p.y - t * 12, p.z);
    }, side > 0);
    skin(trim, 36, 1, (u, t) => {
      const a = Math.PI * u;
      return v(side * 606, 293 + t * 353 * Math.sin(a), axle + 334 * Math.cos(a));
    }, side < 0);
  }

  for (const door of [[-1120, -305], [-305, 950]]) {
    const [rear, front] = door;
    const parent=side===driverSide&&front>0?driverSurface:proc;
    for (const z of [rear, front]) {
      if (z === rear && z !== -1120) continue;
      const end = Math.max(sill(z) + 26, 285);
      piping(gap, [end, 410, 610, 740, profile(z)[2] - 6].filter(y => y >= end).map(y => flank(side, z, y, 2)), 2.4,parent);
    }
    const z = rear + 115;
    const p = flank(side, z, 776, 6);
    const handle=new THREE.Mesh(new THREE.SphereGeometry(1,20,12),trim);
    handle.scale.set(13,18,64);
    handle.position.copy(p);
    parent.add(part(handle,doorKey(side,z)));
    part(B(parent,14,7,84,p.x-7,p.y+4,p.z-42,paint),doorKey(side,z));
  }
  // Friso interrompido nos arcos e no encontro dos para-choques.
  for(const [a,b] of [[-2110,-1600],[-920,-315],[-312,936],[1600,2080]]){
    strip(trim,a,b,()=>499,side,side===driverSide&&a===-312?driverSurface:proc,24);
  }
  const skirtProfile=[[0,6],[8,28],[26,45],[45,44],[54,31],[65,3]];
  for(let index=0;index<skirtProfile.length-1;index++){
    const [y0,x0]=skirtProfile[index],[y1,x1]=skirtProfile[index+1];
    part(skin(index===0?trim:paint,55,3,(u,t)=>{
      const z=THREE.MathUtils.lerp(-914,917,u);
      const end=THREE.MathUtils.smoothstep(Math.min(u,1-u),0,.075);
      return flank(side,z,120+THREE.MathUtils.lerp(y0,y1,t),end*THREE.MathUtils.lerp(x0,x1,t));
    },side>0),'lateral-'+sideKey(side));
  }
  function sideDecal(material,z0,z1,y0,y1,target){
    return part(skin(material,12,10,(u,t)=>flank(side,THREE.MathUtils.lerp(z0,z1,side>0?1-u:u),
      THREE.MathUtils.lerp(y0,y1,t),6),false,target),doorKey(side,(z0+z1)*.5));
  }
  sideDecal(sponsorArt,626,888,467,811,side===driverSide?driverSurface:proc);
  sideDecal(mountainArt,-858,-345,193,378,proc);
  if(side===driverSide){
    skin(trim,14,7,(u,t)=>{
      const z=THREE.MathUtils.lerp(-312,940,u);
      return flank(side,z,THREE.MathUtils.lerp(sill(z)+7,profile(z)[2]-3,t),-34);
    },side<0,driverSurface);
    const handle=flank(side,649,697,-57);
    B(driverSurface,22,24,98,handle.x-11,handle.y,handle.z,alloy);
  }

  // Retrovisores arredondados com base triangular.
  const mirrorGroup=side===driverSide?driverSurface:proc;
  const mirrorBody=softBox(mirrorGroup,169,73,68,side*858,954,846,paint,23);
  mirrorBody.rotation.y=side*.22;
  part(mirrorBody,'retrovisor-'+sideKey(side));
  part(softBox(mirrorBody,155,61,4,0,-1,-41,trim,20),'retrovisor-'+sideKey(side));
  part(softBox(mirrorBody,143,52,2,1,-1,-46,brake,18),'retrovisor-'+sideKey(side));
  part(softBox(mirrorGroup,90,38,72,side*786,918,847,trim,13),'retrovisor-'+sideKey(side));
}

// Cabine com coluna A inclinada, vidros laterais separados e portão traseiro.
function cabin(u, t, side) {
  const rear = THREE.MathUtils.lerp(-2095, -1680, t);
  const front = THREE.MathUtils.lerp(964, 305, t);
  const z = THREE.MathUtils.lerp(rear, front, u);
  const x = THREE.MathUtils.lerp(profile(z)[3] - 9, 614, t) + Math.sin(t * Math.PI) * 22;
  const y = THREE.MathUtils.lerp(profile(z)[2] + 12, 1370 - 39 * (1 - u) ** 3 - 44 * u ** 4, t);
  return v(side * x, y, z);
}

function frameBands(material, at, x0,x1,y0,y1,reverse,parent=proc){
  const band=(left,right,bottom,top)=>skin(material,24,4,(u,t)=>
    at(THREE.MathUtils.lerp(left,right,u),THREE.MathUtils.lerp(bottom,top,t)),reverse,parent);
  band(0,x0,0,1);band(x1,1,0,1);band(x0,x1,0,y0);band(x0,x1,y1,1);
}
function dripRail(side, start, end){
  const outline=Array.from({length:26},(_,i)=>cabin(THREE.MathUtils.lerp(start,end,i/25),.94,side).add(v(side*4,0,0)));
  piping(trim,outline,7);
}
for (const side of [-1, 1]) {
  const columns=[[0,.322],[.322,.596],[.596,1]];
  for (const [index,[lo,hi]] of columns.entries()){
    const isDoor=index===2&&side===driverSide;
    const parent=isDoor?driverSurface:proc;
    const at=(u,t)=>cabin(THREE.MathUtils.lerp(lo,hi,u),t,side);
    const reverse=side>0;
    frameBands(trim,at,index===0?.16:.05,index===2?.935:.96,.101,.883,reverse,parent);
    const pane=(u,t)=>{
      const margin=(Math.abs(2*t-1)**8)*.023;
      const start=(index===0?.16:.05)+margin;
      const end=(index===2?.935:.96)-margin;
      return at(THREE.MathUtils.lerp(start,end,u),.101+t*.782).add(v(side*1.5,0,0));
    };
    part(skin(glass,18,9,pane,reverse,parent),index===2?doorKey(side,652):index===1?doorKey(side,-616):'vidros');
    const points=(u,t)=>pane(u,t).add(v(side*2,0,0));
    piping(trim,[points(0,.05),points(0,.50),points(0,.95)],8,parent);
    piping(trim,[points(1,.05),points(1,.50),points(1,.95)],8,parent);
    if(index===1)windowDecal(side,at);
  }
  dripRail(side,.03,.96);
  strip(trim,-2090,-315,z=>profile(z)[2]-3,side,proc,12);
  strip(trim,-312,938,z=>profile(z)[2]-3,side,side===driverSide?driverSurface:proc,12);
}
function endGlass(u, t, front, depth) {
  const x = 2 * u - 1;
  const edge = cabin(front ? 1 : 0, t, 1);
  const crown = 1 - x ** 2;
  return v(edge.x * x, edge.y + (18 + 20 * t) * crown, edge.z + (front ? 1 : -1) * (depth + 31 * crown * Math.sin(Math.PI * t)));
}
for (const front of [true, false]) {
  frameBands(trim,(u,t)=>endGlass(u,t,front,0),.056,.944,.081,.925,!front);
  part(skin(glass,24,10,(u,t)=>endGlass(.058+.884*u,.083+.841*t,front,8),!front),'vidros');
  const y = front ? .13 : .19;
  part(piping(trim,[.32,.48,.66].map((x,i)=>endGlass(x,y+.041*i,front,15)),9),'limpadores');
  if(front)part(piping(trim,[.09,.23,.43].map((x,i)=>endGlass(x,y+.036*i,true,15)),8),'limpadores');
}
const roof = skin(paint, 26, 48, (u, t) => {
  const edge = cabin(t, 1, 1), x = 2 * u - 1;
  return v(x * edge.x, edge.y + 38 * (1 - x ** 2), edge.z);
}, true);
part(roof,'teto');
for(const side of [-1,1]){
  const railX=side*460;
  part(piping(trim,[v(railX,1373,-1572),v(railX,1440,-1385),v(railX,1468,-1050),
    v(railX,1470,-586),v(railX,1453,-235),v(railX,1376,-58)],19),'teto');
  for(const [z,y] of [[-1395,1393],[-738,1403],[-253,1383]])part(B(proc,50,49,70,railX-25,y,z-35,trim),'teto');
}
const wingSpan=(u,t)=>v((2*u-1)*(563-19*t),1329+24*t+13*Math.sin(Math.PI*u),-1630-247*t+35*(2*u-1)**2);
part(skin(paint,20,9,wingSpan,false),'aerofolio');
part(skin(trim,20,9,(u,t)=>wingSpan(u,t).add(v(0,-13,0)),true),'aerofolio');
for(const x of [-380,380])part(B(proc,63,47,113,x-31,1309,-1742,paint),'aerofolio');
// Raised inlet with a recessed throat and a painted lip, attached to the hood.
const scoop=(u,t,inner=false)=>{
  const z=THREE.MathUtils.lerp(1240,1653,t);
  const x=(2*u-1)*(inner?166:205)*(.58+.42*Math.sin(t*Math.PI*.55));
  const base=deck(z,x/profile(z)[3]);
  const rise=3+47*t**1.72;
  return v(x,base.y+rise+(inner?-7:10)*t*(1-(2*u-1)**4),z-21*(2*u-1)**4*t);
};
skin(paint,24,18,(u,t)=>scoop(u,t),true,hoodSurface);
for(const side of [-1,1])skin(paint,8,18,(u,t)=>{
  const edge=scoop(side>0?1:0,t),base=deck(edge.z,edge.x/profile(edge.z)[3]);
  return edge.clone().lerp(base,u);
},side<0,hoodSurface);
skin(blackMesh,24,9,(u,t)=>{
  const top=scoop(u,1,true);
  return v(top.x,THREE.MathUtils.lerp(deck(top.z,0).y+4,top.y-4,t),top.z-8);
},false,hoodSurface);
skin(paint,26,4,(u,t)=>{
  const top=scoop(u,1);
  return v(top.x,top.y-12*t,top.z+3*Math.sin(Math.PI*t));
},false,hoodSurface);

// Peças finas seguem a curvatura da frente e do portão.
function fascia(u, y, front, depth) {
  const side = front ? 1 : -1;
  const x = 2 * u - 1;
  const end = 2175 * side;
  const [, , topY] = profile(end);
  const crown = 33 * (1 - x * x);
  const height = Math.min(y, topY + crown + Math.max(depth, 0) * .18);
  const width = Math.abs(flank(1, end, height - crown).x);
  return v(x * (width + Math.max(depth, 0) * .9), height, wrapCorner(end, x) + side * depth);
}
function fasciaPanel(material, front, x0, x1, y0, y1, depth, rake = 0, section=front?'frente':'traseira') {
  return part(skin(material, 20, 5, (u, t) => {
    const x = THREE.MathUtils.lerp(x0, x1, u);
    return fascia(x, THREE.MathUtils.lerp(y0, y1, t) + rake * (Math.abs(2 * x - 1) - .5), front, depth);
  }, !front),section);
}
for (const front of [true, false]) {
  if(front)continue;
  const end = front ? 2175 : -2175;
  skin(paint, 40, 22, (u, t) => {
    const top = deck(end, 2 * u - 1);
    return fascia(u, THREE.MathUtils.lerp(sill(end), top.y, t), front, 0);
  }, !front);
  skin(paint, 44, 14, (u, t) => {
    const taper = Math.sin(t * Math.PI);
    return fascia(u, (front?113:176) + t * (front?440:379), front,
      (2 + 36 * taper)*(1-Math.abs(2*u-1)**8));
  }, !front);
  if(!front){
    fasciaPanel(trim, false, .06,.94,477,503,26);
    fasciaPanel(blackMesh,false,.378,.622,557,644,22);
  }
}
function roundedOpening(path,x0,x1,y0,y1,rx,ry){
  path.moveTo(x0+rx,y0);
  path.lineTo(x1-rx,y0);path.quadraticCurveTo(x1,y0,x1,y0+ry);
  path.lineTo(x1,y1-ry);path.quadraticCurveTo(x1,y1,x1-rx,y1);
  path.lineTo(x0+rx,y1);path.quadraticCurveTo(x0,y1,x0,y1-ry);
  path.lineTo(x0,y0+ry);path.quadraticCurveTo(x0,y0,x0+rx,y0);
  return path;
}
const frontOpenings=[
  [.304,.696,552,690,.024,28,'frente'],
  [.299,.701,157,407,.022,28,'frente'],
  [.085,.266,186,417,.036,42,'neblina'],
  [.734,.915,186,417,.036,42,'neblina'],
  [.022,.282,553,700,.025,25,'farois'],
  [.718,.978,553,700,.025,25,'farois']
];
const noseDepth=(u,y)=>8+(1-Math.abs(2*u-1)**4)*(22+22*Math.exp(-(((y-465)/113)**2)));
function noseSurface(outline,material,depth,id){
  const geometry=new THREE.ShapeGeometry(outline,32);
  const source=geometry.getAttribute('position'),indices=geometry.index.array;
  const positions=[],normals=[],uv=[];
  const project=(u,y)=>fascia(u,y,true,depth(u,y));
  function vertex(u,y){
    const p=project(u,y);
    const normal=project(u+.001,y).sub(project(u-.001,y))
      .cross(project(u,y+1).sub(project(u,y-1))).normalize();
    positions.push(p.x,p.y,p.z);
    normals.push(normal.x,normal.y,normal.z);
    uv.push(u,(y-100)/650);
  }
  for(let i=0;i<indices.length;i+=3){
    const [a,b,c]=[indices[i],indices[i+1],indices[i+2]];
    const steps=8;
    const at=(j,k)=>{
      const u=j/steps,t=k/steps,remain=1-u-t;
      vertex(source.getX(a)*remain+source.getX(b)*u+source.getX(c)*t,
        source.getY(a)*remain+source.getY(b)*u+source.getY(c)*t);
    };
    for(let j=0;j<steps;j++)for(let k=0;k<steps-j;k++){
      at(j,k);at(j+1,k);at(j,k+1);
      if(j+k<steps-1){at(j+1,k);at(j+1,k+1);at(j,k+1);}
    }
  }
  geometry.dispose();
  const shell=new THREE.BufferGeometry();
  shell.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  shell.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  shell.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const model=new THREE.Mesh(shell,material);
  proc.add(part(model,id));
}
const nose=new THREE.Shape();
// Densely sampled upper edge follows the curved hood lip.
for(let i=0;i<=48;i++){
  const u=i/48,y=deck(2175,2*u-1).y;
  if(i===0)nose.moveTo(u,y);else nose.lineTo(u,y);
}
for(const p of [[1,190],[.985,135],[.95,107],[.76,99],[.5,96],
  [.24,99],[.05,107],[.015,135],[0,190]])nose.lineTo(...p);
nose.closePath();
for(const opening of frontOpenings)nose.holes.push(roundedOpening(new THREE.Path(),...opening));
noseSurface(nose,paint,noseDepth,'frente');
for(const [x0,x1,y0,y1,rx,ry,id] of frontOpenings){
  const outline=roundedOpening(new THREE.Shape(),x0,x1,y0,y1,rx,ry);
  const points=outline.getPoints(12);
  skin(trim,points.length-1,3,(u,t)=>{
    const edge=points[Math.round(u*(points.length-1))];
    return fascia(edge.x,edge.y,true,noseDepth(edge.x,edge.y)-t*27);
  },true);
  noseSurface(outline,blackMesh,(u,y)=>noseDepth(u,y)-28,id);
}
for(const side of [-1,1]){
  const outer=side<0?0:1;
  part(skin(paint,12,32,(u,t)=>{
    const y=THREE.MathUtils.lerp(148,724,t);
    const sidePoint=flank(side,2169,Math.max(y,sill(2175)));
    const edge=outer-side*THREE.MathUtils.lerp(.023,0,Math.min(1,t*7));
    const nosePoint=fascia(edge,y,true,noseDepth(edge,y));
    return sidePoint.lerp(nosePoint,u).add(v(side*12*Math.sin(u*Math.PI),0,0));
  },side>0),'frente');
}
fasciaPanel(honeycomb,true,.32,.68,573,679,17);
fasciaPanel(honeycomb,true,.318,.682,174,389,15);
for(const y of [207,258,309,360])fasciaPanel(trim,true,.321,.679,y,y+10,23);
for(const u of [.372,.617])fasciaPanel(trim,true,u,u+.011,174,389,24);
skin(trim,60,6,(u,t)=>{
  const x=.019+u*.962,edge=1-Math.abs(2*u-1)**5;
  return fascia(x,101+(1-edge)*37+t*30,true,28+edge*17+(1-t)*15);
});
const grilleMark=artwork(128,48,ctx=>{
  ctx.fillStyle='#aa353a';ctx.font='italic 900 35px sans-serif';ctx.fillText('STi',4,35,116);
});
fasciaPanel(grilleMark,true,.608,.658,608,637,21);
for (const side of [-1, 1]) {
  const bounds = (a, b) => side < 0 ? [a, b] : [1 - b, 1 - a];
  for(const [left,right] of [[.047,.144],[.146,.261]]){
    const [x0,x1]=bounds(left,right);
    skin(headlamp,24,12,(u,t)=>{
      const x=THREE.MathUtils.lerp(x0,x1,u);
      return fascia(x,567+122*t,true,noseDepth(x,625)-19+6*Math.sin(Math.PI*u)*Math.sin(Math.PI*t));
    },false);
    const center=fascia((x0+x1)/2,623,true,12);
    const reflector=new THREE.Mesh(new THREE.SphereGeometry(1,18,12),alloy);
    reflector.scale.set(34,33,10);
    reflector.position.copy(center);
    proc.add(part(reflector,'farois'));
    const lamp=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),fogLens);
    lamp.scale.set(11,11,5);lamp.position.copy(center).add(v(3,2,9));
    proc.add(part(lamp,'farois'));
  }
  const [lensMin,lensMax]=bounds(.032,.273);
  const lens=roundedOpening(new THREE.Shape(),lensMin,lensMax,556,696,.024,23);
  noseSurface(lens,clearLens,(u,y)=>noseDepth(u,y)-1,'farois');
  for(let x=.052;x<.26;x+=.013)fasciaPanel(alloy,true,...bounds(x,x+.0011),575,680,16,0,'farois');
  fasciaPanel(amber,true,...bounds(.091,.157),365,397,22,0,'neblina');
  const center=fascia(side<0?.203:.797,280,true,16);
  part(CY(proc,88,18,'z',center.x,center.y,center.z,trim,undefined,40),'neblina');
  part(CY(proc,80,17,'z',center.x,center.y,center.z+5,alloy,undefined,48),'neblina');
  part(CY(proc,74,9,'z',center.x,center.y,center.z+13,fogLens,undefined,48),'neblina');
  for(const x of [-48,-24,0,24,48]){
    const h=Math.sqrt(70**2-x**2)*1.9;
    part(B(proc,2.1,h,1.2,center.x+x,center.y-h/2,center.z+18,headlamp),'neblina');
  }
  fasciaPanel(trim,false,...bounds(.039,.346),624,807,12,0,'lanternas');
  fasciaPanel(tail,false,...bounds(.045,.34),653,801,17,0,'lanternas');
  fasciaPanel(amber,false,...bounds(.045,.193),633,663,18,0,'lanternas');
  fasciaPanel(headlamp,false,...bounds(.193,.32),633,663,18,0,'lanternas');
  strip(amber, 1355, 1430, () => 756, side,proc,26);
}
const badge = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), mat(0x253c52, {metalness: .45}));
badge.scale.set(35, 18, 4);
badge.position.set(0,624,2198);
proc.add(badge);
carMats.push(badge.material);
const plateCanvas = document.createElement('canvas');
plateCanvas.width = 256;
plateCanvas.height = 88;
const plateContext = plateCanvas.getContext('2d');
plateContext.fillStyle = '#3b3d3b';
plateContext.fillRect(0, 0, 256, 88);
plateContext.fillStyle = '#141614';
plateContext.fillRect(28,13,200,62);
for(const x of [42,214])for(const y of [22,64]){
  plateContext.beginPath();plateContext.arc(x,y,4,0,Math.PI*2);plateContext.fill();
}
const plateMap = new THREE.CanvasTexture(plateCanvas);
plateMap.encoding = THREE.sRGBEncoding;
const plateMaterial = new THREE.MeshStandardMaterial({map:plateMap, roughness:.74});
carMats.push(plateMaterial);
for (const front of [true, false]) {
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(312, 78), plateMaterial);
  plaque.position.set(0, front ? 305 : 598, front ? 2210 : -2210);
  plaque.rotation.y = front ? 0 : Math.PI;
  proc.add(plaque);
}
CY(proc, 30, 138, 'z', -527, 315, -2115, alloy, null, 24);
CY(proc, 22, 9, 'z', -527, 315, -2187, trim, null, 24);

for (const side of [-1, 1]) for (const axle of [-1260, 1260]) {
  const wheel = new THREE.Group();
  const section = [[235,-103],[259,-104],[294,-96],[311,-77],[318,-50],
    [319,0],[318,50],[311,77],[294,100],[259,108],[235,107]];
  const tire = new THREE.Mesh(new THREE.LatheGeometry(section.map(([r, x]) => new THREE.Vector2(r, x)), 64), rubber);
  tire.rotation.z = -Math.PI / 2;
  wheel.add(tire);
  for (const x of [-41, -15, 15, 41]) {
    const channel = new THREE.Mesh(new THREE.TorusGeometry(318, 2.8, 6, 64), tread);
    channel.rotation.y = Math.PI / 2;
    channel.position.x = x;
    wheel.add(channel);
  }
  CY(wheel,199,58,'x',side*30,0,0,brake,null,48);
  CY(wheel,158,8,'x',side*64,0,0,brake,null,48);
  for(const r of [114,129,145]){
    const swept=new THREE.Mesh(new THREE.TorusGeometry(r,1.15,5,54),alloy);
    swept.rotation.y=Math.PI/2;
    swept.position.x=side*69;
    wheel.add(swept);
  }
  softBox(wheel,43,92,49,side*66,107,-97,trim,11).rotation.x=-.62;
  for(const [r,thick,x] of [[246,8,103],[234,5,106],[240,7,79]]){
    const lip = new THREE.Mesh(new THREE.TorusGeometry(r,thick,9,64),rimWhite);
    lip.rotation.y = Math.PI / 2;
    lip.position.x = side * x;
    wheel.add(lip);
  }
  for (let i = 0; i < 6; i++) {
    const shape=new THREE.Shape();
    shape.moveTo(49,-20);shape.bezierCurveTo(94,-20,170,-34,235,-27);
    shape.lineTo(239,8);shape.bezierCurveTo(155,3,96,21,50,28);shape.closePath();
    const geometry=new THREE.ExtrudeGeometry(shape,{depth:11,bevelEnabled:true,bevelSize:3,bevelThickness:2,bevelSegments:2});
    geometry.applyMatrix4(new THREE.Matrix4().set(0,0,side,0,1,0,0,0,0,side,0,0,0,0,0,1));
    const a = Math.PI * i / 3 + .18;
    const spoke = new THREE.Mesh(geometry,rimWhite);
    spoke.position.x=side*84;
    spoke.rotation.x=a;
    wheel.add(spoke);
  }
  CY(wheel,65,22,'x',side*89,0,0,rimWhite,null,38);
  CY(wheel,31,4,'x',side*102,0,0,trim,null,24);
  CY(wheel,14,4,'x',side*105,0,0,tail,null,24);
  for (let i = 0; i < 5; i++) {
    const a = i * 2 * Math.PI / 5;
    CY(wheel, 8, 7, 'x', side * 105, 39 * Math.cos(a), 39 * Math.sin(a), trim, null, 8);
  }
  wheel.position.set(side * 737,319,axle);
  proc.add(part(wheel,'roda-'+sideKey(side)+(axle>0?'d':'t')));
}

function cabinMaterial(color,roughness=.78,metalness=0){
  const material=new THREE.MeshStandardMaterial({color:new THREE.Color(color).convertSRGBToLinear(),roughness,metalness});
  carMats.push(material);
  return material;
}
const cloth=cabinMaterial(0x25292a,.94);
const bolster=cabinMaterial(0x191b1b,.82);
const dashPlastic=cabinMaterial(0x383b39,.54);
const cabinMetal=cabinMaterial(0x828784,.35,.31);
const cabinBlack=cabinMaterial(0x0d0f10);
const gaugeInk=artwork(512,132,ctx=>{
  ctx.fillStyle='#131616';ctx.fillRect(0,0,512,132);
  for(const [x,needle] of [[83,-.8],[228,.6],[374,-.3]]){
    const cy=67,r=50;
    ctx.strokeStyle='#a8aba1';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(x,cy,r,.78,2.36+Math.PI);ctx.stroke();
    for(let i=0;i<10;i++){
      const a=.8+i*.50;
      ctx.beginPath();ctx.moveTo(x+Math.cos(a)*41,cy+Math.sin(a)*41);
      ctx.lineTo(x+Math.cos(a)*48,cy+Math.sin(a)*48);ctx.stroke();
    }
    ctx.strokeStyle='#ce684e';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,cy);
    ctx.lineTo(x+Math.cos(needle)*40,cy+Math.sin(needle)*40);ctx.stroke();
  }
},{transparent:false,depthWrite:true});
function softBox(parent,w,h,d,x,y,z,material,rounding=12){
  const s=new THREE.Shape(),a=w/2,b=h/2,r=Math.min(rounding,a-1,b-1);
  s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);
  s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);
  s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);
  const geometry=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelThickness:Math.min(12,d/4),bevelSize:Math.min(12,r/2),bevelSegments:4,curveSegments:9});
  geometry.translate(0,0,-d/2);
  const node=new THREE.Mesh(geometry,material);
  node.position.set(x,y,z);
  parent.add(node);
  return node;
}
softBox(interior,1390,75,2380,0,271,-335,cabinBlack,23).name='Assoalho';
softBox(interior,1398,431,84,0,497,937,cabinBlack,26).name='Corta-fogo da cabine';
softBox(interior,1370,52,162,0,281,819,bolster,18);
softBox(interior,297,302,85,0,491,852,bolster,25);
for(const x of [-667,667]){
  softBox(interior,140,345,476,x,520,-725,bolster,34);
}
const passengerTrim=softBox(interior,48,392,1077,-699,614,322,dashPlastic,42);
passengerTrim.name='Forro da porta esquerda';
softBox(passengerTrim,64,49,520,27,14,30,bolster,15);
softBox(passengerTrim,58,22,103,26,101,235,cabinMetal,8);
softBox(interior,1420,173,233,0,798,983,dashPlastic,40).rotation.x=-.16;
softBox(interior,515,131,64,-384,706,879,bolster,23).name='Porta-luvas esquerda';
softBox(interior,471,143,121,381,882,916,bolster,60).name='Cobertura do painel de instrumentos direito';
const cluster = new THREE.Mesh(new THREE.PlaneGeometry(378,97),gaugeInk);
cluster.position.set(381,892,842);cluster.rotation.y=Math.PI;
interior.add(cluster);
softBox(interior,280,255,107,0,718,857,dashPlastic,18).rotation.x=-.28;
const stereo=part(softBox(interior,214,66,10,0,737,786,cabinBlack,9),'console');
stereo.rotation.x=-.28;
const stereoFace=artwork(256,78,ctx=>{
  ctx.fillStyle='#1c1f20';ctx.fillRect(0,0,256,78);
  ctx.fillStyle='#2d3d34';ctx.fillRect(51,13,151,29);
  ctx.fillStyle='#a5b4a3';ctx.font='bold 19px monospace';ctx.fillText('FM  92.7',64,34);
  ctx.fillStyle='#555957';
  for(let x=50;x<219;x+=23)ctx.fillRect(x,53,17,9);
  ctx.beginPath();ctx.arc(25,35,15,0,Math.PI*2);ctx.fill();
},{transparent:false,depthWrite:true});
const stereoDisplay=new THREE.Mesh(new THREE.PlaneGeometry(196,58),stereoFace);
stereoDisplay.position.z=-7;stereoDisplay.rotation.y=Math.PI;
stereo.add(part(stereoDisplay,'console'));
softBox(interior,255,88,125,0,434,466,dashPlastic,19);
softBox(interior,190,7,117,0,480,485,cabinMetal,17);
for(const [x,y] of [[-66,803],[66,803]]) {
  const vent=softBox(interior,100,52,13,x,y,863,cabinBlack,13);
  vent.rotation.y=x/1300;
  for(const dy of [-15,0,15])B(interior,79,3,7,x-39,y+dy,850,dashPlastic);
}
for(const x of [-617,617]){
  CY(interior,44,11,'z',x,830,853,bolster,undefined,32);
  CY(interior,35,8,'z',x,830,845,cabinBlack,undefined,32);
  for(const dy of [-21,-10,1,12,23]){
    const half=Math.sqrt(31**2-dy**2);
    B(interior,half*2,2.6,6,x-half,830+dy,838,dashPlastic);
  }
}
for(const [x,y] of [[-78,663],[0,663],[78,663]])CY(interior,24,9,'z',x,y,796,cabinBlack,undefined,24);
CY(interior,13,132,'y',0,519,482,cabinMetal,undefined,16).rotation.x=-.40;
const gearBoot=new THREE.Mesh(new THREE.LatheGeometry([
  [56,0],[55,4],[42,12],[46,17],[31,22],[34,27],[23,34],[24,38],[12,51]
].map(([r,y])=>new THREE.Vector2(r,y)),22),bolster);
gearBoot.scale.x=1.14;gearBoot.position.set(0,484,482);
interior.add(part(gearBoot,'console'));
softBox(interior,55,63,51,0,575,456,cabinBlack,23);
piping(cabinBlack,[v(105,482,358),v(113,560,296),v(119,574,269)],13,interior);
const steering=part(new THREE.Group(),'volante');
steering.name='Volante · direção à direita';
steering.userData.part=['int','Volante','Interior',[],true,null,1,'Motorista no lado direito'];
steering.position.set(384,871,751);
steering.rotation.x=-.30;
const steeringRim=new THREE.Mesh(new THREE.TorusGeometry(171,18,12,56),cabinBlack);
steering.add(steeringRim);
softBox(steering,155,124,52,0,-5,-1,dashPlastic,29);
for(const angle of [-.3,Math.PI+.3,-Math.PI/2]){
  const spoke=softBox(steering,99,37,21,110*Math.cos(angle),110*Math.sin(angle),2,bolster,9);
  spoke.rotation.z=angle;
}
CY(steering,31,3,'z',0,-8,-28,cabinMetal,undefined,22).scale.y=.69;
interior.add(steering);
CY(interior,29,171,'z',384,848,832,bolster);
for(const x of [262,350,498,562]){
  const pedal=softBox(interior,x===562?44:52,91,11,x,411,888,cabinMetal,8);
  pedal.rotation.x=-.24;
  for(const y of [390,416,441])CY(interior,4.2,4,'z',x,y,880,cabinBlack,undefined,10);
  softBox(interior,11,116,16,x,480,904,cabinBlack,3);
}
for(const x of [-378,378]){
  softBox(interior,449,115,551,x,395,158,bolster,25);
  softBox(interior,331,79,478,x,453,170,cloth,26);
  const back=softBox(interior,434,508,123,x,673,-105,bolster,49);
  back.rotation.x=-.22;
  softBox(back,311,398,25,0,4,72,cloth,40);
  softBox(interior,244,144,110,x,988,-146,bolster,42);
  for(const sx of [-1,1])softBox(interior,51,82,480,x+185*sx,446,166,bolster,24);
}
softBox(interior,1230,125,480,0,401,-752,cloth,23);
softBox(interior,1228,505,135,0,633,-1050,bolster,35).rotation.x=-.17;
for(const x of [-386,386])softBox(interior,193,115,109,x,928,-1069,cloth,34);
softBox(interior,168,57,26,0,1197,772,dashPlastic,13);

for (const mesh of [rearDeck,cowl,roof,hoodTop]) {
  const outline = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 35), edgeMat);
  mesh.parent.add(outline);
}
proc.updateMatrixWorld(true);
const anchor=new THREE.Vector3();
proc.traverse(mesh=>{
  if(!mesh.isMesh)return;
  if(!mesh.userData.part)mesh.userData.part=CAR;
  if(mesh.userData.carPart)return;
  let parent=mesh.parent;
  while(parent!==proc&&!parent.userData.carPart)parent=parent.parent;
  const inside=parent===interior;
  if(parent!==proc&&!inside){
    part(mesh,parent.userData.carPart);
    return;
  }
  if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
  mesh.localToWorld(mesh.geometry.boundingBox.getCenter(anchor));
  if(inside){
    const id=anchor.z>780?(anchor.y<530?'pedais':'painel'):
      anchor.y<630&&Math.abs(anchor.x)<162&&anchor.z>160?'console':
      anchor.z<-1260||anchor.y>1060?'cabine':'bancos';
    part(mesh,id);
  }else{
    part(mesh,anchor.y>=1200?'teto':anchor.z>1730?'frente':anchor.z<-1760?'traseira':
      anchor.z>995&&Math.abs(anchor.x)<670?'cofre':'lateral-'+sideKey(anchor.x));
  }
});
for (const material of carMats) {
  material.userData.base = material.opacity;
  material.userData.tr = material.transparent;
}

return {proc,paint,carMats,edgeMat,hood,driverDoor,driverSide,interior};
};
