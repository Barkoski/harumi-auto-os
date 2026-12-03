# Caixa de bancada da Harumi para Orange Pi 5

O Subaru do Lucas tem volante à direita. A posição prevista para a central é sob o painel esquerdo, no lado do passageiro. A fixação definitiva e a folga dos cabos e dos dutos dependem de medir esse vão no carro.

## Qual arquivo imprimir primeiro

| Arquivo | Medidas em mm | Função |
|---|---:|---|
| 00_gabarito_base_205x195.stl | 205 × 195 × 2,4 | Moldura leve para apresentar ao vão e testar a posição das quatro fixações. |
| 01_bandeja_orange_pi_5.stl | 191 × 184,7 × 3 | Bandeja removível para parafusar o Orange Pi 5 e montar a eletrônica na bancada. |
| 02_caixa.stl | 205 × 195 × 70 | Corpo aberto com base, suportes internos e passagens de cabo acessíveis com a tampa retirada. |
| 03_tampa_duas_ventoinhas_80mm.stl | 205 × 195 × 3,2 | Tampa para duas ventoinhas de 80 × 80 × 25 e furação de 71,5 × 71,5. |
| 04_bocal_entrada_50mm.stl | 80 × 80 × 38 | Bocal para mangueira nominal de 50 mm. Confira o diâmetro interno real da mangueira e o encaixe no ressalto. |
| 05_capuz_saida_cabine.stl | 80 × 80 × 36 | Desvia a exaustão para a cabine. O STL já está com o teto apoiado na mesa para imprimir. Vire-o para montar. |

A bandeja é a peça para começar a parafusar. Ela tem rasgos para os espaçadores da placa, para as abraçadeiras dos módulos e para aliviar a tração dos cabos. O gabarito é a peça para começar a medir o carro.

## Montagem na bancada

1. Apresente a placa e o case ou dissipador antes de apertar. Para a placa sem case, teste espaçadores M2,5 com arruelas adequadas aos furos de Ø3 mm da placa. Confirme a altura com o NVMe e com o dissipador montados. Os rasgos da bandeja permitem ajustar o espaçamento. Se usar o case, use os rasgos externos para fixá-lo conforme o case que tiver em mãos.
2. Apresente conversor, hub USB, modem 4G, PC817 e relé ACC na distribuição da imagem. Conecte os cabos de verdade antes de apertar as abraçadeiras. Confira a altura do maior conjunto com plugue ligado, principalmente os plugues do hub. A bateria extra, o DVR e os nós de sensores ficam em outras posições do projeto.
3. A bandeja parafusa em quatro colunas internas. A tampa usa outras quatro. Os furos das colunas são pilotos nominais de 2,7 mm. Teste a ferragem M3 numa amostra do seu filamento antes de apertar. Os quatro rasgos M4 no fundo recebem o suporte da caixa, a definir após medir o carro.
4. A ventoinha acima do Orange Pi deve soprar para dentro. A outra deve puxar o ar para fora, para o capuz. Confira as setas moldadas nas ventoinhas. O capuz e o bocal usam o padrão de furação das ventoinhas. Confira o comprimento dos parafusos conforme ventoinha, adaptador e arruelas.
5. Posicione a boca do capuz para uma área aberta do assoalho esquerdo. Deixe espaço entre a exaustão e a tomada de ar para reduzir a recirculação. Use uma entrada que possa ser desacoplada do duto do ar-condicionado quando usar o aquecedor ou se aparecer umidade no caminho do ar. Proteja as bordas dos passa-cabos e vede as folgas depois de passar os conectores.

## O que medir no carro

- A caixa fechada mede 205 × 195 × 73,2 mm. O conjunto com ventoinhas de 25 mm e o bocal chega a **136,2 mm** de altura, antes da mangueira, da curva, da fixação e da folga de ar. A altura do lado do capuz é de 134,2 mm.
- Apresente o gabarito sob o painel esquerdo. Meça a menor altura livre e a profundidade útil com cabos conectados. Confira abertura do porta-luvas e espaço para as pernas e os pés do passageiro. Identifique pontos de fixação adequados antes de perfurar ou definir um suporte.
- A escolha de material para o carro precisa acompanhar o calor no local de montagem. Para o protótipo de bancada use o perfil do seu filamento. Para o carro, prefira um ASA cuja ficha atenda à temperatura medida e use o perfil da fabricante. Confira no fatiador se a peça e a margem de aderência cabem na mesa.

## Verificação e referências

Os seis STLs estão em milímetros. Após exportar e reabrir, cada modelo apresentou uma única malha fechada com volume positivo. Ainda falta testar a impressão física, o encaixe das peças e o fluxo de ar instalado.

- [Manual do fabricante do Orange Pi 5, página 6](https://uelectronics.com/wp-content/uploads/2023/12/AR3988-AR3989-OrangePi-5-Manual-de-usuario.pdf#page=16)
- [Dimensões da Noctua NF-A8 5V PWM](https://www.noctua.at/en/products/nf-a8-5v-pwm/specifications)
- [Ficha técnica de ASA Prusament](https://prusament.com/wp-content/uploads/2022/10/ASA_Prusament_TDS_2022_16_EN.pdf)
