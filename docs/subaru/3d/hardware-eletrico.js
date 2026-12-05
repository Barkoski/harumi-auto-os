/* Modelos de referência em milímetros. Cada terminal indica a saída do chicote. */
window.HarumiHardware=(() => {
  const sizes={fuse:[62,25,33],blade:[20,12,19],relay:[58,53,52],switch:[62,52,62],
    bus:[148,22,38],shunt:[87,31,44],terminal:[22,13,21],source:[151,84,134],
    battery:[154,142,111],supervisao:[80,24,44],module:[75,30,56],fan:[83,40,74],duct:[62,38,41],probe:[22,8,15]};
  function make(key,kind,{B,CY,THREE}){
    const group=new THREE.Group();
    const [w,h,d]=sizes[kind];
    const pins={};
    const box=(width,height,depth,x,y,z,color)=>B(group,width,height,depth,x,y,z,color);
    const cyl=(radius,height,axis,x,y,z,color)=>CY(group,radius,height,axis,x,y,z,color,{},20);
    const polymer=0x293638, dark=0x192324, silver=0xc5c9be, copper=0xc79560, pcb=0x345b52;
    const red=0xb75347, ivory=0xdad4b2;
    function stud(name,x,z,y,cap=silver){
      cyl(6,2,'y',x,y,z,copper);
      cyl(4.25,4,'y',x,y+2,z,cap);
      cyl(2.1,2.5,'y',x,y+4,z,silver);
      pins[name]=[x,y+5.25,z];
    }
    function sockets(names,y,z,span){
      box(span+6,12,11,-(span+6)/2,y-6,z-11,polymer);
      names.forEach((name,i)=>{
        const x=span*((i+.5)/names.length-.5);
        cyl(2.3,1.5,'z',x,y,z,silver);
        cyl(1.15,1.7,'z',x,y,z+.15,dark);
        pins[name]=[x,y,z+1];
      });
    }
    function flanges(){
      for(const x of [-w/2+5,w/2-5]){
        box(11,3,d-9,x-5.5,-h/2,-d/2+4.5,polymer);
        for(const z of [-d/2+10,d/2-10]){
          cyl(2.7,.8,'y',x,-h/2+3,z,silver);
        }
      }
    }
    switch(kind){
      case 'bus': {
        flanges();
        box(w-15,7,d-6,-w/2+7.5,-h/2,-d/2+3,dark);
        box(w-24,3,19,-w/2+12,-3,-9.5,copper);
        const names=key==='plus'?['B01','RECARGA','CARGAS','TÉRMICO']:
            ['SYS−','ORION','MASSA','TÉRMICO',...HarumiWiring.branches.map(([n])=>'F'+n)];
        const lanes=key==='returns'?2:1;
        const columns=Math.ceil(names.length/lanes);
        names.forEach((name,i)=>stud(name,110*((i%columns)/(columns-1)-.5),lanes===1?0:i<columns?-8:8,1));
        for(const z of [-d/2+2,d/2-5])box(w-18,12,3,-w/2+9,-3,z,key==='plus'?red:0x52626c);
        break;
      }
      case 'fuse':
        flanges();
        box(w-12,9,d-4,-w/2+6,-h/2,-d/2+2,polymer);
        box(35,7,15,-17.5,-2,-7.5,copper);
        box(23,9,19,-11.5,-1,-9.5,ivory);
        box(14,1,6,-7,8,-3,red);
        stud('ENTRADA',-21,0,-1);stud('SAÍDA',21,0,-1);
        break;
      case 'blade':
        box(w,6,d,-w/2,-6,-d/2,polymer);
        box(w-4,8,d-4,-w/2+2,0,-d/2+2,0xb98a55);
        for(const x of [-4,4])box(2,1.5,8,x-1,8,-4,silver);
        pins.ENTRADA=[-4,9,0];pins.SAÍDA=[4,9,0];
        break;
      case 'shunt':
        flanges();
        box(w-12,8,d-5,-w/2+6,-h/2,-d/2+2.5,polymer);
        box(60,8,17,-30,-5,-8.5,copper);
        box(27,3,23,-13.5,3,-11.5,pcb);
        box(15,6,6,-7.5,1,14,ivory);
        for(const x of [-4.5,-1.5,1.5,4.5])box(1.25,2,2,x-.625,3,18,silver);
        pins.MONITOR=[0,4,20];
        stud('BAT−',-29,0,3);
        stud('SYS−',29,0,3);
        break;
      case 'relay':
        flanges();
        if(key==='dry'){
          box(40,34,38,-20,-h/2,-19,polymer);
          sockets(['BOBINA','RETORNO','COM','NA'],0,25,43);
        }else{
          cyl(22,31,'y',0,-5,0,polymer);
          cyl(21,5,'y',0,13,0,0x45545b);
          stud('ENTRADA',-15,0,17);stud('SAÍDA',15,0,17);
          sockets(['COMANDO','RETORNO'],-6,29,34);
        }
        break;
      case 'switch':
        flanges();
        box(w-8,30,d-8,4-w/2,-h/2,4-d/2,polymer);
        cyl(20,8,'y',0,8,-4,red);
        box(25,10,8,-12.5,12,-8,red);
        stud('ENTRADA',-17,19,5);stud('SAÍDA',17,19,5);
        break;
      case 'supervisao': {
        flanges();
        box(70,8,42,-35,-h/2,-21,dark);
        box(65,2,35,-32.5,-4,-17.5,pcb);
        box(12,2,9,-22,-2,-7,dark);
        box(10,2,9,4,-2,-7,dark);
        for(const [name,x,count,color] of [
          ['J1 · TELEMETRIA',-24,4,ivory],['J2 · AVISO',-3,2,polymer],['J3 · NÓ TRASEIRO',22,6,ivory]
        ]){
          const width=count*2.3+5;
          box(width,7,9,x-width/2,-4,13,color);
          for(let i=0;i<count;i++)box(1.1,1.5,2,x+(i-(count-1)/2)*2.3-.55,-1.25,20,silver);
          pins[name]=[x,-.5,22];
        }
        break;
      }
      case 'module':
        flanges();
        box(w-10,22,d-8,5-w/2,-h/2,4-d/2,polymer);
        for(let x=-23;x<=23;x+=5)box(2,2,d-20,x,7,10-d/2,0x52646a);
        sockets(key==='thermal'?['12 V','GND','SONDAS','EXAUSTOR','INTERTRAVA']:['IN+','GND','OUT+'],0,d/2,w-16);
        break;
      case 'duct':
        for(const x of [-w/2,w/2-3])box(3,h,d,x,-h/2,-d/2,polymer);
        for(const y of [-h/2,h/2-3])box(w,3,d,-w/2,y,-d/2,polymer);
        for(let i=-2;i<=2;i++)box(w-7,2,5,3.5-w/2,6*i,d/2-5,silver);
        break;
      case 'fan':
        for(const x of [-w/2,w/2-5])box(5,h,d,x,-h/2,-d/2,polymer);
        for(const z of [-d/2,d/2-5])box(w,h,5,-w/2,-h/2,z,polymer);
        cyl(14,26,'y',0,0,0,0x52646a);
        for(let i=0;i<7;i++){
          const a=i*Math.PI*2/7;
          const blade=box(21,3,10,0,4,-5,silver);
          blade.rotation.y=-a;
          blade.position.set(22*Math.cos(a),5,22*Math.sin(a));
        }
        sockets(['+','−'],-5,d/2+2,21);
        break;
      case 'source':
        cyl(37,100,'x',4,0,0,silver);
        cyl(21,20,'x',-57,0,0,polymer);
        for(let i=0;i<3;i++)cyl(24,2,'x',-65+5*i,0,0,silver);
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4;
          cyl(4,93,'x',4,32*Math.sin(a),32*Math.cos(a),dark);
        }
        stud('B+',32,0,36);
        pins.CARCAÇA=[45,-28,0];
        break;
      case 'battery':
        return {group:HarumiParts.make('bat',[w,d,h]).translateX(-w/2).translateY(-h/2).translateZ(-d/2),
          pins:{'+':[13-w/2,h/2+3,14-d/2],'−':[w/2-13,h/2+3,14-d/2]}};
      case 'probe':
        cyl(3.8,w-4,'x',0,0,0,silver);
        box(4,4,6,w/2-2,-2,-3,dark);
        pins.SONDA=[w/2+2,0,0];
        break;
      default:
        box(w,8,d,-w/2,-4,-d/2,polymer);
        stud('PONTO',0,0,4);
    }
    return {group,pins};
  }
  return {sizes,make};
})();
