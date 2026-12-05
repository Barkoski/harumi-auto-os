/* Geometria de visualização em milímetros. x = comprimento, y = altura, z = profundidade. */
window.HarumiParts = (() => {
  const T = window.THREE;
  const palette = {};
  const material = (name, color, metalness = 0, roughness = .52, extra = {}) => {
    palette[name] = new T.MeshStandardMaterial({
      color: new T.Color(color).convertSRGBToLinear(), metalness, roughness, ...extra
    });
  };
  material('polymer', 0x383f43);
  material('black', 0x202629, 0, .72);
  material('void', 0x101418, 0, .86);
  material('aluminum', 0xb9c1c3, .62, .36);
  material('steel', 0x777f85, .65, .43);
  material('white', 0xdbdcd6);
  material('brown', 0x79503e);
  material('beige', 0xd8c1a9);
  material('yellow', 0xf2c329);
  material('optic', 0x283136, .12, .22);
  material('sand', 0xc9ae87);
  material('red', 0xa44742);
  material('blue', 0x326695);
  material('green', 0x26604c);
  material('purple', 0x754780);
  material('gold', 0xc69d4c, .55, .35);
  material('glass', 0x456d82, .22, .18);
  material('shell', 0x8a989b, .12, .59);
  material('case', 0x9caeb4, .1, .6, {transparent:true, opacity:.48, depthWrite:false});

  const add = (g, geometry, type, x, y, z) => {
    const m = new T.Mesh(geometry, palette[type]);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  const box = (g, w, h, d, x, y, z, type) =>
    add(g, new T.BoxGeometry(w, h, d), type, x + w / 2, y + h / 2, z + d / 2);
  function roundPath(path, x, y, w, h, r) {
    path.moveTo(x+r,y);
    path.lineTo(x+w-r,y); path.quadraticCurveTo(x+w,y,x+w,y+r);
    path.lineTo(x+w,y+h-r); path.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
    path.lineTo(x+r,y+h); path.quadraticCurveTo(x,y+h,x,y+h-r);
    path.lineTo(x,y+r); path.quadraticCurveTo(x,y,x+r,y);
    return path;
  }
  function panel(g, w, h, d, x, y, z, radius, type, holes = []) {
    const shape = roundPath(new T.Shape(), 0, 0, w, d, radius);
    holes.forEach(([u, v, r]) => {
      const path = new T.Path();
      path.absarc(u, v, r, 0, Math.PI * 2, true);
      shape.holes.push(path);
    });
    const mesh = add(g, new T.ExtrudeGeometry(shape, {depth:h, bevelEnabled:false, curveSegments:8}), type, x, y+h, z);
    mesh.rotation.x = Math.PI / 2;
    return mesh;
  }
  function bezel(g,w,h,d,x,y,z,type) {
    const shape = roundPath(new T.Shape(),0,0,w,h,Math.min(3,h/4));
    shape.holes.push(roundPath(new T.Path(),2,2,w-4,h-4,1));
    return add(g,new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false,curveSegments:4}),type,x,y,z);
  }
  function cylinder(g, r, h, x, y, z, type, axis = 'y', open = false, baseRadius = r) {
    const m = add(g,new T.CylinderGeometry(r,baseRadius,h,24,1,open),type,x,y,z);
    if (axis==='z') m.rotation.x=Math.PI/2;
    if (axis==='x') m.rotation.z=Math.PI/2;
    return m;
  }
  function ring(g, r, tube, x, y, z, type, axis='y') {
    const m=add(g,new T.TorusGeometry(r,tube,8,32),type,x,y,z);
    if(axis==='y') m.rotation.x=-Math.PI/2;
    if(axis==='x') m.rotation.y=Math.PI/2;
    return m;
  }
  function profile(g, points, x, y, z, type, axis='y') {
    const m=add(g,new T.LatheGeometry(points.map(([r,k])=>new T.Vector2(r,k)),36),type,x,y,z);
    if(axis==='z') m.rotation.x=Math.PI/2;
    return m;
  }
  function cable(g, points, r=.9, type='black') {
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    return add(g,new T.TubeGeometry(curve,16,r,7,false),type,0,0,0);
  }
  function screw(g,x,y,z,r=1.4,type='steel') {
    cylinder(g,r,.65,x,y+.32,z,type);
    box(g,r*1.2,.13,.38,x-r*.6,y+.66,z-.19,'void');
  }
  const corners=(w,d,m)=>[[m,m],[w-m,m],[m,d-m],[w-m,d-m]];
  function usb(g,x,y,z,w=12,h=5,d=10,tongue='blue') {
    box(g,w,h,d,x,y,z,'aluminum');
    box(g,w-1.4,h-1.3,.16,x+.7,y+.65,z+d,'void');
    box(g,w-2.7,.75,.21,x+1.35,y+1,z+d+.12,tongue);
  }
  function jack(g,x,y,z,outer,tip) {
    cylinder(g,outer,3.6,x,y,z,'aluminum','z');
    cylinder(g,outer*.78,.7,x,y,z+1.85,tip,'z');
    cylinder(g,outer*.32,.32,x,y,z+2.24,'void','z');
  }
  function enclosure(g,w,d,h,body='polymer',lid=body) {
    const r=Math.min(w,d)*.075;
    panel(g,w,h*.72,d,0,0,0,r,body);
    panel(g,w-.6,h*.23,d-.6,.3,h*.76,.3,r,lid);
  }
  function board(g,w,d,color,thick=1.4) {
    panel(g,w,thick,d,0,0,0,1.2,color,corners(w,d,2.5).map(([x,z])=>[x,z,1]));
  }
  function ic(g,w,d,x,z,y=1.4,h=2) {
    box(g,w,h,d,x,y,z,'black');
    for(let i=0;i<4;i++) {
      const u=x+1+(w-2)*i/4;
      box(g,.62,.4,1.1,u,y+.2,z-1,'aluminum');
      box(g,.62,.4,1.1,u,y+.2,z+d-.1,'aluminum');
    }
  }
  function header(g,x,z,n,y=1.4,step=2.54) {
    box(g,n*step,1.6,2.4,x,y,z,'black');
    for(let i=0;i<n;i++) box(g,.55,4,.55,x+(i+.5)*step-.27,y,z+.9,'gold');
  }
  function terminal(g,x,z,n,y=1.4,step=6) {
    box(g,n*step,6,6,x,y,z,'green');
    for(let i=0;i<n;i++){
      const u=x+(i+.5)*step;
      screw(g,u,y+6,z+3.3,1);
      box(g,2.2,2.2,.2,u-1.1,y+1.4,z+5.95,'void');
    }
  }
  function fins(g,n,width,depth,base,h,type='aluminum',x=0,z=0) {
    const pitch=width/n;
    for(let i=0;i<n;i++) box(g,Math.min(2.2,pitch*.4),h,depth,x+pitch*(i+.35),base,z,type);
  }
  function sensorBoard(g,w,d,color,chipSize,n) {
    board(g,w,d,color,.9);
    ic(g,chipSize,chipSize,w*.57-chipSize/2,d*.54-chipSize/2,.9,1.05);
    for(let i=0;i<n;i++) cylinder(g,.64,.2,2.9+i*2.3,1,d-2.6,'gold');
    for(let i=0;i<4;i++) box(g,.8,.43,.48,w*.25,1,d*.25+i*1.6,'white');
  }
  function camera(g,w,d,h) {
    panel(g,w*.88,h*.8,d*.77,w*.06,h*.11,0,Math.min(w,d)*.1,'polymer');
    const r=Math.min(w,h)*.29,z=d*.77;
    profile(g,[[0,-d*.23],[r,-d*.23],[r*.93,-d*.19],[r*.78,0],[0,0]],w/2,h*.53,z,'black','z');
    ring(g,r*.76,.58,w/2,h*.53,d*.97,'steel','z');
    cylinder(g,r*.60,.76,w/2,h*.53,d-.43,'glass','z');
    box(g,w*.79,h*.09,d*.5,w*.105,0,d*.1,'steel');
    corners(w,d*.38,w*.12).forEach(([x,zz])=>screw(g,x,h*.91,zz+d*.12,1));
  }
  function projectBox(g,w,d,h,thick,type) {
    const base=thick, side=(x,z,length)=>{
      box(g,length,h-base,thick,x,base,z,type);
    };
    panel(g,w,base,d,0,0,0,1.8,'shell');
    side(0,0,w); side(0,d-thick,w);
    for(const x of [0,w-thick]) box(g,thick,h-base,d-2*thick,x,base,thick,type);
    corners(w,d,7).forEach(([x,z])=>{
      cylinder(g,3.9,h-base-3,x,(h+base-3)/2,z,'shell');
      cylinder(g,1.4,.15,x,h-2.9,z,'void');
    });
  }

  function faceText(g,lines,w,h,x,y,z,fg,bg){
    const canvas=document.createElement('canvas');
    canvas.width=512;canvas.height=128;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=bg;ctx.fillRect(0,0,512,128);
    ctx.textAlign='center';ctx.fillStyle=fg;
    lines.forEach((line,i)=>{
      ctx.font=i?'600 29px sans-serif':'bold 54px sans-serif';
      ctx.fillText(line,256,i?105:62,476);
    });
    const texture=new T.CanvasTexture(canvas);
    texture.encoding=T.sRGBEncoding;
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:texture,roughness:.64}));
    mesh.position.set(x,y,z);
    g.add(mesh);
  }
  function serviceBattery(g,w,d,h){
    // F90CD. Contorno de catálogo, com zonas do rótulo e tampa modeladas.
    panel(g,w-4,h-28,d-4,2,0,2,5,'black');
    panel(g,w,10,d,0,0,0,6,'yellow');
    panel(g,w-6,13,d-5,3,10,2.5,5,'yellow');
    panel(g,w,13,d,0,h-29,0,6,'yellow');
    panel(g,w-11,8,d-12,5.5,h-17,6,6,'yellow');
    panel(g,w*.64,1.2,d*.22,w*.18,h-8.8,d*.40,3,'polymer');
    box(g,w-8,18,1,4,15,d-1,'yellow');
    faceText(g,['PIONEIRO','F90CD · 12 V · 90 Ah'],w*.68,h*.27,w/2,h*.48,d-.68,'#ffd62f','#232426');
    for(const [x,color] of [[25,'black'],[w-25,'red']]){
      panel(g,27,2,32,x-13.5,h-9,8,2,color);
      cylinder(g,8,7,x,h-3.5,24,'aluminum','y',false,10);
    }
    for(const x of [4,w-9])box(g,5,7,18,x,h-28,d*.62,'black');
  }
  const models = {
    tela(g,w,d,h){
      panel(g,w,h,d*.24,0,0,d*.36,1.8,'black');
      bezel(g,w,h,d*.15,0,0,d*.36,'polymer');
      box(g,w-26,h-29,.8,13,14.5,d*.36-.8,'glass');
      panel(g,137,70,d*.40,(w-137)/2,17,d*.60,2,'polymer');
      box(g,36,8,10,w*.42,31,d*.55,'aluminum');
      for(let i=0;i<7;i++) box(g,1.5,14,8,w*.57+i*4,h*.55,d*.57,'steel');
    },
    opi(g,w,d){
      board(g,w,d,'green',1.6);
      for(const [x,z] of corners(w,d,4)) cylinder(g,2.2,4,x,2,z,'gold');
      ic(g,16,16,39,25,1.6,2.1);
      ic(g,10,12,61,24,1.6,1.5); ic(g,10,12,61,39,1.6,1.5);
      box(g,39,2.5,20,38,4.1,22,'steel');
      fins(g,9,39,20,6.6,5,'aluminum',38,22);
      usb(g,3,1.6,d-13,14,14,12.7,'void');
      usb(g,20,1.6,d-10,13,7,9.7);
      usb(g,36,1.6,d-12,13,13,11.7,'black');
      usb(g,3,1.6,5,14,5.5,8,'black');
      usb(g,19,1.6,5,9,3.4,6,'white');
      header(g,53,5,16,1.6);
      for(let i=0;i<7;i++){
        box(g,1.6,.42,.72,65+i*2.8,1.6,42,'white');
        box(g,1.4,.41,.61,9+i*3.2,1.6,20,'steel');
        box(g,.76,.38,1.7,36,1.6,24+i*2.25,'white');
      }
      for(const [x,z] of [[10,25],[16,32],[24,30],[74,47],[83,30],[88,22]]){
        ic(g,4.3,3.2,x,z,1.6,1);
      }
      for(let i=0;i<9;i++) box(g,.32,.1,9,58+i*1.14,1.61,50,'gold');
      for(let i=0;i<5;i++) box(g,5.5,.12,.26,27,1.61,24+i*1.2,'white');
      panel(g,37,1.1,15,55,0,41,1,'black');
    },
    case(g,w,d,h){
      panel(g,w,2,d,0,0,0,2,'steel');
      for(const x of [0,w-2]) panel(g,2,h-5,d,x,2,0,.7,'aluminum');
      panel(g,w,2,d,0,h-6,0,2,'aluminum',[[w/2,d/2,12]]);
      for(let i=0;i<12;i++){
        const x=(i+.35)*w/12;
        const mid = Math.abs(x+1-w/2) < 14;
        box(g,2.2,3,mid?d/2-14:d,x,h-4,0,'steel');
        if(mid) box(g,2.2,3,d/2-14,x,h-4,d/2+14,'steel');
      }
      cylinder(g,10,1.7,w/2,h-6,d/2,'black');
      corners(w,d,4).forEach(([x,z])=>screw(g,x,h-4,z));
    },
    conv(g,w,d,h){
      enclosure(g,w,d,9,'steel','aluminum');
      fins(g,8,w,d-5,8,h-8,'aluminum',0,2.5);
      for(let i=0;i<4;i++) {
        const x=13+i*13,z=i<2?0:d;
        cylinder(g,2.2,1.7,x,4,z,'black','z');
        cable(g,[[x,4,z],[x,4,z+(i<2?-7:7)],[x+4,2,z+(i<2?-17:17)]],1,i%2?'black':'red');
      }
    },
    ina:(g,w,d)=>sensorBoard(g,w,d,'purple',5.2,6),
    mpu:(g,w,d)=>sensorBoard(g,w,d,'blue',4.3,5),
    fan80(g,w,d,h){
      const r=36.5, centers=corners(w,d,4.25), screws=centers.map(([x,z])=>[x,z,2.2]);
      for(const y of [0,h-3])panel(g,w,3,d,0,y,0,4,'beige',[[w/2,d/2,r],...screws]);
      profile(g,[[r,2.9],[r+2,2.9],[r+2,h-2.9],[r,h-2.9],[r,2.9]],w/2,0,d/2,'beige');
      for(const [x,z] of centers){
        profile(g,[[2.2,0],[2.2,h],[4.05,h],[4.05,0],[2.2,0]],x,0,z,'beige');
      }
      for(const [x,z] of corners(w,d,0))for(const y of [0,h-2]){
        const ax=x===0?0:w-9,az=z===0?0:d-9;
        panel(g,9,2,9,ax,y,az,1.6,'brown',[[x===0?4.25:4.75,z===0?4.25:4.75,2.2]]);
      }
      const blade=new T.Shape();
      blade.moveTo(10,-2);blade.quadraticCurveTo(22,-13,35,-6);
      blade.quadraticCurveTo(38,-2,34,4);blade.quadraticCurveTo(19,2,11,8);blade.closePath();
      const geometry=new T.ExtrudeGeometry(blade,{depth:1.6,bevelEnabled:true,bevelSize:.5,bevelThickness:.4,bevelSegments:1,curveSegments:8});
      for(let i=0;i<7;i++){
        const m=add(g,geometry,'brown',w/2,h*.56,d/2);
        m.rotation.set(Math.PI/2,0,i*Math.PI*2/7);
      }
      for(let i=0;i<4;i++){
        const angle=Math.PI/8+i*Math.PI/2;
        const strut=box(g,34,2.4,3,w/2-17,2,d/2-1.5,'beige');
        strut.position.x+=Math.cos(angle)*21;
        strut.position.z+=Math.sin(angle)*21;
        strut.rotation.y=-angle;
      }
      cylinder(g,12,10,w/2,13,d/2,'brown');
      cylinder(g,8,.8,w/2,18.4,d/2,'beige');
    },
    hub(g,w,d,h){
      enclosure(g,w,d,h*.68,'black','polymer');
      for(let i=0;i<7;i++){
        const x=7+i*19;
        const port=new T.Group();
        usb(port,0,0,0,13,6.6,11.7);
        port.rotation.x=-Math.PI/2;
        port.position.set(x,h-11.9,d*.69);
        g.add(port);
        panel(g,9,2,5,x+2,h*.70,15,1,'black');
        cylinder(g,.85,.45,x+6.5,h*.7+2,22,'blue');
      }
      jack(g,7,7,.15,3.7,'black');
    },
    hubpwr(g,w,d,h){
      enclosure(g,w,d,h);
      terminal(g,7,1,2,2.3);
      terminal(g,w-19,d-7,2,2.3);
      box(g,w*.47,.45,d*.39,w*.27,h-.28,d*.28,'white');
    },
    modem(g,w,d,h){
      enclosure(g,w-12,d,h,'white');
      box(g,10,4,d*.51,w-10,h*.30,d*.245,'aluminum');
      box(g,1.1,2.8,d*.28,w-1,h*.36,d*.36,'void');
      panel(g,18,.45,11,11,h-.2,8,2,'steel');
      cylinder(g,1,.3,32,h,d*.28,'green');
    },
    bt(g,w,d,h){
      panel(g,w,h,d*.48,0,0,0,1.5,'black');
      box(g,12,4.5,d*.54,(w-12)/2,.82,d*.45,'aluminum');
      box(g,10.2,3.25,.2,(w-10.2)/2,1.4,d-.2,'void');
      for(let i=0;i<4;i++)box(g,1.2,.2,3.4,3+i*2.8,2,d-4,'gold');
      box(g,w-2,.15,2,1,h-.12,3,'steel');
    },
    ftdi(g,w,d){
      board(g,w,d,'red');
      usb(g,2,1.4,d-7,9,3.7,6.8,'white');
      ic(g,8,8,13,4);
      header(g,20,2,6,1.4,2.24);
    },
    cap(g,w,d,h){
      enclosure(g,w-10,d,h,'black');
      box(g,11,4.6,12,w-11,3.5,d/2-6,'aluminum');
      jack(g,10,h*.43,d-1,4.3,'gold'); jack(g,22,h*.43,d-1,4.3,'white');
    },
    pc817(g,w,d){
      board(g,w,d,'blue');
      for(let i=0;i<4;i++) ic(g,4.2,5.6,4+i*8.8,8);
      terminal(g,3,d-7,4,1.4,8.6);
      header(g,5,3,6);
    },
    rele(g,w,d){
      board(g,w,d,'blue');
      panel(g,19,15,15,5,1.4,4,1,'blue');
      terminal(g,w-16,d-7,2,1.4,6);
      cylinder(g,3.3,5,31,4,8,'steel');
      header(g,27,3,4);
    },
    gps(g,w,d,h){
      enclosure(g,w,d,h,'black');
      panel(g,33,.45,20,8,h-.25,9,4,'polymer');
      cable(g,[[w/2,4,0],[w/2,4,-11],[w/2+9,1.3,-20]],1.2);
    },
    mic(g,w,d,h){
      cylinder(g,4.3,11,d*.5,h*.5,7,'black','z');
      profile(g,[[0,0],[4.6,0],[4.6,3.7],[2.7,5.5],[0,5.5]],d*.5,h*.5,12,'black','z');
      for(let i=0;i<3;i++) ring(g,4.45-i*.45,.19,d*.5,h*.5,14+i*.85,'steel','z');
      box(g,w*.85,1.2,3.5,1,0,3,'steel');
    },
    dash:camera,
    iso(g,w,d,h){
      enclosure(g,w,d,h,'black');
      panel(g,w*.58,.4,d*.42,w*.21,h-.22,d*.29,1,'polymer');
      for(const x of [10,w-10]) jack(g,x,h*.49,d-1,3.6,x===10?'red':'white');
    },
    amp(g,w,d,h){
      enclosure(g,w,d,h-9);
      fins(g,13,w,d-22,h-8,8,'steel',0,11);
      for(let i=0;i<4;i++) jack(g,14+i*11,14,d-1,3.8,i%2?'red':'white');
      terminal(g,w-56,d-8,7,9,7);
      corners(w,d,5).forEach(([x,z])=>screw(g,x,h-8,z,1.7));
    },
    falante(g,w,d,h){
      const r=w/2-2, x=w/2,y=h/2,z=d-4;
      profile(g,[[0,-d+4],[r*.43,-d+4],[r*.43,-d+21],[r*.63,-d+26],[r*.88,-7],[r,-5],[r,0],[r*.87,0]],x,y,z,'steel','z');
      profile(g,[[0,-12],[r*.24,-12],[r*.39,-9],[r*.79,0],[r*.88,1]],x,y,z,'black','z');
      ring(g,r*.84,3.3,x,y,z+1,'polymer','z');
      profile(g,[[0,0],[r*.15,-.4],[r*.27,-4],[r*.30,-7]],x,y,z-4,'polymer','z');
      for(let i=0;i<4;i++){
        const angle=Math.PI*(.25+i*.5);
        cylinder(g,2.2,1,x+r*.94*Math.cos(angle),y+r*.94*Math.sin(angle),z+.2,'void','z');
      }
    },
    ssm(g,w,d,h){
      panel(g,w,h,d,0,0,0,2,'white');
      bezel(g,w-2,h-1,1,1,.5,d-.1,'white');
      box(g,w-5,h-4,.2,2.5,2,d+.15,'void');
      for(let i=0;i<6;i++) box(g,1.4,.7,.5,4+i*3.6,h*.43,d+.25,'gold');
    },
    tpms(g,w,d,h){
      cylinder(g,8.8,h*.50,w/2,h*.46,d/2,'black');
      for(let i=0;i<6;i++) ring(g,8.45,.37,w/2,5.7+i*1.4,d/2,'polymer');
      cylinder(g,3.3,h*.24,w/2,h*.83,d/2,'aluminum');
      cylinder(g,4.4,3,w/2,1.5,d/2,'steel');
    },
    batPioneiro:serviceBattery,
    bat(g,w,d,h){
      panel(g,w,h-7,d,0,0,0,3,'black');
      panel(g,w,6,d,0,h-7,0,3,'polymer');
      for(const [x,t] of [[13,'red'],[w-13,'black']]){
        panel(g,16,1,18,x-8,h-1,5,1,t);
        box(g,6,6,1.8,x-3,h-1,13,'aluminum');
      }
      box(g,w*.68,h*.5,.4,w*.16,h*.2,d,'white');
      box(g,w*.68,5,.6,w*.16,h*.61,d,'gold');
      for(let i=0;i<3;i++) box(g,w*.27,1.3,.6,w*.22,h*.33+i*5,d,'steel');
    },
    charger(g,w,d,h){
      // Orion XS, face traseira com furos do desenho ORI121217040.
      const plate=roundPath(new T.Shape(),0,0,w,h,6);
      for(const x of [6.9,w-6.9])for(const y of [(h-113)/2,(h+113)/2]){
        const hole=new T.Path();
        hole.absarc(x,y,2.15,0,2*Math.PI,true);
        plate.holes.push(hole);
      }
      add(g,new T.ExtrudeGeometry(plate,{depth:5,bevelEnabled:false,curveSegments:12}),'blue',0,0,0);
      bezel(g,w-16,h-25,7,8,18,5,'blue');
      panel(g,w-18,h-39,d-13,9,26,5,4,'blue');
      for(let x=15;x<w-14;x+=5)box(g,2,h-40,5,x,24,5,'blue');
      panel(g,w-23,103,4,11.5,27,d-4,2.7,'blue');
      faceText(g,['ORION XS','12/12-50 A · DC-DC'],w-37,25,w/2,84,d+.05,'#ecf3fc','#326695');
      box(g,w-37,1.3,.3,18,65,d-.08,'white');
      panel(g,w-17,22,12,8.5,1,d-18,2,'black');
      for(const x of [w/2-23,w/2,w/2+23])jack(g,x,10.65,d-5,4.6,'aluminum');
      box(g,15,8,3,w/2-50,8,d-9,'green');
      for(const x of [w/2-45,w/2-38])jack(g,x,12.65,d-5,1.4,'aluminum');
      usb(g,w-21,9,d-10,8,4,3,'white');
      for(let i=0;i<3;i++)box(g,2,1.5,.3,w-29+i*4.3,h-22,d-.3,'green');
    },
    canTransceiver(g,w,d,h){
      board(g,w,d,'green',2);
      ic(g,12,7,w*.44,d*.37,2,1.6);
      terminal(g,w-11,d-7,2,2,5);
      terminal(g,3,4,2,4,5);
      box(g,8,2,4,w*.57,2,4,'gold');
    },
    canAdapter(g,w,d,h){
      enclosure(g,w,d,h,'black','polymer');
      panel(g,w-8,1,d-8,4,h-1,4,2,'blue');
      usb(g,0,h*.38,d*.45,10,4,6);
      terminal(g,w-15,d-7,3,3,4);
      for(let i=0;i<2;i++)box(g,2,1,2,w-17+i*5,h,5,'green');
    },
    canTee(g,w,d,h){
      enclosure(g,w,d,h,'black','polymer');
      for(const x of [3,w/2-4,w-10])box(g,8,4,7,x,3,d-5,'gold');
    },
    cutoff(g,w,d){
      board(g,w,d,'blue');
      box(g,30,6,16,8,1.4,7,'black');
      for(let i=0;i<3;i++){
        const x=13+i*8;
        box(g,4.5,.19,1.2,x,7.4,11,'red');
        box(g,1.1,.2,5.2,x,7.4,12,'red');
      }
      panel(g,16,14,19,45,1.4,7,1,'blue');
      terminal(g,w-22,d-7,3);
      box(g,10,7,5,w/2-20,9,d-5,'black');
      for(const x of [w/2-17,w/2-13])box(g,1.3,2,1,x-.65,11.5,d-1,'gold');
    },
    auxbus(g,w,d,h){
      panel(g,w,5,d,0,0,0,4,'black');
      panel(g,w-10,10,d-8,5,4,4,3,'polymer');
      box(g,w-20,3,8,10,13,8,'gold');
      for(let i=0;i<9;i++){
        const x=w/2+(i-4)*24;
        box(g,19,3,22,x-9.5,13,d/2-1,'black');
        screw(g,x,16,d-6,2.3);
      }
      screw(g,w/2-69,19,d/2+1,3);
      corners(w,d,5).forEach(([x,z])=>screw(g,x,5,z,1.7));
    },
    dvr(g,w,d,h){
      enclosure(g,w,d,h,'black','polymer');
      for(let i=0;i<5;i++) jack(g,12+i*15,8,d-1,4,i===4?'white':'gold');
      for(let i=0;i<9;i++) box(g,1.25,.3,17,w*.56+i*4,h-.14,19,'void');
      corners(w,d,5).forEach(([x,z])=>screw(g,x,h-.18,z,1.22));
    },
    cam:camera,
    us(g,w,d,h){
      const x=w-13,z=d*.6,r=10.9;
      profile(g,[[0,-17],[r*.74,-17],[r*.78,-6],[r,-3],[r,0],[0,0]],x,h/2,z,'black','z');
      cylinder(g,7.3,.4,x,h/2,z+.2,'steel','z');
      ring(g,8.5,.55,x,h/2,z+.14,'polymer','z');
      board(g,41,d,'blue');
      ic(g,11,10,17,10);
      header(g,6,4,4);
      cable(g,[[37,3,13],[49,4,13],[64,4,17],[x,6,z-14]],1);
    },
    radar(g,w,d){
      panel(g,w,1.2,d,0,0,0,1,'blue',corners(w,d,2).map(([x,z])=>[x,z,1.1]));
      for(const z of [5.7,11.7,23.3,29.3]){
        box(g,47,.13,.42,17,1.2,z-.21,'gold');
        [17,24,31,38,45,52,59,64].forEach((x,i)=>{
          const pad=2.5+(4-Math.abs(4-i))*.35;
          box(g,pad,.15,pad,x-pad/2,1.21,z-pad/2,'gold');
        });
      }
      ic(g,5,5,5,7,1.2,1.5);
      ic(g,5,4,7,25,1.2,1.2);
      for(let i=0;i<6;i++){
        const z=d/2+(i-2.5)*2.54;
        cylinder(g,.8,.15,w-1.8,1.25,z,'gold');
        cylinder(g,.38,.16,w-1.8,1.34,z,'void');
      }
      for(let i=0;i<6;i++)box(g,1.17,.42,.65,13,1.2,5+i*4.5,'steel');
    },
    lidar(g,w,d,h){
      const frame=roundPath(new T.Shape(),0,0,w,h,2);
      frame.holes.push(roundPath(new T.Path(),1,1,w-2,h-2,1.4));
      add(g,new T.ExtrudeGeometry(frame,{depth:2,bevelEnabled:false,curveSegments:12}),'black',0,0,d-2);
      panel(g,w,h,d-2,0,0,0,2,'black');
      for(const x of [1.15,w/2+.2]){
        const lens=roundPath(new T.Shape(),0,0,w/2-1.35,h-2.2,1.4);
        add(g,new T.ExtrudeGeometry(lens,{depth:.72,bevelEnabled:false,curveSegments:10}),'optic',x,1.1,d-.83);
      }
      box(g,.55,h-2,.4,w/2-.275,1,d-.75,'polymer');
      for(const [x,y] of [[3.5,h/2+5.75],[w-3.5,h/2-5.75]]){
        ring(g,1.05,.19,x,y,.16,'steel','z');
        cylinder(g,.76,.3,x,y,.16,'void','z');
      }
      box(g,5,2,5,w/2-2.5,0,3,'polymer');
    },
    noTraseiro(g,w,d,h){
      models.no(g,w,d,h);
      box(g,18,7,4,85,25.5,d-4,'polymer');
      for(let i=0;i<6;i++)box(g,.9,1.5,.9,88+i*2.3,28.3,d-.9,'gold');
    },
    no(g,w,d,h){
      projectBox(g,w,d,h,2.5,'shell');
      const board=new T.Group();
      models.esp(board,62.74,25.4,10);
      board.position.set(20,5,19);
      g.add(board);
      for(const x of [21,41,61,81])jack(g,x,16,d-1,4.8,'black');
    },
    esp(g,w,d){
      board(g,w,d,'black',1.6);
      panel(g,20,2.2,18,w-20,1.6,3.7,1,'aluminum');
      box(g,5,1.05,17,w-5,3.2,4.2,'black');
      for(const z of [1.27,d-1.27])header(g,6.65,z-.9,22,1.6);
      for(const z of [2.7,d-10.2]){
        box(g,7.2,3.1,7,0,1.6,z,'aluminum');
        box(g,.22,1.9,5.6,.02,2.2,z+.7,'void');
      }
      for(const z of [5.7,d-9.1]){
        box(g,4.6,1.4,3.4,12,1.6,z,'polymer');
        cylinder(g,1,.55,14.3,3.2,z+1.7,'steel');
      }
      ic(g,5,5,18,10,1.6,1.2);
      ic(g,4,6,32,9,1.6,1.4);
      for(let i=0;i<7;i++)box(g,1,.45,.8,20+i*2,1.6,6,'steel');
      box(g,1.7,.8,1.7,31,1.6,16,'white');
    },
    cxcentral(g,w,d,h){
      projectBox(g,w,d,h,2.5,'case');
      for(const x of [0,w-1]){
        panel(g,13,3,35,x?x-2:-11,0,d*.43,3,'shell',[[6.5,17.5,2.1]]);
      }
      for(const x of [20,43,70,101]) ring(g,4.7,1.4,x,h*.52,0,'black','z');
    },
    bocal(g,w,d,h){
      const r=w*.48;
      panel(g,w,3,d,0,0,0,2.1,'shell',[[w/2,d/2,r-2.5],...corners(w,d,4.5).map(([x,z])=>[x,z,2.1])]);
      profile(g,[[r-2.5,2],[r-2.5,5],[23,33],[23,h],[25,h],[25,h-3],[27,h-3],[27,h-6],[25,h-6],[25,33],[r,5],[r,2],[r-2.5,2]].reverse(),
        w/2,0,d/2,'shell');
    },
    suporte(g,w,d,h){
      panel(g,w,5,d,0,0,0,5,'shell',corners(w,d,12).map(([x,z])=>[x,z,3.4]));
      for(const x of [63,110]){
        const ear=roundPath(new T.Shape(),-15,0,30,h-5,2);
        const bore=new T.Path();
        bore.absarc(0,h-14,3.2,0,Math.PI*2,true);
        ear.holes.push(bore);
        const bracket=add(g,new T.ExtrudeGeometry(ear,{depth:6,bevelEnabled:false,curveSegments:14}),'shell',x,5,d/2);
        bracket.rotation.y=Math.PI/2;
        const shape=new T.Shape();
        shape.moveTo(0,0);shape.lineTo(21,0);shape.lineTo(0,h-6);shape.closePath();
        const m=add(g,new T.ExtrudeGeometry(shape,{depth:6,bevelEnabled:false}),'shell',x,5,d/2+21);
        if(x<90) m.rotation.y=Math.PI;
      }
      cylinder(g,3,60,w/2,h-9,d/2,'aluminum','x');
    },
    mao(g,w,d,h){
      const segment=(a,b,r1,r2)=>{
        const start=new T.Vector3(...a), end=new T.Vector3(...b), axis=end.clone().sub(start);
        const center=start.clone().lerp(end,.5);
        const m=cylinder(g,r2,axis.length(),center.x,center.y,center.z,'sand','y',false,r1);
        m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
        add(g,new T.SphereGeometry(r2,14,10),'sand',...b);
      };
      const palm=add(g,new T.SphereGeometry(1,24,16),'sand',42,h/2,56);
      palm.scale.set(40,h/2,55);
      [66,75,71,54].forEach((length,i)=>{
        const x=14+19*i,y=10, z=99-i*1.5;
        segment([x,y,z],[x-2+i*1.6,y,z+length*.47],8.5,7.6);
        segment([x-2+i*1.6,y,z+length*.47],[x-3+i*2.2,y-1,z+length*.91],7.6,6.1);
      });
      segment([70,10,52],[88,10,73],11,9);
      segment([88,10,73],[97,9,91],9,7.2);
    }
  };

  const templates=new Map();
  function make(id, dimensions) {
    const key = [id,...dimensions].join(':');
    if (!templates.has(key)) {
      const group = new T.Group();
      models[id](group,...dimensions);
      templates.set(key,group);
    }
    return templates.get(key).clone();
  }
  return {make};
})();
