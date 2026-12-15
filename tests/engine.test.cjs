'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { SnakeGame, DIRECTIONS } = require('../js/engine.js');

function makeGame(options = {}) {
  return new SnakeGame({
    cols: 21,
    rows: 21,
    rng: () => 0.5,
    ...options
  });
}

function isOnSnake(game, cell) {
  return game.snake.some((segment) => segment.x === cell.x && segment.y === cell.y);
}

test('initial state is idle, centered and ready to play', () => {
  const game = makeGame();

  assert.equal(game.status, 'idle');
  assert.equal(game.score, 0);
  assert.equal(game.foodsEaten, 0);
  assert.equal(game.level, 1);
  assert.equal(game.steps, 0);
  assert.equal(game.direction, 'right');
  assert.deepEqual(game.queue, []);
  assert.deepEqual(game.snake, [
    { x: 10, y: 10 },
    { x: 9, y: 10 },
    { x: 8, y: 10 }
  ]);
  assert.ok(game.food);
  assert.equal(isOnSnake(game, game.food), false);
  assert.equal(game.interval, 160);
  assert.equal(game.speedMultiplier, 1);
  assert.equal(game.highScore, 0);
  assert.equal(game.isNewRecord, false);
  assert.equal(game.won, false);
});

test('game starts and the snake moves one cell per step', () => {
  const game = makeGame();
  game.food = { x: 0, y: 0 };

  assert.equal(game.start(), true);
  assert.equal(game.status, 'running');
  assert.equal(game.start(), false);

  const result = game.step();

  assert.equal(result.moved, true);
  assert.equal(result.ate, false);
  assert.equal(result.gameOver, false);
  assert.equal(game.steps, 1);
  assert.equal(game.snake.length, 3);
  assert.deepEqual(game.snake, [
    { x: 11, y: 10 },
    { x: 10, y: 10 },
    { x: 9, y: 10 }
  ]);
});

test('eating food grows the snake, adds score and respawns food away from the body', () => {
  const game = makeGame();
  game.start();
  game.food = { x: 11, y: 10 };

  const result = game.step();

  assert.equal(result.moved, true);
  assert.equal(result.ate, true);
  assert.equal(result.gameOver, false);
  assert.equal(game.score, 10);
  assert.equal(game.foodsEaten, 1);
  assert.equal(game.snake.length, 4);
  assert.deepEqual(game.snake[0], { x: 11, y: 10 });
  assert.deepEqual(game.snake[3], { x: 8, y: 10 });
  assert.equal(game.level, 1);
  assert.equal(game.interval, 160);
  assert.equal(game.highScore, 10);
  assert.equal(game.isNewRecord, true);
  assert.ok(game.food);
  assert.equal(isOnSnake(game, game.food), false);
});

test('direct reversal and duplicate directions are rejected', () => {
  const game = makeGame();
  game.food = { x: 0, y: 0 };
  game.start();

  assert.equal(game.queueDirection('left'), false);
  assert.equal(game.queueDirection('right'), false);
  assert.equal(game.queueDirection('diagonal'), false);
  assert.equal(game.queueDirection(''), false);
  assert.equal(game.queueDirection(null), false);

  assert.equal(game.queueDirection('up'), true);
  assert.equal(game.queueDirection('up'), false);
  assert.equal(game.queueDirection('down'), false);
  assert.equal(game.queueDirection('left'), true);
  assert.equal(game.queueDirection('right'), false);
  assert.deepEqual(game.queue, ['up', 'left']);

  game.step();
  assert.equal(game.direction, 'up');
  assert.deepEqual(game.snake[0], { x: 10, y: 9 });
  assert.equal(game.status, 'running');

  game.step();
  assert.equal(game.direction, 'left');
  assert.deepEqual(game.snake[0], { x: 9, y: 9 });
  assert.equal(game.status, 'running');
});

test('reversal is rejected against the currently applied direction once the queue is empty', () => {
  const game = makeGame();
  game.food = { x: 0, y: 0 };
  game.start();

  assert.equal(game.queueDirection('up'), true);
  game.step();
  assert.equal(game.direction, 'up');
  assert.deepEqual(game.queue, []);

  assert.equal(game.queueDirection('down'), false);
  assert.equal(game.queueDirection('up'), false);
  assert.equal(game.queueDirection('left'), true);
  assert.equal(game.queueDirection('left'), false);
});

