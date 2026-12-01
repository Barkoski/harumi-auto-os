# Voz da Harumi no Linux (Orange Pi 5) — 01/12/2026

É a mesma voz aprovada no Android: Supertonic 3 INT8, speaker 2 (F3), 24 passos, velocidade 1,25, silêncio 0,72, idioma "pt". "Harumi" é falado como "Rarumi" (a troca vale só para o texto falado). Lucas escolheu os 24 passos ("Natural") em 01/12/2026 depois de ouvir as versões de 8, 12 e 24 passos na placa.

## Componentes

- **`linux/harumi_voice.py`** é um serviço separado (`harumi-voice.service`), escutando só em 127.0.0.1:8091.
  - Roda no venv `~/.local/share/harumi/voz/venv`, com `sherpa-onnx==2.0.1`, a mesma versão do AAR do Android.
  - Usa os núcleos 4–7.
  - Lê o modelo de `~/.local/share/harumi/voz/modelo` e as frases aprovadas de `~/.local/share/harumi/voz/cache-aprovado`.
  - Se ele travar, o servidor e a interface continuam normais, só sem voz.
- **`linux/harumi_speech.py`** é o cliente usado pelo assistente. Não bloqueia, e tem um disjuntor: depois de 3 falhas, fica 30 s sem tentar.
- **`linux/plugins/voice.py` e `modules/voice.*`** formam a seção "Voz da Harumi" em Ajustes: interruptor, "Testar voz", qualidade e botão "Parar a fala".
- **Gancho:** a Harumi fala a resposta final (`harumiMessage`). Não fala os textos parciais, os avisos nem os erros. Perguntar de novo ou cancelar interrompe a fala.

## Ordem de busca do áudio

1. Frase aprovada: o texto exato do cache do Android.
2. Cache dinâmico (`cache-dinamico`, até 50 MB).
3. Síntese na hora, frase por frase: a próxima frase é sintetizada enquanto a atual toca.

Com pausa térmica ativa, toca só o cache.

## Medido na placa em 01/12/2026

| Situação | Resultado |
|---|---|
| Frase do cache aprovado | áudio em 2–8 ms |
| Síntese a 24 passos, 4 threads | cerca de 2 s de cálculo por 1 s de fala (RTF ~2) |
| Resposta inédita de 3 frases | primeiro áudio em 4,2 s; fala completa em ~17 s |
| Temperatura | 46 °C depois de falar |
| Memória do serviço | 332 MB |

Para comparar o tempo de síntese:

| Passos | RTF |
|---|---|
| 12 | ~1,1 |
| 8 | ~0,75 |

O governador limita os núcleos grandes a 1,8 GHz, de um máximo de 2,4 GHz. Esse limite é proposital, por causa da temperatura.

## Limites conhecidos

- **Pausas entre frases:** a 24 passos, a síntese é mais lenta que a fala, então frases longas inéditas podem ter uma pausa entre uma frase e outra.
- **Saudação em japonês:** continua só escrita.
- **Microfone:** não há reconhecimento de voz no Linux; a conversa continua por toque e teclado.
