const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
globalThis.F7 = {};
vm.runInThisContext(fs.readFileSync(path.join(root, 'js/online/timeline.js'), 'utf8'));
const { Timeline } = globalThis.F7;

test('o horário do servidor é convertido para o relógio do aparelho', () => {
  assert.equal(Timeline.local(10_000, 250), 9_750);
  assert.equal(Timeline.local(undefined, 250), null);
});

test('quem recebe o evento antes espera o horário; relógio errado não trava o jogo', () => {
  assert.equal(Timeline.waitFor(5_000, 4_300), 700);
  assert.equal(Timeline.waitFor(5_000, 6_000), 0);
  assert.equal(Timeline.waitFor(null, 6_000), 0);
  assert.equal(Timeline.waitFor(999_000, 0), 30_000);
});

test('quem está atrasado anima mais rápido até alcançar os outros', () => {
  assert.equal(Timeline.speedFor(10_000, 0, 10_200), 1);
  assert.equal(Timeline.speedFor(10_000, 0, 11_500), 1.6);
  assert.equal(Timeline.speedFor(10_000, 0, 20_000), 3);
  assert.equal(Timeline.speedFor(null, 30, 0), 3);
});

test('toda animação do controlador tem duração marcada na linha do tempo', () => {
  const controller = fs.readFileSync(path.join(root, 'js/ui/game-controller.js'), 'utf8');
  const handled = [...controller.matchAll(/async on([A-Z]\w+)\(/g)].map((m) => m[1][0].toLowerCase() + m[1].slice(1));
  // gameOver encerra a fila; secondChanceKept só escreve no histórico.
  const instant = new Set(['gameOver', 'secondChanceKept', 'event']);
  const missing = handled.filter((name) => !instant.has(name) && !Timeline.EVENT_MS[name]);
  assert.deepEqual(missing, []);
});
