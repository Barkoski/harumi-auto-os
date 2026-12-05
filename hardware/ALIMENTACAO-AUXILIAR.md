# Harumi Auto OS · fiação da alimentação auxiliar

Subaru Impreza SW com volante à direita · banco Bikelete 12 V / 60 Ah · revisão de 5 de dezembro de 2026

**Projeto elétrico para conferência em bancada e no Subaru.** O esquema define a topologia, os ramais e as proteções. Antes de montar, confirmar a ficha de carga da Bikelete, a capacidade disponível do alternador, o sinal de motor ligado e a rota do chicote.

## Carregador DC-DC

**Escolha proposta:** Victron Orion XS **12/12-50A**, não isolado. Aceita configuração para chumbo-ácido e permite limitar entrada e saída, cada uma entre **1 e 50 A**. Os 50 A são o máximo do aparelho. A corrente de trabalho do banco fica pendente até a Bikelete confirmar o limite por unidade, o fabricante confirmar o paralelo e o instalador medir a folga do alternador em marcha lenta com as cargas do Subaru ligadas. Medir a corrente em cada bateria durante o primeiro ensaio independe de configurar um limite total. [Especificações oficiais](https://www.victronenergy.nl/media/pg/Orion_XS_12-12-50A_DC-DC_battery_charger/en/technical-data.html)

- [Anúncio de compra no Mercado Livre](https://www.mercadolivre.com.br/carregador-victron-orion-xs-1212-50a-non-isolated-dc-dc/p/MLB66544835)
- Pedir à Bikelete, para o modelo do lote, tensão de absorção, tensão de flutuação, corrente máxima por unidade, faixa de temperatura de carga, compensação térmica, autorização de quatro em paralelo e modo de instalação/ventilação. A descrição pública confirma chumbo-ácido, 12 V, 15 Ah e ciclo profundo. [Ficha comercial Bikelete](https://www.bikelete.com/produto/bateria-12v-15ah-ciclo-profundo-bikelete-bicicleta-eletrica)

## Esquema do positivo

```text
COFRE DO MOTOR                              PORTA-MALAS · PAINEL ELÉTRICO SEPARADO

Alternador → bateria original (+) → F01 → K01 → Orion IN+
                                                    Orion OUT+ → F02 ─┐
                                                                     │
B01 12 V / 15 Ah (+) → F11 ─┐                                       │
B02 12 V / 15 Ah (+) → F12 ─┼────────── barramento B+ ─────────────────┘
B03 12 V / 15 Ah (+) → F13 ─┤                  │
B04 12 V / 15 Ah (+) → F14 ─┘                  ├─ F20 → S20 → K20 → quadro de distribuição
                                               │
                                               └─ F30 → supervisão térmica e ventilação
```

- **F01** protege o alimentador perto do positivo da bateria original. **F02** protege o cabo do lado que pode receber corrente do banco auxiliar, junto de B+. **F11–F14** ficam próximos dos quatro positivos individuais. Cubra bornes e barramentos. Use links curtos protegidos mecanicamente entre baterias e barramento. Se um trecho puder receber corrente perigosa pelas duas pontas, revise a proteção nas duas fontes.
- **K01** é o contator normalmente aberto no alimentador de recarga. Deve suportar manobra em corrente contínua com margem para a aplicação. Mantém a entrada do Orion fisicamente desconectada do Subaru quando estacionado, inclusive diante do recurso de recarga reversa do equipamento. **S20** é o seccionamento manual das cargas e **K20** é o corte dos ramais por descarga excessiva. **F20** fica junto de B+. Para manutenção, isole a entrada do carregador e as quatro fontes do banco além de cortar as cargas.
- **F30** alimenta a supervisão térmica e a ventilação em ramal próprio, com proteção de subtensão independente. A ventilação passiva continua disponível sem energia.

## Banco auxiliar e retorno

As quatro unidades ficam **em paralelo**, somando **12 V, 60 Ah e 720 Wh nominais**. Cada positivo tem um caminho próprio até B+. Cada negativo tem um caminho próprio até B−. Use cabos equivalentes por bateria, com mesma seção, comprimentos semelhantes, terminais e porta-fusíveis equivalentes. Antes de conectar em paralelo, confira individualmente polaridade, tensão em repouso e estado de carga conforme a fabricante. A montagem usa unidades iguais, preferencialmente novas e do mesmo lote. [Orientação técnica sobre barramentos e bancos em paralelo](https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/battery-bank-wiring.html)

```text
B01− ─┐
B02− ─┼─ B− → lado bateria do shunt → lado sistema → barramento de retornos
B03− ─┤                                                  ├─ GND do Orion
B04− ─┘                                                  ├─ retorno de todos os ramais
                                                          └─ ponto de massa do Subaru
```

O Orion escolhido tem negativo comum. Use um retorno de baixa impedância, com ligação controlada ao chassi ou retorno dedicado em conformidade com o manual. O shunt mede a carga líquida do banco. As cargas e o carregador ficam no lado sistema do shunt. Verifique caminhos involuntários pelos cabos USB, áudio e interfaces do carro.

## Comando de recarga e proteção

1. **Motor parado ou só chave ligada.** O sinal validado de motor em funcionamento está inativo. K01 fica aberto e o contato seco de habilitação entre H e L do Orion permanece aberto. O ACC é apenas informação de estado.
2. **Motor funcionando e banco em temperatura permitida.** O circuito de comando confirma a condição do motor, fecha K01 e então habilita o remoto do Orion com contato seco entre H e L, no lugar da ponte de fábrica. A detecção de motor e o bloqueio de subtensão de entrada permanecem configurados. A pinagem/sinal real do Subaru deve ser verificada com diagrama e multímetro, inclusive durante a partida. Não alimentar o pino L com um sinal positivo de sobreposição.
3. **Motor desligado, sensor aberto/defeituoso ou temperatura fora da faixa.** Abra a habilitação remota antes de abrir K01 conforme a sequência que o instalador validar. Os dois dispositivos tendem ao estado aberto na falta de comando. A proteção térmica não depende do Orange Pi. A ventilação continua disponível para resfriamento quando houver energia e condição segura.
4. **Bateria baixa.** O supervisor avisa o Orange Pi para encerrar gravação e desligar o Ubuntu. Depois da confirmação de desligamento ou do tempo de segurança validado, abre K20. Uma proteção independente de subtensão evita manter a carga indefinidamente se o software travar. Valores de corte, religamento e atraso dependem da bateria e do teste sob carga.

A função de recarga reversa do Orion pode permanecer disponível mesmo com o remoto desligado, razão para o seccionamento físico K01. Confira as ligações H/L no manual e teste o comportamento real do circuito com a chave ligada e o motor parado. [Manual de instalação, §3.8–3.11](https://www.victronenergy.com/media/pg/Orion_XS_12-12-50A_DC-DC_battery_charger/en/installation.html) · [Operação e recarga reversa, §4.2](https://www.victronenergy.com/media/pg/Orion_XS_12-12-50A_DC-DC_battery_charger/en/operation,-configuration-and-monitoring.html)

## Ramais do quadro de distribuição

| Ramal | Ligação de energia | Sinal, interface ou decisão |
|---|---|---|
| F21 · Central | Quadro → regulador 5 V automotivo → Orange Pi 5 / NVMe | USB-C de alimentação em cabo curto. O Pi comanda serviços e pede desligamento ao supervisor. |
| F22 · Tela | Quadro → ramal regulado conforme a etiqueta → tela | HDMI do Orange Pi. Toque por USB conforme a tela confirmada. Para a Hamtysan candidata, confirmar tensão/corrente e se o USB de toque também leva alimentação. Evitar dois 5 V em paralelo pela porta USB. |
| F23 · Hub | Quadro → regulador conforme a fonte do hub → hub ativo | Modem, Bluetooth, FTDI, GPS, microfone, captura e câmera USB. Confirmar que o hub não realimenta o Pi pela porta do host. |
| F24 · DVR e 360 | Quadro → DVR/kit 360 via ramal protegido | Quatro câmeras ligadas ao DVR conforme o kit. Vídeo composto via captura USB. Confirmar alimentação de cada câmera no manual do kit. |
| F25 · Sensores dianteiros | Quadro → regulador local → nó ESP32 / sensores | USB ou dados para a central. Evitar alimentação simultânea pela porta USB e pelo regulador sem circuito próprio. |
| F26 · Sensores traseiros | Quadro → regulador local → nó ESP32 / sensores | Retorno próprio. Comunicação ESP-NOW com o nó dianteiro. |
| F27 · Ventoinhas da central | Quadro → ramal de 5 V → duas ventoinhas da caixa da central | Ventilação do Orange Pi, separada da ventilação das baterias. Verificar carga e sentido de fluxo. |
| F28 · Áudio opcional | Quadro → amplificador próprio, se adotado | Habilitação por comando. Alto-falantes devem ter uma única saída ativa. Se usar AUX do Pioneer, o rádio original continua alimentado pelo Subaru e depende de estar ligado. |
| F29 · Interfaces e controle | Quadro → regulador → interface de sinais / supervisor, conforme pinagem | ACC, ré e iluminação por interfaces protegidas; SSM1 por interface compatível; monitoramento do banco pelo shunt. Raios-X e cabeamento mostram trajetos aproximados. |
| F30 · Banco térmico | B+ → fusível próprio → supervisor e exaustão, fora do compartimento de gases | Mede as quatro baterias, monitora ventilação e abre a permissão de carga em condição de falha. |

O vigia pode apagar a tela e desabilitar o amplificador para aumentar a autonomia, mantendo os ramais necessários à gravação. Cada equipamento novo da Harumi recebe energia do banco auxiliar. A bateria de partida permanece no circuito original do veículo.

## Ventilação e refrigeração do banco

- **Compartimento próprio, separado da eletrônica, no porta-malas**, com entrada baixa e saída alta para o exterior. Prever dutos protegidos de água, salpico, poeira e gases do escapamento. O caminho alto deve evitar bolsões de gás, inclusive com o carro inclinado. A caixa da central tem seu próprio fluxo de ar. O ar das baterias não é recirculado pela cabine nem compartilhado com o ar-condicionado.
- Quatro baterias em arranjo **2 × 2** ocupam **302 × 198 × 103 mm** no limite dos invólucros, antes de folgas, terminais, travessas e dutos. O anúncio do kit informa cerca de **4,3 kg por unidade**, ou **17,2 kg** de baterias. Pese o lote e dimensione estrutura e ancoragens no veículo. Use bandeja resistente ao eletrólito, contenção em todas as direções e proteção contra impacto de carga.
- **Ventilação forçada suplementar.** Use exaustão projetada para o compartimento, com equipamento apropriado ao risco de hidrogênio e seu motor, conexões, relés, fusíveis e carregador fora do fluxo que pode conter gás, salvo equipamento especificamente adequado a essa atmosfera. Ventoinha comum de PC fica reservada ao circuito da eletrônica. A abertura passiva deve permanecer funcional com a exaustão desligada.
- **Supervisão.** Meça a temperatura na carcaça de cada unidade e use a leitura mais alta para proteção. Sensor do ar ajuda a diagnosticar saturação. A ventilação inicia antes do limite da bateria e pode continuar após parar de carregar. Calor excessivo, falha de sensor ou perda do fluxo exigido bloqueiam a recarga. Confirme a faixa e a compensação com a Bikelete; verifique se a solução de medição escolhida fornece a temperatura real ao carregador quando exigida pelo perfil.
- A vazão e a seção dos dutos dependem da emissão de gás informada pelo fabricante e da resistência do trajeto. Dimensione a ventilação antes de montar dentro do veículo. Use a exaustão para retirar calor, e a proteção elétrica para impedir que a bateria continue carregando fora da faixa. [Exemplo de orientação do fabricante de baterias sobre ventilação e fontes de ignição](https://www.enersys.com/496bb2/globalassets/documents/product-documentation/hawker/zema-rail/apac/emea-en-om-zr-cl-1024.pdf#page=12)

## Cabos, fusíveis e aceitação

A tabela Victron recomenda proteção de **60–70 A** para a alimentação externa do Orion XS 50 A, com mínimo indicado de **16 mm² ou 6 AWG para trecho inferior a 5 m**, e **4 AWG para 5–10 m**. Essa é a referência do **chicote do carregador**. Ela não dimensiona os fusíveis das Bikelete nem autoriza carga de 50 A. Confirme com o instalador a proteção no lado auxiliar, a seção real pela rota, a capacidade de interrupção e o aterramento. [Tabela oficial de cabos e fusíveis, §3.3](https://www.victronenergy.com/media/pg/Orion_XS_12-12-50A_DC-DC_battery_charger/en/installation.html)

Para F11–F14 e F20–F30, meça corrente de partida do periférico e corrente sustentada, selecione cabo automotivo pela capacidade térmica e queda de tensão no percurso completo e escolha fusível que proteja o menor condutor e o equipamento. Fiação de 5 V precisa de especial atenção à queda de tensão. Use proteção mecânica onde o chicote passa por chapa e verifique passagem longe de calor, abrasão, partes móveis e trajetos de airbag. Passe pelo lado esquerdo do passageiro quando o trajeto real permitir.

| Verificação antes de liberar | Critério |
|---|---|
| Ficha do lote e paralelo | Valores de carga, temperatura e ventilação confirmados por escrito. |
| Alternador | Corrente disponível medida em marcha lenta quente, com faróis e ventilação do carro ligados. |
| Carro parado e só chave ligada | K01 e remoto abertos. Nenhuma corrente de recarga pelo alimentador. Harumi funciona pela auxiliar. |
| Partida, marcha lenta e deslocamento | Sem reinício do Pi. Recarga só após motor confirmado e estável. Corrente individual e temperatura dentro da ficha. |
| Temperatura, fan e sensores | Simular falha elétrica do sensor/ventilação no controle. O comando bloqueia a carga e registra a falha. |
| Subtensão | Testar com fonte limitável, verificar shutdown limpo e abertura do circuito das cargas. |
| Autonomia e recarga | Medir consumo médio, pico e corrente líquida no shunt nos modos completo e vigia. |

**Ordem prática:** conferir ficha e espaço, medir o consumo, validar o carregador e os controles em bancada e, então, fechar bitolas, valores dos fusíveis e posição de fixação no carro. A referência preliminar de 50% do banco corresponde a 360 Wh, o que daria 14,4 h a 25 W ou 9 h a 40 W. Esses valores são cenários, pois a energia efetivamente disponível depende da temperatura, da corrente e do corte.
