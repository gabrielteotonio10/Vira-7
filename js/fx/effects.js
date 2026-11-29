/**
 * Vira-7 — Efeitos visuais.
 *
 *  - flyCard:   carta voando (com giro 3D) de um ponto da tela até outro.
 *  - burst / confetti / snow: sistema de partículas em um canvas de tela cheia.
 *  - banner:    grandes anúncios no centro da tela ("VIRA 7!", "ESTOUROU!").
 *  - floatText: números flutuantes ("+8").
 *  - flash, shake, countUp: pequenos detalhes de "game feel".
 *
 * Todas as funções que animam retornam Promises, para o controlador poder aguardá-las.
 */
((F7) => {
  'use strict';

  /**
   * `light`: "Efeitos leves" dos Ajustes (sem faíscas, confetes, clarões e tremidas).
   * As cartas voam e viram igual em qualquer aparelho e navegador: a preferência de
   * "reduzir movimento" do sistema NÃO muda a animação do jogo (todo mundo vê a mesma coisa).
   */
  const state = {
    speed: 1,
    light: false,
  };

  /** Navegador sem Web Animations (muito antigo): o jogo continua, só sem o voo. */
  const canAnimate = typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function';

  /** Converte uma duração "base" na duração real (só a velocidade da mesa local muda isso). */
  const dur = (ms) => ms / state.speed;
  const wait = (ms) => F7.utils.wait(dur(ms));

  /**
   * Espera uma animação terminar, mas nunca para sempre: com a aba em segundo plano o
   * navegador pausa as animações, e a partida online não pode ficar presa nisso.
   */
  const settle = (animation, ms) =>
    Promise.race([animation.finished.catch(() => {}), F7.utils.wait(ms + 250)]);

  function setSpeed(speed) {
    state.speed = speed > 0 ? speed : 1;
  }

  function layer(className) {
    let el = document.querySelector(`.${className}`);
    if (!el) {
      el = document.createElement('div');
      el.className = className;
      el.setAttribute('aria-hidden', 'true');
      document.body.appendChild(el);
    }
    return el;
  }

  const center = (rect) => ({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });

  /* ------------------------------------------------------------------ */
  /* Carta voando                                                        */
  /* ------------------------------------------------------------------ */

  /**
   * @param {{
   *   cardEl: HTMLElement, from: DOMRect, to: DOMRect,
   *   flip?: boolean, duration?: number, lift?: number, spin?: number,
   * }} options
   *   `cardEl` é um elemento de carta já montado (veja F7.CardView). Ele é usado como clone
   *   e removido no fim. Com `flip`, a carta sai de costas e termina de frente.
   */
  function flyCard({ cardEl, from, to, flip = false, duration = 560, lift = 1.25, spin = 0 }) {
    const host = layer('fly-layer');
    const el = cardEl;
    el.style.setProperty('--w', `${to.width}px`);
    if (flip) el.classList.remove('is-face-down');
    host.appendChild(el);
    if (!canAnimate) {
      el.style.transform = `translate(${to.left}px, ${to.top}px)`;
      return F7.utils.wait(dur(duration)).then(() => el.remove());
    }

    const scaleFrom = from.width / to.width;
    const dx = to.left - from.left;
    const dy = to.top - from.top;
    // O arco sobe mais quanto mais longe a carta vai; para a esquerda ou direita, vira para o lado certo.
    const arc = Math.min(120, 40 + Math.hypot(dx, dy) * 0.18);
    const midX = from.left + dx * 0.5;
    const midY = Math.min(from.top, to.top) - arc;
    const tilt = spin || (dx > 0 ? 10 : dx < 0 ? -10 : 6);
    const at = (x, y, scale, rotate) => `translate(${x}px, ${y}px) scale(${scale}) rotate(${rotate}deg)`;
    const time = dur(duration);

    el.classList.add('is-flying');
    const move = el.animate(
      [
        // 1) sai do monte: dá um pulinho para cima, como quem puxa a carta do topo
        { transform: at(from.left, from.top, scaleFrom, 0), offset: 0, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
        { transform: at(from.left + dx * 0.06, from.top - 22, scaleFrom * 1.14, -tilt * 0.6), offset: 0.16, easing: 'cubic-bezier(0.4, 0, 0.3, 1)' },
        // 2) cruza a mesa em arco, crescendo e inclinando
        { transform: at(midX, midY, lift, tilt), offset: 0.52, easing: 'cubic-bezier(0.3, 0, 0.5, 1)' },
        // 3) desce até o lugar passando um pouquinho do ponto e assenta
        { transform: at(to.left + dx * -0.02, to.top - 12, 1.1, -tilt * 0.3), offset: 0.86, easing: 'cubic-bezier(0.3, 0, 0.5, 1)' },
        { transform: at(to.left, to.top, 1, 0), offset: 1 },
      ],
      { duration: time, fill: 'forwards' },
    );

    // A sombra cresce enquanto a carta sobe e encolhe ao pousar. Não vale para a carta que vira:
    // no Safari, um `filter` no ancestral achata o 3D e a virada some.
    if (!flip) {
      el.animate(
        [
          { filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.25))' },
          { filter: 'drop-shadow(0 22px 14px rgba(0,0,0,0.32))', offset: 0.5 },
          { filter: 'drop-shadow(0 3px 3px rgba(0,0,0,0.25))' },
        ],
        { duration: time, fill: 'forwards' },
      );
    }

    if (flip) flipInAir(el, time);

    // Rastro: pequenas faíscas ficam para trás enquanto a carta voa.
    let trail = null;
    if (!state.light && time > 200) {
      trail = setInterval(() => {
        const rect = el.getBoundingClientRect();
        if (rect.width) burst(rect.left + rect.width / 2, rect.top + rect.height / 2, { colors: ['#ffffff', '#ffe45e'], count: 2, speed: 45, size: 2.6, life: 0.35, gravity: 40 });
      }, 55);
    }

    return settle(move, time).then(() => {
      clearInterval(trail);
      // Pouso: pequena poeira e um anel que se abre sob a carta.
      const { x } = center(to);
      burst(x, to.top + to.height - 4, { colors: ['#ffffff', '#fff3bf'], count: 7, speed: 85, size: 3, life: 0.4, gravity: 120 });
      landRing(x, to.top + to.height * 0.6, to.width);
      el.remove();
    });
  }

  /**
   * Virada no ar, igual em qualquer navegador: a carta "fecha" até ficar de lado (só o verso
   * aparece), troca de face exatamente nesse instante e "abre" já de frente. É só 2D (escala
   * e opacidade): nada de `backface-visibility`/`preserve-3d`, que o WebKit desenha diferente.
   * Com cartas do tamanho das da mesa, fica igual a um giro em 3D.
   */
  const FLIP_EDGE = 0.4;
  function flipInAir(el, time) {
    const inner = el.querySelector('.card__inner');
    const front = el.querySelector('.card__front');
    const back = el.querySelector('.card__back');
    if (!inner || !front || !back) return;
    const edge = FLIP_EDGE;
    const after = edge + 0.002;
    const squeeze = (x, y = 1) => `scale(${x}, ${y})`;
    inner.animate(
      [
        { transform: squeeze(1), offset: 0 },
        { transform: squeeze(1), offset: 0.14, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
        { transform: squeeze(0.02, 1.06), offset: edge },
        { transform: squeeze(0.02, 1.06), offset: after, easing: 'cubic-bezier(0.1, 0.4, 0.5, 1)' },
        { transform: squeeze(1), offset: 0.68 },
        { transform: squeeze(1), offset: 1 },
      ],
      { duration: time, fill: 'forwards' },
    );
    const swap = (from, to) => [
      { opacity: from, offset: 0 },
      { opacity: from, offset: edge },
      { opacity: to, offset: after },
      { opacity: to, offset: 1 },
    ];
    back.animate(swap(1, 0), { duration: time, fill: 'forwards' });
    front.animate(swap(0, 1), { duration: time, fill: 'forwards' });
  }

  /** Anel que se abre onde a carta pousou. */
  function landRing(x, y, size) {
    const ring = document.createElement('i');
    ring.className = 'land-ring';
    ring.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px`;
    layer('fly-layer').appendChild(ring);
    setTimeout(() => ring.remove(), 520);
  }

  /**
   * Um valor (ex.: "+18") que sai de um elemento e voa em arco até outro, deixando faíscas.
   * Usado ao parar: os pontos "viajam" das cartas até o placar da rodada.
   */
  function flyValue({ text, from, to, color = '#3ee08f', duration = 700 }) {
    if (!from || !to) return Promise.resolve();
    if (!canAnimate) return wait(duration);
    const a = center(from.getBoundingClientRect());
    const b = center(to.getBoundingClientRect());
    const el = document.createElement('span');
    el.className = 'fly-value';
    el.textContent = text;
    el.style.setProperty('--fly-color', color);
    layer('fly-layer').appendChild(el);
    const time = dur(duration);
    const mid = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - 70 };
    const at = (p, scale) => `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${scale})`;
    const anim = el.animate(
      [
        { transform: at(a, 0.4), opacity: 0 },
        { transform: at(a, 1.25), opacity: 1, offset: 0.18 },
        { transform: at(mid, 1.35), opacity: 1, offset: 0.55 },
        { transform: at(b, 0.9), opacity: 1, offset: 0.92 },
        { transform: at(b, 0.5), opacity: 0 },
      ],
      { duration: time, easing: 'cubic-bezier(0.3, 0.1, 0.3, 1)', fill: 'forwards' },
    );
    let trail = null;
    if (!state.light) {
      trail = setInterval(() => {
        const rect = el.getBoundingClientRect();
        if (rect.width) burst(rect.left + rect.width / 2, rect.top + rect.height / 2, { colors: [color, '#ffffff'], count: 2, speed: 50, size: 3, life: 0.4, gravity: 30 });
      }, 50);
    }
    return settle(anim, time).then(() => {
      clearInterval(trail);
      el.remove();
      burst(b.x, b.y, { colors: [color, '#ffffff'], count: 12, speed: 170, size: 3.5, life: 0.5, gravity: 200 });
    });
  }

  /**
   * Carta que sai de jogo: sobe um pouco, encolhe girando e some em uma nuvem de partículas.
   * @param {{ cardEl: HTMLElement, rect: DOMRect, duration?: number }} options
   */
  function vanish({ cardEl, rect, duration = 520 }) {
    const host = layer('fly-layer');
    cardEl.style.setProperty('--w', `${rect.width}px`);
    host.appendChild(cardEl);

    const time = dur(duration);
    const base = `translate(${rect.left}px, ${rect.top}px)`;
    if (!canAnimate) return F7.utils.wait(time).then(() => cardEl.remove());
    const spin = Math.random() < 0.5 ? -24 : 24;

    const anim = cardEl.animate(
      [
        { transform: `${base} translateY(0px) scale(1) rotate(0deg)`, opacity: 1 },
        { transform: `${base} translateY(-14px) scale(1.12) rotate(${spin / 2}deg)`, opacity: 1, offset: 0.35 },
        { transform: `${base} translateY(-30px) scale(0.1) rotate(${spin}deg)`, opacity: 0 },
      ],
      { duration: time, easing: 'cubic-bezier(0.4, 0, 0.8, 0.4)', fill: 'forwards' },
    );

    const { x, y } = center(rect);
    setTimeout(() => burst(x, y, { colors: ['#ffffff', '#c9c4ff'], count: 8, speed: 160, size: 3, life: 0.5, gravity: 200 }), time * 0.6);

    return settle(anim, time).then(() => cardEl.remove());
  }

  /* ------------------------------------------------------------------ */
  /* Partículas                                                          */
  /* ------------------------------------------------------------------ */

  const particles = [];
  let canvas = null;
  let ctx = null;
  let running = false;
  let lastTime = 0;

  function ensureCanvas() {
    if (canvas) return;
    canvas = document.createElement('canvas');
    canvas.className = 'fx-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
  }

  function resize() {
    if (!canvas) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function spawn(particle) {
    if (state.light) return;
    ensureCanvas();
    particles.push({
      rotation: Math.random() * Math.PI * 2,
      spinSpeed: (Math.random() - 0.5) * 10,
      gravity: 900,
      drag: 0.985,
      shape: 'circle',
      age: 0,
      wobble: Math.random() * 10,
      ...particle,
    });
    if (!running) {
      running = true;
      lastTime = performance.now();
      requestAnimationFrame(tick);
    }
  }

  function drawStar(c, r) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const radius = i % 2 ? r * 0.45 : r;
      const angle = (i * Math.PI) / 5 - Math.PI / 2;
      c.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    c.closePath();
    c.fill();
  }

  function drawFlake(c, r) {
    c.lineWidth = Math.max(1, r * 0.22);
    c.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      c.rotate(Math.PI / 3);
      c.beginPath();
      c.moveTo(-r, 0);
      c.lineTo(r, 0);
      c.stroke();
    }
  }

  function tick(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000) * state.speed;
    lastTime = now;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        particles.splice(i, 1);
        continue;
      }
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.gravity * dt;
      p.x += p.vx * dt + (p.shape === 'confetti' ? Math.sin(p.age * 6 + p.wobble) * 0.6 : 0);
      p.y += p.vy * dt;
      p.rotation += p.spinSpeed * dt;

      const fade = 1 - p.age / p.life;
      ctx.save();
      ctx.globalAlpha = Math.min(1, fade * 1.6);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;

      if (p.shape === 'confetti') {
        const flipScale = Math.cos(p.age * 8 + p.wobble);
        ctx.scale(1, flipScale);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      } else if (p.shape === 'star') {
        drawStar(ctx, p.size);
      } else if (p.shape === 'flake') {
        drawFlake(ctx, p.size);
      } else if (p.shape === 'shard') {
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.6, p.size);
        ctx.lineTo(-p.size * 0.6, p.size * 0.4);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * fade + 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (particles.length) requestAnimationFrame(tick);
    else {
      running = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  /** Explosão de partículas a partir de um ponto. */
  function burst(x, y, { colors = ['#fff'], count = 24, speed = 380, shape = 'circle', size = 5, life = 0.9, gravity = 700 } = {}) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = speed * (0.35 + Math.random() * 0.65);
      spawn({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - speed * 0.25,
        color: pick(colors),
        size: size * (0.6 + Math.random() * 0.8),
        life: life * (0.7 + Math.random() * 0.6),
        shape: Array.isArray(shape) ? pick(shape) : shape,
        gravity,
      });
    }
  }

  /** Explosão centrada em um elemento. */
  function burstAt(el, options) {
    if (!el) return;
    const { x, y } = center(el.getBoundingClientRect());
    burst(x, y, options);
  }

  const CONFETTI_COLORS = ['#ff5e7e', '#ffb547', '#ffe45e', '#5eff9b', '#5ee7ff', '#8a7bff', '#ff5ec8', '#ffffff'];

  /** Chuva de confete pela tela inteira. */
  function confetti({ count = 160, colors = CONFETTI_COLORS } = {}) {
    const w = window.innerWidth;
    for (let i = 0; i < count; i++) {
      spawn({
        x: Math.random() * w,
        y: -20 - Math.random() * window.innerHeight * 0.5,
        vx: (Math.random() - 0.5) * 160,
        vy: 120 + Math.random() * 220,
        color: pick(colors),
        size: 8 + Math.random() * 8,
        life: 3 + Math.random() * 1.5,
        shape: 'confetti',
        gravity: 140,
        drag: 0.995,
      });
    }
    // Dois canhões laterais
    [0.05, 0.95].forEach((side) => {
      for (let i = 0; i < count / 4; i++) {
        const dir = side < 0.5 ? 1 : -1;
        spawn({
          x: w * side,
          y: window.innerHeight * 0.85,
          vx: dir * (250 + Math.random() * 500),
          vy: -(600 + Math.random() * 600),
          color: pick(colors),
          size: 8 + Math.random() * 7,
          life: 2.6 + Math.random(),
          shape: 'confetti',
          gravity: 700,
          drag: 0.99,
        });
      }
    });
  }

  /** Flocos de neve caindo sobre um elemento (Congelar). */
  function snow(el, count = 36) {
    if (!el) return;
    const rect = el.getBoundingClientRect();
    for (let i = 0; i < count; i++) {
      spawn({
        x: rect.left + Math.random() * rect.width,
        y: rect.top - 10 + Math.random() * rect.height * 0.4,
        vx: (Math.random() - 0.5) * 60,
        vy: 30 + Math.random() * 80,
        color: pick(['#ffffff', '#c9f1ff', '#7fd8ff']),
        size: 3 + Math.random() * 5,
        life: 1.4 + Math.random() * 1.2,
        shape: 'flake',
        gravity: 30,
        drag: 0.99,
        spinSpeed: (Math.random() - 0.5) * 3,
      });
    }
  }

  /* ------------------------------------------------------------------ */
  /* Textos, anúncios e detalhes                                         */
  /* ------------------------------------------------------------------ */

  function floatText(el, text, color = '#fff') {
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const node = document.createElement('div');
    node.className = 'float-text';
    node.textContent = text;
    node.style.left = `${rect.left + rect.width / 2}px`;
    node.style.top = `${rect.top}px`;
    node.style.setProperty('--float-color', color);
    node.style.animationDuration = `${dur(1100)}ms`;
    document.body.appendChild(node);
    setTimeout(() => node.remove(), dur(1100) + 50);
  }

  /**
   * Mostra um anúncio grande no centro da tela.
   * @returns {Promise<void>} resolve quando o anúncio some.
   */
  async function banner(title, { sub = '', variant = 'round', hold = 900 } = {}) {
    const host = layer('banner-layer');
    const node = document.createElement('div');
    node.className = `banner banner--${variant}`;
    node.setAttribute('role', 'status');
    const titleEl = document.createElement('div');
    titleEl.className = 'banner__title';
    titleEl.textContent = title;
    node.appendChild(titleEl);
    if (sub) {
      const subEl = document.createElement('div');
      subEl.className = 'banner__sub';
      subEl.textContent = sub;
      node.appendChild(subEl);
    }
    host.appendChild(node);
    await wait(520 + hold);
    node.classList.add('is-leaving');
    await wait(360);
    node.remove();
  }

  function flash(color) {
    if (state.light) return;
    const node = document.createElement('div');
    node.className = 'screen-flash';
    if (color) node.style.setProperty('--flash-color', color);
    document.body.appendChild(node);
    setTimeout(() => node.remove(), 700);
  }

  /** Reinicia uma animação CSS adicionando a classe novamente. */
  function retrigger(el, className, duration = 600) {
    if (!el) return;
    el.classList.remove(className);
    void el.offsetWidth; // força reflow
    el.classList.add(className);
    setTimeout(() => el.classList.remove(className), dur(duration));
  }

  const shake = (el) => (state.light ? undefined : retrigger(el, 'is-shaking', 600));

  /** Anima um número de `from` até `to`. */
  function countUp(el, from, to, duration = 600) {
    if (!el) return Promise.resolve();
    const time = dur(duration);
    if (from === to || time < 30) {
      el.textContent = String(to);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const start = performance.now();
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        el.textContent = String(to);
        resolve();
      };
      const step = (now) => {
        if (done) return;
        const t = Math.min(1, (now - start) / time);
        const eased = 1 - Math.pow(1 - t, 3);
        el.textContent = String(Math.round(from + (to - from) * eased));
        if (t < 1) requestAnimationFrame(step);
        else finish();
      };
      requestAnimationFrame(step);
      // Garante o fim mesmo se a aba não estiver sendo desenhada.
      setTimeout(finish, time + 250);
    });
  }

  F7.FX = {
    state,
    dur,
    wait,
    setSpeed,
    flyCard,
    flyValue,
    landRing,
    vanish,
    burst,
    burstAt,
    confetti,
    snow,
    floatText,
    banner,
    flash,
    shake,
    retrigger,
    countUp,
    center,
  };
})(globalThis.F7 = globalThis.F7 || {});
