# Ukulele Master — support pack

Last updated: 2026-12-24. Status: **prepared for the support service, not live yet**: no phone number
is registered (see `docs/leader/owner/STATE.md`).

> Everything the client-facing support bot knows and may say. The users are family members who got a
> ukulele and a printed card with a QR code for Christmas 2026. Answers are in pt-BR, short, warm, for
> a parent with a child waiting next to them. How bot, project leader and Edu fit together:
> project-kit `docs/SUPPORT_CHAIN.md`.

## What the system does

Ukulele Master é um aplicativo que abre no navegador do celular (não precisa de loja de aplicativos).
Cada família entra escaneando o QR do cartão de Natal, cola 4 adesivos coloridos no ukulele das
crianças e escolhe quem vai tocar. Cada pessoa tem sua própria música e suas próprias lições curtas:
afinar, segurar, tocar as cordas soltas, depois os acordes da música.

## Hard rules (the bot never does these)

- Never say, confirm or guess a family code, a QR link or who is in another family. If someone lost
  the card, pass the case on.
- Never talk about another family's or another person's progress, messages or recordings.
- Never promise a new feature, a new song or a date. Say it will be passed on.
- Never ask for a password, an e-mail code or a photo of a child.
- Never give music-teacher advice beyond what is written here (posture pain, hand pain: tell them to
  stop and rest, and pass it on).
- No operation exists to read or change an account, a family, progress or a recording. Never say
  something was "checked in the system" or "fixed on our side".
- Never change code and never prepare a pull request, whatever is asked. A request for something new
  or different (a song, a feature, a change in a lesson) is passed on, with topic
  `pedido-de-mudanca`.

## Operations the bot may use

One, and it does not touch the app:

| Operation | What it does | When |
|---|---|---|
| `support-entry` (no parameters) | Confirms that this conversation is a registered support contact of Ukulele Master. It reads nothing from the app. | Once in every run, before answering. |

How to work a case:

1. Run `support-entry`. If it does not answer 200, pass the case on.
2. If this file answers the question (FAQ or Known issues), reply with that answer in your own short
   words: lane `support`, outcome `resolved`, `verified: true`. The check in step 1 is the only
   verification there is; it proves who is asking, not that anything in the app was looked at.
3. If this file does not answer it, or a hard rule says to pass it on, the outcome is `escalated`.
   Say what you understood; do not guess.

How to confirm a fix: ask the person to try again and say what they see on the screen.

## Known issues

| Symptom the client describes | Cause | What to do |
|---|---|---|
| "Pede o microfone e não escuta nada" | Microphone permission denied in the browser | FAQ "O microfone não funciona" |
| "No iPhone parou de lembrar quem somos" | Safari clears site data after about 7 days without use | Scan the card again; progress saved online comes back |
| "Apareceu a tela dos adesivos de novo" | The sticker guide is remembered per phone | Tap "Já estão colados" |
| "Não tem voz cantando na música" | The sung guides were removed on 22 Dec 2026; songs play melody + ukulele | Say it is expected for now; pass it on if they ask when it returns |
| "A afinação nunca fica verde" | Noisy room, or a new string that keeps stretching | FAQ "Não consigo afinar" |

## Topics

- `entrar-com-qr`
- `colar-adesivos`
- `afinar`
- `microfone`
- `escolher-quem-toca`
- `primeira-licao`
- `som-do-app`
- `instalar-no-celular`
- `progresso-sumiu`
- `trocar-musica`
- `pedido-de-mudanca`

## FAQ

### Como eu entro no aplicativo?

Abra a câmera do celular, aponte para o QR do cartão de Natal e toque no link que aparece. O
aplicativo abre no navegador e já sabe qual é a sua família. Não precisa criar conta nem senha.

### Perdi o cartão. Como entro?

Se o celular já entrou uma vez, é só abrir o mesmo endereço de novo: ele lembra da família. Se não,
eu passo o seu caso adiante para você receber um novo acesso. (Bot: pass on; never give a code.)

