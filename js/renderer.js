((root) => {
  'use strict';

  const configMod =
    (root.CryoModules && root.CryoModules.Config) ||
    (typeof require === 'function' ? require('./config.js') : null);
  const { GAME_CONFIG, GAME_STATES, HAZARD_STATES } = configMod;

  /**
   * Pure Canvas 2D renderer separated from game logic and state mutation.
   */
  class GameRenderer {
    constructor(canvas, config) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      if (!this.ctx) {
        throw new Error('Unable to acquire 2D rendering context from canvas.');
      }
      this.config = config;
    }

    render(game) {
      const ctx = this.ctx;
      const { VIRTUAL_WIDTH, VIRTUAL_HEIGHT } = this.config;

      ctx.save();
      ctx.setTransform(game.dpr, 0, 0, game.dpr, 0, 0);
      ctx.clearRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);

      this._renderEnvironmentBackdrop(ctx, game);
      this._renderSnowfall(ctx, game.snowflakes);
      this._renderCryoMotes(ctx, game.motes);

      const state = game.stateManager.current;
      if (state === GAME_STATES.MENU) {
        this._renderFrostValveAbacus(ctx, game);
      } else if (state === GAME_STATES.EXITED) {
        this._renderExitedOverlay(ctx);
      } else if (
        state === GAME_STATES.PLAYING ||
        state === GAME_STATES.PAUSED ||
        state === GAME_STATES.LEVEL_COMPLETE ||
        state === GAME_STATES.GAME_OVER ||
        state === GAME_STATES.VICTORY
      ) {
        this._renderPlayingHUD(ctx, game);
        if (state === GAME_STATES.PLAYING || state === GAME_STATES.PAUSED || state === GAME_STATES.GAME_OVER) {
          this._renderPlayingStage(ctx, game.levelManager.currentLevel, game);
          this._renderEntities(ctx, game.levelManager.currentLevel);
        }
        if (state === GAME_STATES.PAUSED) {
          this._renderPauseOverlay(ctx);
        }
      }

      ctx.restore();
    }

    _renderEnvironmentBackdrop(ctx, game) {
      const { VIRTUAL_WIDTH, VIRTUAL_HEIGHT, THEME } = this.config;
      const state = game.stateManager.current;
      const activeLevel = game.levelManager.currentLevel;

      let bgImg = game.assets.getImage('menuBg');
      if (
        (state === GAME_STATES.PLAYING ||
          state === GAME_STATES.PAUSED ||
          state === GAME_STATES.LEVEL_COMPLETE ||
          state === GAME_STATES.VICTORY) &&
        activeLevel
      ) {
        bgImg = game.assets.getImage(activeLevel.bgKey) || bgImg;
      }

      if (bgImg) {
        ctx.drawImage(bgImg, 0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
      } else {
        const bgGrad = ctx.createLinearGradient(0, 0, 0, VIRTUAL_HEIGHT);
        bgGrad.addColorStop(0, THEME.bgTop);
        bgGrad.addColorStop(1, THEME.bgBottom);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
      }

      const vignette = ctx.createRadialGradient(
        VIRTUAL_WIDTH / 2,
        VIRTUAL_HEIGHT * 0.45,
        VIRTUAL_WIDTH * 0.18,
        VIRTUAL_WIDTH / 2,
        VIRTUAL_HEIGHT * 0.5,
        VIRTUAL_WIDTH * 0.72
      );
      vignette.addColorStop(0, 'rgba(4, 14, 28, 0.1)');
      vignette.addColorStop(1, 'rgba(3, 8, 18, 0.58)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
    }

    _renderFrostValveAbacus(ctx, game) {
      const { THEME } = this.config;
      const abacus = game.abacus;
      const cx = abacus.x;
      const cy = abacus.y;
      const frameW = abacus.width;
      const frameH = abacus.height;
      const left = cx - frameW / 2;
      const top = cy - frameH / 2;
      const pulse = 0.5 + 0.5 * Math.sin(game.elapsedTime * 2.4);

      ctx.save();

      const aura = ctx.createRadialGradient(cx, cy, 24, cx, cy, frameW * 0.72);
      aura.addColorStop(0, `rgba(114, 230, 255, ${(0.22 + abacus.pulseBoost * 0.25).toFixed(2)})`);
      aura.addColorStop(1, 'rgba(114, 230, 255, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, frameW * 0.72, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(6, 18, 34, 0.78)';
      ctx.strokeStyle = abacus.hovered ? THEME.accentBright : THEME.accent;
      ctx.lineWidth = abacus.hovered ? 3 : 2.2;
      this._roundRect(ctx, left, top, frameW, frameH, 16);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(180, 244, 255, 0.26)';
      ctx.lineWidth = 1;
      this._roundRect(ctx, left + 10, top + 10, frameW - 20, frameH - 20, 10);
      ctx.stroke();

      const corners = [
        [left + 12, top + 12],
        [left + frameW - 12, top + 12],
        [left + 12, top + frameH - 12],
        [left + frameW - 12, top + frameH - 12]
      ];
      for (const [vx, vy] of corners) {
        this._drawFrostValveGear(ctx, vx, vy, 14, game.elapsedTime * 0.65, THEME);
      }

      const rodCount = 5;
      const rodLeft = left + 36;
      const rodRight = left + frameW - 36;
      const rods = Array.isArray(abacus.rods) ? abacus.rods : null;

      ctx.fillStyle = 'rgba(186, 245, 255, 0.28)';
      ctx.fillRect(cx - 2, top + 14, 4, frameH - 28);

      for (let r = 0; r < rodCount; r += 1) {
        const ry = top + 34 + r * 34;

        ctx.strokeStyle = 'rgba(148, 232, 255, 0.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(rodLeft, ry);
        ctx.lineTo(rodRight, ry);
        ctx.stroke();

        const rod = rods ? rods[r] : null;
        if (rod) {
          this._drawCrystalBead(ctx, rod.heavenX, ry, 10.5, rod.heaven, pulse, '#ffd166');
          for (let b = 0; b < 4; b += 1) {
            const isActive = b < rod.earth;
            this._drawCrystalBead(ctx, rod.earthX[b], ry, isActive ? 10 : 8.5, isActive, pulse, '#72e6ff');
          }
          const digit = (rod.heaven ? 5 : 0) + rod.earth;
          ctx.fillStyle = digit > 0 ? THEME.success : THEME.textMuted;
          ctx.font = '700 11px "Consolas", "Courier New", monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(digit), rodRight + 8, ry);
        }
      }

      this._drawFrostValveGear(ctx, cx, cy, 24 + abacus.pulseBoost * 4, -game.elapsedTime * 0.9, THEME);

      if (typeof game.getMenuAbacusValue === 'function') {
        const valStr = String(game.getMenuAbacusValue()).padStart(5, '0');
        ctx.fillStyle = 'rgba(6, 18, 34, 0.86)';
        ctx.strokeStyle = 'rgba(120, 232, 255, 0.45)';
        ctx.lineWidth = 1.2;
        this._roundRect(ctx, cx - 125, top + frameH + 8, 250, 24, 6);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = THEME.accentBright;
        ctx.font = '700 12px "Consolas", "Courier New", monospace';
        ctx.fillText(`SOROBAN VALUE: ${valStr} (CLICK BEADS)`, cx, top + frameH + 20);
      }

      ctx.restore();
    }

    _drawFrostValveGear(ctx, x, y, radius, angle, theme) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      ctx.fillStyle = 'rgba(12, 38, 66, 0.92)';
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      for (let i = 0; i < 6; i += 1) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (radius * 0.35), Math.sin(a) * (radius * 0.35));
        ctx.lineTo(Math.cos(a) * (radius * 1.15), Math.sin(a) * (radius * 1.15));
        ctx.stroke();
      }

      ctx.fillStyle = theme.accentBright;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawCrystalBead(ctx, x, y, r, highlighted, pulse, baseColor = '#72e6ff') {
      ctx.save();
      ctx.translate(x, y);

      if (highlighted) {
        ctx.shadowColor = baseColor;
        ctx.shadowBlur = 10;
      }
      ctx.fillStyle = baseColor;
      ctx.globalAlpha = highlighted ? (0.85 + pulse * 0.15) : 0.42;
      ctx.strokeStyle = highlighted ? '#ffffff' : '#bfefff';
      ctx.lineWidth = 1.4;

      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.85, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.85, 0);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.stroke();
      ctx.restore();
    }

    _roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }

    _renderSnowfall(ctx, snowflakes) {
      ctx.save();
      for (const s of snowflakes) {
        ctx.fillStyle = `rgba(232, 248, 255, ${s.alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _renderCryoMotes(ctx, motes) {
      ctx.save();
      for (const m of motes) {
        ctx.fillStyle = `rgba(114, 234, 255, ${m.alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _renderPlayingHUD(ctx, game) {
      const { VIRTUAL_WIDTH, THEME } = this.config;
      const level = game.levelManager.currentLevel;
      const progress = level && level.abacus
        ? level.abacus.getCompletionProgress()
        : { matched: 0, total: 0, ratio: 0 };
      const isPractice = Boolean(level && level.isPractice);
      const timerRatio = isPractice
        ? 1
        : game.timerManager.duration > 0
          ? Math.max(0, Math.min(1, game.timerManager.remaining / game.timerManager.duration))
          : 0;

      ctx.save();
      ctx.fillStyle = THEME.panelBg;
      ctx.strokeStyle = THEME.panelBorder;
      ctx.lineWidth = 1.2;
      ctx.fillRect(24, 14, VIRTUAL_WIDTH - 48, 54);
      ctx.strokeRect(24, 14, VIRTUAL_WIDTH - 48, 54);

      ctx.font = '600 14px "Consolas", "Courier New", monospace';
      ctx.textBaseline = 'middle';

      ctx.textAlign = 'left';
      ctx.fillStyle = THEME.accent;
      const sectorLabel = isPractice
        ? `PRACTICE LAB: ${level.name.toUpperCase()}`
        : `SECTOR 0${level ? level.id : 1}: ${level ? level.name.toUpperCase() : 'N/A'}`;
      ctx.fillText(sectorLabel, 42, 34);

      ctx.fillStyle = THEME.textPrimary;
      const multLabel = game.scoreManager.multiplier > 1 ? ` (${game.scoreManager.multiplier}x)` : '';
      ctx.fillText(
        `SCORE: ${String(game.scoreManager.score).padStart(5, '0')}${multLabel}`,
        390,
        34
      );

      ctx.fillStyle = progress.matched === progress.total && progress.total > 0
        ? THEME.success
        : THEME.accentBright;
      ctx.fillText(
        `BALANCED: ${progress.matched}/${progress.total}`,
        575,
        34
      );

      ctx.textAlign = 'center';
      ctx.fillStyle = !isPractice && game.timerManager.remaining <= 15 && game.timerManager.running
        ? THEME.danger
        : THEME.accentBright;
      const timerLabel = isPractice ? 'ELAPSED' : 'LEDGER';
      ctx.fillText(`${timerLabel}: ${game.timerManager.getFormatted()}`, 825, 34);

      ctx.textAlign = 'right';
      ctx.fillStyle = THEME.textMuted;
      ctx.fillText(
        `${level ? level.difficulty : ''} • ${game.stateManager.current}`,
        VIRTUAL_WIDTH - 42,
        34
      );

      const barX = 42;
      const barY = 54;
      const barW = VIRTUAL_WIDTH - 84;
      const barH = 6;
      ctx.fillStyle = 'rgba(12, 32, 54, 0.85)';
      ctx.fillRect(barX, barY, barW, barH);
      ctx.fillStyle = timerRatio <= 0.2
        ? THEME.danger
        : timerRatio <= 0.45
          ? THEME.warning
          : THEME.accent;
      ctx.fillRect(barX, barY, barW * timerRatio, barH);

      ctx.restore();
    }

    _renderPlayingStage(ctx, level, game = null) {
      if (!level || !level.abacus) {
        return;
      }
      const { THEME } = this.config;
      const abacus = level.abacus;
      const b = abacus.bounds;

      ctx.save();

      ctx.fillStyle = 'rgba(5, 16, 30, 0.72)';
      ctx.strokeStyle = THEME.accent;
      ctx.lineWidth = 2;
      this._roundRect(ctx, b.x, b.y, b.width, b.height, 14);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(186, 245, 255, 0.2)';
      ctx.lineWidth = 1;
      this._roundRect(ctx, b.x + 8, b.y + 8, b.width - 16, b.height - 16, 10);
      ctx.stroke();

      for (const col of abacus.columns) {
        const zone = col.getCaptureZone();
        const flashGlow = col.balanceFlash > 0 ? col.balanceFlash * 0.28 : 0;
        ctx.fillStyle = col.isMatched
          ? `rgba(121, 242, 190, ${(0.14 + flashGlow).toFixed(2)})`
          : col.isOvershot
            ? 'rgba(255, 142, 158, 0.12)'
            : 'rgba(12, 36, 62, 0.42)';
        ctx.strokeStyle = col.isMatched
          ? THEME.success
          : col.isOvershot
            ? THEME.danger
            : 'rgba(114, 230, 255, 0.25)';
        ctx.lineWidth = col.isMatched ? 2 + col.balanceFlash * 2 : 1.2;
        this._roundRect(ctx, zone.x, zone.y, zone.width, zone.height, 8);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = col.isMatched ? THEME.success : 'rgba(148, 232, 255, 0.65)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(col.x, col.trackTop + 10);
        ctx.lineTo(col.x, col.trackBottom - 10);
        ctx.stroke();

        ctx.fillStyle = 'rgba(8, 24, 44, 0.92)';
        ctx.strokeStyle = col.isMatched ? THEME.success : THEME.accent;
        ctx.lineWidth = 1.4;
        this._roundRect(ctx, col.x - 42, col.trackTop - 44, 84, 34, 6);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = THEME.textMuted;
        ctx.font = '700 10px "Consolas", "Courier New", monospace';
        ctx.fillText('TARGET', col.x, col.trackTop - 34);

        ctx.fillStyle = THEME.accentBright;
        ctx.font = '700 15px "Consolas", "Courier New", monospace';
        ctx.fillText(String(col.targetSum), col.x, col.trackTop - 19);

        const balanceState = col.getBalanceState();
        const delta = col.getDelta();
        const reachable = typeof col.isTargetReachable === 'function'
          ? col.isTargetReachable(abacus.beadPalette)
          : true;
        ctx.fillStyle = balanceState === 'balanced'
          ? THEME.success
          : balanceState === 'over'
            ? THEME.danger
            : !reachable
              ? THEME.warning
              : THEME.textPrimary;
        ctx.font = '700 14px "Consolas", "Courier New", monospace';
        const statusText = balanceState === 'balanced'
          ? `SUM: ${col.currentSum} ✓`
          : balanceState === 'over'
            ? `SUM: ${col.currentSum} (+${delta})`
            : !reachable
              ? `SUM: ${col.currentSum} (EJECT)`
              : `SUM: ${col.currentSum} (${delta})`;
        ctx.fillText(statusText, col.x, col.trackBottom + 16);

        if (typeof col.getExpression === 'function' && col.beads.length > 0) {
          ctx.fillStyle = THEME.textMuted;
          ctx.font = '600 10px "Consolas", "Courier New", monospace';
          ctx.fillText(col.getExpression(), col.x, col.trackBottom + 30);
        }

        for (const bead of col.beads) {
          this._renderAbacusBead(ctx, bead);
        }
      }

      const shield = abacus.directShotShield;
      if (shield) {
        ctx.save();
        ctx.fillStyle = shield.flash > 0
          ? `rgba(255, 209, 102, ${(0.35 + shield.flash * 0.55).toFixed(2)})`
          : 'rgba(18, 52, 82, 0.72)';
        ctx.strokeStyle = shield.flash > 0 ? THEME.warning : 'rgba(114, 230, 255, 0.55)';
        ctx.lineWidth = shield.flash > 0 ? 2.2 : 1.4;
        this._roundRect(ctx, shield.x, shield.y, shield.width, shield.height, 6);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (abacus.reboundNoticeTimer > 0) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = THEME.warning;
        ctx.font = '700 13px "Consolas", "Courier New", monospace';
        const noticeMsg = abacus.minRebounds > 1
          ? `INDIRECT REBOUND REQUIRED (${abacus.minRebounds}x BOUNCES) — BANK OFF ANGLED BUMPERS`
          : 'DIRECT SHOT BLOCKED — BANK OFF ANGLED BUMPERS TO ENTER COLUMNS';
        ctx.fillText(noticeMsg, b.x + b.width / 2, shield.y + 24);
        ctx.restore();
      }

      for (const hazard of abacus.hazards) {
        this._renderFrostFractureHazard(ctx, hazard);
      }

      if (abacus.hazardNoticeTimer > 0) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = THEME.danger;
        ctx.font = '700 13px "Consolas", "Courier New", monospace';
        ctx.fillText(
          'FROST FRACTURE HIT — BEAD SHATTERED (-5s LEDGER, -30 SCORE)',
          b.x + b.width / 2,
          b.y + b.height - 40
        );
        ctx.restore();
      }

      for (const bumper of abacus.bumpers) {
        ctx.save();
        if (level.tutorial && !level.tutorial.completed && level.tutorial.step === 0) {
          const pulse = 0.5 + 0.5 * Math.sin(level.elapsed * 5);
          ctx.strokeStyle = `rgba(121, 242, 190, ${(0.35 + pulse * 0.45).toFixed(2)})`;
          ctx.lineWidth = 14;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(bumper.x1, bumper.y1);
          ctx.lineTo(bumper.x2, bumper.y2);
          ctx.stroke();
        }
        ctx.strokeStyle = bumper.hitFlash > 0 ? '#ffffff' : THEME.accentBright;
        ctx.lineWidth = bumper.hitFlash > 0 ? 8 : 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bumper.x1, bumper.y1);
        ctx.lineTo(bumper.x2, bumper.y2);
        ctx.stroke();
        ctx.restore();
      }

      if (abacus.reboundNoticeTimer <= 0 && level.tutorial && !level.tutorial.completed) {
        const msg = level.tutorial.steps[level.tutorial.step] || '';
        ctx.save();
        ctx.fillStyle = 'rgba(7, 26, 46, 0.92)';
        ctx.strokeStyle = THEME.success;
        ctx.lineWidth = 1.4;
        this._roundRect(ctx, b.x + 24, 418, b.width - 48, 28, 6);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#d6fff0';
        ctx.font = '600 12px "Consolas", "Courier New", monospace';
        ctx.fillText(msg, b.x + b.width / 2, 432);
        ctx.restore();
      }

      for (const spark of abacus.impactSparks) {
        const alpha = Math.max(0, spark.life / spark.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = spark.color;
        ctx.beginPath();
        ctx.arc(spark.x, spark.y, spark.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (abacus.floatingTexts) {
        for (const ft of abacus.floatingTexts) {
          const alpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = '800 13px "Consolas", "Courier New", monospace';
          ctx.fillStyle = 'rgba(4, 12, 24, 0.85)';
          ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
          ctx.fillStyle = ft.color;
          ctx.fillText(ft.text, ft.x, ft.y);
          ctx.restore();
        }
      }

      ctx.strokeStyle = 'rgba(114, 230, 255, 0.32)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x + 30, abacus.launcherY);
      ctx.lineTo(b.x + b.width - 30, abacus.launcherY);
      ctx.stroke();

      const aimPreview = typeof abacus.computeAimPreview === 'function'
        ? abacus.computeAimPreview(360, 90)
        : null;
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = aimPreview && aimPreview.hitKind === 'shield'
        ? 'rgba(255, 209, 102, 0.72)'
        : 'rgba(180, 246, 255, 0.6)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      if (aimPreview) {
        ctx.moveTo(aimPreview.primary.x1, aimPreview.primary.y1);
        ctx.lineTo(aimPreview.primary.x2, aimPreview.primary.y2);
      } else {
        ctx.moveTo(abacus.launcherX, abacus.launcherY - 12);
        ctx.lineTo(
          abacus.launcherX + Math.cos(abacus.aimAngle) * 140,
          abacus.launcherY - 12 + Math.sin(abacus.aimAngle) * 140
        );
      }
      ctx.stroke();

      if (aimPreview && aimPreview.rebound) {
        ctx.strokeStyle = aimPreview.hitKind === 'bumper'
          ? 'rgba(121, 242, 190, 0.78)'
          : aimPreview.hitKind === 'shield'
            ? 'rgba(255, 209, 102, 0.65)'
            : 'rgba(114, 230, 255, 0.55)';
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(aimPreview.rebound.x1, aimPreview.rebound.y1);
        ctx.lineTo(aimPreview.rebound.x2, aimPreview.rebound.y2);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.fillStyle = aimPreview.hitKind === 'bumper' ? '#79f2be' : '#ffd166';
        ctx.beginPath();
        ctx.arc(aimPreview.rebound.x1, aimPreview.rebound.y1, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.fillStyle = '#123e66';
      ctx.strokeStyle = THEME.accentBright;
      ctx.lineWidth = 1.8;
      this._roundRect(ctx, abacus.launcherX - 30, abacus.launcherY - 12, 60, 22, 6);
      ctx.fill();
      ctx.stroke();

      const queuedValue = abacus.getActiveBeadValue();
      const queuedColor = (GAME_CONFIG.BEAD_COLORS && GAME_CONFIG.BEAD_COLORS[queuedValue]) || THEME.accent;
      this._renderBeadShape(
        ctx,
        abacus.launcherX,
        abacus.launcherY - 18,
        16,
        queuedValue,
        queuedColor,
        'queued',
        0
      );

      for (const bead of abacus.launchedBeads) {
        this._renderAbacusBead(ctx, bead);
      }

      // Active arithmetic hint banner (when H toggled or in Practice Mode)
      const hintEnabled = (game && game.showHint) || level.isPractice;
      if (abacus.reboundNoticeTimer <= 0 && hintEnabled && typeof abacus.getArithmeticHint === 'function' && (!level.tutorial || level.tutorial.completed)) {
        const hint = abacus.getArithmeticHint();
        ctx.save();
        ctx.fillStyle = 'rgba(7, 26, 46, 0.9)';
        ctx.strokeStyle = hint.type === 'eject' ? THEME.warning : THEME.accent;
        ctx.lineWidth = 1.2;
        this._roundRect(ctx, b.x + 120, 418, b.width - 240, 26, 6);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = hint.type === 'eject' ? THEME.warning : THEME.accentBright;
        ctx.font = '700 11px "Consolas", "Courier New", monospace';
        ctx.fillText(`HINT: ${hint.message}`, b.x + b.width / 2, 431);
        ctx.restore();
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = THEME.textMuted;
      ctx.font = '600 12px "Consolas", "Courier New", monospace';
      ctx.fillText(
        `BEAD: +${abacus.getActiveBeadValue()} [Q/E, 1-4]  •  REBOUNDS: ${abacus.minRebounds}x  •  TOTAL: ${abacus.getTotalCurrentSum()}/${abacus.getTotalTargetSum()}  •  [Z] UNDO  •  [H] HINT`,
        b.x + 18,
        b.y + b.height - 16
      );

      ctx.restore();
    }

    _renderFrostFractureHazard(ctx, hazard) {
      const { x, y, width, height } = hazard;
      ctx.save();

      if (hazard.hazardState === HAZARD_STATES.INACTIVE) {
        ctx.fillStyle = 'rgba(18, 38, 60, 0.35)';
        ctx.strokeStyle = 'rgba(130, 180, 215, 0.28)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1;
        this._roundRect(ctx, x, y, width, height, 6);
        ctx.fill();
        ctx.stroke();
      } else if (hazard.hazardState === HAZARD_STATES.WARNING) {
        const alpha = 0.25 + hazard.pulse * 0.35;
        ctx.fillStyle = `rgba(255, 209, 102, ${alpha.toFixed(2)})`;
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        this._roundRect(ctx, x, y, width, height, 6);
        ctx.fill();
        ctx.stroke();

        const prog = hazard.getWarningProgress();
        ctx.fillStyle = 'rgba(255, 107, 122, 0.55)';
        ctx.fillRect(x + 4, y + height - 6, (width - 8) * prog, 3);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fff3cc';
        ctx.font = '700 10px "Consolas", "Courier New", monospace';
        ctx.fillText('! CRACK WARNING !', x + width / 2, y + height / 2 - 2);
      } else {
        const glow = 0.32 + hazard.pulse * 0.25 + hazard.hitFlash * 0.35;
        ctx.fillStyle = `rgba(255, 82, 108, ${Math.min(0.9, glow).toFixed(2)})`;
        ctx.strokeStyle = hazard.hitFlash > 0 ? '#ffffff' : '#ff8e9e';
        ctx.lineWidth = 2.2;
        this._roundRect(ctx, x, y, width, height, 6);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#ffe5ea';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x + 8, y + height * 0.55);
        ctx.lineTo(x + width * 0.28, y + height * 0.25);
        ctx.lineTo(x + width * 0.5, y + height * 0.72);
        ctx.lineTo(x + width * 0.74, y + height * 0.3);
        ctx.lineTo(x + width - 8, y + height * 0.52);
        ctx.stroke();
      }

      ctx.restore();
    }

    _renderAbacusBead(ctx, bead) {
      if (bead.trail && bead.trail.length > 0) {
        ctx.save();
        for (let i = 0; i < bead.trail.length; i += 1) {
          const t = bead.trail[i];
          const ratio = (i + 1) / bead.trail.length;
          ctx.globalAlpha = Math.max(0, Math.min(1, t.alpha * 0.4));
          ctx.fillStyle = bead.color;
          ctx.beginPath();
          ctx.arc(t.x, t.y, bead.radius * 0.55 * ratio, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      const c = bead.getCenter();
      this._renderBeadShape(
        ctx,
        c.x,
        c.y,
        bead.radius,
        bead.value,
        bead.color,
        bead.state,
        bead.bounces
      );
    }

    _renderBeadShape(ctx, cx, cy, r, value, color, state, bounces) {
      ctx.save();
      ctx.translate(cx, cy);

      ctx.shadowColor = color;
      ctx.shadowBlur = state === 'launched' ? 14 : 8;
      ctx.fillStyle = color;
      ctx.strokeStyle = '#eefaff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.9, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.9, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#041220';
      ctx.font = '800 12px "Consolas", "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`+${value}`, 0, 1);

      if (state === 'launched' && bounces > 0) {
        ctx.fillStyle = '#79f2be';
        ctx.font = '700 10px "Consolas", "Courier New", monospace';
        ctx.fillText(`${bounces}x`, 0, -r - 9);
      }
      ctx.restore();
    }

    _renderEntities(ctx, level) {
      if (!level || level.entities.length === 0) {
        return;
      }
      ctx.save();
      for (const entity of level.entities) {
        if (!entity.visible) {
          continue;
        }
        ctx.fillStyle = entity.color;
        if (entity.radius !== null) {
          const circle = entity.getCircle();
          ctx.beginPath();
          ctx.arc(circle.x, circle.y, circle.radius, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(entity.x, entity.y, entity.width, entity.height);
        }
      }
      ctx.restore();
    }

    _renderPauseOverlay(ctx) {
      const { VIRTUAL_WIDTH, VIRTUAL_HEIGHT, THEME } = this.config;
      ctx.save();
      ctx.fillStyle = 'rgba(3, 8, 16, 0.72)';
      ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);

      ctx.textAlign = 'center';
      ctx.fillStyle = THEME.warning;
      ctx.font = '700 40px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('SIMULATION PAUSED', VIRTUAL_WIDTH / 2, VIRTUAL_HEIGHT / 2 - 14);

      ctx.fillStyle = THEME.textPrimary;
      ctx.font = '500 15px "Consolas", "Courier New", monospace';
      ctx.fillText('PRESS [P] OR [ESC] TO RESUME', VIRTUAL_WIDTH / 2, VIRTUAL_HEIGHT / 2 + 24);
      ctx.restore();
    }

    _renderExitedOverlay(ctx) {
      const { VIRTUAL_WIDTH, VIRTUAL_HEIGHT, THEME } = this.config;
      ctx.save();
      ctx.fillStyle = 'rgba(3, 9, 18, 0.8)';
      ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);

      ctx.textAlign = 'center';
      ctx.fillStyle = THEME.accentBright;
      ctx.font = '700 34px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('FROZEN DIMENSION SEALED', VIRTUAL_WIDTH / 2, VIRTUAL_HEIGHT / 2 - 16);

      ctx.fillStyle = THEME.textMuted;
      ctx.font = '400 16px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('Press [ENTER] or [SPACE] to re-enter the Main Menu.', VIRTUAL_WIDTH / 2, VIRTUAL_HEIGHT / 2 + 22);
      ctx.restore();
    }
  }

  const exported = Object.freeze({
    GameRenderer
  });

  root.CryoModules = root.CryoModules || {};
  root.CryoModules.Renderer = exported;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
