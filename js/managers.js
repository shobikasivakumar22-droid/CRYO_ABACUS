((root) => {
  'use strict';

  const configMod =
    (root.CryoModules && root.CryoModules.Config) ||
    (typeof require === 'function' ? require('./config.js') : null);
  const physicsMod =
    (root.CryoModules && root.CryoModules.Physics) ||
    (typeof require === 'function' ? require('./physics.js') : null);
  const { GAME_STATES } = configMod;
  const { Collision } = physicsMod;

  /**
   * Tracks player score, multipliers, high score, and per-level scores.
   */
  class ScoreManager {
    constructor() {
      this.score = 0;
      this.highScore = 0;
      this.multiplier = 1;
      this.comboStreak = 0;
      this.levelScores = new Map();
    }

    add(points) {
      if (!Number.isFinite(points)) {
        return this.score;
      }
      const delta = Math.round(points * this.multiplier);
      this.score = Math.max(0, this.score + delta);
      if (this.score > this.highScore) {
        this.highScore = this.score;
      }
      return this.score;
    }

    addPenalty(points) {
      if (!Number.isFinite(points) || points <= 0) {
        return this.score;
      }
      this.score = Math.max(0, this.score - Math.round(points));
      return this.score;
    }

    setMultiplier(value) {
      this.multiplier = Math.max(1, Math.min(3, Number(value) || 1));
      return this.multiplier;
    }

    registerBalancedColumn() {
      this.comboStreak += 1;
      const nextMult = Math.min(3, 1 + Math.floor(this.comboStreak / 2) * 0.5);
      this.multiplier = nextMult;
      return this.multiplier;
    }

    resetCombo() {
      this.comboStreak = 0;
      this.multiplier = 1;
    }

    computeStarRating({ timeRemaining = 0, timeLimit = 60, ejectCount = 0, hazardHits = 0 }) {
      const timeRatio = timeLimit > 0 ? timeRemaining / timeLimit : 0;
      if (timeRatio >= 0.45 && ejectCount <= 1 && hazardHits === 0) {
        return 3;
      }
      if (timeRatio >= 0.2 && hazardHits <= 1) {
        return 2;
      }
      return 1;
    }

    commitLevelScore(levelId) {
      const prevBest = this.levelScores.get(levelId) || 0;
      if (this.score > prevBest) {
        this.levelScores.set(levelId, this.score);
      }
    }

    getLevelScore(levelId) {
      return this.levelScores.get(levelId) || 0;
    }

    resetCurrent() {
      this.score = 0;
      this.multiplier = 1;
      this.comboStreak = 0;
    }

    resetAll() {
      this.resetCurrent();
      this.highScore = 0;
      this.levelScores.clear();
    }
  }

  /**
   * Tracks unlocked/completed levels, completion records, and loss count in localStorage.
   */
  class ProgressManager {
    constructor(totalLevels, storageKey) {
      this.totalLevels = totalLevels;
      this.storageKey = storageKey;
      this.unlocked = new Set([1]);
      this.completed = new Set();
      this.records = {};
      this.losses = 0;
      this.highScore = 0;
      this._load();
    }

    _getStorage() {
      try {
        return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
      } catch {
        return null;
      }
    }

    _load() {
      try {
        const storage = this._getStorage();
        if (!storage) {
          return;
        }
        const raw = storage.getItem(this.storageKey);
        if (!raw) {
          return;
        }
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') {
          return;
        }
        if (Array.isArray(parsed.unlocked)) {
          this.unlocked = new Set(
            parsed.unlocked.filter((id) => Number.isInteger(id) && id >= 1 && id <= this.totalLevels)
          );
        }
        if (Array.isArray(parsed.completed)) {
          this.completed = new Set(
            parsed.completed.filter((id) => Number.isInteger(id) && id >= 1 && id <= this.totalLevels)
          );
        }
        if (parsed.records && typeof parsed.records === 'object' && !Array.isArray(parsed.records)) {
          this.records = parsed.records;
        }
        if (Number.isFinite(parsed.losses)) {
          this.losses = Math.max(0, parsed.losses);
        }
        if (Number.isFinite(parsed.highScore)) {
          this.highScore = Math.max(0, parsed.highScore);
        }
        this.unlocked.add(1);
      } catch {
        this.unlocked = new Set([1]);
        this.completed = new Set();
        this.records = {};
        this.losses = 0;
        this.highScore = 0;
      }
    }

    _save() {
      try {
        const storage = this._getStorage();
        if (!storage) {
          return;
        }
        storage.setItem(
          this.storageKey,
          JSON.stringify({
            unlocked: Array.from(this.unlocked).sort((a, b) => a - b),
            completed: Array.from(this.completed).sort((a, b) => a - b),
            records: this.records,
            losses: this.losses,
            highScore: this.highScore
          })
        );
      } catch {
        // Ignore storage errors in restricted environments.
      }
    }

    isUnlocked(levelId) {
      return this.unlocked.has(levelId);
    }

    isCompleted(levelId) {
      return this.completed.has(levelId);
    }

    getLevelRecord(levelId) {
      return this.records[levelId] || null;
    }

    recordLoss() {
      this.losses += 1;
      this._save();
    }

    completeLevel(levelId, score = 0, timeRemaining = 0, stars = 1) {
      this.unlocked.add(levelId);
      this.completed.add(levelId);

      const prev = this.records[levelId] || {
        bestScore: 0,
        bestTimeRemaining: 0,
        bestStars: 0,
        completions: 0
      };
      this.records[levelId] = {
        bestScore: Math.max(prev.bestScore, score),
        bestTimeRemaining: Math.max(prev.bestTimeRemaining, Math.ceil(timeRemaining)),
        bestStars: Math.max(prev.bestStars || 0, stars),
        completions: prev.completions + 1,
        lastCompletedAt: new Date().toISOString()
      };

      if (score > this.highScore) {
        this.highScore = score;
      }

      let newlyUnlockedId = null;
      if (levelId + 1 <= this.totalLevels && !this.unlocked.has(levelId + 1)) {
        this.unlocked.add(levelId + 1);
        newlyUnlockedId = levelId + 1;
      } else if (levelId + 1 <= this.totalLevels) {
        this.unlocked.add(levelId + 1);
      }
      this._save();
      return newlyUnlockedId;
    }

    getTotalStars() {
      let total = 0;
      for (const id of this.completed) {
        const rec = this.records[id];
        total += (rec && Number.isFinite(rec.bestStars)) ? rec.bestStars : 1;
      }
      return total;
    }

    getUnlockedCount() {
      return this.unlocked.size;
    }

    getCompletedCount() {
      return this.completed.size;
    }

    getHighestUnlockedIndex() {
      let highest = 1;
      for (const id of this.unlocked) {
        if (id > highest) {
          highest = id;
        }
      }
      return highest - 1;
    }

    reset() {
      this.unlocked = new Set([1]);
      this.completed = new Set();
      this.records = {};
      this.losses = 0;
      this.highScore = 0;
      this._save();
    }
  }

  /**
   * Manages countdown and stopwatch timers using delta-time updates.
   */
  class TimerManager {
    constructor() {
      this.mode = 'countdown';
      this.duration = 0;
      this.elapsed = 0;
      this.remaining = 0;
      this.running = false;
      this.expired = false;
    }

    start(durationSeconds = 60, mode = 'countdown') {
      this.mode = mode;
      this.duration = Math.max(0, durationSeconds);
      this.elapsed = 0;
      this.remaining = this.duration;
      this.running = true;
      this.expired = false;
    }

    pause() {
      this.running = false;
    }

    resume() {
      if (!this.expired) {
        this.running = true;
      }
    }

    reset() {
      this.elapsed = 0;
      this.remaining = this.duration;
      this.running = false;
      this.expired = false;
    }

    update(dt) {
      if (!this.running || this.expired) {
        return;
      }
      this.elapsed += dt;
      if (this.mode === 'countdown') {
        this.remaining = Math.max(0, this.duration - this.elapsed);
        if (this.remaining <= 0) {
          this.running = false;
          this.expired = true;
        }
      }
    }

    applyPenalty(seconds) {
      if (!this.running || this.expired || this.mode !== 'countdown') {
        return;
      }
      this.elapsed += Math.max(0, seconds);
      this.remaining = Math.max(0, this.duration - this.elapsed);
      if (this.remaining <= 0) {
        this.running = false;
        this.expired = true;
      }
    }

    getDisplaySeconds() {
      return this.mode === 'countdown' ? this.remaining : this.elapsed;
    }

    getFormatted() {
      const total = Math.ceil(this.getDisplaySeconds());
      const mins = Math.floor(total / 60);
      const secs = total % 60;
      return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
  }

  /**
   * Manages valid game state transitions and state-change observers.
   */
  class GameStateManager {
    constructor(initialState = GAME_STATES.BOOT) {
      this.current = initialState;
      this.previous = null;
      this.listeners = [];
      this.transitions = Object.freeze({
        [GAME_STATES.BOOT]: [GAME_STATES.MENU],
        [GAME_STATES.MENU]: [
          GAME_STATES.PLAYING,
          GAME_STATES.LEVEL_SELECT,
          GAME_STATES.HOW_TO_PLAY,
          GAME_STATES.ACHIEVEMENTS,
          GAME_STATES.EXITED
        ],
        [GAME_STATES.LEVEL_SELECT]: [
          GAME_STATES.MENU,
          GAME_STATES.PLAYING
        ],
        [GAME_STATES.HOW_TO_PLAY]: [
          GAME_STATES.MENU,
          GAME_STATES.LEVEL_SELECT,
          GAME_STATES.PLAYING
        ],
        [GAME_STATES.ACHIEVEMENTS]: [
          GAME_STATES.MENU
        ],
        [GAME_STATES.PLAYING]: [
          GAME_STATES.PAUSED,
          GAME_STATES.LEVEL_COMPLETE,
          GAME_STATES.GAME_OVER,
          GAME_STATES.VICTORY,
          GAME_STATES.LEVEL_SELECT,
          GAME_STATES.MENU
        ],
        [GAME_STATES.PAUSED]: [
          GAME_STATES.PLAYING,
          GAME_STATES.LEVEL_SELECT,
          GAME_STATES.MENU
        ],
        [GAME_STATES.LEVEL_COMPLETE]: [
          GAME_STATES.PLAYING,
          GAME_STATES.LEVEL_SELECT,
          GAME_STATES.VICTORY,
          GAME_STATES.MENU
        ],
        [GAME_STATES.GAME_OVER]: [
          GAME_STATES.PLAYING,
          GAME_STATES.LEVEL_SELECT,
          GAME_STATES.MENU
        ],
        [GAME_STATES.VICTORY]: [
          GAME_STATES.MENU,
          GAME_STATES.LEVEL_SELECT,
          GAME_STATES.PLAYING
        ],
        [GAME_STATES.EXITED]: [GAME_STATES.MENU]
      });
    }

    is(state) {
      return this.current === state;
    }

    isAny(...states) {
      return states.includes(this.current);
    }

    canTransition(nextState) {
      const allowed = this.transitions[this.current] || [];
      return allowed.includes(nextState);
    }

    setState(nextState) {
      if (this.current === nextState || !this.canTransition(nextState)) {
        return false;
      }
      this.previous = this.current;
      this.current = nextState;
      for (const listener of this.listeners) {
        listener(this.current, this.previous);
      }
      return true;
    }

    onChange(callback) {
      this.listeners.push(callback);
    }
  }

  /**
   * Input manager tracking keyboard and mouse state in 1280x720 virtual space.
   */
  class InputManager {
    constructor(canvas, virtualWidth, virtualHeight) {
      this.canvas = canvas;
      this.virtualWidth = virtualWidth;
      this.virtualHeight = virtualHeight;

      this.keysDown = new Set();
      this.keysPressed = new Set();
      this.keysReleased = new Set();

      this.pointer = {
        x: virtualWidth / 2,
        y: virtualHeight / 2,
        isDown: false,
        wasPressed: false,
        wasReleased: false,
        moved: false,
        wheelDelta: 0,
        button: 0
      };

      this._onKeyDown = this._handleKeyDown.bind(this);
      this._onKeyUp = this._handleKeyUp.bind(this);
      this._onPointerMove = this._handlePointerMove.bind(this);
      this._onPointerDown = this._handlePointerDown.bind(this);
      this._onPointerUp = this._handlePointerUp.bind(this);
      this._onWheel = this._handleWheel.bind(this);
      this._onContextMenu = (event) => event.preventDefault();

      if (typeof window !== 'undefined') {
        window.addEventListener('keydown', this._onKeyDown);
        window.addEventListener('keyup', this._onKeyUp);
        if (this.canvas) {
          this.canvas.addEventListener('pointermove', this._onPointerMove);
          this.canvas.addEventListener('pointerdown', this._onPointerDown);
          this.canvas.addEventListener('wheel', this._onWheel, { passive: true });
          this.canvas.addEventListener('contextmenu', this._onContextMenu);
        }
        window.addEventListener('pointerup', this._onPointerUp);
      }
    }

    isKeyDown(key) {
      return this.keysDown.has(key);
    }

    wasKeyPressed(key) {
      return this.keysPressed.has(key);
    }

    wasKeyReleased(key) {
      return this.keysReleased.has(key);
    }

    getPointer() {
      return { ...this.pointer };
    }

    isPointerInRect(rect) {
      return Collision.pointInRect(this.pointer.x, this.pointer.y, rect);
    }

    wasPointerClickedInRect(rect) {
      return this.pointer.wasPressed && this.isPointerInRect(rect);
    }

    endFrame() {
      this.keysPressed.clear();
      this.keysReleased.clear();
      this.pointer.wasPressed = false;
      this.pointer.wasReleased = false;
      this.pointer.moved = false;
      this.pointer.wheelDelta = 0;
    }

    _toVirtualCoords(clientX, clientY) {
      if (!this.canvas) {
        return { x: this.virtualWidth / 2, y: this.virtualHeight / 2 };
      }
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        return { x: this.virtualWidth / 2, y: this.virtualHeight / 2 };
      }
      return {
        x: ((clientX - rect.left) / rect.width) * this.virtualWidth,
        y: ((clientY - rect.top) / rect.height) * this.virtualHeight
      };
    }

    _handleKeyDown(event) {
      const targetTag = event.target && event.target.tagName ? event.target.tagName.toUpperCase() : '';
      const isFormField = targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT';
      if (
        !isFormField &&
        (event.key === ' ' ||
          event.key === 'ArrowUp' ||
          event.key === 'ArrowDown' ||
          event.key === 'ArrowLeft' ||
          event.key === 'ArrowRight')
      ) {
        event.preventDefault();
      }
      if (!this.keysDown.has(event.key)) {
        this.keysPressed.add(event.key);
      }
      this.keysDown.add(event.key);
    }

    _handleKeyUp(event) {
      this.keysDown.delete(event.key);
      this.keysReleased.add(event.key);
    }

    _handlePointerMove(event) {
      const coords = this._toVirtualCoords(event.clientX, event.clientY);
      if (Math.abs(coords.x - this.pointer.x) > 0.25 || Math.abs(coords.y - this.pointer.y) > 0.25) {
        this.pointer.moved = true;
      }
      this.pointer.x = coords.x;
      this.pointer.y = coords.y;
    }

    _handlePointerDown(event) {
      const coords = this._toVirtualCoords(event.clientX, event.clientY);
      this.pointer.x = coords.x;
      this.pointer.y = coords.y;
      this.pointer.isDown = true;
      this.pointer.wasPressed = true;
      this.pointer.button = event.button;
    }

    _handlePointerUp(event) {
      this.pointer.isDown = false;
      this.pointer.wasReleased = true;
      this.pointer.button = event.button;
    }

    _handleWheel(event) {
      if (event.deltaY !== 0) {
        this.pointer.wheelDelta = event.deltaY > 0 ? 1 : -1;
      }
    }

    destroy() {
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', this._onKeyDown);
        window.removeEventListener('keyup', this._onKeyUp);
        if (this.canvas) {
          this.canvas.removeEventListener('pointermove', this._onPointerMove);
          this.canvas.removeEventListener('pointerdown', this._onPointerDown);
          this.canvas.removeEventListener('wheel', this._onWheel);
          this.canvas.removeEventListener('contextmenu', this._onContextMenu);
        }
        window.removeEventListener('pointerup', this._onPointerUp);
      }
    }
  }

  const exported = Object.freeze({
    ScoreManager,
    ProgressManager,
    TimerManager,
    GameStateManager,
    InputManager
  });

  root.CryoModules = root.CryoModules || {};
  root.CryoModules.Managers = exported;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
