---
name: sincronia-online
description: Mexer em animações ou eventos da partida online sem perder a sincronia entre os aparelhos. Use ao criar um evento, mudar a duração de uma animação ou investigar telas diferentes entre jogadores.
---

# Sincronia da partida online

Como funciona: o servidor carimba `payload.at` (ms) em cada evento e grava `readyAt` no estado; cada tela espera o horário, anima e só libera a jogada depois de `readyAt`. O servidor recusa jogada adiantada (`TOO_EARLY`).

- Evento novo: criar em `backend/app/game/` (e no motor JS), tratar em `js/ui/game-controller.js` (`on<Evento>`) e dar duração em `backend/app/game/timeline.py` **e** `js/online/timeline.js`.
- A duração da tabela tem de ser **maior ou igual** à da animação na velocidade 1. Some as esperas e os banners (`banner` = 520 + `hold` + 360 ms).
- Nunca use a preferência de velocidade no online; atraso é compensado por `F7.Timeline.speedFor`, que olha **só o horário**: um lote grande (CPUs) não é atraso.
- Teste também com CPUs na mesa: é quando os lotes ficam grandes.
- A animação é igual em todo aparelho: a preferência "reduzir movimento" do sistema **não** muda o jogo. "Efeitos leves" (Ajustes) só tira partículas, clarões e tremidas; nunca a duração nem o voo.
- Nada de 3D nas cartas (`backface-visibility`, `preserve-3d`, `rotateY`): o WebKit desenha diferente e o verso cobria a frente. A face é escolhida por opacidade e a virada no ar é 2D (`flipInAir` em `js/fx/effects.js`).
- Para ver no motor do Safari: numa pasta temporária, `npm i playwright` e `npx playwright install webkit`; abra `http://localhost:8010` com `devices['iPhone 13']`, `reducedMotion: 'reduce'` e `bypassCSP: true` (o `waitForFunction` do Playwright usa eval, que a CSP bloqueia: espere com `page.evaluate`). Pause as animações com `getAnimations()` para fotografar o meio do voo. O WebKit do Windows não aplica fontes variáveis (textos saem finos): isso é do motor de teste, não do Safari.
- Verificar: `npm test`, `pytest backend/tests/test_sincronia.py` e duas abas lado a lado.