test('hitting any of the four walls ends the game', () => {
  const cases = [
    { name: 'right', head: { x: 20, y: 5 }, body: [{ x: 19, y: 5 }, { x: 18, y: 5 }], direction: 'right' },
    { name: 'left', head: { x: 0, y: 5 }, body: [{ x: 1, y: 5 }, { x: 2, y: 5 }], direction: 'left' },
    { name: 'top', head: { x: 5, y: 0 }, body: [{ x: 5, y: 1 }, { x: 5, y: 2 }], direction: 'up' },
    { name: 'bottom', head: { x: 5, y: 20 }, body: [{ x: 5, y: 19 }, { x: 5, y: 18 }], direction: 'down' }
  ];

  for (const scenario of cases) {
    const game = makeGame();
    game.snake = [scenario.head, ...scenario.body];
    game.direction = scenario.direction;
    game.food = { x: 10, y: 10 };
    game.start();

    const result = game.step();

    assert.equal(result.moved, false, scenario.name);
    assert.equal(result.gameOver, true, scenario.name);
    assert.equal(result.endReason, 'wall', scenario.name);
    assert.equal(game.status, 'gameover', scenario.name);
    assert.equal(game.endReason, 'wall', scenario.name);
    assert.equal(game.won, false, scenario.name);
    assert.equal(game.score, 0, scenario.name);
    assert.deepEqual(game.snake[0], scenario.head, scenario.name);
    assert.equal(game.queueDirection('up'), false, scenario.name);
  }
});

test('running into the snake body ends the game', () => {
  const game = makeGame();
  game.snake = [
    { x: 5, y: 5 },
    { x: 4, y: 5 },
    { x: 4, y: 6 },
    { x: 5, y: 6 },
    { x: 6, y: 6 }
  ];
  game.direction = 'down';
  game.food = { x: 0, y: 0 };
  game.start();

  const result = game.step();

  assert.equal(result.moved, false);
  assert.equal(result.gameOver, true);
  assert.equal(result.endReason, 'self');
  assert.equal(game.status, 'gameover');
  assert.equal(game.score, 0);
});

test('moving into the cell vacated by the tail is allowed', () => {
  const game = makeGame();
  game.snake = [
    { x: 5, y: 5 },
    { x: 4, y: 5 },
    { x: 4, y: 6 },
    { x: 5, y: 6 }
  ];
  game.direction = 'down';
  game.food = { x: 0, y: 0 };
  game.start();

  const result = game.step();

  assert.equal(result.moved, true);
  assert.equal(result.gameOver, false);
  assert.equal(game.status, 'running');
  assert.equal(game.snake.length, 4);
  assert.deepEqual(game.snake[0], { x: 5, y: 6 });
  assert.deepEqual(game.snake[3], { x: 4, y: 6 });
});

test('speed accelerates every two foods and caps at level 10', () => {
  const game = makeGame({ cols: 50, rows: 21 });
  game.food = { x: 1, y: 0 };
  game.start();

  const expectedMultiplierAtCap = 160 / 70;

  for (let eaten = 1; eaten <= 24; eaten += 1) {
    const head = game.snake[0];
    game.food = { x: head.x + 1, y: head.y };

    const previousLevel = game.level;
    const result = game.step();
    const expectedLevel = Math.min(10, 1 + Math.floor(eaten / 2));
    const expectedInterval = Math.max(70, 160 - (expectedLevel - 1) * 10);

    assert.equal(result.ate, true, `ate food ${eaten}`);
    assert.equal(game.score, eaten * 10);
    assert.equal(game.snake.length, 3 + eaten);
    assert.equal(game.level, expectedLevel, `level after ${eaten} foods`);
    assert.equal(result.level, expectedLevel);
    assert.equal(result.levelUp, expectedLevel > previousLevel, `level-up flag after ${eaten} foods`);
    assert.equal(game.interval, expectedInterval, `interval after ${eaten} foods`);
    assert.equal(game.highScore, eaten * 10);
    assert.equal(game.isNewRecord, true);
    assert.equal(isOnSnake(game, game.food), false, `food after ${eaten} foods`);
  }

  assert.equal(game.level, 10);
  assert.equal(game.interval, 70);
  assert.ok(Math.abs(game.speedMultiplier - expectedMultiplierAtCap) < 1e-9);
  assert.equal(game.score, 240);
});

test('pause freezes movement and input, resume continues the run', () => {
  const game = makeGame();
  game.food = { x: 0, y: 0 };

  assert.equal(game.pause(), false);
  assert.equal(game.resume(), false);
  assert.equal(game.queueDirection('up'), false);
  assert.equal(game.step().moved, false);

  game.start();
  game.step();
  assert.equal(game.pause(), true);
  assert.equal(game.status, 'paused');
  assert.equal(game.queueDirection('up'), false);

  const pausedStep = game.step();
  assert.equal(pausedStep.moved, false);
  assert.equal(pausedStep.gameOver, false);
  assert.deepEqual(game.snake[0], { x: 11, y: 10 });
  assert.equal(game.steps, 1);

  assert.equal(game.togglePause(), true);
  assert.equal(game.status, 'running');
  assert.equal(game.queueDirection('up'), true);
  game.step();
  assert.equal(game.direction, 'up');
  assert.deepEqual(game.snake[0], { x: 11, y: 9 });

  assert.equal(game.togglePause(), true);
  assert.equal(game.status, 'paused');
  assert.equal(game.togglePause(), true);
  assert.equal(game.status, 'running');
});

