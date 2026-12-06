/* Shared EJ18 geometry, in millimetres. +Z faces the timing belt. */
window.makeEJ18Geometry = () => {
  const cycle=window.EJ18Cycle;
  const v=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
  const moving=new Map(),sprockets=[],turboRotors=[],fans=[];
  const root = new THREE.Group();
  const objects = [];
  const materials = {
    alloy:[0x8a9397,.38,.54],machined:[0xb7c7cf,.72,.30],iron:[0x414c55,.56,.53],
    dark:[0x272e35,.23,.56],rubber:[0x191e21,.02,.85],bronze:[0xb57540,.64,.4],
    gasket:[0x526a63,.10,.65],hot:[0x845441,.54,.54],blue:[0x375e83,.47,.36],green:[0x427365,.13,.51],
    sleeve:[0x505860,.54,.51],honed:[0x7d8d96,.62,.43],bearing:[0x9b887a,.66,.38],
    paint:[0x28333e,.3,.36],ceramic:[0xe3ded0,.02,.36],seal:[0x653d30,.07,.66]
  };
  // Tileable height/roughness maps. The mark direction follows the primitive UVs.
  function surface(kind,colorMap=false){
    const size=128, pixels=new Uint8Array(size*size*4);
    let seed=2531;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const noise=(seed>>>24)/255-.5;
      const phase=y/size*2*Math.PI;
      const machining=Math.sin(phase*53+Math.sin(x/size*2*Math.PI)*.6);
      const braid=Math.cos((x+y)/size*32*Math.PI)*Math.cos((x-y)/size*32*Math.PI);
      const hatch=Math.max(Math.cos((x*3+y)/size*28*Math.PI),Math.cos((x*3-y)/size*28*Math.PI))**6;
      const castGrain=11*Math.sin(x/size*6*Math.PI)*Math.cos(phase*7)+54*noise;
      const height=kind==='machined'?138+16*machining+12*noise:
        kind==='honed'?145-35*hatch+10*noise:
        kind==='woven'?134+24*braid+10*noise:148+castGrain;
      const index=(y*size+x)*4;
      pixels[index]=pixels[index+1]=pixels[index+2]=colorMap?217+(height-140)*1.02:height;
      pixels[index+3]=255;
    }
    const texture=new THREE.DataTexture(pixels,size,size);
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.generateMipmaps=true;
    texture.minFilter=THREE.LinearMipmapLinearFilter;
    texture.magFilter=THREE.LinearFilter;
    texture.anisotropy=4;
    texture.needsUpdate=true;
    return texture;
  }
  const finishes=Object.fromEntries(['cast','machined','woven','honed'].map(kind=>
    [kind,{bump:surface(kind),color:surface(kind,true)}]));
  const palette = Object.fromEntries(Object.entries(materials).map(([name,[color,metalness,roughness]])=>{
    const type=['machined','bronze','bearing'].includes(name)?'machined':
      name==='honed'?'honed':['rubber','gasket','seal'].includes(name)?'woven':'cast';
    const finish=finishes[type];
    const material=new THREE.MeshStandardMaterial({
      color,metalness,roughness,map:finish.color,bumpMap:finish.bump,
      envMapIntensity:type==='woven'?.30:.72,
      bumpScale:type==='cast'?.13:type==='machined'?.05:.11
    });
    material.color.convertSRGBToLinear();
    return [name,material];
  }));
  function group(id, origin, travel) {
    const node=new THREE.Group();
    node.position.set(...origin);
    root.add(node);
    objects.push({node,id,origin:v(...origin),travel:v(...travel)});
    return node;
  }
  function manual(object,row,instance){
    object.userData.manual={row,instance};
    return object;
  }
  function mesh(parent, geometry, material, x=0,y=0,z=0) {
    const finish=palette[material].clone();
    if(!geometry.getAttribute('uv'))finish.map=finish.bumpMap=null;
    const object=new THREE.Mesh(geometry,finish);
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
    const uv=geometry.getAttribute('uv');
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/70,uv.getY(i)/70);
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
  function annulus(parent,outer,inner,length,x,y,z,material,axis='x',start=0,arc=Math.PI*2){
    const profile=new THREE.Shape();
    profile.absarc(0,0,outer,start,start+arc,false);
    if(arc<Math.PI*2){
      profile.lineTo(Math.cos(start+arc)*inner,Math.sin(start+arc)*inner);
      profile.absarc(0,0,inner,start+arc,start,true);
      profile.closePath();
    }else hole(profile,0,0,inner);
    return extrude(parent,profile,length,material,x,y,z,{axis});
  }
  function coil(parent,radius,length,wire,turns,x,y,z,material='iron',axis='x'){
    const path=new THREE.CatmullRomCurve3(Array.from({length:turns*12+1},(_,i)=>{
      const u=i/(turns*12),a=u*turns*Math.PI*2,p=u*length;
      return axis==='z'?v(radius*Math.cos(a),radius*Math.sin(a),p):v(p,radius*Math.cos(a),radius*Math.sin(a));
    }));
    return mesh(parent,new THREE.TubeGeometry(path,turns*12,wire,6),material,x,y,z);
  }
  const boreRadius=87.9/2;
  const mains=[-106,-64,-8,48,100];
  // +Z is the belt end. Cylinders 1 and 3 share the right bank.
  const banks=[
    {side:-1,stations:[-83,30],numbers:[4,2]},
    {side:1,stations:[-45,68],numbers:[3,1]}
  ];
  const rig=new THREE.Group();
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
    const block=manual(group('bloco',[side*105,0,middle],[side*155,-65,0]),side>0?'bloco-2':'bloco-12');
    const deck=plate(243,132,18);
    for (const offset of [-56.5,56.5])hole(deck,offset,0,boreRadius);
    for (const offset of [-101,0,101])for(const y of [-48,48])hole(deck,offset,y,5);
    extrude(block,deck,103,'alloy',29*side,0,0,{bevel:3}).userData.cutHousing=true;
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

    // The four liner envelopes can be inspected apart from both block halves.
    for (const z of stations) {
      const sleeve=group('camisas',[side*142,0,z],[side*270,108,0]);
      annulus(sleeve,boreRadius+3.8,boreRadius,84,0,0,0,'sleeve');
      const wall=new THREE.CylinderGeometry(boreRadius-.03,boreRadius-.03,83.6,64,1,true);
      wall.rotateZ(-Math.PI/2);
      mesh(sleeve,wall,'honed').material.side=THREE.BackSide;
      annulus(sleeve,boreRadius+4.5,boreRadius,2.4,41*side,0,0,'machined');
    }

    const gasket=manual(group('juntas',[side*195,0,middle],[side*254,-65,0]),'cabecotes-10',side>0?'Direita':'Esquerda');
    const gasketFace=plate(240,127,14);
    for (const z of [-56.5,56.5])hole(gasketFace,z,0,boreRadius+1);
    for (const z of [-101,0,101])for(const y of [-48,48])hole(gasketFace,z,y,5);
    extrude(gasket,gasketFace,2,'gasket',0,0,0);
    for(const z of [-56.5,56.5])bore(gasket,boreRadius+1,.75,0,0,z,'machined');

    const head=manual(group('cabecotes',[side*234,0,middle],[side*276,10,0]),side>0?'cabecotes-9':'cabecotes-11');
    const valves=group('valvulas',[side*234,0,middle],[side*309,101,0]);
    const camPack=manual(group('comando',[side*261,11,middle],[side*346,92,-40]),side>0?'cabecotes-5':'cabecotes-13');
    const casting=extrude(head,plate(238,127,18),58,'alloy',-7*side,0,0,{bevel:4});
    casting.userData.cutHousing=true;
    for (const z of [-56.5,56.5]) {
      const number=numbers[z<0?0:1];
      const valveGroup=[];
      moving.set(number,{valves:valveGroup,side});
      cyl(head,40,2,-38*side,0,z,'iron').userData.cutHousing=true;
      for(const zz of [-17,17])for(const y of [-16,16]) {
        const instance='Cilindro '+number+' · '+(y>0?'admissão':'escape')+' '+(zz>0?2:1);
        const valve=manual(new THREE.Group(),y>0?'valvulas-2':'valvulas-1',instance);
        valve.position.y=y;valve.position.z=z+zz;
        valves.add(valve);
        cyl(valve,y<0?12:13,3,-40*side,0,0,'machined');
        cyl(valve,y<0?2.973:2.978,y<0?98.2:98,-side*8,0,0,'iron');
        const spring=manual(coil(valve,8.4,35,1.25,6,11*side,0,0,'iron'),'valvulas-4',instance);
        if(side<0)spring.rotation.z=Math.PI;
        manual(cyl(valve,10,3,46*side,0,0,'machined'),'valvulas-5',instance);
        const keepers=manual(new THREE.Group(),'valvulas-6',instance);
        valve.add(keepers);
        annulus(keepers,5,2.9,4,49*side,0,0,'bearing','x',.20,Math.PI-.40);
        annulus(keepers,5,2.9,4,49*side,0,0,'bearing','x',Math.PI+.20,Math.PI-.40);
        manual(annulus(valves,6,3.05,7,6*side,y,z+zz,y>0?'green':'seal'),y>0?'valvulas-3':'valvulas-7',instance);
        annulus(valves,10,4,1.5,10*side,y,z+zz,'machined');
        valveGroup.push({valve,spring,intake:y>0});
      }
      cyl(head,20,8,3*side,-61,z,'iron','y');
      cyl(head,19,9,3*side,61,z,'dark','y');
      // Plug well and the exposed ceramic body above each combustion chamber.
      annulus(head,11,7.5,17,3*side,52,z,'alloy').rotation.z=Math.PI/2;
      cyl(head,7.2,11,3*side,64,z,'machined','y',7.2,6);
      cyl(head,4.5,24,3*side,81,z,'ceramic','y',4.9);
      for(const y of [84,87,90])bore(head,4.85,.65,3*side,y,z,'ceramic','y');
      cyl(head,2.7,8,3*side,96,z,'machined','y');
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
      manual(cyl(valves,11,202,25*side,y,0,'machined','z'),'valvulas-11',(side>0?'Direita':'Esquerda')+' · '+(y>0?'admissão':'escape'));
      for(const z of [-94,0,94]){
        annulus(valves,14.5,11.15,12,25*side,y,z,'alloy','z');
        lug(valves,35*side,y,z,'x');
      }
      for(const z of [-56.5,56.5]){
        const cylinder='Cilindro '+numbers[z<0?0:1]+' · '+(y>0?'admissão':'escape');
        manual(coil(valves,12.2,20,1.15,6,25*side,y,z-10,'machined','z'),'valvulas-15',cylinder);
        for(const offset of [-17,17]){
          const instance=cylinder+' '+(offset>0?2:1);
          const arm=manual(new THREE.Group(),y>0?'valvulas-13':'valvulas-14',instance);
          arm.position.set(25*side,y,z+offset);
          valves.add(arm);
          annulus(arm,14.5,11.05,9,0,0,0,'iron','z');
          const lever=box(arm,28,9,11,12*side,-Math.sign(y)*6,0,'iron');
          lever.rotation.z=-Math.sign(y)*.35*side;
          const adjuster=manual(new THREE.Group(),'valvulas-12',instance);
          arm.add(adjuster);
          cyl(adjuster,5.8,12,25*side,-Math.sign(y)*11,0,'machined');
          cyl(adjuster,4,4,32*side,-Math.sign(y)*11,0,'bearing');
          const number=numbers[z<0?0:1];
          const actuator=moving.get(number).valves.find(item=>
            item.valve.position.z===z+offset&&Math.sign(item.valve.position.y)===Math.sign(y));
          actuator.arm=arm;
        }
      }
    }
    for(let j=0;j<3;j++)box(head,31,2,193,2*side,52-j*8,0,'machined');

    const cover=manual(group('tampas',[side*279,0,middle],[side*339,14,0]),side>0?'cabecotes-1':'cabecotes-22');
    extrude(cover,plate(215,108,21),25,'paint',0,1,0,{bevel:5});
    extrude(cover,plate(214,107,20),4,'machined',-12*side,1,0);
    if(side===-1){
      tube(cover,[[5,43,54],[-1,56,59],[-14,76,55],[-20,85,42]],9,'iron');
      cyl(cover,17,9,-20,87,42,'dark','y',17,18);
      for(const x of [-8,0,8])box(cover,3,2,24,x-20,92,42,'iron');
    }else{
      tube(cover,[[6,47,-70],[12,64,-74],[22,67,-74]],6,'iron');
    }
    extrude(cover,plate(199,86,13),5,'dark',14*side,1,0,{bevel:2});
    for(const y of [-28,-17,-6,5,16,27])box(cover,4,3,161,20*side,y,0,'paint');
    for(const z of [-90,-45,45,90])for(const y of [-42,42])lug(cover,13*side,y,z,'x','machined');

    for(const [i,station] of stations.entries()) {
      const number=numbers[i];
      const pose=cycle.pose(number,side,0);
      const cylinder='Cilindro '+number;
      const piston=manual(group('pistoes',[pose.smallEnd+side*7,0,station],[side*34,98,0]),'rotativo-8',cylinder);
      const skirt=new THREE.LatheGeometry([
        [0,20.5],[32,20.5],[36,-18],[36,-23],[39.7,-23],[43.94,-19],
        [43.94,2],[42.5,2.5],[42.5,5.5],[43.94,6],[43.93,8],[42.8,9],[42.8,11],
        [43.92,12],[43.92,15],[42.8,16],[42.8,18],[43.925,19],[43.925,25],[41,27],[0,27]
      ].map(([r,y])=>new THREE.Vector2(r,y)),64);
      skirt.rotateZ(-side*Math.PI/2);
      mesh(piston,skirt,'machined');
      cyl(piston,27,1.2,26.2*side,0,0,'alloy');
      for(const z of [-16,16])for(const y of [-15,15]){
        const pocket=cyl(piston,9,.6,26.6*side,y,z,'iron','x',8,18);
        pocket.scale.y=.65;
      }
      for(const z of [-30,30])annulus(piston,15,11.55,10,-7*side,0,z,'alloy','z');
      for(const y of [-14,14])box(piston,14,5,47,8*side,y,0,'alloy');
      const wristPin=manual(new THREE.Group(),'rotativo-9',cylinder);
      piston.add(wristPin);
      annulus(wristPin,11.5,6.75,67,-7*side,0,0,'machined','z');
      const circlips=[];
      for(const z of [-34,34]){
        const clip=manual(annulus(piston,11.5,9.3,1.2,-7*side,0,z,'iron','z',.35,Math.PI*1.79),'rotativo-10',cylinder+' · lado '+(z>0?'dianteiro':'traseiro'));
        circlips.push({clip,z});
      }
      const rings=group('aneis',[pose.smallEnd+side*10,0,station],[side*119,98,0]);
      for(const [x,t,call] of [[14,1.15,5],[7,1.45,6],[.3,.55,7],[1.7,.55,7]]){
        manual(annulus(rings,44.1,41.85,t,x*side,0,0,'iron','x',.12,Math.PI*1.93),'rotativo-'+call,cylinder);
      }
      manual(annulus(rings,43.7,41.5,1.2,side,0,0,'bearing','x',.15,Math.PI*1.90),'rotativo-7',cylinder+' · expansor');

      const rod=manual(group('bielas',[pose.pinX,0,station],[side*46,17,0]),'rotativo-12',cylinder);
      const rodCap=manual(new THREE.Group(),'rotativo-14',cylinder);
      rod.add(rodCap);
      Object.assign(moving.get(number),{piston,rings,rod,rodCap,wristPin,circlips});
      const capAngle=side>0?Math.PI/2:-Math.PI/2;
      annulus(rod,30,26.8,19,0,0,0,'iron','z',capAngle+Math.PI,Math.PI);
      annulus(rodCap,30,26.8,19,0,0,0,'iron','z',capAngle,Math.PI);
      annulus(rod,15,11.5,18,118*side,0,0,'iron','z');
      annulus(rod,12.8,11.5,18.4,118*side,0,0,'bronze','z');
      for(const y of [-24,24]){
        box(rodCap,14,11,16,-4*side,y,0,'iron');
        const bolt=manual(new THREE.Group(),'rotativo-11',cylinder+' · '+(y>0?'superior':'inferior'));
        rodCap.add(bolt);
        cyl(bolt,3.1,24,-7*side,y,0,'machined');
        lug(bolt,-20*side,y,0,'x','machined');
      }
      const beam = new THREE.Shape();
      const profile=[[22,-18],[48,-11],[94,-8],[108,-10],[108,10],[94,8],[48,11],[22,18]];
      profile.forEach(([x,y],i)=>i?beam.lineTo(x*side,y):beam.moveTo(x*side,y));
      beam.closePath();
      extrude(rod,beam,11,'iron',0,0,0,{axis:'z',bevel:2});
      box(rod,69,6,4,63*side,0,5,'iron');
    }
  }
  const crank=manual(group('virabrequim',[0,0,0],[0,0,0]),'rotativo-15');
  const stations=banks.flatMap(({side,stations,numbers})=>stations.map((z,i)=>({side,z,number:numbers[i]}))).sort((a,b)=>a.z-b.z);
  for(const [index,z] of mains.entries()) {
    cyl(crank,30,15,0,0,z,'machined','z');
    const shell=manual(group('bronzinas',[0,0,z],[0,88,0]),'rotativo-'+[17,18,19,18,17][index],'Mancal '+(mains.length-index));
    for(const angle of [.07,Math.PI+.07]){
      annulus(shell,32.25,30.1,15,0,0,0,'bearing','z',angle,Math.PI-.14);
      if(z===-8)for(const flank of [-8.2,8.2]){
        annulus(shell,35.5,30.1,1.7,0,0,flank,'bearing','z',angle,Math.PI-.14);
      }
    }
    for(const y of [-1,1])box(shell,4,1.6,5,-31,y*3,3,'bearing');
  }
  for (const {side,z,number} of stations) {
    const pin=cycle.pose(number,side,0).pinX;
    cyl(crank,26,21,pin,0,z,'machined','z');
    for (const sign of [-1,1]) {
      const web=cyl(crank,35,11,-Math.sign(pin)*7,0,z+sign*16,'iron','z');
      web.scale.x=1.48;
      cyl(crank,26,11,Math.sign(pin)*34,0,z+sign*16,'alloy','z');
    }
    const shell=manual(group('bronzinas',[pin,0,z],[side*32,-73,0]),'rotativo-13','Cilindro '+number);
    moving.get(number).shell=shell;
    for(const angle of [Math.PI/2+.08,Math.PI*1.5+.08]){
      annulus(shell,26.8,26.05,19,0,0,0,'bearing','z',angle,Math.PI-.16);
    }
  }
  cyl(crank,20,47,0,0,125,'machined','z');
  cyl(crank,22,34,0,0,-125,'machined','z');
  manual(cyl(crank,7.2,4,0,20,142,'iron','x'),'rotativo-16');
  const seals=group('juntas',[0,0,0],[0,48,0]);
  const frontSeal=manual(new THREE.Group(),'bloco-8'),rearSeal=manual(new THREE.Group(),'bloco-9');
  seals.add(frontSeal,rearSeal);
  annulus(frontSeal,28,20.2,7,0,0,127,'seal','z');
  annulus(frontSeal,26.3,24.5,8,0,0,127,'iron','z');
  annulus(rearSeal,42,22.2,8,0,0,-126,'seal','z');
  annulus(rearSeal,40,37,8.6,0,0,-126,'iron','z');
  const separator=manual(group('bloco',[0,11,-128],[0,55,-95]),'bloco-5');
  extrude(separator,plate(89,63,11),5,'dark',0,0,0,{axis:'z',bevel:1});
  for(const x of [-33,33])for(const y of [-20,20])lug(separator,x,y,-4,'z','machined');

  const timing=group('sincronismo',[0,0,140],[0,-6,126]);
  for(const [x,y,r,call] of [[0,0,31,1],[-261,11,43,11],[261,11,43,4],[-97,-34,23,5],[88,-31,23,7]]) {
    const pulley=manual(new THREE.Group(),'distribuicao-'+call);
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
  const beltPath=new THREE.CatmullRomCurve3(
    [[-295,26,0],[-261,56,0],[0,37,0],[261,56,0],[301,20,0],[264,-34,0],
      [105,-56,0],[0,-33,0],[-98,-58,0],[-261,-34,0]].map(point=>v(...point)),true);
  const positions=[],uvs=[],indices=[],steps=200;
  for(let i=0;i<=steps;i++){
    const u=i/steps,center=beltPath.getPointAt(u);
    positions.push(center.x,center.y,-8,center.x,center.y,8);
    uvs.push(u,0,u,1);
    if(i<steps)indices.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);
  }
  const beltGeometry=new THREE.BufferGeometry();
  beltGeometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  beltGeometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  beltGeometry.setIndex(indices);
  beltGeometry.computeVertexNormals();
  const belt=manual(mesh(timing,beltGeometry,'rubber'),'distribuicao-12');
  const toothStrip=document.createElement('canvas');
  toothStrip.width=32;toothStrip.height=8;
  const toothPaint=toothStrip.getContext('2d');
  toothPaint.fillStyle='#bbbbbb';toothPaint.fillRect(0,0,32,8);
  toothPaint.fillStyle='#696969';toothPaint.fillRect(0,0,8,8);
  const beltMap=new THREE.CanvasTexture(toothStrip);
  beltMap.wrapS=THREE.RepeatWrapping;beltMap.repeat.x=120;
  belt.material.map=beltMap;
  belt.material.side=THREE.DoubleSide;
  const timingCover=new THREE.Group();
  timing.add(timingCover);
  for(const x of [-261,261]){
    const panel=manual(new THREE.Group(),x>0?'distribuicao-13':'distribuicao-15');
    timingCover.add(panel);
    extrude(panel,plate(107,111,41),11,'dark',x,10,25,{axis:'z',bevel:3});
    bore(panel,39,2.5,x,10,31,'iron','z');
    for(const y of [-28,-17,-6])box(panel,59,2,1.8,x,y,32,'iron');
  }
  manual(extrude(timingCover,plate(437,70,26),9,'dark',0,-12,24,{axis:'z',bevel:3}),'distribuicao-14');
  for(const x of [-160,-130,116,160])box(timingCover,15,2,2,x,-27,30,'iron');

  const oil=group('oleo',[0,-93,0],[0,-66,0]);
  const baffle=manual(new THREE.Group(),'bloco-14'),pickup=manual(new THREE.Group(),'bloco-16');
  manual(oil,'bloco-18');
  oil.add(baffle,pickup);
  const baffleShape=plate(170,210,14);
  hole(baffleShape,4,38,34);
  for(const x of [-54,54])for(const y of [-54,0,54])hole(baffleShape,x,y,7);
  const deflector=extrude(baffle,baffleShape,2.8,'iron',0,0,0,{axis:'z',bevel:.45});
  deflector.rotateX(-Math.PI/2);
  for(const x of [-53,53])box(baffle,12,10,125,x,-4,12,'iron');
  const sump=new THREE.ExtrudeGeometry(plate(194,152,24),{depth:1,bevelEnabled:false});
  sump.rotateX(Math.PI/2);
  mesh(oil,sump,'dark',0,-53,0);
  const body=new THREE.BoxGeometry(167,50,206);
  const pos=body.attributes.position;
  for(let i=0;i<pos.count;i++)if(pos.getY(i)<0){pos.setX(i,pos.getX(i)*.83);pos.setZ(i,pos.getZ(i)*.88);}
  body.computeVertexNormals();
  mesh(oil,body,'dark',0,-26,0);
  for(const x of [-71,-52,-33,-14,5,24,43,62])box(oil,5,6,176,x,-55,0,'iron');
  tube(pickup,[[21,39,104],[13,24,44],[7,20,-22],[0,7,-39]],7,'iron');
  cyl(pickup,25,5,0,9,-39,'machined','y');
  for(const x of [-12,-6,0,6,12]){
    box(pickup,1,1.5,36,x,6,-39,'iron');
    box(pickup,36,1.5,1,0,6,-39+x,'iron');
  }
  box(pickup,5,4,38,16,17,-9,'machined');
  lug(pickup,16,19,-27,'y','machined');
  manual(annulus(pickup,11,6.8,2,21,39,104,'gasket'),'bloco-17');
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
  const pumpOil=manual(group('bombaoleo',[0,0,122],[0,-28,185]),'bloco-7');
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
  const oilRing=extrude(pumpOil,ring,9,'iron',0,0,9,{axis:'z'});
  const gear=gerotor(false,9,24.5,28.4);
  hole(gear,0,0,19);
  const oilRotor=extrude(pumpOil,gear,9,'machined',0,0,9,{axis:'z'});
  const pumpWater=manual(group('bombaagua',[-87,-40,107],[-40,-45,142]),'bloco-13');
  const pumpBack=plate(104,89,28);
  for(const [x,y] of [[-34,-28],[34,-28],[-34,28],[34,28]])hole(pumpBack,x,y,4);
  extrude(pumpWater,pumpBack,18,'alloy',0,0,0,{axis:'z',bevel:5});
  const waterRotor=new THREE.Group();
  pumpWater.add(waterRotor);
  cyl(waterRotor,38,5,0,0,-12,'machined','z');
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    const blade=box(waterRotor,24,5,7,23*Math.cos(a),23*Math.sin(a),-16,'machined');
    blade.rotation.z=a+.44;
  }
  cyl(waterRotor,30,14,0,0,17,'iron','z');
  bore(waterRotor,27,2,0,0,24,'machined','z');
  box(waterRotor,3,7,1,16,7,24,'bronze');
  tube(pumpWater,[[32,-22,0],[52,-30,-3],[56,-46,-9]],15,'alloy');
  lug(oil,58,-38,-103,'z');

  const drive=manual(group('transmissao',[0,0,-143],[0,0,-140]),'rotativo-3');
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
  manual(annulus(drive,15,8,10,0,0,-6,'machined','z'),'rotativo-4');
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
    turboRotors.push(wheelGroup);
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
  tube(charger,[[-33,28,-32],[-50,30,-32],[-78,30,-32]],31,'alloy');
  bore(charger,33,2,-78,30,-32,'machined');
  // T3 inlet, external wastegate, and separate four-bolt hot-side outlet.
  const inlet=plate(108,70,6);
  const throat=plate(57,39,6);
  inlet.holes.push(throat);
  for(const x of [-42.75,42.75])for(const y of [-22.25,22.25])hole(inlet,x,y,5.75);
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
    for(let i=0;i<4;i++){
      const angle=Math.PI/4+i*Math.PI/2;
      const brace=box(rad,135,8,6,x+92*Math.cos(angle),92*Math.sin(angle),-25,'dark');
      brace.rotation.z=angle;
    }
    const fan=new THREE.Group();
    fan.position.set(x,0,-33);
    rad.add(fan);fans.push(fan);
    cyl(fan,36,16,0,0,0,'dark','z');
    for(let i=0;i<4;i++){
      const shape=new THREE.Shape();
      shape.moveTo(25,-7);
      shape.quadraticCurveTo(94,-22,143,-57);
      shape.quadraticCurveTo(152,-45,146,-31);
      shape.quadraticCurveTo(97,18,28,13);
      shape.closePath();
      const blade=extrude(fan,shape,3.2,'rubber',0,0,0,{axis:'z',bevel:.45});
      blade.rotation.z=i*Math.PI/2;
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

  function moveAccessories(seconds){
    for(const rotor of turboRotors)rotor.rotation.z=seconds*12;
    for(const fan of fans)fan.rotation.z=seconds*3.2;
  }
  function moveEngine(value,spread=0,showPhase){
    const radians=cycle.radians(value);
    crank.rotation.z=radians;
    oilRotor.rotation.z=radians;
    oilRing.rotation.z=radians*.9;
    waterRotor.rotation.z=radians*.8;
    beltMap.offset.x=value/360*24/beltMap.repeat.x;
    for(const {node,ratio} of sprockets)node.rotation.z=radians*ratio;
    frontSeal.position.z=spread*54;
    timingCover.position.set(0,-132*spread,141*spread);
    rearSeal.position.z=spread*-54;
    baffle.position.y=spread*36;
    pickup.position.y=spread*21;
    for(const [number,{side,piston,rings,rod,rodCap,wristPin,circlips,shell,valves}] of moving){
      const motion=cycle.pose(number,side,value);
      piston.position.x=motion.smallEnd+side*(7+34*spread);
      rings.position.x=motion.smallEnd+side*(10+119*spread);
      wristPin.position.y=spread*64;
      wristPin.position.z=spread*25;
      for(const {clip,z} of circlips){
        clip.position.y=spread*64;
        clip.position.z=z+Math.sign(z)*spread*38+spread*25;
      }
      rod.position.x=motion.pinX+side*46*spread;
      rod.position.y=motion.pinY+17*spread;
      rod.rotation.z=motion.rodAngle;
      rodCap.position.x=-side*spread*38;
      shell.position.x=motion.pinX+side*32*spread;
      shell.position.y=motion.pinY-73*spread;
      for(const {valve,spring,arm,intake} of valves){
        const lift=intake?motion.intake:motion.exhaust;
        valve.position.x=-side*lift;
        spring.position.x=side*(11+lift);
        spring.scale.x=1-lift/35;
        arm.rotation.z=side*(intake?1:-1)*lift*.026;
      }
      if(showPhase)showPhase(number,motion,piston);
    }
  }
  return {root,objects,rig,computer,timingCover,moveEngine,moveAccessories,mesh,box,cyl,bore,extrude,hole,plate,tube};
};
