/**
 * Vira-7 — Linha do tempo da partida online.
 *
 * O servidor carimba cada evento com o instante em que ele deve aparecer (`payload.at`) e
 * informa quando a mesa fica pronta para a próxima jogada (`readyAt`). Todos os aparelhos
 * seguem esses horários: o que acontece em uma tela acontece nas outras ao mesmo tempo, e
 * ninguém joga antes de a animação terminar.
 *
 * `EVENT_MS` é a mesma tabela de `backend/app/game/timeline.py` (há um teste que compara).
 */
((F7) => {
  'use strict';

  const EVENT_MS = {
    gameStart: 900,
    reshuffle: 1050,
    roundStart: 1450,
    turnStart: 350,
    cardDrawn: 1200,
    bust: 1500,
    secondChanceUsed: 1400,
    secondChanceGiven: 800,
    cardDiscarded: 650,
    actionPlayed: 750,
    freeze: 1550,
    flipThreeStart: 1450,
    flipThreeEnd: 300,
    flip7: 2350,
    stay: 1250,
    turnEnd: 150,
    autoPlay: 500,
    playerLeft: 500,
    roundEnd: 9000,
    roundCleanup: 1450,
    tieBreak: 1700,
  };

  /** Maior espera aceita: protege contra um relógio local muito errado. */
  const MAX_WAIT_MS = 30000;

  const Timeline = {
    EVENT_MS,

    /** Instante do servidor (ms) convertido para o relógio deste aparelho. */
    local(serverMs, clockOffset = 0) {
      return typeof serverMs === 'number' ? serverMs - clockOffset : null;
    },

    /** Quanto esperar (ms) até um instante local; 0 se já passou. */
    waitFor(localMs, now = Date.now()) {
      return localMs === null ? 0 : Math.min(MAX_WAIT_MS, Math.max(0, localMs - now));
    },

    /**
     * Quem está atrasado de verdade (aba em segundo plano, internet lenta, reconexão) anima
     * um pouco mais rápido até alcançar os outros. Quem está em dia usa o ritmo normal.
     *
     * Com horário marcado, só o atraso conta: uma fila cheia é normal (jogadas de CPU e o
     * começo de rodada chegam todos juntos, cada evento com a sua hora). Contar a fila fazia
     * as partidas com CPU passarem aceleradas.
     */
    speedFor(localMs, backlog = 0, now = Date.now()) {
      if (localMs === null) {
        if (backlog > 25) return 3;
        return backlog > 14 ? 1.6 : 1;
      }
      const late = now - localMs;
      if (late > 8000) return 3;
      if (late > 4000) return 1.8;
      if (late > 1800) return 1.25;
      return 1;
    },
  };

  F7.Timeline = Timeline;
})(globalThis.F7 = globalThis.F7 || {});
