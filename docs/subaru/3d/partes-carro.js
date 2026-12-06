/* Selections correspond to the model built from the reference video. */
(() => {
  const front='Dianteira';
  const sides='Laterais e rodas';
  const cabin='Cabine';
  const rear='Teto e traseira';
  const region=(group,name,detail,target,offset,related=[])=>({group,name,detail,target,offset,related});
  const parts={
    cofre:region(front,'Cofre e motor','Capô, tomada de ar e conjunto EJ18 turbo. Selecione um componente para aproximar e ver sua ficha.',
      [0,715,1485],[-2440,2190,3020],['frente','farois']),
    frente:region(front,'Frente e para-choque','Grade, entrada de ar, faróis auxiliares e acabamento inferior do para-choque.',
      [0,462,2120],[-650,580,2530],['cofre','farois','neblina']),
    farois:region(front,'Faróis dianteiros','Conjuntos ópticos principais nas duas pontas da grade.',
      [0,641,2140],[-380,338,2200],['frente','neblina']),
    neblina:region(front,'Faróis de neblina','Faróis redondos e piscas no para-choque dianteiro.',
      [0,309,2160],[-420,495,2100],['frente','farois']),
    cabine:region(cabin,'Cabine direita','Abra a porta do motorista para ver os bancos, o painel, o volante e os pedais.',
      [-382,756,695],[-1788,534,-1165],['volante','painel','bancos','pedais','console']),
    volante:region(cabin,'Volante e coluna de direção','Volante e coluna montados do lado direito do carro.',
      [-382,871,751],[-1010,340,-730],['painel','pedais','cabine']),
    painel:region(cabin,'Painel de instrumentos','Mostradores no lado do motorista, saídas de ar e controles no centro.',
      [-180,830,840],[-1330,420,-925],['volante','console','cabine']),
    pedais:region(cabin,'Pedais do motorista','Pedais aos pés do motorista, no lado direito da cabine.',
      [-415,427,862],[-1130,420,-680],['volante','console','cabine']),
    console:region(cabin,'Console central','Alavanca, acabamento do túnel e freio de mão entre os bancos.',
      [0,505,388],[-1380,880,-765],['painel','bancos','cabine']),
    bancos:region(cabin,'Bancos','Bancos dianteiros, encostos de cabeça e banco traseiro.',
      [-145,635,-240],[-2210,665,-650],['console','cabine']),
    vidros:region(rear,'Vidros e para-brisa','Para-brisa, vigia traseiro, vidros laterais e suas molduras.',
      [0,1060,-155],[-3770,1290,2150],['teto','limpadores','cabine']),
    limpadores:region(rear,'Limpadores de vidro','Braços e palhetas junto ao para-brisa e ao vigia.',
      [0,892,833],[-1460,1160,1850],['vidros','cofre']),
    teto:region(rear,'Teto e barras','Teto da perua e barras longitudinais vistas no vídeo.',
      [0,1340,-750],[-2430,2350,1550],['vidros','aerofolio','traseira']),
    aerofolio:region(rear,'Aerofólio traseiro','Peça sobre o vidro da tampa traseira, atrás das barras de teto.',
      [0,1355,-1770],[-1220,900,-1550],['teto','traseira']),
    traseira:region(rear,'Traseira e tampa','Tampa traseira, para-choque, placa e saída do escape.',
      [0,635,-2090],[-1730,820,-2450],['lanternas','aerofolio']),
    lanternas:region(rear,'Lanternas traseiras','Conjuntos ópticos esquerdo e direito junto à tampa.',
      [0,715,-2120],[-375,344,-2170],['traseira'])
  };
  const suffix=(side,axle)=>side+(axle>0?'d':'t');
  for(const [side,x] of [['d',-1],['e',1]]){
    const hand=side==='d'?'direita':'esquerda';
    for(const [axle,z] of [[1,1260],[-1,-1260]]){
      const end=axle>0?'dianteira':'traseira',key=suffix(side,axle);
      parts['roda-'+key]=region(sides,'Roda '+end+' '+hand,'Pneu, aro branco de seis raios, cubo e conjunto de freio do modelo.',
        [x*760,320,z],[x*1800,650,axle*560],['porta-'+key]);
      parts['porta-'+key]=region(sides,'Porta '+end+' '+hand,
        key==='dd'?'Porta do motorista. Abre para mostrar a cabine direita.':'Folha da porta, maçaneta, vidro e friso lateral.',
        [x*774,650,axle>0?300:-718],[x*2410,555,450],['roda-'+key,key==='dd'?'cabine':'vidros']);
    }
    parts['retrovisor-'+side]=region(sides,'Retrovisor '+(side==='d'?'direito':'esquerdo'),'Carcaça, superfície refletiva e base junto à porta dianteira.',
      [x*875,962,845],[x*1270,500,590],['porta-'+suffix(side,1),'vidros']);
    parts['lateral-'+side]=region(sides,'Lateral '+hand,'Paralamas, soleira, frisos e recortes das portas.',
      [x*790,530,5],[x*3000,860,500],['porta-'+suffix(side,1),'porta-'+suffix(side,-1),'roda-'+suffix(side,1),'roda-'+suffix(side,-1)]);
  }
  window.SubaruCarParts=parts;
})();
