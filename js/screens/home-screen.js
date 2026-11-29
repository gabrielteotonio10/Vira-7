/**
 * Vira-7 — Início: partida rápida, criar sala, entrar com código e salas públicas.
 */
((F7) => {
  'use strict';

  const { h, clear } = F7.dom;
  const { icon } = F7.icons;
  const App = F7.App;

  const TARGETS = [50, 100, 150, 200, 300, 500];
  const TIMERS = [[0, 'Sem tempo'], [15, '15s'], [30, '30s'], [45, '45s'], [60, '60s'], [90, '90s']];

  /** Controle segmentado ligado a um valor. */
  function segmented(options, value, label, onChange) {
    let current = value;
    const root = h('div', { class: 'segmented segmented--wrap', role: 'radiogroup', 'aria-label': label });
    const paint = () => buttons.forEach((b, i) => b.setAttribute('aria-checked', String(options[i][0] === current)));
    const buttons = options.map(([optionValue, text]) => {
      const button = h(
        'button',
        {
          type: 'button',
          role: 'radio',
          'aria-checked': String(optionValue === current),
          onClick: () => {
            if (button.disabled) return;
            current = optionValue;
            paint();
            F7.Sound.click();
            if (onChange) onChange(current);
          },
        },
        text,
      );
      root.appendChild(button);
      return button;
    });
    return {
      el: root,
      get value() { return current; },
      /** Escolhe um valor por código (sem som nem aviso de mudança). */
      set(next) {
        current = next;
        paint();
      },
      /** Habilita só as opções em que `allowed(valor)` é verdadeiro. */
      setEnabled(allowed) {
        buttons.forEach((b, i) => {
          b.disabled = !allowed(options[i][0]);
        });
      },
    };
  }

  function option(label, control, hint) {
    return h(
      'div',
      { class: 'form__field' },
      h('span', { class: 'form__label' }, label),
      control,
      hint ? h('small', { class: 'form__hint' }, hint) : null,
    );
  }

  /** Campos de configuração de uma sala (usados ao criar e ao editar no lobby). */
  function roomForm(initial = {}) {
    const name = h('input', {
      class: 'field', type: 'text', maxlength: 40, value: initial.name || '',
      placeholder: `Sala de ${App.state.me.profile.username}`, 'aria-label': 'Nome da sala',
    });
    const visibility = segmented([['private', 'Privada'], ['public', 'Pública']], initial.visibility || 'private', 'Quem pode entrar');
    // Duplas só funcionam com 4, 6 ou 8 pessoas: ao escolher Duplas, os números ímpares (e o 2) ficam bloqueados.
    const validForTeams = (n) => n >= 4 && n % 2 === 0;
    const syncTeams = () => {
      if (teams.value) {
        players.setEnabled(validForTeams);
        if (!validForTeams(players.value)) players.set(Math.min(8, Math.max(4, players.value + (players.value % 2 ? 1 : 0))));
        teamsHint.textContent = 'Duplas só aceitam 4, 6 ou 8 jogadores (as CPUs completam a mesa). Quem senta na frente de você é seu parceiro.';
      } else {
        players.setEnabled(() => true);
        teamsHint.textContent = 'Duplas: quem senta na frente de você é seu parceiro e os pontos são somados. Precisa de 4, 6 ou 8 jogadores (CPUs completam a mesa).';
      }
    };
    const players = segmented([2, 3, 4, 5, 6, 7, 8].map((n) => [n, String(n)]), initial.maxPlayers || 4, 'Número de jogadores');
    const target = segmented(TARGETS.map((n) => [n, String(n)]), initial.targetScore || 200, 'Pontos para vencer');
    const timer = segmented(TIMERS, initial.turnSeconds ?? 30, 'Tempo por jogada');
    const teams = segmented([[false, 'Cada um por si'], [true, 'Duplas (2x2)']], !!initial.teamMode, 'Modo de jogo', syncTeams);
    const teamsHint = h('small', { class: 'form__hint' });
    // Baralho: com penalidades (99 cartas, o padrão) ou o clássico do Flip 7 (94 cartas).
    const deck = segmented([[2, 'Com penalidades (99)'], [1, 'Clássico (94)']], initial.deckVersion || 2, 'Baralho');
    // Sala privada: os amigos podem ver o código e entrar sem pedir?
    const friendsJoin = segmented([[false, 'Só com o código'], [true, 'Amigos entram direto']], !!initial.friendsJoin, 'Amigos');

    const el = h(
      'div',
      { class: 'form' },
      option('Nome da sala', name),
      option('Quem pode entrar', visibility.el, 'Privada: só com o código de convite. Pública: aparece na lista para todos.'),
      option('Jogadores (máximo)', players.el),
      option('Pontos para vencer', target.el, 'A regra original do Flip 7 é 200 pontos.'),
      option('Tempo por jogada', timer.el, 'Quando o tempo acaba, o jogador para automaticamente.'),
      h('div', { class: 'form__field' }, h('span', { class: 'form__label' }, 'Modo de jogo'), teams.el, teamsHint),
      option('Baralho', deck.el, 'Penalidades: uma −6, duas −4 e duas −2. O clássico tem só as 94 cartas oficiais do Flip 7.'),
      option('Amigos', friendsJoin.el, 'Em sala privada, "Amigos entram direto" mostra o código na lista de amigos. Em sala pública não muda nada.'),
    );
    syncTeams();
    return {
      el,
      values: () => ({
        name: name.value.trim(),
        visibility: visibility.value,
        maxPlayers: players.value,
        targetScore: target.value,
        turnSeconds: timer.value,
        teamMode: teams.value,
        deckVersion: deck.value,
        friendsJoin: friendsJoin.value,
      }),
    };
  }

  /**
   * Entra (ou cria) uma sala. Se a pessoa ainda está em outra, pergunta o que fazer em vez de
   * levá-la para a sala antiga. `request(leaveCurrent)` faz o pedido à API.
   * @returns {Promise<object|null>} a resposta da API, ou null se a pessoa desistiu
   */
  async function withRoomSwitch(request) {
    try {
      return await request(false);
    } catch (error) {
      const current = error.code === 'ALREADY_IN_ROOM' && error.details && error.details.room;
      if (!current) throw error;
      const playing = current.status === 'playing';
      const consequence = playing
        ? 'Sair agora conta como derrota naquela partida.'
        : current.isHost && current.others
          ? 'Você é o anfitrião: ao sair, a sala é fechada para todos.'
          : 'Você pode voltar depois usando o código de convite.';
      const choice = await F7.Modals.open({
        title: 'Você ainda está em outra sala',
        eyebrow: `Código ${current.code}`,
        body: h('div', { class: 'form' }, h('p', {}, h('strong', {}, current.name)), h('p', { class: 'form__hint' }, consequence)),
        actions: [
          { label: 'Cancelar', value: null, variant: 'ghost' },
          { label: 'Voltar para ela', value: 'back', variant: 'ghost' },
          { label: 'Sair e continuar', value: 'leave', variant: 'primary' },
        ],
      }).result;
      if (choice === 'back') {
        App.navigate(`/sala/${current.code}`);
        return null;
      }
      return choice === 'leave' ? request(true) : null;
    }
  }

  async function createRoom() {
    const form = roomForm();
    const ok = await F7.Modals.open({
      title: 'Criar sala',
      eyebrow: 'Partida personalizada',
      body: form.el,
      actions: [
        { label: 'Cancelar', value: false, variant: 'ghost' },
        { label: 'Criar sala', value: true, variant: 'primary', iconName: 'plus' },
      ],
    }).result;
    if (!ok) return;
    try {
      const result = await withRoomSwitch((leaveCurrent) => F7.Api.post('/rooms', { ...form.values(), leaveCurrent }));
      if (result) App.navigate(`/sala/${result.room.code}`);
    } catch (error) {
      App.toast(error.message, { variant: 'bust' });
    }
  }

  async function joinByCode() {
    const input = h('input', {
      class: 'field field--code', type: 'text', maxlength: 6, placeholder: 'ABC123',
      autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'aria-label': 'Código da sala',
    });
    input.addEventListener('input', () => {
      input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    });
    const modal = F7.Modals.open({
      title: 'Entrar com código',
      eyebrow: 'Sala privada',
      body: h('div', { class: 'form' }, h('p', { class: 'form__hint' }, 'Digite o código de 6 caracteres que seu amigo enviou.'), input),
      actions: [
        { label: 'Cancelar', value: false, variant: 'ghost' },
        { label: 'Entrar', value: true, variant: 'primary' },
      ],
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') modal.close(true);
    });
    setTimeout(() => input.focus(), 80);
    if (!(await modal.result)) return;
    await enter(input.value);
  }

  /** Evita que dois toques seguidos peçam entrada em duas salas ao mesmo tempo. */
  let entering = false;

  async function enter(code) {
    if (entering) return;
    entering = true;
    const stale = App.guard();
    try {
      const result = await withRoomSwitch((leaveCurrent) =>
        F7.Api.post(`/rooms/${encodeURIComponent(code || '-')}/join`, { leaveCurrent }),
      );
      if (result && !stale()) App.navigate(`/sala/${result.room.code}`);
    } catch (error) {
      App.toast(error.message, { variant: 'bust' });
    } finally {
      entering = false;
    }
  }

  async function quickMatch(button) {
    await App.busy(button, async () => {
      const result = await withRoomSwitch((leaveCurrent) => F7.Api.post('/rooms/quick', { leaveCurrent }));
      if (result) App.navigate(`/sala/${result.room.code}`);
    });
  }

  function actionCard({ iconName, title, text, accent, onClick, href }) {
    const attrs = { class: 'action-card', style: { '--accent': accent } };
    const content = [
      h('span', { class: 'action-card__icon', html: icon(iconName) }),
      h('strong', {}, title),
      h('span', {}, text),
    ];
    if (href) return h('a', { ...attrs, href }, content);
    const button = h('button', { ...attrs, type: 'button' }, content);
    button.addEventListener('click', () => onClick(button));
    return button;
  }

  function roomRow(room) {
    const full = room.playerCount >= room.maxPlayers;
    return h(
      'li',
      { class: 'room-row' },
      F7.Avatars.create({ avatar: room.hostAvatar, name: room.hostName }),
      h(
        'div',
        { class: 'room-row__main' },
        h('strong', {}, room.name),
        h(
          'span',
          {},
          `de ${room.hostName} · meta ${room.targetScore} · `,
          room.turnSeconds ? `${room.turnSeconds}s por jogada` : 'sem tempo',
          room.mode === 'quick' ? ' · partida rápida' : '',
          room.teamMode ? ' · duplas' : '',
        ),
      ),
      h('span', { class: `chip ${full ? 'is-full' : ''}` }, h('span', { html: icon('user') }), h('strong', {}, `${room.playerCount}/${room.maxPlayers}`)),
      room.teamMode ? h('span', { class: 'chip' }, 'Duplas') : null,
      h('button', { type: 'button', class: `btn ${full ? 'btn--ghost' : 'btn--success'}`, onClick: () => enter(room.code) }, full ? 'Assistir' : 'Entrar na sala'),
    );
  }

  /**
   * Lista de salas que não "pula" debaixo do dedo: cada sala fica no mesmo lugar enquanto a
   * tela estiver aberta, as novas entram no fim e as que fecharam ficam apagadas até a pessoa
   * tocar em atualizar. Só a linha que mudou é redesenhada.
   */
  function roomList(list) {
    let entries = new Map(); // código → { room, el, key, closed }

    const place = (entry, el) => {
      if (entry.el) entry.el.replaceWith(el);
      else list.appendChild(el);
      entry.el = el;
    };

    return {
      reset() {
        entries = new Map();
        clear(list);
      },
      openCodes() {
        return [...entries.values()].filter((entry) => !entry.closed).map((entry) => entry.room.code);
      },
      update(rooms) {
        // Primeira carga (ou só avisos na tela): começa do zero.
        if (!entries.size) clear(list);
        const incoming = new Map(rooms.map((room) => [room.code, room]));
        entries.forEach((entry, code) => {
          if (incoming.has(code) || entry.closed) return;
          entry.closed = true;
          place(entry, closedRow(entry.room));
        });
        incoming.forEach((room, code) => {
          const key = JSON.stringify(room);
          let entry = entries.get(code);
          if (entry && !entry.closed && entry.key === key) return;
          if (!entry) entries.set(code, (entry = {}));
          Object.assign(entry, { room, key, closed: false });
          place(entry, roomRow(room));
        });
        if (!entries.size) {
          list.appendChild(h('li', {}, App.empty('flip', 'Nenhuma sala pública aberta', 'Crie uma ou use a partida rápida para começar.')));
        }
      },
    };
  }

  function closedRow(room) {
    return h(
      'li',
      { class: 'room-row is-closed' },
      F7.Avatars.create({ avatar: room.hostAvatar, name: room.hostName }),
      h('div', { class: 'room-row__main' }, h('strong', {}, room.name), h('span', {}, 'Essa sala fechou ou já começou')),
      h('button', { type: 'button', class: 'btn btn--ghost', disabled: true }, 'Indisponível'),
    );
  }

  /** Quem está com as animações reduzidas (sem saber) é avisado e liga as completas com um toque. */
  function motionNotice() {
    const { reduced, byDevice } = App.motion(App.state.settings);
    if (!reduced || F7.storage.load('motionNotice', false)) return null;
    const full = h('button', { type: 'button', class: 'btn btn--primary' }, 'Ver animações completas');
    const keep = h('button', { type: 'button', class: 'btn btn--ghost' }, 'Manter assim');
    const panel = h(
      'section',
      { class: 'panel guest-note motion-note' },
      h(
        'div',
        {},
        h('strong', {}, 'Suas animações estão reduzidas'),
        h('p', {}, byDevice ? 'O seu aparelho pede menos movimento, por isso as cartas não voam.' : 'A opção de animações reduzidas está ligada nesta conta, por isso as cartas não voam.'),
      ),
      h('div', { class: 'motion-note__actions' }, keep, full),
    );
    full.addEventListener('click', () => {
      App.saveSettings({ ...App.state.settings, reducedMotion: false, fullMotion: true });
      panel.remove();
      App.toast('Animações completas ligadas.', { variant: 'stay' });
    });
    keep.addEventListener('click', () => {
      F7.storage.save('motionNotice', true);
      panel.remove();
    });
    return panel;
  }

  async function home() {
    const stale = App.guard();
    const { profile, stats, activeRoom, level } = await App.refreshMe();
    if (stale()) return undefined;
    const list = h('ul', { class: 'room-list' }, h('li', {}, App.loading('Procurando salas…')));

    const stat = (value, label) => h('div', { class: 'stat-pill' }, h('strong', {}, String(value)), h('span', {}, label));

    App.render(
      h(
        'div',
        { class: 'home' },
        h(
          'section',
          { class: 'home__hello panel' },
          F7.Avatars.create({ avatar: profile.avatar, name: profile.username }, 'avatar--hero'),
          h(
            'div',
            { class: 'home__hello-text' },
            h('h1', {}, `E aí, ${profile.username}!`),
            h('p', {}, stats.gamesPlayed ? 'Bora virar umas cartas?' : 'Sua primeira partida começa aqui embaixo.'),
            F7.levelBar(level),
            h(
              'div',
              { class: 'stat-pills' },
              stat(stats.wins, stats.wins === 1 ? 'vitória' : 'vitórias'),
              stat(stats.gamesPlayed, stats.gamesPlayed === 1 ? 'partida' : 'partidas'),
              stat(`${stats.winRate}%`, 'aproveitamento'),
              stat(stats.flip7Count, 'Vira 7'),
            ),
          ),
        ),
        motionNotice(),
        activeRoom
          ? h(
              'section',
              { class: 'home__resume panel' },
              h('span', { class: 'home__resume-icon', html: icon('bolt') }),
              h(
                'div',
                {},
                h('strong', {}, activeRoom.status === 'playing' ? 'Você tem uma partida em andamento!' : `Você está na sala ${activeRoom.name}`),
                h('span', {}, `Código ${activeRoom.code}`),
              ),
              h('a', { class: 'btn btn--primary', href: `#/sala/${activeRoom.code}` }, activeRoom.status === 'playing' ? 'Voltar para a partida' : 'Voltar para a sala'),
            )
          : null,
        h(
          'section',
          { class: 'action-grid' },
          actionCard({ iconName: 'bolt', title: 'Partida rápida', text: 'Cai numa mesa com quem estiver online', accent: '#ff9186', onClick: quickMatch }),
          actionCard({ iconName: 'plus', title: 'Criar sala', text: 'Suas regras, seus convidados', accent: '#7be0ac', onClick: createRoom }),
          actionCard({ iconName: 'lock', title: 'Entrar com código', text: 'Recebi um convite', accent: '#8fc1ff', onClick: joinByCode }),
          actionCard({ iconName: 'user', title: 'Mesma tela', text: 'Todo mundo no mesmo aparelho', accent: '#ffa3b8', href: '#/local' }),
        ),
        h(
          'a',
          { class: 'home__tutorial', href: '#/tutorial' },
          h('span', { html: icon('help') }),
          'Nunca jogou? Faça o tutorial interativo',
        ),
        h(
          'section',
          { class: 'panel home__rooms' },
          h(
            'div',
            { class: 'section-head' },
            h('div', {}, h('h2', {}, 'Salas públicas'), h('small', { class: 'section-hint' }, 'Até 10 salas sorteadas · atualize para ver outras')),
            h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Atualizar lista', title: 'Atualizar', html: icon('restart'), onClick: () => load({ reshuffle: true }) }),
          ),
          list,
        ),
      ),
    );

    // Os números das estatísticas sobem do zero ao valor real.
    document.querySelectorAll('.stat-pill strong').forEach((el, i) => {
      const value = parseInt(el.textContent, 10);
      const suffix = el.textContent.replace(/^\d+/, '');
      if (!value) return;
      el.textContent = `0${suffix}`;
      setTimeout(() => F7.FX.countUp(el, 0, value, 700).then(() => { el.textContent = `${value}${suffix}`; }), 250 + i * 90);
    });

    let stopped = false;
    const rows = roomList(list);
    async function load({ reshuffle = false } = {}) {
      try {
        if (reshuffle) rows.reset();
        const keep = rows.openCodes();
        const { rooms } = await F7.Api.get(`/rooms/public${keep.length ? `?keep=${keep.join(',')}` : ''}`);
        if (!stopped) rows.update(rooms);
      } catch (error) {
        if (stopped) return;
        // Com salas na tela, uma falha passageira não apaga a lista.
        if (rows.openCodes().length) return;
        rows.reset();
        clear(list);
        list.appendChild(h('li', {}, App.empty('bolt', 'Não foi possível carregar as salas', error.message)));
      }
    }

    let pending = null;
    const watcher = F7.Realtime.watchPublicRooms(() => {
      clearTimeout(pending);
      pending = setTimeout(load, 400);
    });
    await load();

    return () => {
      stopped = true;
      clearTimeout(pending);
      watcher.stop();
    };
  }

  F7.Screens = Object.assign(F7.Screens || {}, { home, roomForm, segmented, withRoomSwitch });
})(globalThis.F7 = globalThis.F7 || {});
