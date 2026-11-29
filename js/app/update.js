/**
 * Vira-7 — Versão nova: se o site foi atualizado, a página aberta se recarrega sozinha.
 * Todo mundo precisa rodar o mesmo código, senão as animações e a sincronia ficam diferentes.
 * Nunca recarrega no meio de uma partida nem enquanto a pessoa está digitando.
 */
((F7) => {
  'use strict';

  const CHECK_MS = 5 * 60 * 1000;
  const KEY = 'vira7:reloaded';

  const meta = document.querySelector('meta[name="vira7-build"]');
  const loaded = meta && !meta.content.startsWith('__') ? meta.content : null;
  let pending = null;
  let warned = false;

  /** O servidor está numa versão diferente da que esta página carregou? */
  const outdated = (config) => !!(loaded && config && config.build && config.build !== loaded);

  /** Recarrega uma vez por versão (se algo der errado, não vira um ciclo sem fim). */
  function reload(build) {
    try {
      if (window.sessionStorage.getItem(KEY) === build) return false;
      window.sessionStorage.setItem(KEY, build);
    } catch (error) {
      return false;
    }
    window.location.reload();
    return true;
  }

  function busy() {
    const active = document.activeElement;
    return !!F7.App.gameHandlers || F7.Modals.isOpen() || !!(active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName));
  }

  function applyPending() {
    if (!pending) return;
    if (!busy()) {
      reload(pending);
    } else if (F7.App.gameHandlers && !warned) {
      warned = true;
      F7.App.toast('Nova versão do jogo: ela entra quando a partida acabar.', { iconName: 'restart', duration: 5000 });
    }
  }

  async function check() {
    if (!loaded) return;
    try {
      const config = await F7.Api.request('GET', '/config', undefined, { auth: false });
      if (outdated(config)) {
        pending = config.build;
        applyPending();
      }
    } catch (error) {
      /* sem conexão agora: tenta na próxima */
    }
  }

  function start() {
    setInterval(() => document.visibilityState === 'visible' && check(), CHECK_MS);
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check());
    // Trocar de tela é a hora natural de atualizar o que ficou pendente.
    window.addEventListener('hashchange', () => setTimeout(applyPending, 0));
  }

  F7.Update = { outdated, reload, check, start };
})(globalThis.F7 = globalThis.F7 || {});
