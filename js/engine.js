(function (root, factory) {
  'use strict';

  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SnakeEngine = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DIRECTIONS = Object.freeze({
    up: Object.freeze({ x: 0, y: -1 }),
    down: Object.freeze({ x: 0, y: 1 }),
    left: Object.freeze({ x: -1, y: 0 }),
    right: Object.freeze({ x: 1, y: 0 })
  });

  const OPPOSITES = Object.freeze({
    up: 'down',
    down: 'up',
    left: 'right',
    right: 'left'
  });

  const DEFAULTS = Object.freeze({
    cols: 21,
    rows: 21,
    initialLength: 3,
    baseInterval: 160,
    minInterval: 70,
    speedStep: 10,
    foodsPerLevel: 2,
    maxLevel: 10,
    pointsPerFood: 10,
    maxQueuedDirections: 2,
    highScore: 0
  });

  function toFiniteNumber(value, fallback) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  function hasDirection(name) {
    return typeof name === 'string' && Object.prototype.hasOwnProperty.call(DIRECTIONS, name);
  }

  class SnakeGame {
    constructor(options = {}) {
      const opts = Object.assign({}, DEFAULTS, options);

      this.cols = Math.max(8, Math.floor(toFiniteNumber(opts.cols, DEFAULTS.cols)));
      this.rows = Math.max(8, Math.floor(toFiniteNumber(opts.rows, DEFAULTS.rows)));
      this.initialLength = Math.max(
        2,
        Math.min(
          Math.floor(toFiniteNumber(opts.initialLength, DEFAULTS.initialLength)),
          this.cols - 4,
          this.rows - 2
        )
      );
      this.baseInterval = Math.max(40, toFiniteNumber(opts.baseInterval, DEFAULTS.baseInterval));
      this.minInterval = Math.min(
        this.baseInterval,
        Math.max(20, toFiniteNumber(opts.minInterval, DEFAULTS.minInterval))
      );
      this.speedStep = Math.max(0, toFiniteNumber(opts.speedStep, DEFAULTS.speedStep));
      this.foodsPerLevel = Math.max(
        1,
        Math.floor(toFiniteNumber(opts.foodsPerLevel, DEFAULTS.foodsPerLevel))
      );
      this.maxLevel = Math.max(1, Math.floor(toFiniteNumber(opts.maxLevel, DEFAULTS.maxLevel)));
      this.pointsPerFood = Math.max(
        1,
        Math.floor(toFiniteNumber(opts.pointsPerFood, DEFAULTS.pointsPerFood))
      );
      this.maxQueuedDirections = Math.max(
        1,
        Math.floor(toFiniteNumber(opts.maxQueuedDirections, DEFAULTS.maxQueuedDirections))
      );
      this.highScore = Math.max(0, Math.floor(toFiniteNumber(opts.highScore, DEFAULTS.highScore)));
      this._rng = typeof opts.rng === 'function' ? opts.rng : Math.random;

      this._initRound();
    }

    _initRound() {
      const centerX = Math.floor(this.cols / 2);
      const centerY = Math.floor(this.rows / 2);

      this.snake = [];
      for (let i = 0; i < this.initialLength; i += 1) {
        this.snake.push({ x: centerX - i, y: centerY });
      }

      this.direction = 'right';
      this.queue = [];
      this.score = 0;
      this.foodsEaten = 0;
      this.level = 1;
      this.steps = 0;
      this.status = 'idle';
      this.won = false;
      this.endReason = null;
      this.recordAtRunStart = this.highScore;
      this.isNewRecord = false;
      this.food = this._spawnFood();
    }

    _spawnFood() {
      const occupied = new Set(this.snake.map((segment) => segment.y * this.cols + segment.x));
      const free = [];

      for (let y = 0; y < this.rows; y += 1) {
        for (let x = 0; x < this.cols; x += 1) {
          if (!occupied.has(y * this.cols + x)) {
            free.push({ x, y });
          }
        }
      }

      if (free.length === 0) {
        return null;
      }

      const raw = Number(this._rng());
      const normalized = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 0.999999999) : 0;
      return free[Math.floor(normalized * free.length)];
    }

    start() {
      if (this.status !== 'idle') {
        return false;
      }
      this.status = 'running';
      return true;
    }

    pause() {
      if (this.status !== 'running') {
        return false;
      }
      this.status = 'paused';
      return true;
    }

    resume() {
      if (this.status !== 'paused') {
        return false;
      }
      this.status = 'running';
      return true;
    }

    togglePause() {
      if (this.status === 'running') {
        return this.pause();
      }
      if (this.status === 'paused') {
        return this.resume();
      }
      return false;
    }

    restart() {
      this._initRound();

      if (!this.food) {
        this.won = true;
        this.endReason = 'win';
        this.status = 'gameover';
      } else {
        this.status = 'running';
      }

      return this.status;
    }

    queueDirection(name) {
      if (!hasDirection(name) || this.status !== 'running') {
        return false;
      }

      const reference = this.queue.length > 0 ? this.queue[this.queue.length - 1] : this.direction;
      if (name === reference || OPPOSITES[reference] === name) {
        return false;
      }
      if (this.queue.length >= this.maxQueuedDirections) {
        return false;
      }

      this.queue.push(name);
      return true;
    }

    step() {
      if (this.status !== 'running') {
        return {
          moved: false,
          ate: false,
          gameOver: this.status === 'gameover',
          won: this.won,
          endReason: this.endReason,
          levelUp: false,
          score: this.score,
          level: this.level,
          interval: this.interval
        };
      }

      if (this.queue.length > 0) {
        this.direction = this.queue.shift();
      }

      const vector = DIRECTIONS[this.direction];
      const head = this.snake[0];
      const nextX = head.x + vector.x;
      const nextY = head.y + vector.y;

      if (nextX < 0 || nextX >= this.cols || nextY < 0 || nextY >= this.rows) {
        this._end('wall');
        return this._stepResult(false);
      }

      const eats = Boolean(this.food) && nextX === this.food.x && nextY === this.food.y;
      const checkedSegments = eats ? this.snake.length : this.snake.length - 1;

      for (let i = 0; i < checkedSegments; i += 1) {
        if (this.snake[i].x === nextX && this.snake[i].y === nextY) {
          this._end('self');
          return this._stepResult(false);
        }
      }

      this.snake.unshift({ x: nextX, y: nextY });
      this.steps += 1;

      let levelUp = false;

      if (eats) {
        this.score += this.pointsPerFood;
        this.foodsEaten += 1;

        const previousLevel = this.level;
        this.level = Math.min(
          this.maxLevel,
          1 + Math.floor(this.foodsEaten / this.foodsPerLevel)
        );
        levelUp = this.level > previousLevel;

        if (this.score > this.highScore) {
          this.highScore = this.score;
          this.isNewRecord = this.score > this.recordAtRunStart;
        }

        this.food = this._spawnFood();
        if (!this.food) {
          this.won = true;
          this._end('win');
        }
      } else {
        this.snake.pop();
      }

      return this._stepResult(true, eats, levelUp);
    }

    _stepResult(moved, ate = false, levelUp = false) {
      return {
        moved,
        ate,
        gameOver: this.status === 'gameover',
        won: this.won,
        endReason: this.endReason,
        levelUp,
        score: this.score,
        level: this.level,
        interval: this.interval
      };
    }

    _end(reason) {
      this.endReason = reason;
      this.status = 'gameover';
      if (reason === 'win') {
        this.won = true;
        this.food = null;
      }
    }

    get interval() {
      return Math.max(this.minInterval, this.baseInterval - (this.level - 1) * this.speedStep);
    }

    get speedMultiplier() {
      return this.baseInterval / this.interval;
    }
  }

  return Object.freeze({
    SnakeGame,
    DIRECTIONS,
    OPPOSITES,
    DEFAULTS
  });
});
