/* Coordenadas de referência do showroom em mm. A transformação para o carro
   com direção à direita é feita pela cena, após aplicar a convenção do desenho. */
window.HarumiWiring=(() => {
  const profiles={
    freedom:{name:'Freedom DF2000 · 105 Ah (C20)',short:'Freedom DF2000',ah:105,dimensions:[330,172,240],
      source:'https://www.freedomestacionaria.com.br/produtos',mass:'26 kg',caseModel:'batFreedom'},
    pioneiro:{name:'Pioneiro F90CD · 90 Ah (C20)',short:'Pioneiro F90CD',ah:90,dimensions:[306,173,225],
      source:'https://bateriaspioneiro.com.br/wp-content/uploads/2025/05/Baterias-Pioneiro-Simplificado.pdf#page=3',mass:'21,8 kg',caseModel:'batPioneiro'},
    bikelete:{name:'4× Bikelete · 60 Ah nominais',short:'Bikelete',ah:60,dimensions:[151,99,103],caseModel:'bat'}
  };
  const param=new URLSearchParams(location.search).get('bateria');
  const profileId=Object.hasOwn(profiles,param)?param:'freedom';
  const profile=profiles[profileId];
  const single=profileId!=='bikelete';
  const circuits={
    charge:{name:'Recarga e partida',color:'#f5a06e'},
    bank:{name:single?'Bateria auxiliar':'Banco de quatro baterias',color:'#ff7467'},
    loads:{name:'Ramais da Harumi',color:'#dfab63'},
    returns:{name:'Retornos e massa',color:'#a2b4c9'},
    control:{name:'Comando e proteções',color:'#cf9fe8'},
    thermal:{name:single?'Ventilação da bateria':'Ventilação das baterias',color:'#84dbc6'},
    data:{name:'USB, vídeo e sensores',color:'#73a9ef'},
    audio:{name:'Áudio',color:'#78d0a1'},
    air:{name:'Ventilação da central',color:'#84dbc6'}
  };
  const nodes={
    alternator:['Alternador','source',[-695,550,1570],'A posição no cofre é ilustrativa.'],
    starter:['Bateria de partida','battery',[-590,479,1790],'Continua dedicada ao Subaru.'],
    f01:['F01 · proteção da recarga','fuse',[-510,482,1705],'Próximo à bateria de partida.'],
    k01:['K01 · contator de recarga','relay',[-195,471,-1510],'Normalmente aberto. Entrada do carregador separada do Subaru com o motor parado.'],
    f02:['F02 · proteção de saída do Orion','fuse',[-89,457,-1790],'Proteção no lado do banco auxiliar.'],
    plus:['B+ · barramento auxiliar','bus',single?[-133,430,-1745]:[-231,430,-1745],single?'Recebe o positivo da bateria por F11 e liga recarga e cargas.':'Une os quatro positivos protegidos e alimenta a recarga e as cargas.'],
    minus:['B− · barramento auxiliar','bus',[-225,378,-1850],'Os quatro retornos individuais chegam aqui.'],
    shunt:['Shunt · lado bateria','shunt',[-146,377,-1884],'Todos os retornos da Harumi passam pelo shunt.'],
    returns:['Barramento de retornos','bus',[-36,383,-1817],'Recebe os negativos dos ramais e do Orion.'],
    mass:['Ponto de massa proposto','terminal',[-14,333,-1754],'Local e continuidade a verificar no Subaru.'],
    f20:['F20 · proteção geral das cargas','fuse',[-223,437,-1678],'Perto de B+.'],
    s20:['S20 · seccionamento manual','switch',[-174,434,-1534],'Isola as cargas para serviço.'],
    k20:['K20 · corte das cargas','relay',[-126,435,-1503],'Abre após desligamento ordenado ou proteção por subtensão.'],
    f30:['F30 · proteção térmica','fuse',[-182,465,-1867],'Ramal próprio do banco térmico.'],
    thermal:['Supervisor térmico','module',[-120,484,-1941],'Supervisiona temperatura, sensores e fluxo sem depender do Orange Pi.'],
    fan:['Exaustão do banco','fan',[-54,472,-1983],'Equipamento e vazão a selecionar. Mantém o ar do banco separado da cabine.'],
    airflow:['Sensor de fluxo','terminal',[-86,493,-2028],'Perda da ventilação requerida bloqueia a recarga.'],
    outside:['Saída de ar para o exterior','duct',[-39,515,-2110],'Saída alta. O ponto de passagem depende de vistoria no carro.'],
    intake:['Entrada baixa do banco','duct',[-222,320,-1940],'Ventilação passiva de base. Conferir percurso externo protegido.'],
    dry:['Relé de contato seco H–L','relay',[-51,453,-1566],'Habilita o Orion sem ponte permanente.'],
    engine:['Motor em funcionamento','terminal',[-602,585,1420],'Sinal real do Subaru a identificar. ACC sozinho não confirma motor ligado.'],
    rearReg:['Regulador do nó traseiro','module',[-168,473,-2040],'Tensão conforme o nó.'],
    frontReg:['Regulador do nó dianteiro','module',[-365,565,1790],'Tensão conforme o nó.'],
    screenReg:['Regulador da tela','module',[210,504,1100],'Entrada e saída conforme a etiqueta da tela escolhida.'],
    fanReg:['Ramal de 5 V das ventoinhas','module',[325,452,781],'Alimenta as duas ventoinhas da caixa da central.'],
    signalReg:['Alimentação das interfaces','module',[286,431,1056],'Proteção e regulação apropriadas para as interfaces.'],
    shutdown:['Supervisor de desligamento','module',[201,461,902],'Pede o desligamento do Orange Pi antes do corte.'],
    acc:['ACC do Subaru','terminal',[-613,572,1020],'Sinal de estado da chave.'],
    reverse:['Sinal de ré','terminal',[-592,566,987],'Apenas sinal protegido.'],
    light:['Iluminação do painel','terminal',[-566,560,963],'Apenas sinal protegido.'],
    pioneer:['Rádio Pioneer · AUX','module',[0,651,1095],'Mantém a alimentação original do Subaru. Entrada auxiliar quando disponível.']
  };

  const branches=[
    [21,'Central','conv','Conversor 12→5 V do Orange Pi.'],
    [22,'Tela','screenReg','Ramal e modelo da tela a confirmar.'],
    [23,'Hub USB','hubpwr','Fonte do hub ativo.'],
    [24,'DVR 360','dvr','Ramal do DVR e das câmeras do kit.'],
    [25,'Nó dianteiro','frontReg','Alimentação pelo ramal auxiliar; USB de dados separado.'],
    [26,'Nó traseiro','rearReg','Alimentação pelo ramal auxiliar; dados por ESP-NOW.'],
    [27,'Ventoinhas da central','fanReg','Duas ventoinhas de 5 V da caixa do Orange Pi.'],
    [28,'Amplificador','amp','Ramal opcional se o Pioneer não atender à montagem.'],
    [29,'Interfaces e controle','signalReg','Sinais automotivos, interface e desligamento do Orange Pi.']
  ];
  return {circuits,nodes,branches,profiles,profile,profileId,single};
})();