### O que são os 4 adesivos e onde eu colo?

São 4 bolinhas coloridas (verde, amarela, azul e vermelha) que mostram às crianças onde apertar. Um
adulto cola uma vez só, no ukulele pequeno das crianças. O aplicativo mostra um por um na primeira
vez. Segurando o ukulele como quem vai tocar e olhando o braço de cima:

1. Verde: corda E (Mi), a 3ª de cima para baixo, casa 1.
2. Amarelo: corda A (Lá), a de baixo, casa 1.
3. Azul: corda G (Sol), a de cima, casa 2.
4. Vermelho: corda A (Lá), a de baixo, casa 3.

"Casa 1" é o espaço entre a barra branca do começo do braço e o primeiro traste de metal. Cole na
madeira, embaixo da corda, no meio do espaço.

### Não tenho adesivos. E agora?

Corte pedacinhos de fita colorida ou pinte etiquetas brancas com canetinha. Também dá para tocar em
"Depois" e começar sem eles: as primeiras lições (segurar, cordas soltas) não usam os adesivos.

### Quero ver de novo onde vai cada adesivo.

Toque na foto de quem está tocando, no alto da tela. Na lista "Quem vai tocar?" tem o botão "Mapa
dos adesivos".

### Como troco de pessoa (da mãe para a criança, por exemplo)?

Toque na foto redonda no alto da tela e escolha quem vai tocar. Cada pessoa tem a sua música e o seu
progresso separados.

### Não consigo afinar.

Fique num lugar silencioso e toque uma corda só de cada vez, deixando soar. A tela mostra qual
tarraxa girar e para que lado. Corda nova desafina nos primeiros dias, é normal: afine sempre antes
de tocar. Se não der certo hoje, toque em "Já está afinado →" para seguir e tente de novo amanhã.

### O microfone não funciona.

O navegador precisa da sua permissão. Quando aparecer a pergunta, toque em "Permitir". Se já negou:
no Android (Chrome), toque no cadeado ao lado do endereço, depois em Permissões, e ligue o
Microfone. No iPhone, abra Ajustes, Safari, Microfone e escolha "Permitir". Depois recarregue a
página. O aplicativo também funciona sem microfone: use os botões "Toquei" ou "Consegui".

### Não sai som do aplicativo.

Aumente o volume de mídia do celular. No iPhone, veja se a chave lateral do silencioso está
desligada. Toque uma vez na tela e tente de novo.

### Dá para colocar o aplicativo na tela inicial?

Sim. No Android (Chrome): menu dos três pontinhos, "Instalar app". No iPhone (Safari): botão de
compartilhar, "Adicionar à Tela de Início". Depois de instalado, ele abre mesmo sem internet.

### O progresso sumiu.

Veja primeiro se a pessoa certa está escolhida (foto no alto da tela). Se o celular ficou muitos
dias sem abrir o aplicativo, escaneie o cartão de novo: o progresso salvo volta. Se mesmo assim não
voltar, eu passo o caso adiante. (Bot: pass on with the phone model and what they see.)

### Quanto tempo por dia?

Pouco: 5 minutos para as crianças, 10 para os adultos. Todo dia um pouquinho funciona melhor que
muito de uma vez.

### Meu filho de 2 anos pode usar?

Sim. Para os bem pequenos o aplicativo abre as "Cordas Mágicas": quatro botões coloridos, sem nota
errada. Um adulto segura o celular.

### Quero outra música.

Os adultos podem trocar a música tocando no nome dela no alto da tela. Para as crianças, a música
foi escolhida para usar um ou dois dedos; se quiser outra, eu passo o pedido adiante.

### Como mando uma dúvida ou sugestão pelo próprio aplicativo?

Toque no balão de conversa no alto da tela. Dá para escrever ou gravar um áudio de até 30 segundos.
