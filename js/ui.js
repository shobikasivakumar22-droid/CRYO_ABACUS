((root) => {
  'use strict';

  const configMod =
    (root.CryoModules && root.CryoModules.Config) ||
    (typeof require === 'function' ? require('./config.js') : null);
  const levelsMod =
    (root.CryoModules && root.CryoModules.Levels) ||
    (typeof require === 'function' ? require('./levels.js') : null);
  const { GAME_STATES } = configMod;
  const { LEVEL_DEFINITIONS } = levelsMod;

  /**
   * Manages Main Menu, Level Selection Screen, Level Complete overlay, and modals.
   */
  class MenuUIController {
    constructor(game) {
      this.game = game;
      this.mainMenuEl = document.getElementById('main-menu');
      this.levelSelectEl = document.getElementById('level-select-screen');
      this.levelGridEl = document.getElementById('level-select-grid');
      this.levelProgressPillEl = document.getElementById('level-progress-pill');
      this.levelBackBtn = document.getElementById('btn-level-back');

      this.howToPlayEl = document.getElementById('how-to-play-screen');
      this.howToBackBtn = document.getElementById('btn-howto-back');

      this.achievementsEl = document.getElementById('achievements-screen');
      this.achievementsGridEl = document.getElementById('achievements-grid');
      this.achievementsCountPillEl = document.getElementById('achievements-count-pill');
      this.achievementsBackBtn = document.getElementById('btn-achievements-back');
      this.resetProgressScreenBtn = document.getElementById('btn-reset-progress-screen');

      this.ingameControlsEl = document.getElementById('ingame-controls');
      this.ingamePauseBtn = document.getElementById('btn-ingame-pause');
      this.ingameRestartBtn = document.getElementById('btn-ingame-restart');
      this.ingameSoundBtn = document.getElementById('btn-ingame-sound');
      this.ingameBeadPaletteEl = document.getElementById('ingame-bead-palette');
      this.ingameUndoBtn = document.getElementById('btn-ingame-undo');
      this.ingameHintBtn = document.getElementById('btn-ingame-hint');
      this.ingameLevelsBtn = document.getElementById('btn-ingame-levels');
      this.backMenuBtn = document.getElementById('btn-back-menu');

      this.lockedScreenEl = document.getElementById('ledger-locked-screen');
      this.lockedSummaryEl = document.getElementById('locked-summary');
      this.retryLevelBtn = document.getElementById('btn-retry-level');
      this.lockedLevelsBtn = document.getElementById('btn-locked-levels');
      this.lockedMenuBtn = document.getElementById('btn-locked-menu');

      this.completeScreenEl = document.getElementById('level-complete-screen');
      this.completeKickerEl = document.getElementById('complete-kicker');
      this.completeTitleEl = document.getElementById('complete-title');
      this.completeStarsEl = document.getElementById('complete-stars');
      this.completeSummaryEl = document.getElementById('complete-summary');
      this.completeBreakdownEl = document.getElementById('complete-breakdown');
      this.nextLevelBtn = document.getElementById('btn-next-level');
      this.completeRetryBtn = document.getElementById('btn-complete-retry');
      this.completeLevelsBtn = document.getElementById('btn-complete-levels');
      this.completeMenuBtn = document.getElementById('btn-complete-menu');

      this.exitedScreenEl = document.getElementById('exited-screen');
      this.reenterMenuBtn = document.getElementById('btn-reenter-menu');
      this.srAnnouncerEl = document.getElementById('sr-announcer');

      this.modalBackdrop = document.getElementById('modal-backdrop');
      this.modalDialog = document.getElementById('modal-dialog');
      this.modalTitle = document.getElementById('modal-title');
      this.modalBody = document.getElementById('modal-body');
      this.modalClose = document.getElementById('modal-close');
      this.lastFocusedBeforeModal = null;
      this.toastEl = document.getElementById('achievement-toast');
      this.toastTitleEl = document.getElementById('toast-title');
      this.toastTimeout = null;

      this._bindUIEvents();
    }

    _bindUIEvents() {
      if (this.mainMenuEl) {
        const buttons = this.mainMenuEl.querySelectorAll('[data-action]');
        buttons.forEach((btn) => {
          btn.addEventListener('mouseenter', () => this.game.audio.playChime(580, 0.05, 0.02));
          btn.addEventListener('click', () => {
            this.game.audio.playChime(760, 0.09, 0.04);
            this.handleAction(btn.getAttribute('data-action'));
          });
        });
      }

      if (this.levelBackBtn) {
        this.levelBackBtn.addEventListener('click', () => {
          this.game.audio.playChime(620, 0.08, 0.035);
          this.game.returnToMenu();
        });
      }

      if (this.levelSelectEl) {
        this.levelSelectEl.querySelectorAll('[data-practice-focus]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const focus = btn.getAttribute('data-practice-focus') || 'mixed';
            this.game.audio.playChime(800, 0.09, 0.04);
            this.game.startPracticeMode(focus);
          });
        });
      }

      if (this.howToBackBtn) {
        this.howToBackBtn.addEventListener('click', () => {
          this.game.audio.playChime(620, 0.08, 0.035);
          this.game.returnToMenu();
        });
      }

      if (this.achievementsBackBtn) {
        this.achievementsBackBtn.addEventListener('click', () => {
          this.game.audio.playChime(620, 0.08, 0.035);
          this.game.returnToMenu();
        });
      }

      if (this.resetProgressScreenBtn) {
        this.resetProgressScreenBtn.addEventListener('click', () => {
          this.game.audio.playChime(460, 0.08, 0.035);
          this.openResetProgressConfirm();
        });
      }

      if (this.ingamePauseBtn) {
        this.ingamePauseBtn.addEventListener('click', () => {
          this.ingamePauseBtn.blur();
          this.game.audio.playChime(640, 0.07, 0.035);
          this.game.togglePause();
        });
      }

      if (this.ingameRestartBtn) {
        this.ingameRestartBtn.addEventListener('click', () => {
          this.ingameRestartBtn.blur();
          this.game.audio.playChime(720, 0.08, 0.035);
          this.game.restartCurrentSession();
        });
      }

      if (this.ingameSoundBtn) {
        this.ingameSoundBtn.addEventListener('click', () => {
          this.ingameSoundBtn.blur();
          this.game.cycleSetting('audioEnabled');
          this.syncIngameControls(this.game.stateManager.current);
          if (this.game.settings.audioEnabled) {
            this.game.audio.playChime(740, 0.07, 0.035);
          }
        });
      }

      if (this.ingameBeadPaletteEl) {
        this.ingameBeadPaletteEl.querySelectorAll('[data-bead-value]').forEach((btn) => {
          btn.addEventListener('click', () => {
            btn.blur();
            const val = Number.parseInt(btn.getAttribute('data-bead-value'), 10);
            const level = this.game.levelManager.currentLevel;
            if (level && level.abacus && level.abacus.selectBeadValue(val) !== null) {
              if (level.tutorial) level.tutorial.cycledBead = true;
              this.game.audio.playBeadCycle(val);
              this.syncBeadPalette();
            }
          });
        });
      }

      if (this.ingameUndoBtn) {
        this.ingameUndoBtn.addEventListener('click', () => {
          this.ingameUndoBtn.blur();
          const level = this.game.levelManager.currentLevel;
          if (level && level.abacus && level.abacus.undoLastBead()) {
            this.game.audio.playBeadEject();
          }
        });
      }

      if (this.ingameHintBtn) {
        this.ingameHintBtn.addEventListener('click', () => {
          this.ingameHintBtn.blur();
          this.game.toggleHint();
          this.syncBeadPalette();
        });
      }

      if (this.ingameLevelsBtn) {
        this.ingameLevelsBtn.addEventListener('click', () => {
          this.game.audio.playChime(680, 0.08, 0.035);
          this.game.openLevelSelectScreen();
        });
      }

      if (this.retryLevelBtn) {
        this.retryLevelBtn.addEventListener('click', () => {
          this.game.audio.playChime(760, 0.09, 0.04);
          this.game.restartCurrentSession();
        });
      }

      if (this.lockedLevelsBtn) {
        this.lockedLevelsBtn.addEventListener('click', () => {
          this.game.audio.playChime(680, 0.08, 0.035);
          this.game.openLevelSelectScreen();
        });
      }

      if (this.lockedMenuBtn) {
        this.lockedMenuBtn.addEventListener('click', () => {
          this.game.audio.playChime(620, 0.08, 0.035);
          this.game.returnToMenu();
        });
      }

      if (this.backMenuBtn) {
        this.backMenuBtn.addEventListener('click', () => {
          this.game.audio.playChime(620, 0.08, 0.035);
          this.game.returnToMenu();
        });
      }

      if (this.nextLevelBtn) {
        this.nextLevelBtn.addEventListener('click', () => {
          this.game.audio.playChime(800, 0.1, 0.04);
          if (this.game.levelManager.practiceMode) {
            this.game.startPracticeMode(this.game.levelManager.practiceFocus);
          } else {
            this.game.advanceToNextLevel();
          }
        });
      }

      if (this.completeRetryBtn) {
        this.completeRetryBtn.addEventListener('click', () => {
          this.game.audio.playChime(740, 0.09, 0.04);
          this.game.restartCurrentSession();
        });
      }

      if (this.completeLevelsBtn) {
        this.completeLevelsBtn.addEventListener('click', () => {
          this.game.audio.playChime(680, 0.08, 0.035);
          this.game.openLevelSelectScreen();
        });
      }

      if (this.completeMenuBtn) {
        this.completeMenuBtn.addEventListener('click', () => {
          this.game.audio.playChime(620, 0.08, 0.035);
          this.game.returnToMenu();
        });
      }

      if (this.reenterMenuBtn) {
        this.reenterMenuBtn.addEventListener('click', () => {
          this.game.audio.playChime(760, 0.09, 0.04);
          this.game.returnToMenu();
        });
      }

      if (this.modalClose) {
        this.modalClose.addEventListener('click', () => this.closeModal());
      }

      if (this.modalBackdrop) {
        this.modalBackdrop.addEventListener('click', (event) => {
          if (event.target === this.modalBackdrop) {
            this.closeModal();
          }
        });
        this.modalBackdrop.addEventListener('keydown', (event) => {
          if (event.key !== 'Tab' || !this.modalDialog) {
            return;
          }
          const focusables = Array.from(
            this.modalDialog.querySelectorAll('button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')
          );
          if (focusables.length === 0) {
            return;
          }
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        });
      }
    }

    syncState(state) {
      const isMenu = state === GAME_STATES.MENU;
      const isLevelSelect = state === GAME_STATES.LEVEL_SELECT;
      const isHowToPlay = state === GAME_STATES.HOW_TO_PLAY;
      const isAchievements = state === GAME_STATES.ACHIEVEMENTS;
      const isPlaying = state === GAME_STATES.PLAYING || state === GAME_STATES.PAUSED;
      const isComplete = state === GAME_STATES.LEVEL_COMPLETE || state === GAME_STATES.VICTORY;
      const isLocked = state === GAME_STATES.GAME_OVER;
      const isExited = state === GAME_STATES.EXITED;

      if (this.mainMenuEl) {
        this.mainMenuEl.hidden = !isMenu;
        if (isMenu) {
          window.requestAnimationFrame(() => this.mainMenuEl.classList.add('is-active'));
        } else {
          this.mainMenuEl.classList.remove('is-active');
        }
      }

      if (this.levelSelectEl) {
        this.levelSelectEl.hidden = !isLevelSelect;
        if (isLevelSelect) {
          this.renderLevelSelectGrid();
          window.requestAnimationFrame(() => this.levelSelectEl.classList.add('is-active'));
        } else {
          this.levelSelectEl.classList.remove('is-active');
        }
      }

      if (this.howToPlayEl) {
        this.howToPlayEl.hidden = !isHowToPlay;
        if (isHowToPlay) {
          window.requestAnimationFrame(() => this.howToPlayEl.classList.add('is-active'));
        } else {
          this.howToPlayEl.classList.remove('is-active');
        }
      }

      if (this.achievementsEl) {
        this.achievementsEl.hidden = !isAchievements;
        if (isAchievements) {
          this.renderAchievementsScreen();
          window.requestAnimationFrame(() => this.achievementsEl.classList.add('is-active'));
        } else {
          this.achievementsEl.classList.remove('is-active');
        }
      }

      if (this.ingameControlsEl) {
        this.ingameControlsEl.hidden = !isPlaying;
        if (isPlaying) {
          this.syncIngameControls(state);
        }
      }

      if (this.completeScreenEl) {
        this.completeScreenEl.hidden = !isComplete;
        if (isComplete) {
          this.renderCompleteScreen(state);
        }
      }

      if (this.lockedScreenEl) {
        this.lockedScreenEl.hidden = !isLocked;
        if (isLocked && this.lockedSummaryEl) {
          const level = this.game.levelManager.currentLevel;
          const prog = level && level.abacus
            ? level.abacus.getCompletionProgress()
            : { matched: 0, total: 0 };
          this.lockedSummaryEl.textContent =
            `Countdown reached 00:00 with ${prog.matched}/${prog.total} columns balanced. Retry the trial to unlock the ledger.`;
        }
      }

      if (this.exitedScreenEl) {
        this.exitedScreenEl.hidden = !isExited;
      }

      this.announceState(state);

      if (!isMenu) {
        this.closeModal();
      }
    }

    announce(message) {
      if (this.srAnnouncerEl && message) {
        this.srAnnouncerEl.textContent = message;
      }
    }

    announceState(state) {
      const level = this.game.levelManager.currentLevel;
      const stateMessages = {
        [GAME_STATES.MENU]: 'Main Menu',
        [GAME_STATES.LEVEL_SELECT]: 'Level Selection and Practice Lab',
        [GAME_STATES.HOW_TO_PLAY]: 'How To Play Field Manual',
        [GAME_STATES.ACHIEVEMENTS]: 'Achievements',
        [GAME_STATES.PLAYING]: level ? `Playing ${level.name}` : 'Playing level',
        [GAME_STATES.PAUSED]: 'Simulation paused',
        [GAME_STATES.LEVEL_COMPLETE]: level ? `${level.name} completed` : 'Level completed',
        [GAME_STATES.VICTORY]: 'All five trials completed',
        [GAME_STATES.GAME_OVER]: 'Ledger locked, time expired',
        [GAME_STATES.EXITED]: 'Frozen Dimension standby screen'
      };
      if (stateMessages[state]) {
        this.announce(stateMessages[state]);
      }
    }

    syncIngameControls(state) {
      if (this.ingamePauseBtn) {
        const label = this.ingamePauseBtn.querySelector('.btn-label');
        if (label) {
          label.textContent = state === GAME_STATES.PAUSED ? 'RESUME' : 'PAUSE';
        }
      }
      if (this.ingameSoundBtn) {
        const label = this.ingameSoundBtn.querySelector('.btn-label');
        if (label) {
          label.textContent = this.game.settings.audioEnabled ? 'SOUND: ON' : 'SOUND: OFF';
        }
      }
      this.syncBeadPalette();
    }

    syncBeadPalette() {
      const level = this.game.levelManager.currentLevel;
      const abacus = level && level.abacus ? level.abacus : null;
      const palette = abacus ? abacus.beadPalette : [1, 2, 3, 5];
      const activeVal = abacus ? abacus.getActiveBeadValue() : 1;

      if (this.ingameBeadPaletteEl) {
        this.ingameBeadPaletteEl.querySelectorAll('[data-bead-value]').forEach((btn) => {
          const val = Number.parseInt(btn.getAttribute('data-bead-value'), 10);
          const available = palette.includes(val);
          const isActive = available && val === activeVal;
          btn.hidden = !available;
          btn.classList.toggle('is-active', isActive);
          btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        });
      }
      if (this.ingameHintBtn) {
        const activeHint = Boolean(this.game.showHint || (level && level.isPractice));
        this.ingameHintBtn.setAttribute('aria-pressed', activeHint ? 'true' : 'false');
        const label = this.ingameHintBtn.querySelector('.btn-label');
        if (label) {
          label.textContent = activeHint ? 'HINT: ON' : 'HINT';
        }
      }
    }

    renderLevelSelectGrid() {
      if (!this.levelGridEl) {
        return;
      }
      const progress = this.game.progressManager;
      const maxStars = LEVEL_DEFINITIONS.length * 3;
      const totalStars = typeof progress.getTotalStars === 'function' ? progress.getTotalStars() : 0;
      if (this.levelProgressPillEl) {
        this.levelProgressPillEl.textContent =
          `UNLOCKED ${progress.getUnlockedCount()}/${LEVEL_DEFINITIONS.length} • STARS ${totalStars}/${maxStars}`;
      }

      this.levelGridEl.innerHTML = LEVEL_DEFINITIONS.map((def, index) => {
        const unlocked = progress.isUnlocked(def.id);
        const completed = progress.isCompleted(def.id);
        const record = progress.getLevelRecord(def.id);
        const stars = record && Number.isFinite(record.bestStars) ? record.bestStars : (completed ? 1 : 0);
        const starGlyphs = completed ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}` : '';
        const statusLabel = completed ? 'COMPLETED' : unlocked ? 'UNLOCKED' : 'LOCKED';
        const statusClass = completed ? 'is-completed' : unlocked ? 'is-unlocked' : '';
        const recordText = record
          ? `Best: ${record.bestScore} • ${record.bestTimeRemaining}s left`
          : `Target: ${def.targetScore} • ${def.timeLimit}s`;

        return `
          <article class="sector-card ${unlocked ? '' : 'is-locked'} ${completed ? 'is-completed' : ''}" role="listitem">
            <div class="sector-preview-wrap">
              <img class="sector-preview-img" src="${def.previewImage}" alt="${def.name} environment preview">
              <span class="sector-index-tag">0${def.id}</span>
              ${completed ? '<span class="sector-completed-tag">&#10003; COMPLETED</span>' : ''}
              ${!unlocked ? '<div class="sector-lock-overlay"><span aria-hidden="true">&#128274;</span><span>LOCKED</span></div>' : ''}
            </div>
            <div class="sector-body">
              <div>
                <h3 class="sector-name">${def.name}</h3>
                <p class="sector-desc">${def.description}</p>
              </div>
              <div class="sector-record">${recordText} ${starGlyphs ? `<span class="sector-stars" aria-label="${stars} of 3 stars">${starGlyphs}</span>` : ''}</div>
              <div class="sector-meta">
                <span class="difficulty-badge ${def.difficultyClass}">${def.difficulty}</span>
                <span class="sector-status-text ${statusClass}">${statusLabel}</span>
              </div>
              <button
                type="button"
                class="cryo-btn ${unlocked ? 'cryo-btn--primary' : ''} cryo-btn--compact"
                data-enter-level="${index}"
                ${unlocked ? '' : 'disabled aria-disabled="true"'}
              >
                <span class="btn-glow" aria-hidden="true"></span>
                <span class="btn-label">${unlocked ? 'ENTER LEVEL' : 'LOCKED'}</span>
              </button>
            </div>
          </article>
        `;
      }).join('');

      this.levelGridEl.querySelectorAll('[data-enter-level]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (btn.disabled) {
            return;
          }
          const idx = Number.parseInt(btn.getAttribute('data-enter-level'), 10);
          this.game.audio.playChime(820, 0.09, 0.04);
          this.game.startLevel(idx);
        });
      });
    }

    renderCompleteScreen(state) {
      const level = this.game.levelManager.currentLevel;
      const isVictory = state === GAME_STATES.VICTORY;
      const isPractice = Boolean(level && level.isPractice);
      const breakdown = this.game.lastCompletionBreakdown;

      if (this.completeKickerEl) {
        this.completeKickerEl.textContent = isPractice
          ? 'PRACTICE PUZZLE SOLVED'
          : isVictory
            ? 'ALL LEVELS COMPLETED'
            : 'LEVEL COMPLETED';
      }
      if (this.completeTitleEl) {
        this.completeTitleEl.textContent = isVictory
          ? 'THE ETERNAL FROST CONQUERED'
          : (level ? `${level.name.toUpperCase()} CLEARED` : 'SECTOR CLEARED');
      }
      if (this.completeStarsEl) {
        if (isPractice || !breakdown) {
          this.completeStarsEl.textContent = '';
          this.completeStarsEl.hidden = true;
        } else {
          const stars = breakdown.stars || 1;
          this.completeStarsEl.hidden = false;
          this.completeStarsEl.textContent = `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`;
          this.completeStarsEl.setAttribute('aria-label', `${stars} out of 3 stars`);
        }
      }
      if (this.completeSummaryEl) {
        const timeLabel = isPractice ? 'Elapsed' : 'Time Left';
        const scoreText = `Score: ${this.game.scoreManager.score} • ${timeLabel}: ${this.game.timerManager.getFormatted()}`;
        if (isPractice) {
          this.completeSummaryEl.textContent =
            `Great calibration! Generate a fresh puzzle or try another training focus. (${scoreText})`;
        } else if (isVictory) {
          this.completeSummaryEl.textContent =
            `5/5 Trials Completed in CRYO ABACUS – FROZEN DIMENSION! High Score: ${this.game.scoreManager.highScore}`;
        } else {
          const nextDef = LEVEL_DEFINITIONS[this.game.levelManager.currentIndex + 1];
          this.completeSummaryEl.textContent = nextDef
            ? `Unlocked: ${nextDef.name} (${nextDef.difficulty}).`
            : scoreText;
        }
      }
      if (this.completeBreakdownEl) {
        if (breakdown) {
          this.completeBreakdownEl.hidden = false;
          this.completeBreakdownEl.innerHTML = `
            <div class="breakdown-item"><span>Bead &amp; Rebound Pts</span><strong>+${breakdown.gameplayScore}</strong></div>
            <div class="breakdown-item"><span>${isPractice ? 'Practice Clear' : 'Sector Clear'}</span><strong>+${breakdown.completionBase}</strong></div>
            <div class="breakdown-item"><span>Time Bonus</span><strong>+${breakdown.timeBonus}</strong></div>
            <div class="breakdown-item"><span>Ejects / Hits</span><strong>${breakdown.ejectCount} / ${breakdown.hazardHits}</strong></div>
            <div class="breakdown-item breakdown-item--total"><span>Total Score ${breakdown.isNewBest ? '(NEW BEST!)' : ''}</span><strong>${breakdown.totalScore}</strong></div>
          `;
        } else {
          this.completeBreakdownEl.hidden = true;
          this.completeBreakdownEl.innerHTML = '';
        }
      }
      if (this.nextLevelBtn) {
        const label = this.nextLevelBtn.querySelector('.btn-label');
        if (isPractice) {
          this.nextLevelBtn.hidden = false;
          if (label) label.textContent = 'NEW PUZZLE';
        } else {
          this.nextLevelBtn.hidden = isVictory || !this.game.levelManager.hasNextLevel();
          if (label) label.textContent = 'NEXT LEVEL';
        }
      }
    }

    handleAction(action) {
      switch (action) {
        case 'start':
          this.game.startLevel(this.game.progressManager.getHighestUnlockedIndex());
          break;
        case 'level-select':
          this.game.openLevelSelectScreen();
          break;
        case 'settings':
          this.openSettings();
          break;
        case 'how-to-play':
          this.game.openHowToPlayScreen();
          break;
        case 'achievements':
          this.game.openAchievementsScreen();
          break;
        case 'quit':
          this.openQuitConfirm();
          break;
        default:
          break;
      }
    }

    openModal(title, htmlContent) {
      if (!this.modalBackdrop || !this.modalTitle || !this.modalBody) {
        return;
      }
      if (this.modalBackdrop.hidden && typeof document !== 'undefined') {
        this.lastFocusedBeforeModal = document.activeElement;
      }
      this.modalTitle.textContent = title;
      this.modalBody.innerHTML = htmlContent;
      this.modalBackdrop.hidden = false;
      window.requestAnimationFrame(() => {
        this.modalBackdrop.classList.add('is-open');
        if (this.modalClose) {
          this.modalClose.focus();
        }
      });
    }

    closeModal() {
      if (!this.modalBackdrop || this.modalBackdrop.hidden) {
        return;
      }
      this.modalBackdrop.classList.remove('is-open');
      this.modalBackdrop.hidden = true;
      if (this.lastFocusedBeforeModal && typeof this.lastFocusedBeforeModal.focus === 'function') {
        this.lastFocusedBeforeModal.focus();
        this.lastFocusedBeforeModal = null;
      }
    }

    isModalOpen() {
      return Boolean(this.modalBackdrop && !this.modalBackdrop.hidden);
    }

    openSettings() {
      const s = this.game.settings;
      const musicPct = Math.round((s.musicVolume ?? 0.35) * 100);
      const sfxPct = Math.round((s.sfxVolume ?? 0.7) * 100);
      this.openModal(
        'SETTINGS',
        `<div class="settings-list">
          <div class="setting-row">
            <div>
              <strong>Music Volume</strong>
              <div class="level-card-meta">Adjust frozen ambient background music</div>
            </div>
            <div class="volume-control">
              <input type="range" class="cryo-slider" min="0" max="100" value="${musicPct}" data-volume="musicVolume" aria-label="Music Volume">
              <span class="volume-value" data-volume-label="musicVolume">${musicPct}%</span>
            </div>
          </div>
          <div class="setting-row">
            <div>
              <strong>Sound Effects Volume</strong>
              <div class="level-card-meta">Adjust crystal bead, bumper, and hazard SFX</div>
            </div>
            <div class="volume-control">
              <input type="range" class="cryo-slider" min="0" max="100" value="${sfxPct}" data-volume="sfxVolume" aria-label="Sound Effects Volume">
              <span class="volume-value" data-volume-label="sfxVolume">${sfxPct}%</span>
            </div>
          </div>
          <div class="setting-row">
            <div>
              <strong>Master Audio</strong>
              <div class="level-card-meta">Mute or unmute all music and sound effects</div>
            </div>
            <button type="button" class="cryo-btn cryo-btn--compact" data-setting="audioEnabled">
              <span class="btn-label">${s.audioEnabled ? 'ON' : 'OFF'}</span>
            </button>
          </div>
          <div class="setting-row">
            <div>
              <strong>Snowfall & Cryo Particles</strong>
              <div class="level-card-meta">Adjust atmospheric particle density</div>
            </div>
            <button type="button" class="cryo-btn cryo-btn--compact" data-setting="particleDensity">
              <span class="btn-label">${s.particleDensity.toUpperCase()}</span>
            </button>
          </div>
          <div class="setting-row">
            <div>
              <strong>Fullscreen Mode</strong>
              <div class="level-card-meta">Toggle 16:9 fullscreen display</div>
            </div>
            <button type="button" class="cryo-btn cryo-btn--compact" data-fullscreen-toggle="true">
              <span class="btn-label">${this.game.isFullscreen() ? 'ON' : 'OFF'}</span>
            </button>
          </div>
          <div class="setting-row">
            <div>
              <strong>High-Contrast Panels</strong>
              <div class="level-card-meta">Increase overlay opacity for maximum readability</div>
            </div>
            <button type="button" class="cryo-btn cryo-btn--compact" data-setting="highContrast">
              <span class="btn-label">${s.highContrast ? 'ON' : 'OFF'}</span>
            </button>
          </div>
          <div class="guide-item">
            <strong>Keyboard &amp; Mouse Controls</strong>
            <span><strong>Mouse:</strong> Move to aim &bull; Left-click launch / eject seated bead &bull; Right-click undo &bull; Wheel cycle bead. <strong>Keyboard:</strong> A/D or &larr;/&rarr; move &bull; W/S or &uarr;/&darr; aim &bull; Q/E or 1&ndash;4 bead &bull; Z undo &bull; H hint &bull; Space/Enter launch &bull; P/Esc pause &bull; R restart.</span>
          </div>
          <div class="setting-row">
            <div>
              <strong>Reset Level Progression</strong>
              <div class="level-card-meta">Lock sectors 2–5 and clear completion badges</div>
            </div>
            <button type="button" class="cryo-btn cryo-btn--danger cryo-btn--compact" data-reset-progress="true">
              <span class="btn-label">RESET</span>
            </button>
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="cryo-btn cryo-btn--primary cryo-btn--compact" data-settings-back="true">
            <span class="btn-label">BACK TO MAIN MENU</span>
          </button>
        </div>`
      );

      const fsBtn = this.modalBody.querySelector('[data-fullscreen-toggle]');
      if (fsBtn) {
        fsBtn.addEventListener('click', () => {
          this.game.toggleFullscreen().finally(() => this.openSettings());
        });
      }

      const backBtn = this.modalBody.querySelector('[data-settings-back]');
      if (backBtn) {
        backBtn.addEventListener('click', () => {
          this.closeModal();
          this.game.returnToMenu();
        });
      }

      this.modalBody.querySelectorAll('[data-volume]').forEach((slider) => {
        slider.addEventListener('input', () => {
          const key = slider.getAttribute('data-volume');
          const pct = Number.parseInt(slider.value, 10);
          this.game.setVolumeSetting(key, pct / 100);
          const label = this.modalBody.querySelector(`[data-volume-label="${key}"]`);
          if (label) {
            label.textContent = `${pct}%`;
          }
        });
      });

      this.modalBody.querySelectorAll('[data-setting]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const key = btn.getAttribute('data-setting');
          this.game.cycleSetting(key);
          this.game.unlockAchievement('frost_tuner');
          this.openSettings();
        });
      });

      const resetBtn = this.modalBody.querySelector('[data-reset-progress]');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          this.openResetProgressConfirm();
        });
      }
    }

    renderAchievementsScreen() {
      if (!this.achievementsGridEl) {
        return;
      }
      const unlockedCount = this.game.achievements.filter((a) => a.unlocked).length;
      if (this.achievementsCountPillEl) {
        this.achievementsCountPillEl.textContent = `UNLOCKED ${unlockedCount}/${this.game.achievements.length}`;
      }

      this.achievementsGridEl.innerHTML = this.game.achievements.map((item) => `
        <article class="achievement-card ${item.unlocked ? 'is-unlocked' : ''}" role="listitem">
          <div>
            <h3 class="achievement-card-title">${item.title}</h3>
            <p class="achievement-card-desc">${item.description}</p>
          </div>
          <span class="badge-pill ${item.unlocked ? 'is-unlocked' : ''}">
            ${item.unlocked ? '&#10003; UNLOCKED' : 'LOCKED'}
          </span>
        </article>
      `).join('');
    }

    openResetProgressConfirm() {
      this.openModal(
        'RESET PROGRESS',
        `<p>Are you sure you want to reset all CRYO ABACUS progression? This will lock Levels 2–5, clear completion records, and reset achievements.</p>
         <div class="modal-actions">
           <button type="button" class="cryo-btn cryo-btn--compact" data-reset-cancel="true">
             <span class="btn-label">CANCEL</span>
           </button>
           <button type="button" class="cryo-btn cryo-btn--danger cryo-btn--compact" data-reset-confirm="true">
             <span class="btn-label">CONFIRM RESET</span>
           </button>
         </div>`
      );

      const cancelBtn = this.modalBody.querySelector('[data-reset-cancel]');
      const confirmBtn = this.modalBody.querySelector('[data-reset-confirm]');
      if (cancelBtn) {
        cancelBtn.addEventListener('click', () => this.closeModal());
      }
      if (confirmBtn) {
        confirmBtn.addEventListener('click', () => {
          this.game.resetAllProgress();
          this.closeModal();
          if (this.game.stateManager.is(GAME_STATES.ACHIEVEMENTS)) {
            this.renderAchievementsScreen();
          }
        });
      }
    }

    openHowToPlay() {
      this.openModal(
        'HOW TO PLAY',
        `<div class="guide-list">
          <div class="guide-item">
            <strong>1. Five Trials of the Frozen Dimension</strong>
            <span>Progress from <em>Crystal Awakening</em> through <em>The Eternal Frost</em>. Completing each level unlocks the next sector.</span>
          </div>
          <div class="guide-item">
            <strong>2. Level Selection & Navigation</strong>
            <span>Open <strong>LEVEL SELECT</strong> to inspect all five environments, difficulty tiers, and completion badges. Locked levels cannot be entered until unlocked.</span>
          </div>
          <div class="guide-item">
            <strong>3. Session Controls &amp; Practice Lab</strong>
            <span>Press <strong>P</strong> or <strong>Esc</strong> to pause/resume, <strong>R</strong> to restart, <strong>Z</strong> to undo, <strong>H</strong> for arithmetic hints, or open <strong>LEVEL SELECT</strong> to launch the untimed Practice Lab.</span>
          </div>
        </div>`
      );
    }

    openAchievements() {
      const rows = this.game.achievements.map((item) => `
        <div class="achievement-row ${item.unlocked ? 'is-unlocked' : ''}">
          <div>
            <strong>${item.title}</strong>
            <div class="level-card-meta">${item.description}</div>
          </div>
          <span class="badge-pill ${item.unlocked ? 'is-unlocked' : ''}">
            ${item.unlocked ? 'UNLOCKED' : 'LOCKED'}
          </span>
        </div>
      `).join('');

      this.openModal('ACHIEVEMENTS', `<div class="achievement-list">${rows}</div>`);
    }

    openQuitConfirm() {
      this.openModal(
        'QUIT GAME',
        `<p>Are you sure you want to seal the Frozen Dimension and exit the main menu?</p>
         <div class="modal-actions">
           <button type="button" class="cryo-btn cryo-btn--compact" data-quit-cancel="true">
             <span class="btn-label">CANCEL</span>
           </button>
           <button type="button" class="cryo-btn cryo-btn--danger cryo-btn--compact" data-quit-confirm="true">
             <span class="btn-label">CONFIRM QUIT</span>
           </button>
         </div>`
      );

      const cancelBtn = this.modalBody.querySelector('[data-quit-cancel]');
      const confirmBtn = this.modalBody.querySelector('[data-quit-confirm]');
      if (cancelBtn) {
        cancelBtn.addEventListener('click', () => this.closeModal());
      }
      if (confirmBtn) {
        confirmBtn.addEventListener('click', () => {
          this.closeModal();
          this.game.quitToStandby();
        });
      }
    }

    showAchievementToast(title) {
      if (!this.toastEl || !this.toastTitleEl) {
        return;
      }
      this.toastTitleEl.textContent = title;
      this.toastEl.hidden = false;
      if (this.toastTimeout) {
        window.clearTimeout(this.toastTimeout);
      }
      this.toastTimeout = window.setTimeout(() => {
        this.toastEl.hidden = true;
      }, 2800);
    }
  }

  const exported = Object.freeze({
    MenuUIController
  });

  root.CryoModules = root.CryoModules || {};
  root.CryoModules.UI = exported;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
