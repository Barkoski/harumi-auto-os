# Spotify na Harumi (Orange Pi 5) — 01/12/2026

## Por que não o Spotify Connect (librespot)

O serviço `harumi-spotify` (librespot 0.8.0) aparece como o dispositivo "Harumi" no celular, mas não toca nada nesta conta. Todas as faixas falham com `audio key error`, porque o Spotify passou a bloquear esse tipo de dispositivo (librespot-org/librespot#1649). Não existe correção do lado da placa.

O app oficial do Spotify para Linux não serve: ele só existe para x86_64, e a placa é ARM64.

## O que a Harumi usa agora

O botão **Spotify** abre o Spotify Web (`https://open.spotify.com/`) numa janela própria do Chromium, em tela cheia. É a classe `AppWindows` em `linux/harumi_server.py`.

- A extensão `linux/back-ext` coloca o botão "← Harumi" na janela, que fecha o Spotify e volta para a Harumi.
- O login fica guardado em `~/.config/harumi-apps`.

## Widevine (necessário para tocar)

O Spotify Web só toca com o Widevine. A versão ARM64 é extraída da imagem LaCrOS do ChromeOS publicada pelo Google, usando o método do projeto Asahi Linux (`AsahiLinux/widevine-installer`).

| Item | Valor |
|---|---|
| Imagem | `chromeos-lacros-arm64-squash-zstd-120.0.6098.0`, baixada de `commondatastorage.googleapis.com/chromeos-localmirror/distfiles` |
| Widevine | 4.10.2662.3, ajustado com `widevine_fixup.py` (não precisou afrouxar a proteção de memória com páginas de 4 KB) |
| Instalado em | `/var/lib/widevine` (pastas 755, arquivos 644) |
| Ligação com o Chromium | `/usr/lib/chromium/WidevineCdm` → `/var/lib/widevine/WidevineCdm` |

O que já foi testado:

- Dentro de `open.spotify.com`, o comando `navigator.requestMediaKeySystemAccess('com.widevine.alpha', …)` seguido de `createMediaKeys()` devolveu OK. Testado em 01/12/2026, no Chromium 156.
- **Ainda falta:** tocar uma música com a conta logada.

Para desfazer, como root:

```sh
rm -rf /var/lib/widevine /usr/lib/chromium/WidevineCdm
```

## Riscos

- **Componente proprietário:** é software fechado do Google, adaptado para rodar fora do ChromeOS, sem suporte oficial. O Spotify ou o Google podem passar a recusar essa versão.
- **Atualização do Chromium:** um pacote novo do Chromium pode recriar `/usr/lib/chromium` e apagar o link `WidevineCdm`. Se isso acontecer, recrie o link.
