(() => {
  'use strict';

  const { GAME_CONFIG, GAME_STATES, HAZARD_STATES } = globalThis.CryoModules.Config;
  const { Collision, Physics, GameObject } = globalThis.CryoModules.Physics;
  const { CryoAudio, AssetManager } = globalThis.CryoModules.Audio;
  const {
    ScoreManager,
    ProgressManager,
    TimerManager,
    GameStateManager,
    InputManager
  } = globalThis.CryoModules.Managers;
  const {
    AbacusBead,
    AbacusColumn,
    AbacusBumper,
    FrostFractureHazard,
    AbacusMechanism
  } = globalThis.CryoModules.Abacus;
  const {
    BaseLevel,
    LEVEL_DEFINITIONS,
    LevelManager
  } = globalThis.CryoModules.Levels;
  const { GameRenderer } = globalThis.CryoModules.Renderer;
  const { MenuUIController } = globalThis.CryoModules.UI;

  /**
   * Main game controller coordinating initialization, delta-time updates,
   * state transitions, level management, progression, input, score/timers, and rendering.
   */
  class CryoAbacusGame {
    constructor(canvas, container) {
      this.canvas = canvas;
      this.container = container;

      this.stateManager = new GameStateManager(GAME_STATES.BOOT);
      this.assets = new AssetManager(GAME_CONFIG.ASSET_PATHS);
      this.audio = new CryoAudio();
      this.input = new InputManager(
        this.canvas,
        GAME_CONFIG.VIRTUAL_WIDTH,
        GAME_CONFIG.VIRTUAL_HEIGHT
      );
      this.levelManager = new LevelManager(LEVEL_DEFINITIONS);
      this.progressManager = new ProgressManager(
        GAME_CONFIG.TOTAL_LEVELS,
        GAME_CONFIG.STORAGE_KEYS.progress
      );
      this.scoreManager = new ScoreManager();
      this.scoreManager.highScore = this.progressManager.highScore;
      this.timerManager = new TimerManager();
      this.renderer = new GameRenderer(this.canvas, GAME_CONFIG);

      this.settings = this._loadSettings();
      this.achievements = this._loadAchievements();

      this.dpr = 1;
      this.lastTimestamp = 0;
      this.rafId = null;
      this.elapsedTime = 0;
      this.showHint = false;
      this.lastCompletionBreakdown = null;

      this.abacus = {
        x: GAME_CONFIG.VIRTUAL_WIDTH / 2,
        y: 334,
        width: 390,
        height: 204,
        hovered: false,
        pulseBoost: 0,
        rods: Array.from({ length: 5 }, (_, r) => ({
          place: Math.pow(10, 4 - r),
          heaven: r === 4 ? false : false,
          earth: r === 4 ? 1 : 0,
          heavenX: 505,
          earthX: [706, 730, 754, 778]
        }))
      };

      this.snowflakes = [];
      this.motes = [];
      this._rebuildAtmosphericParticles();

      this.ui = new MenuUIController(this);
      this.stateManager.onChange((nextState) => this.ui.syncState(nextState));

      this._onResize = this._syncCanvasResolution.bind(this);
      this._loop = this._tick.bind(this);
    }

    _loadSettings() {
      const defaults = {
        particleDensity: 'medium',
        audioEnabled: true,
        musicVolume: 0.35,
        sfxVolume: 0.7,
        highContrast: false
      };
      try {
        const raw = window.localStorage.getItem(GAME_CONFIG.STORAGE_KEYS.settings);
        if (!raw) {
          return defaults;
        }
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return defaults;
        }
        const validDensities = ['low', 'medium', 'high'];
        return {
          particleDensity: validDensities.includes(parsed.particleDensity)
            ? parsed.particleDensity
            : defaults.particleDensity,
          audioEnabled: typeof parsed.audioEnabled === 'boolean'
            ? parsed.audioEnabled
            : defaults.audioEnabled,
          musicVolume: Number.isFinite(parsed.musicVolume)
            ? Math.max(0, Math.min(1, parsed.musicVolume))
            : defaults.musicVolume,
          sfxVolume: Number.isFinite(parsed.sfxVolume)
            ? Math.max(0, Math.min(1, parsed.sfxVolume))
            : defaults.sfxVolume,
          highContrast: typeof parsed.highContrast === 'boolean'
            ? parsed.highContrast
            : defaults.highContrast
        };
      } catch {
        return defaults;
      }
    }

    _saveSettings() {
      try {
        window.localStorage.setItem(
          GAME_CONFIG.STORAGE_KEYS.settings,
          JSON.stringify(this.settings)
        );
      } catch {
        // Ignore storage errors.
      }
    }

    _loadAchievements() {
      const base = [
        {
          id: 'first_level',
          title: 'First Calibration',
          description: 'Complete your first level in CRYO ABACUS.',
          unlocked: false
        },
        {
          id: 'three_levels',
          title: 'Triple Convergence',
          description: 'Complete any three levels in the Frozen Dimension.',
          unlocked: false
        },
        {
          id: 'all_five_levels',
          title: 'Eternal Frost Master',
          description: 'Complete all five levels in CRYO ABACUS.',
          unlocked: false
        },
        {
          id: 'accurate_balancing',
          title: 'Precision Balancer',
          description: 'Complete a level without ejecting beads or hitting frost fractures.',
          unlocked: false
        },
        {
          id: 'no_loss_completion',
          title: 'Unbroken Ledger',
          description: 'Complete all five levels without losing (zero timer expirations).',
          unlocked: false
        },
        {
          id: 'awakened_dimension',
          title: 'Awakened Dimension',
          description: 'Enter the CRYO ABACUS – FROZEN DIMENSION main menu.',
          unlocked: true
        },
        {
          id: 'abacus_resonance',
          title: 'Abacus Resonance',
          description: 'Interact with the central Crystal Frost-Valve Abacus.',
          unlocked: false
        },
        {
          id: 'sector_surveyor',
          title: 'Sector Surveyor',
          description: 'Inspect the Level Selection screen.',
          unlocked: false
        },
        {
          id: 'frost_tuner',
          title: 'Frost Tuner',
          description: 'Customize a setting in the Settings panel.',
          unlocked: false
        },
        {
          id: 'bank_shot_virtuoso',
          title: 'Bank Shot Virtuoso',
          description: 'Score a crystal bead capture after 3 or more bumper rebounds.',
          unlocked: false
        },
        {
          id: 'speed_calibrator',
          title: 'Speed Calibrator',
          description: 'Clear any campaign level with at least 60% of the ledger remaining.',
          unlocked: false
        },
        {
          id: 'subtraction_specialist',
          title: 'Subtraction Specialist',
          description: 'Recover an overshot column back to exact target balance by ejecting beads.',
          unlocked: false
        }
      ];
      try {
        const raw = window.localStorage.getItem(GAME_CONFIG.STORAGE_KEYS.achievements);
        if (!raw) {
          return base;
        }
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
          return base;
        }
        const savedIds = new Set(parsed.filter((id) => typeof id === 'string'));
        return base.map((item) => ({
          ...item,
          unlocked: item.unlocked || savedIds.has(item.id)
        }));
      } catch {
        return base;
      }
    }

    unlockAchievement(id) {
      const target = this.achievements.find((a) => a.id === id);
      if (!target || target.unlocked) {
        return;
      }
      target.unlocked = true;
      this.ui.showAchievementToast(target.title);
      try {
        const unlockedIds = this.achievements.filter((a) => a.unlocked).map((a) => a.id);
        window.localStorage.setItem(
          GAME_CONFIG.STORAGE_KEYS.achievements,
          JSON.stringify(unlockedIds)
        );
      } catch {
        // Ignore storage errors.
      }
    }

    isFullscreen() {
      return typeof document !== 'undefined' && Boolean(document.fullscreenElement);
    }

    async toggleFullscreen() {
      if (typeof document === 'undefined' || !this.container) {
        return;
      }
      try {
        if (!document.fullscreenElement) {
          if (this.container.requestFullscreen) {
            await this.container.requestFullscreen();
          }
        } else if (document.exitFullscreen) {
          await document.exitFullscreen();
        }
      } catch {
        // Ignore fullscreen errors if blocked by browser policy.
      }
    }

    setVolumeSetting(key, value) {
      const clamped = Math.max(0, Math.min(1, Number(value) || 0));
      if (key === 'musicVolume') {
        this.settings.musicVolume = clamped;
        this.audio.setMusicVolume(clamped);
      } else if (key === 'sfxVolume') {
        this.settings.sfxVolume = clamped;
        this.audio.setSfxVolume(clamped);
      }
      this._saveSettings();
    }

    cycleSetting(key) {
      if (key === 'particleDensity') {
        const order = ['low', 'medium', 'high'];
        const nextIdx = (order.indexOf(this.settings.particleDensity) + 1) % order.length;
        this.settings.particleDensity = order[nextIdx];
        this._rebuildAtmosphericParticles();
      } else if (key === 'audioEnabled') {
        this.settings.audioEnabled = !this.settings.audioEnabled;
        this.audio.setEnabled(this.settings.audioEnabled);
      } else if (key === 'highContrast') {
        this.settings.highContrast = !this.settings.highContrast;
        this._applyVisualSettings();
      }
      this._saveSettings();
    }

    _applyVisualSettings() {
      this.audio.setEnabled(this.settings.audioEnabled);
      this.audio.setMusicVolume(this.settings.musicVolume ?? 0.35);
      this.audio.setSfxVolume(this.settings.sfxVolume ?? 0.7);
      if (this.container) {
        this.container.classList.toggle('high-contrast', this.settings.highContrast);
      }
    }

    _rebuildAtmosphericParticles() {
      const densityMap = {
        low: { snow: 26, motes: 12 },
        medium: { snow: 52, motes: 24 },
        high: { snow: 90, motes: 40 }
      };
      const counts = densityMap[this.settings.particleDensity] || densityMap.medium;

      this.snowflakes = Array.from({ length: counts.snow }, () => ({
        x: Math.random() * GAME_CONFIG.VIRTUAL_WIDTH,
        y: Math.random() * GAME_CONFIG.VIRTUAL_HEIGHT,
        radius: 0.9 + Math.random() * 2.1,
        speedY: 16 + Math.random() * 28,
        driftX: (Math.random() - 0.5) * 18,
        alpha: 0.25 + Math.random() * 0.5
      }));

      this.motes = Array.from({ length: counts.motes }, () => ({
        x: Math.random() * GAME_CONFIG.VIRTUAL_WIDTH,
        y: Math.random() * GAME_CONFIG.VIRTUAL_HEIGHT,
        radius: 1.4 + Math.random() * 2.2,
        speedY: -(8 + Math.random() * 14),
        driftX: (Math.random() - 0.5) * 12,
        alpha: 0.2 + Math.random() * 0.45
      }));
    }

    _syncCanvasResolution() {
      const deviceRatio = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      this.dpr = Math.min(deviceRatio, 2);
      const targetWidth = Math.round(GAME_CONFIG.VIRTUAL_WIDTH * this.dpr);
      const targetHeight = Math.round(GAME_CONFIG.VIRTUAL_HEIGHT * this.dpr);

      if (this.canvas.width !== targetWidth || this.canvas.height !== targetHeight) {
        this.canvas.width = targetWidth;
        this.canvas.height = targetHeight;
      }
    }

    _createLevelContext() {
      return {
        assets: this.assets,
        audio: this.audio,
        input: this.input,
        score: this.scoreManager,
        timer: this.timerManager,
        state: this.stateManager,
        progress: this.progressManager,
        config: GAME_CONFIG
      };
    }

    init() {
      this._syncCanvasResolution();
      this._applyVisualSettings();
      window.addEventListener('resize', this._onResize);
      document.addEventListener('fullscreenchange', this._onResize);

      this.assets.loadImage('menuBg', GAME_CONFIG.MENU_BG_FILE).catch(() => {});
      for (const def of LEVEL_DEFINITIONS) {
        this.assets.loadImage(def.bgKey, def.previewFile).catch(() => {});
      }

      this.selectLevel(0);
      this.stateManager.setState(GAME_STATES.MENU);
      this.ui.syncState(this.stateManager.current);
    }

    start() {
      if (this.stateManager.is(GAME_STATES.BOOT)) {
        this.init();
      }
      this.lastTimestamp = performance.now();
      this.rafId = window.requestAnimationFrame(this._loop);
    }

    stop() {
      if (this.rafId !== null) {
        window.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.audio.stopMusic();
      window.removeEventListener('resize', this._onResize);
      document.removeEventListener('fullscreenchange', this._onResize);
      this.input.destroy();
    }

    selectLevel(index) {
      const def = LEVEL_DEFINITIONS[index];
      if (!def || !this.progressManager.isUnlocked(def.id)) {
        this.audio.playChime(240, 0.08, 0.03);
        return null;
      }
      const level = this.levelManager.loadLevel(index, this._createLevelContext());
      if (level) {
        this.timerManager.start(level.timeLimit, 'countdown');
        if (!this.stateManager.is(GAME_STATES.PLAYING)) {
          this.timerManager.pause();
        }
      }
      return level;
    }

    startLevel(index) {
      const def = LEVEL_DEFINITIONS[index];
      if (!def || !this.progressManager.isUnlocked(def.id)) {
        this.audio.playChime(240, 0.08, 0.03);
        return false;
      }
      const level = this.selectLevel(index);
      if (!level) {
        return false;
      }
      this.scoreManager.resetCurrent();
      this.timerManager.start(level.timeLimit, 'countdown');
      return this.stateManager.setState(GAME_STATES.PLAYING);
    }

    startPracticeMode(focusMode = 'mixed') {
      const level = this.levelManager.loadPractice(focusMode, this._createLevelContext());
      if (!level) {
        return false;
      }
      this.scoreManager.resetCurrent();
      this.timerManager.start(0, 'stopwatch');
      return this.stateManager.setState(GAME_STATES.PLAYING);
    }

    restartCurrentSession() {
      const ok = this.levelManager.practiceMode
        ? this.startPracticeMode(this.levelManager.practiceFocus)
        : this.startLevel(this.levelManager.currentIndex);
      if (this.ui && typeof this.ui.syncBeadPalette === 'function') {
        this.ui.syncBeadPalette();
      }
      return ok;
    }

    resetAllProgress() {
      this.progressManager.reset();
      this.scoreManager.resetAll();
      this.scoreManager.highScore = 0;
      for (const item of this.achievements) {
        item.unlocked = item.id === 'awakened_dimension';
      }
      try {
        window.localStorage.setItem(
          GAME_CONFIG.STORAGE_KEYS.achievements,
          JSON.stringify(['awakened_dimension'])
        );
      } catch {
        // Ignore storage errors.
      }
      this.selectLevel(0);
    }

    completeCurrentLevel() {
      const level = this.levelManager.currentLevel;
      if (!level || !level.abacus || !level.abacus.isSolved()) {
        return false;
      }
      level.abacus.lock();
      this.timerManager.pause();

      if (level.isPractice) {
        const gameplayScore = this.scoreManager.score;
        this.lastCompletionBreakdown = {
          gameplayScore,
          completionBase: level.targetScore,
          timeBonus: 0,
          totalScore: gameplayScore + level.targetScore,
          stars: 3,
          isNewBest: false,
          isPractice: true,
          ejectCount: level.abacus.ejectCount,
          hazardHits: level.abacus.hazardHitCount
        };
        this.scoreManager.add(level.targetScore);
        this.audio.playLevelComplete();
        return this.stateManager.setState(GAME_STATES.LEVEL_COMPLETE);
      }

      const timeRemaining = this.timerManager.remaining;
      const gameplayScore = this.scoreManager.score;
      const timeBonus = Math.ceil(timeRemaining) * 10;
      const prevRecord = this.progressManager.getLevelRecord(level.id);
      const prevBest = prevRecord ? prevRecord.bestScore : 0;

      this.scoreManager.add(level.targetScore + timeBonus);
      const totalScore = this.scoreManager.score;
      const stars = this.scoreManager.computeStarRating({
        timeRemaining,
        timeLimit: level.timeLimit,
        ejectCount: level.abacus.ejectCount,
        hazardHits: level.abacus.hazardHitCount
      });

      this.lastCompletionBreakdown = {
        gameplayScore,
        completionBase: level.targetScore,
        timeBonus,
        totalScore,
        stars,
        isNewBest: totalScore > prevBest,
        ejectCount: level.abacus.ejectCount,
        hazardHits: level.abacus.hazardHitCount
      };

      this.scoreManager.commitLevelScore(level.id);
      this.progressManager.completeLevel(level.id, totalScore, timeRemaining, stars);

      const completedCount = this.progressManager.getCompletedCount();
      if (completedCount >= 1) {
        this.unlockAchievement('first_level');
      }
      if (completedCount >= 3) {
        this.unlockAchievement('three_levels');
      }
      if (level.abacus.ejectCount === 0 && level.abacus.hazardHitCount === 0) {
        this.unlockAchievement('accurate_balancing');
      }
      if (level.timeLimit > 0 && timeRemaining / level.timeLimit >= 0.6) {
        this.unlockAchievement('speed_calibrator');
      }
      if (level.abacus.maxBumperReboundsCaptured >= 3) {
        this.unlockAchievement('bank_shot_virtuoso');
      }
      if (level.abacus.recoveredOvershot) {
        this.unlockAchievement('subtraction_specialist');
      }
      if (completedCount >= GAME_CONFIG.TOTAL_LEVELS) {
        this.unlockAchievement('all_five_levels');
        if (this.progressManager.losses === 0) {
          this.unlockAchievement('no_loss_completion');
        }
      }

      if (level.id === GAME_CONFIG.TOTAL_LEVELS) {
        this.audio.playVictoryFanfare();
        return this.stateManager.setState(GAME_STATES.VICTORY);
      }
      this.audio.playLevelComplete();
      return this.stateManager.setState(GAME_STATES.LEVEL_COMPLETE);
    }

    advanceToNextLevel() {
      const nextIdx = this.levelManager.currentIndex + 1;
      if (nextIdx >= LEVEL_DEFINITIONS.length) {
        return false;
      }
      return this.startLevel(nextIdx);
    }

    openLevelSelectScreen() {
      this.timerManager.pause();
      this.unlockAchievement('sector_surveyor');
      return this.stateManager.setState(GAME_STATES.LEVEL_SELECT);
    }

    openHowToPlayScreen() {
      this.timerManager.pause();
      return this.stateManager.setState(GAME_STATES.HOW_TO_PLAY);
    }

    openAchievementsScreen() {
      this.timerManager.pause();
      return this.stateManager.setState(GAME_STATES.ACHIEVEMENTS);
    }

    returnToMenu() {
      this.timerManager.pause();
      return this.stateManager.setState(GAME_STATES.MENU);
    }

    quitToStandby() {
      this.timerManager.pause();
      return this.stateManager.setState(GAME_STATES.EXITED);
    }

    toggleHint() {
      this.showHint = !this.showHint;
      this.audio.playHintPing(this.showHint);
      if (this.ui && typeof this.ui.syncBeadPalette === 'function') {
        this.ui.syncBeadPalette();
      }
      return this.showHint;
    }

    togglePause() {
      if (this.stateManager.is(GAME_STATES.PLAYING)) {
        this.timerManager.pause();
        this.stateManager.setState(GAME_STATES.PAUSED);
      } else if (this.stateManager.is(GAME_STATES.PAUSED)) {
        this.timerManager.resume();
        this.stateManager.setState(GAME_STATES.PLAYING);
      }
    }

    _tick(timestamp) {
      const rawDt = (timestamp - this.lastTimestamp) / 1000;
      this.lastTimestamp = timestamp;
      const dt = Math.min(Math.max(rawDt, 0), GAME_CONFIG.MAX_DELTA_SECONDS);

      this.update(dt);
      this.renderer.render(this);
      this.input.endFrame();

      this.rafId = window.requestAnimationFrame(this._loop);
    }

    _handleGlobalInput() {
      if (this.input.wasKeyPressed('Escape')) {
        if (this.ui.isModalOpen()) {
          this.ui.closeModal();
          return;
        }
        if (this.stateManager.isAny(GAME_STATES.LEVEL_SELECT, GAME_STATES.HOW_TO_PLAY, GAME_STATES.ACHIEVEMENTS)) {
          this.returnToMenu();
          return;
        }
      }

      if (this.stateManager.is(GAME_STATES.EXITED)) {
        if (this.input.wasKeyPressed('Enter') || this.input.wasKeyPressed(' ')) {
          this.stateManager.setState(GAME_STATES.MENU);
        }
        return;
      }

      if (this.stateManager.is(GAME_STATES.MENU) && !this.ui.isModalOpen()) {
        const abacusRect = {
          x: this.abacus.x - this.abacus.width / 2,
          y: this.abacus.y - this.abacus.height / 2,
          width: this.abacus.width,
          height: this.abacus.height
        };
        this.abacus.hovered = this.input.isPointerInRect(abacusRect);
        if (this.input.wasPointerClickedInRect(abacusRect)) {
          const ptr = this.input.getPointer();
          const handledBead = this._handleMenuAbacusClick(ptr.x, ptr.y);
          this.abacus.pulseBoost = 1;
          if (!handledBead) {
            this.audio.playChime(920, 0.14, 0.05);
          }
          this.unlockAchievement('abacus_resonance');
        }
      }

      if (
        this.stateManager.isAny(GAME_STATES.PLAYING, GAME_STATES.PAUSED) &&
        (this.input.wasKeyPressed('p') ||
          this.input.wasKeyPressed('P') ||
          this.input.wasKeyPressed('Escape'))
      ) {
        this.togglePause();
      } else if (
        this.stateManager.is(GAME_STATES.PLAYING) &&
        (this.input.wasKeyPressed('r') || this.input.wasKeyPressed('R'))
      ) {
        this.restartCurrentSession();
      } else if (
        this.stateManager.is(GAME_STATES.PLAYING) &&
        (this.input.wasKeyPressed('h') || this.input.wasKeyPressed('H'))
      ) {
        this.toggleHint();
      }

      if (this.stateManager.is(GAME_STATES.PLAYING)) {
        const level = this.levelManager.currentLevel;
        if (level && level.abacus) {
          const pointer = this.input.getPointer();
          if (pointer.moved && Collision.pointInRect(pointer.x, pointer.y, level.abacus.bounds)) {
            level.abacus.aimAt(pointer.x, pointer.y);
          }

          if (this.input.wasKeyPressed('q') || this.input.wasKeyPressed('Q')) {
            const val = level.abacus.cycleBeadValue(-1);
            if (level.tutorial) level.tutorial.cycledBead = true;
            this.audio.playBeadCycle(val);
            this.ui.syncBeadPalette();
          } else if (this.input.wasKeyPressed('e') || this.input.wasKeyPressed('E')) {
            const val = level.abacus.cycleBeadValue(1);
            if (level.tutorial) level.tutorial.cycledBead = true;
            this.audio.playBeadCycle(val);
            this.ui.syncBeadPalette();
          } else if (pointer.wheelDelta !== 0) {
            const val = level.abacus.cycleBeadValue(pointer.wheelDelta);
            if (level.tutorial) level.tutorial.cycledBead = true;
            this.audio.playBeadCycle(val);
            this.ui.syncBeadPalette();
          }

          for (let k = 1; k <= 4; k += 1) {
            if (this.input.wasKeyPressed(String(k))) {
              const selected = level.abacus.selectBeadIndex(k - 1);
              if (selected !== null) {
                if (level.tutorial) level.tutorial.cycledBead = true;
                this.audio.playBeadCycle(selected);
                this.ui.syncBeadPalette();
              }
            }
          }

          if (
            this.input.wasKeyPressed('z') ||
            this.input.wasKeyPressed('Z') ||
            this.input.wasKeyPressed('Backspace')
          ) {
            const undone = level.abacus.undoLastBead();
            if (undone) {
              this.audio.playBeadEject();
            }
          }

          if (this.input.wasKeyPressed(' ') || this.input.wasKeyPressed('Enter')) {
            if (level.abacus.launchBead()) {
              this.audio.playBeadLaunch();
            }
          }

          if (this.input.pointer.wasPressed) {
            if (pointer.button === 0) {
              const result = level.abacus.handlePointerClick(pointer.x, pointer.y);
              if (result && result.action === 'launched') {
                this.audio.playBeadLaunch();
              } else if (result && result.action === 'removed') {
                this.audio.playBeadEject();
              }
            } else if (pointer.button === 2) {
              const undone = level.abacus.undoLastBead();
              if (undone) {
                this.audio.playBeadEject();
              }
            }
          }
        }
      }
    }

    _handleMenuAbacusClick(px, py) {
      const abacus = this.abacus;
      const left = abacus.x - abacus.width / 2;
      const top = abacus.y - abacus.height / 2;

      for (let r = 0; r < abacus.rods.length; r += 1) {
        const ry = top + 34 + r * 34;
        if (Math.abs(py - ry) > 15) {
          continue;
        }
        const rod = abacus.rods[r];
        if (Math.abs(px - rod.heavenX) <= 16) {
          rod.heaven = !rod.heaven;
          this.audio.playChime(780 + r * 55, 0.09, 0.04, 'sine');
          return true;
        }
        for (let b = 0; b < 4; b += 1) {
          if (Math.abs(px - rod.earthX[b]) <= 14) {
            rod.earth = b < rod.earth ? b : b + 1;
            this.audio.playChime(580 + r * 45 + b * 30, 0.08, 0.035, 'triangle');
            return true;
          }
        }
        if (px >= left + 20 && px < abacus.x - 16) {
          rod.heaven = !rod.heaven;
          this.audio.playChime(780 + r * 55, 0.09, 0.04, 'sine');
          return true;
        }
      }
      return false;
    }

    getMenuAbacusValue() {
      if (!this.abacus || !Array.isArray(this.abacus.rods)) {
        return 0;
      }
      return this.abacus.rods.reduce((sum, rod) => {
        const digit = (rod.heaven ? 5 : 0) + rod.earth;
        return sum + digit * rod.place;
      }, 0);
    }

    _updateParticles(dt) {
      for (const s of this.snowflakes) {
        s.y += s.speedY * dt;
        s.x += (s.driftX + Math.sin(this.elapsedTime + s.y * 0.01) * 8) * dt;
        if (s.y > GAME_CONFIG.VIRTUAL_HEIGHT + 4) {
          s.y = -4;
          s.x = Math.random() * GAME_CONFIG.VIRTUAL_WIDTH;
        }
        if (s.x < -4) s.x = GAME_CONFIG.VIRTUAL_WIDTH + 4;
        if (s.x > GAME_CONFIG.VIRTUAL_WIDTH + 4) s.x = -4;
      }

      for (const m of this.motes) {
        m.y += m.speedY * dt;
        m.x += m.driftX * dt;
        if (m.y < -4) {
          m.y = GAME_CONFIG.VIRTUAL_HEIGHT + 4;
          m.x = Math.random() * GAME_CONFIG.VIRTUAL_WIDTH;
        }
        if (m.x < -4) m.x = GAME_CONFIG.VIRTUAL_WIDTH + 4;
        if (m.x > GAME_CONFIG.VIRTUAL_WIDTH + 4) m.x = -4;
      }
    }

    update(dt) {
      this._handleGlobalInput();

      if (this.abacus.pulseBoost > 0) {
        this.abacus.pulseBoost = Math.max(0, this.abacus.pulseBoost - dt * 1.8);
      }
      if (Array.isArray(this.abacus.rods)) {
        for (const rod of this.abacus.rods) {
          const targetHeavenX = rod.heaven ? 610 : 504;
          rod.heavenX = Physics.smoothMove(rod.heavenX, targetHeavenX, 18, dt);
          for (let b = 0; b < 4; b += 1) {
            const targetX = b < rod.earth ? 668 + b * 24 : 706 + b * 24;
            rod.earthX[b] = Physics.smoothMove(rod.earthX[b], targetX, 18, dt);
          }
        }
      }

      if (this.stateManager.is(GAME_STATES.PAUSED)) {
        return;
      }

      this.elapsedTime += dt;
      this._updateParticles(dt);

      if (this.stateManager.is(GAME_STATES.PLAYING)) {
        const level = this.levelManager.currentLevel;
        if (level && level.abacus) {
          let moveDir = 0;
          if (this.input.isKeyDown('ArrowLeft') || this.input.isKeyDown('a') || this.input.isKeyDown('A')) {
            moveDir -= 1;
          }
          if (this.input.isKeyDown('ArrowRight') || this.input.isKeyDown('d') || this.input.isKeyDown('D')) {
            moveDir += 1;
          }
          let aimDir = 0;
          if (this.input.isKeyDown('ArrowUp') || this.input.isKeyDown('w') || this.input.isKeyDown('W')) {
            aimDir -= 1;
          }
          if (this.input.isKeyDown('ArrowDown') || this.input.isKeyDown('s') || this.input.isKeyDown('S')) {
            aimDir += 1;
          }
          level.abacus.updateLauncher(moveDir, aimDir, dt);
        }

        this.timerManager.update(dt);
        this.levelManager.update(dt, this._createLevelContext());
        if (level && level.abacus) {
          if (level.abacus.maxBumperReboundsCaptured >= 3) {
            this.unlockAchievement('bank_shot_virtuoso');
          }
          if (level.abacus.recoveredOvershot) {
            this.unlockAchievement('subtraction_specialist');
          }
          if (level.abacus.isSolved()) {
            this.completeCurrentLevel();
            return;
          }
        }
        if (this.timerManager.expired) {
          if (level && level.abacus) {
            level.abacus.lock();
          }
          this.progressManager.recordLoss();
          this.audio.playFailure();
          this.stateManager.setState(GAME_STATES.GAME_OVER);
        }
      }
    }
  }

  function bootstrap() {
    const canvas = document.getElementById('game-canvas');
    const container = document.getElementById('game-container');
    if (!canvas || !container) {
      return;
    }

    const game = new CryoAbacusGame(canvas, container);
    game.init();
    game.start();

    window.CRYO_ABACUS = Object.freeze({
      game,
      config: GAME_CONFIG,
      states: GAME_STATES,
      Collision,
      Physics,
      GameObject,
      AbacusBead,
      AbacusColumn,
      AbacusBumper,
      FrostFractureHazard,
      HAZARD_STATES,
      AbacusMechanism,
      ScoreManager,
      ProgressManager,
      TimerManager,
      GameStateManager,
      LevelManager,
      InputManager,
      GameRenderer
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', bootstrap);
    } else {
      bootstrap();
    }
  }
})();
