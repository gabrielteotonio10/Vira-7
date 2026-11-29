/**
 * Vira-7 — Chama a atenção quando é a sua vez e a aba está em segundo plano:
 * o título da aba pisca ("● Sua vez!") e o ícone ganha um ponto, até a pessoa voltar.
 */
((F7) => {
  'use strict';

  let timer = null;
  let original = null;

  function stop() {
    clearInterval(timer);
    timer = null;
    if (original !== null) document.title = original;
    original = null;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') stop();
  });

  /* Tela sempre ligada durante a partida (o celular não apaga enquanto você pensa). */
  let wanted = false;
  let lock = null;

  function release() {
    if (lock) lock.release().catch(() => {});
    lock = null;
  }

  async function acquire() {
    if (!wanted || lock || document.visibilityState !== 'visible' || !navigator.wakeLock) return;
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      sentinel.addEventListener('release', () => {
        if (lock === sentinel) lock = null;
      });
      lock = sentinel;
      if (!wanted) release();
    } catch (error) {
      /* bateria fraca ou navegador sem suporte: segue sem */
    }
  }

  // O navegador solta a trava quando a aba some: pede de novo na volta.
  document.addEventListener('visibilitychange', acquire);

  F7.Attention = {
    keepAwake(on) {
      wanted = on;
      if (on) acquire();
      else release();
    },
    /** Pisca o título só se a página não estiver visível. */
    call(text) {
      if (document.visibilityState === 'visible' || timer) return;
      original = document.title;
      let on = false;
      timer = setInterval(() => {
        on = !on;
        document.title = on ? `● ${text}` : original;
      }, 1000);
      document.title = `● ${text}`;
    },
    clear: stop,
  };
})(globalThis.F7 = globalThis.F7 || {});
