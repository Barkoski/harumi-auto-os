/* Original specification values for the 1993 SOHC 1.8. The PDF anchors count from the cover. */
window.EJ18OEM = (() => {
  const pdf='https://project-car.net/wp-content/uploads/2020/03/1993-impreza-service-manuals.pdf';
  const epc='https://partsubaru.com/en/spare-part/subaru/impreza/1992-2002/engine-main/';
  const crank='piston-crankshaft/e-2213361-93my-98my';
  const head='cylinder-head/93my-98my';
  const timing='camshaft-timing-belt/camshaft-sprocket-93my-98my';
  const manual=(page,label='Manual Subaru')=>[label,pdf+'#page='+page];
  const catalog=(path)=>['Catálogo de peças Subaru',epc+path];
  const spec=(rows,sources,geometry='Reconstrução a partir da documentação Subaru')=>({rows,sources,geometry});
  return {
    bloco:spec([
      ['Diâmetro nominal × curso','87,9 × 75,0 mm'],['Cilindrada e taxa originais','1.820 cm³ · 9,5:1'],
      ['Cilindro STD, classe A','Ø87,905–87,915 mm'],['Classe B','Ø87,895–87,905 mm'],['Classe C','Ø87,885–87,895 mm'],
      ['Exemplos de short block por mercado','10103AA490 ou 10103AA500 · confirmar catálogo por chassi']
    ],[manual(17,'Cotas, p. 17'),manual(24,'Explodido, p. 24'),catalog('short-block-engine')]),
    camisas:spec([['Diâmetro de trabalho nominal','Ø87,9 mm'],['Dimensões externas e comprimento','Medir a fundição. Camisa isolada serve para entender a parede do cilindro.']],
      [manual(17,'Cotas, p. 17'),manual(24,'Explodido, p. 24'),manual(78,'Metrologia, p. 78')]),
    pistoes:spec([
      ['Saia STD A / B / C','Ø87,885–87,895 / 87,875–87,885 / 87,865–87,875 mm'],
      ['Pino / furo','Ø22,994–23,000 / 23,000–23,006 mm'],
      ['Folga pistão–cilindro original','0,010–0,030 mm'],
      ['Pistão STD classe A direita / esquerda','12013AA890 / 12018AA890'],
      ['Pistão STD classe B direita / esquerda','12013AA900 / 12018AA900'],
      ['Pino de referência','12024AA011 · aplicação a confirmar']
    ],[manual(17,'Cotas, p. 17'),manual(25,'Explodido, p. 25'),catalog(crank)]),
    aneis:spec([['Abertura 1º / 2º anel','0,20–0,35 mm'],['Abertura anel de óleo','0,20–0,70 mm'],
      ['Folga na canaleta, 1º / 2º','0,040–0,080 / 0,030–0,070 mm'],['Jogo STD por mercado','12033AA090 ou 12033AA330 · confirmar chassi']],
      [manual(17,'Cotas, p. 17'),manual(25,'Explodido, p. 25'),catalog(crank)]),
    bielas:spec([['Moente original','Ø51,984–52,000 mm'],['Folga lateral','0,070–0,330 mm'],['Folga pino–bucha','0–0,022 mm'],
      ['Peça de catálogo (varia pela data)','12100AA031 / 12100AA080'],['Comprimento entre centros','Medir a biela removida antes da encomenda']],
      [manual(18,'Cotas, p. 18'),manual(25,'Explodido, p. 25'),catalog(crank)]),
    virabrequim:spec([['Curso','75,0 mm'],['Moentes','Ø51,984–52,000 mm'],['Munhões principais','Ø59,992–60,008 mm'],
      ['Folga axial original','0,030–0,115 mm · mancal central #3'],['Referência de catálogo','12200AA041 / 12200AA042 · confirmar data']],
      [manual(19,'Cotas, p. 19'),manual(25,'Explodido, p. 25'),catalog(crank)]),
    bronzinas:spec([['Folga de óleo, biela / mancal','0,015–0,045 / 0,010–0,030 mm'],
      ['Espessura STD biela','1,492–1,501 mm'],['Casquilhos de mancal STD #1/5 e #2/3/4','1,998–2,011 e 2,000–2,013 mm'],
      ['Bronzina de biela, referência STD','12108AA810 / 12108AA210 · confirmar chassi e colo']],
      [manual(18,'Biela, p. 18'),manual(19,'Mancais, p. 19'),manual(20,'Espessuras, p. 20'),catalog(crank)]),
    juntas:spec([['Junta original, referência de catálogo','11044AA120 · duas, confirmar revisão e passagens'],
      ['Abertura de reposição em catálogo','Ø89 mm (Elring 182.790). Acabamento e espessura final dependem da junta selecionada.']],
      [manual(22,'Explodido, p. 22'),catalog(head),['Catálogo Elring','https://www.elring.us/CELUM/10008/10019/FINAL_Katalog_PKW_Vol-3_WEB.pdf#page=532']]),
    cabecotes:spec([['Altura original Subaru','98,3 mm'],['Empenamento / limite de rebaixo OEM','0,05 / 0,10 mm'],
      ['Configuração','SOHC por bancada · 4 válvulas por cilindro'],['Exemplos de fundição catalogada','11039AA860 / 11039AA950 · dependem de mercado e revisão']],
      [manual(16,'Cotas, p. 16'),manual(22,'Explodido, p. 22'),catalog(head)]),
    comando:spec([['Altura do lobo','32,364–32,464 mm'],['Folga de óleo','0,055–0,090 mm'],
      ['Diâmetros dos apoios','31,935–31,950 / 37,435–37,450 / 37,935–37,950 mm · ordem inversa no outro lado'],
      ['Códigos direita / esquerda','13020AA390 / 13022AA360 · confirmar revisão']],
      [manual(16,'Cotas, p. 16'),manual(52,'Medição do lobo, p. 52'),catalog(timing)]),
    valvulas:spec([['Comprimento admissão / escape','101,0 / 101,2 mm'],['Hastes admissão / escape','Ø5,950–5,965 / Ø5,945–5,960 mm'],
      ['Guia, diâmetro interno','Ø6,000–6,012 mm'],['Mola, comprimento livre','46,16 mm'],['Eixo dos balancins','Ø21,987–22,000 mm']],
      [manual(16,'Válvulas, p. 16'),manual(17,'Molas, p. 17'),manual(23,'Explodido, p. 23'),manual(47,'Balancins, p. 47')]),
    tampas:spec([['Configuração','Tampas direita e esquerda com contornos próprios. A esquerda tem bocal e tampa de óleo.'],['Envelope externo','Medir a fundição e o respiro do carro']], [manual(22,'Explodido, p. 22'),catalog(head)]),
    sincronismo:spec([['Arquitetura','1 correia, 2 engrenagens SOHC, engrenagem central, guias, tensor e 3 capas externas'],
      ['Polias de exemplo','13017AA003/004 e 13019AA004/030 · confirmar revisão']],
      [manual(21,'Explodido, p. 21'),catalog(timing)]),
    oleo:spec([['Filtro de óleo original','Ø80 × 70 mm · rosca M20 × 1,5'],['Pressão mínima OEM a 80 °C','98 kPa a 600 rpm / 294 kPa a 5.000 rpm'],
      ['Cárter e pescador','Envelope e posição do dreno do turbo dependem da peça do carro']],
      [manual(103,'Cotas, p. 103'),manual(104,'Explodido, p. 104')]),
    bombaoleo:spec([['Rotor externo','Ø78 × 9 mm'],['Rotor interno / externo','9 / 10 dentes'],['Pressão de abertura do alívio','490 kPa'],
      ['Folga ponta / lateral','0,04–0,14 / 0,02–0,07 mm'],['Folga rotor–carcaça','0,10–0,175 mm']],
      [manual(103,'Cotas, p. 103'),manual(104,'Explodido, p. 104'),manual(106,'Rotores, p. 106')]),
    bombaagua:spec([['Impulsor','Ø76 mm · 8 pás'],['Polia','Ø60 mm'],['Termostática','Ø35 mm · início 76–80 °C · totalmente aberta a 91 °C']],
      [manual(118,'Cotas, p. 118'),manual(119,'Explodido, p. 119')]),
    arrefecimento:spec([['Núcleo do radiador, sem caixas','670 × 361 × 16 mm'],['Ventoinha','Ø320 mm · 4 pás na referência'],['Tampa, pressão OEM','88 ± 10 kPa']],
      [manual(118,'Cotas, p. 118'),manual(120,'Explodido, p. 120')]),
    admissao:spec([['Componentes originais','Borboleta, válvula de lenta, TPS, MAF e ressonador'],['Diâmetros e altura de instalação','Medir para fechar flauta e tubulação']],
      [manual(134,'Desenho, p. 134'),manual(136,'Dutos, p. 136')]),
    transmissao:spec([['Disco AWD 5MT de referência (1993)','Ø215 × Ø150 × 3,5 mm'],['Estriado de referência','Ø25,2 mm · 24 dentes'],
      ['Conjunto instalado','TY752VY3BA · 5 marchas · AWD permanente'],
      ['Diferencial traseiro correspondente','3,900:1 de fábrica · confirmar no carro'],
      ['Conferir no carro','Relações, volante e acionamento']],
      [manual(185,'Embreagem AWD, p. 185'),manual(238,'5MT AWD, p. 238')]),
    coleta:spec([['Flange e tubos','Fabricar após escolher a turbina e medir o cofre']],
      [['Estudo de turbo','relatorio.html#turbo']], 'Projeto de instalação, envelope em aberto'),
    turbo:spec([
      ['Código','Master Power R4449-2 · família MP 300C'],
      ['Rotor compressor','Ø44,05 × 63,0 mm · 6+6 pás'],
      ['Rotor turbina','Ø49,5 × 61,5 mm · 10 pás'],
      ['Carcaças .42/.48','A/R 0,42 no compressor · 0,48 monofluxo na turbina · 6,7 cm²'],
      ['Flanges, refrigeração e controle','T3 · saída 4 × M8 · alimentação e dreno de óleo · portas de água M16 × 1,5 · wastegate externa']
    ],[['Catálogo Master Power · desenho e mapa, p. 34','https://www.masterpower.com.br/storage/2024/05/27/870aa3d37c882cfc79015fb6130cd04a60e04bac.pdf#page=34'],
      ['R4449-2 · ficha do anúncio','https://www.fullturbos.com.br/turbina-r4449-master-power-apl-42-48.html'],['Conjunto cotado','compras.html#cotados']],
      'Reconstrução da R4449-2 pela ficha Master Power'),
    ar:spec([['Intercooler Street cotado','710 × 190 × 63,5 mm · bocais 2½″'],['Dimensões dos dutos','Medir com o intercooler e a turbina definidos']],
      [['Intercooler de referência','https://www.turborace.com.br/intercooler.html']], 'Configuração de projeto, medir no cofre'),
    injetores:spec([['FT Injector 120 lb/h','74 mm de altura × 18 mm de largura'],['O-rings','Ø14,5 mm nos dois extremos'],['Conector / vazão de catálogo','EV1 · 1.260 mL/min a ΔP de 3 bar']],
      [['FuelTech · ficha e CAD','https://www.fueltech.com.br/products/ft-injector-120-lb-h']], 'Reconstrução nas cotas FuelTech'),
    bomba:spec([['Bomba cotada','TI Automotive F90000274'],['Vazão','Consultar curva por pressão e tensão do veículo']],
      [['Curva TI Automotive','https://aftermarket.tiautomotive.com/wp-content/uploads/2024/06/F90000274-Flow-Curve.pdf']], 'Geometria de referência até confirmar a unidade'),
    ecu:spec([['ECU candidata','FuelTech FT470'],['Envelope do STL oficial (L × P × A)','143,83 × 149,27 × 45,31 mm, incluindo abas e conectores']],
      [['FuelTech · ficha','https://www.fueltech.com.br/products/ft470'],['FuelTech · CAD público','https://cdn.shopify.com/s/files/1/0013/0698/4500/files/FT470_CAD_Public_261006.zip']],
      'STL da FuelTech quando carregado. Sensores permanecem como referências.')
  };
})();
