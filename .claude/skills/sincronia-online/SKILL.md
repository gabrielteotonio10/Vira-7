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
- "Menos movimento" troca o efeito, nunca a duração.
- Safari: não anime `filter` em um elemento que tem 3D dentro; em `animate`, use as mesmas funções de `transform` em todos os quadros. Não há WebKit nos testes: peça para conferir em Ajustes, "Testar animação".
- Verificar: `npm test`, `pytest backend/tests/test_sincronia.py` e duas abas lado a lado.