test('restart resets the round, keeps the high score and opens a fresh record window', () => {
  const game = makeGame({ highScore: 30 });
  game.start();

  const moves = [11, 12, 13, 14];
  for (let i = 0; i < moves.length; i += 1) {
    game.food = { x: moves[i], y: 10 };
    const result = game.step();
    if (i < 3) {
      assert.equal(game.isNewRecord, false, `after ${i + 1} foods`);
      assert.equal(game.highScore, 30);
    } else {
      assert.equal(result.ate, true);
      assert.equal(game.score, 40);
      assert.equal(game.highScore, 40);
      assert.equal(game.isNewRecord, true);
    }
  }

  game.pause();
  const status = game.restart();

  assert.equal(status, 'running');
  assert.equal(game.status, 'running');
  assert.equal(game.score, 0);
  assert.equal(game.foodsEaten, 0);
  assert.equal(game.level, 1);
  assert.equal(game.steps, 0);
  assert.equal(game.direction, 'right');
  assert.equal(game.snake.length, 3);
  assert.deepEqual(game.queue, []);
  assert.equal(game.highScore, 40);
  assert.equal(game.recordAtRunStart, 40);
  assert.equal(game.isNewRecord, false);
  assert.equal(game.endReason, null);
  assert.equal(game.won, false);
  assert.ok(game.food);
  assert.equal(isOnSnake(game, game.food), false);
});

test('record flag stays false when the run only ties the stored high score', () => {
  const game = makeGame({ highScore: 20 });
  game.start();

  game.food = { x: 11, y: 10 };
  game.step();
  game.food = { x: 12, y: 10 };
  game.step();

  assert.equal(game.score, 20);
  assert.equal(game.highScore, 20);
  assert.equal(game.isNewRecord, false);

  game.food = { x: 13, y: 10 };
  game.step();

  assert.equal(game.score, 30);
  assert.equal(game.highScore, 30);
  assert.equal(game.isNewRecord, true);
});

test('food never spawns on the snake for extreme random values', () => {
  for (const value of [0, 0.5, 0.999999]) {
    const game = makeGame({ cols: 21, rows: 21, rng: () => value });
    assert.equal(isOnSnake(game, game.food), false, `initial food for rng ${value}`);

    game.start();
    for (let eaten = 0; eaten < 6; eaten += 1) {
      const head = game.snake[0];
      game.food = { x: head.x + 1, y: head.y };
      const result = game.step();
      assert.equal(result.ate, true);
      assert.equal(result.gameOver, false);
      assert.equal(isOnSnake(game, game.food), false, `respawn ${eaten + 1} for rng ${value}`);
    }
  }
});

test('filling the entire board wins the game cleanly', () => {
  const game = makeGame({ cols: 8, rows: 8, rng: () => 0 });
  game.start();

  const snake = [{ x: 6, y: 0 }];
  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 8; x += 1) {
      if ((x === 6 && y === 0) || (x === 7 && y === 0)) {
        continue;
      }
      snake.push({ x, y });
    }
  }

  assert.equal(snake.length, 63);
  game.snake = snake;
  game.direction = 'right';
  game.food = { x: 7, y: 0 };

  const result = game.step();

  assert.equal(result.moved, true);
  assert.equal(result.ate, true);
  assert.equal(result.gameOver, true);
  assert.equal(result.won, true);
  assert.equal(result.endReason, 'win');
  assert.equal(game.status, 'gameover');
  assert.equal(game.won, true);
  assert.equal(game.endReason, 'win');
  assert.equal(game.food, null);
  assert.equal(game.snake.length, 64);
  assert.equal(game.score, 10);
  assert.equal(game.highScore, 10);
  assert.equal(game.isNewRecord, true);

  const afterWin = game.step();
  assert.equal(afterWin.moved, false);
  assert.equal(afterWin.gameOver, true);
  assert.equal(afterWin.won, true);
  assert.equal(game.queueDirection('up'), false);
});

test('direction vectors are internally consistent', () => {
  assert.deepEqual(DIRECTIONS.up, { x: 0, y: -1 });
  assert.deepEqual(DIRECTIONS.down, { x: 0, y: 1 });
  assert.deepEqual(DIRECTIONS.left, { x: -1, y: 0 });
  assert.deepEqual(DIRECTIONS.right, { x: 1, y: 0 });
});
