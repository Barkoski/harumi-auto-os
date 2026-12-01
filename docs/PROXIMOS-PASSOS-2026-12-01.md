# Próximos passos — 01/12/2026

O software está à frente do hardware: na matriz `docs/homologacao/orange-pi.csv`, 15 dos 28 testes dependem de peça ou de instalação no carro. A partir de hoje, o estado da central aparece na própria tela: **Ajustes → Checar a central**.

## Medido na placa hoje

- **Checar a central:** 17 itens ok e 5 que faltam ligar (câmeras, microfone, cabo do diagnóstico, GPS e Bluetooth), nenhum erro.
  - Os 6 serviços estão ativos.
  - A IA respondeu em 0,5 s.
  - A rota offline, o mapa e a busca estão prontos.
  - Temperatura: 46 °C.
- **Ensaio da dashcam sem câmera** (`linux/tools/ensaio_dashcam.py`, fonte sintética, 1280×720 a 30 fps, os mesmos argumentos da dashcam, 120 s):
  - CPU: 0,52 núcleo em média, 0,60 no pico.
  - Temperatura: de 43,5 para 45,3 °C.
  - Espaço: 41 MB/min, cerca de 193 min na cota de 8 GB.
  - Conclusão: a codificação libx264 cabe com folga; por ora não vale mudar para codificação por hardware.
  - Limite do ensaio: uma câmera real em MJPEG soma o custo de decodificar; repetir o ensaio quando ela chegar.
- **Pacotes e drivers:**
  - Instalados: ffmpeg, bluez, NetworkManager, PipeWire, alsa-utils, v4l-utils e smartmontools.
  - Não instalados: gpsd, ModemManager e nenhum sintetizador de voz.
  - Os drivers de webcam (uvcvideo), adaptador serial (ftdi_sio, cp210x, ch341), modem 4G (qmi_wwan, option, cdc_ether), Bluetooth (btusb) e áudio USB existem no kernel.
- **Achados:**
  - O relógio de hardware (RTC) não inicializa. Sem internet nem GPS, a hora pode vir errada ao ligar no carro.
  - O journal guarda só o boot atual, então não dá para investigar um travamento depois que a placa reinicia.
  - O dnsmasq falha porque a porta 53 está ocupada. Isso só importa se a placa um dia for servir hotspot.

## O que depende de você, em ordem

1. **Responder sim ou não** a esta lista de ações de sistema na placa:
   - instalar `gpsd` e `gpsd-clients`, para o GPS;
   - instalar `modemmanager`, para o modem 4G;
   - escolher e instalar um sintetizador de voz, para a Harumi falar no Linux;
   - deixar o journal persistente, para investigar travamentos;
   - fazer o login do Tailscale, para acesso remoto: eu rodo o comando e você só abre o link no celular.
2. **Responder três perguntas:**
   - Comprou o GPS VK-162?
   - Tem em casa alguma webcam USB e algum microfone ou headset USB?
   - Qual é o modelo exato do amplificador Taramps?
3. **Se tiver webcam ou microfone em casa:** ligue na placa e toque em **Checar a central**. Depois, em **Carro**, escolha a câmera como dashcam e grave 5 minutos.
4. **Quando a tela de 7" chegar:** ligue o HDMI e o USB do touch, toque em **Checar a central** e use a interface só com o dedo.
5. **Compras, nesta ordem** (preços de 20/11; confira o preço do dia na lista oficial):
   1. energia: conversor 12→5 V, cabo USB-C para 5 A, relé temporizador do ACC e fusíveis;
   2. GPS, se ainda não tiver, microfone USB e hub alimentado;
   3. som: amplificador, isolador de ruído e cabo P2→RCA;
   4. modem 4G com as bandas B3 e B28, e o chip;
   5. Bluetooth USB e adaptador FT232RL;
   6. câmeras;
   7. por último: 360°, radar e TPMS.
6. **Sem pressa:**
   - foto do conector de diagnóstico do Subaru, para o SSM1;
   - fios dos alto-falantes no conector do rádio;
   - encaixe da mangueira na saída de ar;
   - Wake-on-LAN na BIOS do PC.

## O que não fazer agora

- **Teste de corte de energia:** o backup é só do código. Mapas, grafo e modelo levariam horas para recopiar se o NVMe corromper.
- **Leitura SSM1:** não fazer sem o cabo e sem confirmar os endereços da ECU.
- **Ligar fio no GPIO para o ACC:** só depois de projetar o desligamento seguro.
