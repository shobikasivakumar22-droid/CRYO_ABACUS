((root) => {
  'use strict';

  const configMod =
    (root.CryoModules && root.CryoModules.Config) ||
    (typeof require === 'function' ? require('./config.js') : null);
  const physicsMod =
    (root.CryoModules && root.CryoModules.Physics) ||
    (typeof require === 'function' ? require('./physics.js') : null);
  const { GAME_CONFIG, HAZARD_STATES } = configMod;
  const { Collision, Physics, GameObject } = physicsMod;

  /**
   * Crystal bead entity with numerical value, acceleration, gravity, and track physics.
   */
  class AbacusBead extends GameObject {
    constructor(options = {}) {
      const value = options.value ?? 1;
      super({
        ...options,
        tag: 'bead',
        width: 32,
        height: 32,
        radius: 16,
        color: options.color || GAME_CONFIG.BEAD_COLORS[value] || '#72e6ff'
      });
      this.value = value;
      this.state = options.state || 'seated'; // 'seated' | 'launched'
      this.columnIndex = options.columnIndex ?? -1;
      this.targetX = this.x;
      this.targetY = this.y;
      this.ax = options.ax ?? 0;
      this.ay = options.ay ?? 0;
      this.gravity = options.gravity ?? 150;
      this.damping = options.damping ?? 0.08;
      this.bounces = 0;
      this.bumperRebounds = 0;
      this.maxBounces = options.maxBounces ?? 8;
      this.trail = [];
      this.stuckTimer = 0;
      this.lastBumperIndex = -1;
      this.bumperCooldown = 0;
    }

    setSeatTarget(x, y) {
      this.targetX = x;
      this.targetY = y;
    }

    update(dt, _context) {
      if (!this.active) {
        return;
      }
      if (this.bumperCooldown > 0) {
        this.bumperCooldown = Math.max(0, this.bumperCooldown - dt);
      }
      if (this.state === 'launched') {
        const c = this.getCenter();
        this.trail.push({ x: c.x, y: c.y, alpha: 0.7 });
        if (this.trail.length > 10) {
          this.trail.shift();
        }
        for (const t of this.trail) {
          t.alpha = Math.max(0, t.alpha - dt * 3.5);
        }

        Physics.integrateMotion(this, dt, {
          gravity: this.gravity,
          damping: this.damping,
          maxSpeed: 900
        });

        const speed = Math.hypot(this.vx, this.vy);
        if (speed < 75) {
          this.stuckTimer += dt;
          if (this.stuckTimer > 0.35) {
            this.vy -= 260;
            this.vx += (this.vx >= 0 ? 1 : -1) * 180;
            this.stuckTimer = 0;
          }
        } else {
          this.stuckTimer = 0;
        }
      } else if (this.state === 'seated') {
        this.x = Physics.smoothMove(this.x, this.targetX, 16, dt);
        this.y = Physics.smoothMove(this.y, this.targetY, 16, dt);
      }
    }
  }

  /**
   * Single vertical abacus column holding seated crystal beads and target sum.
   */
  class AbacusColumn {
    constructor(index, config) {
      this.index = index;
      this.x = config.x;
      this.trackTop = config.trackTop;
      this.trackBottom = config.trackBottom;
      this.trackWidth = config.trackWidth ?? 76;
      this.targetSum = config.targetSum;
      this.beads = [];
      this.maxBeads = config.maxBeads ?? 6;
      this.balanceFlash = 0;
      this.wasOvershot = false;
    }

    update(dt) {
      if (this.balanceFlash > 0) {
        this.balanceFlash = Math.max(0, this.balanceFlash - dt * 2.2);
      }
    }

    get currentSum() {
      return this.beads.reduce((sum, bead) => sum + bead.value, 0);
    }

    getRemainingNeeded() {
      return this.targetSum - this.currentSum;
    }

    getRemainingSlots() {
      return Math.max(0, this.maxBeads - this.beads.length);
    }

    getExpression() {
      if (this.beads.length === 0) {
        return '0';
      }
      return this.beads.map((b) => String(b.value)).join('+');
    }

    findAdditionPath(palette = [1, 2, 3, 5]) {
      const needed = this.getRemainingNeeded();
      if (needed === 0) {
        return [];
      }
      if (needed < 0) {
        return null;
      }
      const slots = this.getRemainingSlots();
      if (slots === 0) {
        return null;
      }
      const sorted = [...palette].filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => b - a);
      const queue = [{ sum: 0, path: [] }];
      const bestDepth = new Map([[0, 0]]);

      while (queue.length > 0) {
        const { sum, path } = queue.shift();
        if (path.length >= slots) {
          continue;
        }
        for (const val of sorted) {
          const next = sum + val;
          if (next > needed) {
            continue;
          }
          const nextPath = [...path, val];
          if (next === needed) {
            return nextPath;
          }
          const prevDepth = bestDepth.get(next);
          if (prevDepth === undefined || nextPath.length < prevDepth) {
            bestDepth.set(next, nextPath.length);
            queue.push({ sum: next, path: nextPath });
          }
        }
      }
      return null;
    }

    isTargetReachable(palette = [1, 2, 3, 5]) {
      if (this.isMatched) {
        return true;
      }
      if (this.isOvershot) {
        return false;
      }
      return this.findAdditionPath(palette) !== null;
    }

    getDelta() {
      return this.currentSum - this.targetSum;
    }

    getBalanceState() {
      const delta = this.getDelta();
      if (delta === 0) return 'balanced';
      return delta > 0 ? 'over' : 'under';
    }

    get isMatched() {
      return this.currentSum === this.targetSum;
    }

    get isOvershot() {
      return this.currentSum > this.targetSum;
    }

    getCaptureZone() {
      return {
        x: this.x - this.trackWidth / 2,
        y: this.trackTop,
        width: this.trackWidth,
        height: this.trackBottom - this.trackTop
      };
    }

    canAcceptBead() {
      return this.beads.length < this.maxBeads;
    }

    addBead(bead) {
      if (!this.canAcceptBead()) {
        return false;
      }
      bead.state = 'seated';
      bead.vx = 0;
      bead.vy = 0;
      bead.columnIndex = this.index;
      this.beads.push(bead);
      this._layoutBeads();
      return true;
    }

    removeTopBead() {
      if (this.beads.length === 0) {
        return null;
      }
      const removed = this.beads.pop();
      this._layoutBeads();
      return removed;
    }

    removeBeadAtPoint(px, py) {
      for (let i = this.beads.length - 1; i >= 0; i -= 1) {
        const bead = this.beads[i];
        if (Collision.pointInCircle(px, py, bead.getCircle())) {
          this.beads.splice(i, 1);
          this._layoutBeads();
          return bead;
        }
      }
      return null;
    }

    _layoutBeads() {
      const spacing = 34;
      const startY = this.trackTop + 24;
      for (let i = 0; i < this.beads.length; i += 1) {
        const bead = this.beads[i];
        bead.setSeatTarget(
          this.x - bead.width / 2,
          startY + i * spacing - bead.height / 2
        );
      }
    }
  }

  /**
   * Angled crystal bumper that reflects launched beads off its surface normal.
   */
  class AbacusBumper {
    constructor(x1, y1, x2, y2) {
      this.x1 = x1;
      this.y1 = y1;
      this.x2 = x2;
      this.y2 = y2;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      this.nx = -dy / len;
      this.ny = dx / len;
      this.hitFlash = 0;
    }

    update(dt) {
      if (this.hitFlash > 0) {
        this.hitFlash = Math.max(0, this.hitFlash - dt * 3);
      }
    }

    collideWithBead(bead) {
      const contact = Physics.resolveSegmentCollision(
        bead,
        this.x1,
        this.y1,
        this.x2,
        this.y2,
        0.98,
        280
      );
      if (contact) {
        bead.bounces += 1;
        bead.bumperRebounds += 1;
        this.hitFlash = 1;
      }
      return contact;
    }
  }

  /**
   * Reusable brittle frost fracture hazard supporting fixed/moving zones
   * and timed inactive -> warning -> active state cycles.
   */
  class FrostFractureHazard extends GameObject {
    constructor(options = {}) {
      super({
        ...options,
        tag: 'hazard',
        width: options.width ?? 110,
        height: options.height ?? 26,
        color: '#ff8e9e'
      });

      this.originX = this.x;
      this.originY = this.y;
      this.motion = options.motion || 'fixed'; // 'fixed' | 'horizontal' | 'vertical'
      this.moveRange = options.moveRange ?? 0;
      this.moveSpeed = options.moveSpeed ?? 1.4;
      this.phaseOffset = options.phaseOffset ?? 0;

      this.inactiveDuration = options.inactiveDuration ?? 3.0;
      this.warningDuration = options.warningDuration ?? 1.4;
      this.activeDuration = options.activeDuration ?? 2.2;
      this.cycleTimer = options.initialDelay ?? 0;

      this.hazardState = HAZARD_STATES.INACTIVE;
      this.collidable = false;
      this.motionClock = 0;
      this.pulse = 0;
      this.hitFlash = 0;
    }

    isActive() {
      return this.hazardState === HAZARD_STATES.ACTIVE;
    }

    isWarning() {
      return this.hazardState === HAZARD_STATES.WARNING;
    }

    getWarningProgress() {
      if (!this.isWarning() || this.warningDuration <= 0) {
        return 0;
      }
      const inWarning = this.cycleTimer - this.inactiveDuration;
      return Math.max(0, Math.min(1, inWarning / this.warningDuration));
    }

    update(dt, context) {
      if (!this.active) {
        return;
      }

      const prevState = this.hazardState;
      this.motionClock += dt;
      if (this.hitFlash > 0) {
        this.hitFlash = Math.max(0, this.hitFlash - dt * 3);
      }

      if (this.motion === 'horizontal' && this.moveRange !== 0) {
        this.x = this.originX + Math.sin(this.motionClock * this.moveSpeed + this.phaseOffset) * this.moveRange;
      } else if (this.motion === 'vertical' && this.moveRange !== 0) {
        this.y = this.originY + Math.sin(this.motionClock * this.moveSpeed + this.phaseOffset) * this.moveRange;
      }

      const totalCycle = this.inactiveDuration + this.warningDuration + this.activeDuration;
      if (totalCycle <= 0) {
        this.hazardState = HAZARD_STATES.ACTIVE;
        this.collidable = true;
        return;
      }

      this.cycleTimer = (this.cycleTimer + dt) % totalCycle;
      if (this.cycleTimer < this.inactiveDuration) {
        this.hazardState = HAZARD_STATES.INACTIVE;
        this.collidable = false;
        this.pulse = 0;
      } else if (this.cycleTimer < this.inactiveDuration + this.warningDuration) {
        this.hazardState = HAZARD_STATES.WARNING;
        this.collidable = false;
        this.pulse = 0.5 + 0.5 * Math.sin(this.motionClock * 16);
        if (prevState !== HAZARD_STATES.WARNING && context && context.audio) {
          context.audio.playHazardWarning();
        }
      } else {
        this.hazardState = HAZARD_STATES.ACTIVE;
        this.collidable = true;
        this.pulse = 0.5 + 0.5 * Math.sin(this.motionClock * 8);
      }
    }
  }

  /**
   * Reusable frost-valve abacus puzzle mechanism supporting custom 5-level layouts.
   */
  class AbacusMechanism {
    constructor(config) {
      this.bounds = {
        x: 180,
        y: 86,
        width: 920,
        height: 530
      };
      this.trackTop = 136;
      this.trackBottom = 358;
      this.launcherY = 574;
      this.launcherX = 640;
      this.launcherVx = 0;
      this.launcherAccel = 2200;
      this.launcherMaxSpeed = 480;
      this.aimAngle = -Math.PI / 2;
      this.beadPalette = config.beadPalette || [1, 2, 5];
      this.selectedValueIndex = 0;
      this.launchSpeed = 640;
      this.minRebounds = config.minRebounds ?? 1;
      this.physicsAccumulator = 0;

      this.columns = this._buildColumns(config.targets || [4, 6, 3]);
      this.bumpers = (config.bumpers || []).map(
        (b) => new AbacusBumper(b.x1, b.y1, b.x2, b.y2)
      );
      this.hazards = (config.hazards || []).map(
        (h) => new FrostFractureHazard(h)
      );
      this.directShotShield = {
        x: 248,
        y: 404,
        width: 784,
        height: 10,
        flash: 0
      };
      this.impactSparks = [];
      this.floatingTexts = [];
      this.reboundNoticeTimer = 0;
      this.hazardNoticeTimer = 0;
      this.ejectCount = 0;
      this.hazardHitCount = 0;
      this.maxBumperReboundsCaptured = 0;
      this.recoveredOvershot = false;
      this.placementHistory = [];
      this.launchedBeads = [];
      this.locked = false;
      this.solved = false;

      if (Array.isArray(config.initialBeads)) {
        for (const preset of config.initialBeads) {
          const col = this.columns[preset.column];
          if (col) {
            const bead = new AbacusBead({
              value: preset.value,
              x: col.x - 16,
              y: this.trackTop
            });
            col.addBead(bead);
            if (col.isOvershot) {
              col.wasOvershot = true;
            }
          }
        }
      }
    }

    _buildColumns(targets) {
      const count = targets.length;
      const usableWidth = this.bounds.width - 180;
      const startX = this.bounds.x + 90;
      const spacing = count > 1 ? usableWidth / (count - 1) : 0;

      return targets.map((targetSum, idx) => {
        const colX = count === 1 ? this.bounds.x + this.bounds.width / 2 : startX + idx * spacing;
        return new AbacusColumn(idx, {
          x: colX,
          trackTop: this.trackTop,
          trackBottom: this.trackBottom,
          targetSum
        });
      });
    }

    getActiveBeadValue() {
      return this.beadPalette[this.selectedValueIndex] ?? 1;
    }

    cycleBeadValue(dir = 1) {
      const len = this.beadPalette.length;
      this.selectedValueIndex = (this.selectedValueIndex + dir + len) % len;
      return this.getActiveBeadValue();
    }

    selectBeadIndex(index) {
      if (index >= 0 && index < this.beadPalette.length) {
        this.selectedValueIndex = index;
        return this.getActiveBeadValue();
      }
      return null;
    }

    selectBeadValue(value) {
      const idx = this.beadPalette.indexOf(value);
      if (idx !== -1) {
        this.selectedValueIndex = idx;
        return value;
      }
      return null;
    }

    _spawnFloatingText(x, y, text, color = '#ccf7ff') {
      this.floatingTexts.push({
        x,
        y,
        vy: -36,
        text,
        color,
        life: 0.95,
        maxLife: 0.95
      });
    }

    _onBeadEjected(col, bead) {
      this.ejectCount += 1;
      const histIdx = this.placementHistory.findIndex((entry) => entry.bead === bead);
      if (histIdx !== -1) {
        this.placementHistory.splice(histIdx, 1);
      }
      const c = bead.getCenter();
      this._spawnFloatingText(c.x, c.y - 8, `EJECT -${bead.value}`, '#ffd166');
      if (col.wasOvershot && col.isMatched) {
        col.balanceFlash = 1;
        this.recoveredOvershot = true;
        this._spawnFloatingText(col.x, col.trackTop + 12, 'RECOVERED!', '#79f2be');
      }
      this.solved = this.isSolved();
    }

    undoLastBead() {
      if (this.locked) {
        return null;
      }
      while (this.placementHistory.length > 0) {
        const entry = this.placementHistory.pop();
        const col = entry.column;
        const idx = col.beads.indexOf(entry.bead);
        if (idx !== -1) {
          col.beads.splice(idx, 1);
          col._layoutBeads();
          this._onBeadEjected(col, entry.bead);
          return { action: 'removed', bead: entry.bead, column: col };
        }
      }
      // Fallback: remove top bead from any overshot column first, else last non-empty column
      const targetCol =
        this.columns.find((c) => c.isOvershot && c.beads.length > 0) ||
        [...this.columns].reverse().find((c) => c.beads.length > 0);
      if (!targetCol) {
        return null;
      }
      const removed = targetCol.removeTopBead();
      if (removed) {
        this._onBeadEjected(targetCol, removed);
        return { action: 'removed', bead: removed, column: targetCol };
      }
      return null;
    }

    getTotalCurrentSum() {
      return this.columns.reduce((sum, col) => sum + col.currentSum, 0);
    }

    getTotalTargetSum() {
      return this.columns.reduce((sum, col) => sum + col.targetSum, 0);
    }

    getCompletionProgress() {
      const total = this.columns.length;
      const matched = this.columns.filter((col) => col.isMatched).length;
      return {
        matched,
        total,
        ratio: total > 0 ? matched / total : 0,
        solved: !this.locked && total > 0 && matched === total
      };
    }

    getArithmeticHint() {
      const overshotCol = this.columns.find((col) => col.isOvershot);
      if (overshotCol && overshotCol.beads.length > 0) {
        const excess = overshotCol.getDelta();
        const exactBead = overshotCol.beads.find((b) => b.value === excess);
        const suggested = exactBead || overshotCol.beads[overshotCol.beads.length - 1];
        return {
          type: 'eject',
          columnIndex: overshotCol.index,
          beadValue: suggested.value,
          message: `COL ${overshotCol.index + 1} OVER BY +${excess}: EJECT +${suggested.value} BEAD`
        };
      }

      for (const col of this.columns) {
        if (col.isMatched) {
          continue;
        }
        const path = col.findAdditionPath(this.beadPalette);
        if (path && path.length > 0) {
          return {
            type: 'launch',
            columnIndex: col.index,
            beadValue: path[0],
            path,
            message: `COL ${col.index + 1} NEEDS +${col.getRemainingNeeded()}: BANK +${path[0]} (${path.join('+')})`
          };
        }
        if (col.beads.length > 0) {
          const topBead = col.beads[col.beads.length - 1];
          return {
            type: 'eject',
            columnIndex: col.index,
            beadValue: topBead.value,
            message: `COL ${col.index + 1} UNREACHABLE: EJECT +${topBead.value} TO RECALIBRATE`
          };
        }
      }

      return {
        type: 'solved',
        columnIndex: -1,
        beadValue: null,
        message: 'ALL COLUMNS BALANCED!'
      };
    }

    lock() {
      this.locked = true;
      this.launcherVx = 0;
      this.launchedBeads = [];
    }

    unlock() {
      this.locked = false;
    }

    isSolved() {
      return !this.locked && this.columns.length > 0 && this.columns.every((col) => col.isMatched);
    }

    setLauncherPosition(x) {
      const pad = 44;
      this.launcherX = Math.max(
        this.bounds.x + pad,
        Math.min(x, this.bounds.x + this.bounds.width - pad)
      );
    }

    updateLauncher(moveDir, aimDir, dt) {
      if (this.locked) {
        return;
      }
      if (moveDir !== 0) {
        this.launcherVx += moveDir * this.launcherAccel * dt;
        this.launcherVx = Math.max(
          -this.launcherMaxSpeed,
          Math.min(this.launcherMaxSpeed, this.launcherVx)
        );
      } else {
        this.launcherVx *= Math.max(0, 1 - 12 * dt);
        if (Math.abs(this.launcherVx) < 4) {
          this.launcherVx = 0;
        }
      }
      this.setLauncherPosition(this.launcherX + this.launcherVx * dt);

      if (aimDir !== 0) {
        this.aimAngle = Math.max(
          -Math.PI + 0.24,
          Math.min(-0.24, this.aimAngle + aimDir * 1.9 * dt)
        );
      }
    }

    aimAt(targetX, targetY) {
      if (this.locked) {
        return;
      }
      const dx = targetX - this.launcherX;
      const dy = Math.min(-24, targetY - this.launcherY);
      const angle = Math.atan2(dy, dx);
      this.aimAngle = Math.max(-Math.PI + 0.24, Math.min(-0.24, angle));
    }

    computeAimPreview(maxPrimaryLen = 380, reboundStubLen = 95) {
      const ox = this.launcherX;
      const oy = this.launcherY - 12;
      const dx = Math.cos(this.aimAngle);
      const dy = Math.sin(this.aimAngle);

      let bestT = maxPrimaryLen;
      let hitNx = 0;
      let hitNy = 0;
      let hitKind = 'none';

      const testSegment = (x1, y1, x2, y2, kind) => {
        const sx = x2 - x1;
        const sy = y2 - y1;
        const denom = dx * sy - dy * sx;
        if (Math.abs(denom) < 1e-6) {
          return;
        }
        const qpx = x1 - ox;
        const qpy = y1 - oy;
        const t = (qpx * sy - qpy * sx) / denom;
        const u = (qpx * dy - qpy * dx) / denom;
        if (t > 4 && t < bestT && u >= 0 && u <= 1) {
          const len = Math.hypot(sx, sy) || 1;
          let nx = -sy / len;
          let ny = sx / len;
          if (dx * nx + dy * ny > 0) {
            nx = -nx;
            ny = -ny;
          }
          bestT = t;
          hitNx = nx;
          hitNy = ny;
          hitKind = kind;
        }
      };

      const pad = 22;
      const left = this.bounds.x + pad;
      const right = this.bounds.x + this.bounds.width - pad;
      const top = this.bounds.y + pad;
      testSegment(left, top, right, top, 'wall');
      testSegment(left, top, left, this.bounds.y + this.bounds.height - pad, 'wall');
      testSegment(right, top, right, this.bounds.y + this.bounds.height - pad, 'wall');

      if (this.directShotShield) {
        const s = this.directShotShield;
        const r = 12;
        testSegment(s.x - r, s.y + s.height + r, s.x + s.width + r, s.y + s.height + r, 'shield');
        testSegment(s.x - r, s.y - r, s.x - r, s.y + s.height + r, 'shield');
        testSegment(s.x + s.width + r, s.y - r, s.x + s.width + r, s.y + s.height + r, 'shield');
      }

      for (const bumper of this.bumpers) {
        testSegment(bumper.x1, bumper.y1, bumper.x2, bumper.y2, 'bumper');
      }

      const hitX = ox + dx * bestT;
      const hitY = oy + dy * bestT;
      let rebound = null;
      if (hitKind !== 'none') {
        const dot = dx * hitNx + dy * hitNy;
        const rx = dx - 2 * dot * hitNx;
        const ry = dy - 2 * dot * hitNy;
        rebound = {
          x1: hitX,
          y1: hitY,
          x2: hitX + rx * reboundStubLen,
          y2: hitY + ry * reboundStubLen
        };
      }

      return {
        primary: { x1: ox, y1: oy, x2: hitX, y2: hitY },
        rebound,
        hitKind
      };
    }

    launchBead() {
      if (this.locked || this.launchedBeads.length >= 2) {
        return null;
      }
      const value = this.getActiveBeadValue();
      const bead = new AbacusBead({
        value,
        x: this.launcherX - 16,
        y: this.launcherY - 28,
        vx: Math.cos(this.aimAngle) * this.launchSpeed,
        vy: Math.sin(this.aimAngle) * this.launchSpeed,
        state: 'launched'
      });
      this.launchedBeads.push(bead);
      return bead;
    }

    handlePointerClick(px, py) {
      if (this.locked) {
        return null;
      }
      for (const col of this.columns) {
        const removed = col.removeBeadAtPoint(px, py);
        if (removed) {
          this._onBeadEjected(col, removed);
          return { action: 'removed', bead: removed, column: col };
        }
      }
      if (Collision.pointInRect(px, py, this.bounds)) {
        this.aimAt(px, py);
        const launched = this.launchBead();
        if (launched) {
          return { action: 'launched', bead: launched };
        }
      }
      return null;
    }

    update(dt, context) {
      for (const bumper of this.bumpers) {
        bumper.update(dt);
      }

      for (const hazard of this.hazards) {
        hazard.update(dt, context);
      }
      for (const col of this.columns) {
        col.update(dt);
      }

      if (this.directShotShield.flash > 0) {
        this.directShotShield.flash = Math.max(0, this.directShotShield.flash - dt * 3);
      }
      if (this.reboundNoticeTimer > 0) {
        this.reboundNoticeTimer = Math.max(0, this.reboundNoticeTimer - dt);
      }
      if (this.hazardNoticeTimer > 0) {
        this.hazardNoticeTimer = Math.max(0, this.hazardNoticeTimer - dt);
      }

      for (const spark of this.impactSparks) {
        spark.x += spark.vx * dt;
        spark.y += spark.vy * dt;
        spark.life -= dt;
      }
      this.impactSparks = this.impactSparks.filter((s) => s.life > 0);

      for (const ft of this.floatingTexts) {
        ft.y += ft.vy * dt;
        ft.life -= dt;
      }
      this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);

      this.physicsAccumulator = Physics.stepFixed(
        this.physicsAccumulator,
        dt,
        GAME_CONFIG.FIXED_PHYSICS_STEP,
        (fixedDt) => this._stepPhysics(fixedDt, context)
      );

      this.solved = this.isSolved();
    }

    _spawnImpactSparks(x, y, nx, ny, color = '#bdf4ff') {
      for (let i = 0; i < 8; i += 1) {
        const spread = (Math.random() - 0.5) * 1.4;
        const baseAngle = Math.atan2(ny, nx) + spread;
        const speed = 90 + Math.random() * 160;
        this.impactSparks.push({
          x,
          y,
          vx: Math.cos(baseAngle) * speed,
          vy: Math.sin(baseAngle) * speed,
          radius: 1.6 + Math.random() * 2,
          life: 0.28 + Math.random() * 0.18,
          maxLife: 0.46,
          color
        });
      }
    }

    _resolveDirectShotShield(bead, context) {
      const shield = this.directShotShield;
      const circle = bead.getCircle();
      if (!Collision.circleRectIntersect(circle, shield)) {
        return false;
      }

      const closestX = Math.max(shield.x, Math.min(circle.x, shield.x + shield.width));
      const closestY = Math.max(shield.y, Math.min(circle.y, shield.y + shield.height));
      const dx = circle.x - closestX;
      const dy = circle.y - closestY;
      const dist = Math.hypot(dx, dy) || 0.001;
      const nx = dx / dist;
      const ny = dy / dist;

      const dot = bead.vx * nx + bead.vy * ny;
      if (dot < 0) {
        bead.vx = (bead.vx - 2 * dot * nx) * 0.9;
        bead.vy = (bead.vy - 2 * dot * ny) * 0.9;
      }
      const push = circle.radius - dist + 2;
      bead.x += nx * push;
      bead.y += ny * push;

      if (bead.bounces === 0) {
        shield.flash = 1;
        this.reboundNoticeTimer = 1.4;
        this._spawnImpactSparks(closestX, closestY, nx, ny, '#ffd166');
        if (context && context.audio) {
          context.audio.playChime(280, 0.08, 0.03);
        }
      }
      bead.bounces += 1;
      return true;
    }

    _stepPhysics(dt, context) {
      for (const col of this.columns) {
        for (const bead of col.beads) {
          bead.update(dt, context);
        }
      }

      for (const bead of this.launchedBeads) {
        bead.update(dt, context);

        if (Physics.resolveCircleBounds(bead, this.bounds, 0.92, 8)) {
          bead.bounces += 1;
          const c = bead.getCenter();
          this._spawnImpactSparks(c.x, c.y, 0, 1, '#72e6ff');
          if (bead.y + bead.height >= this.bounds.y + this.bounds.height - 10 && bead.bounces > 1) {
            bead.destroy();
          }
        }

        this._resolveDirectShotShield(bead, context);

        for (let bIdx = 0; bIdx < this.bumpers.length; bIdx += 1) {
          if (bead.lastBumperIndex === bIdx && bead.bumperCooldown > 0) {
            continue;
          }
          const bumper = this.bumpers[bIdx];
          const contact = bumper.collideWithBead(bead);
          if (contact) {
            bead.lastBumperIndex = bIdx;
            bead.bumperCooldown = 0.03;
            this._spawnImpactSparks(contact.x, contact.y, contact.nx, contact.ny, '#ccf7ff');
            if (context && context.audio) {
              context.audio.playBumperHit(bead.bumperRebounds);
            }
          }
        }

        this._checkHazardCollisions(bead, context);

        if (!bead.active) {
          continue;
        }

        for (const col of this.columns) {
          for (const seated of col.beads) {
            if (!col.canAcceptBead()) {
              Physics.resolveCircleOverlap(bead, seated, 0.88, true);
            }
          }
        }

        this._checkColumnCapture(bead, context);

        if (bead.bounces > bead.maxBounces) {
          bead.destroy();
        }
      }

      for (let i = 0; i < this.launchedBeads.length; i += 1) {
        const a = this.launchedBeads[i];
        if (!a.active) continue;
        for (let j = i + 1; j < this.launchedBeads.length; j += 1) {
          const b = this.launchedBeads[j];
          if (!b.active) continue;
          Physics.resolveCircleOverlap(a, b, 0.92, false);
        }
      }

      this.launchedBeads = this.launchedBeads.filter((b) => b.active);
    }

    _checkHazardCollisions(bead, context) {
      if (!bead.active) {
        return false;
      }
      const circle = bead.getCircle();
      for (const hazard of this.hazards) {
        if (!hazard.isActive()) {
          continue;
        }
        if (Collision.circleRectIntersect(circle, hazard.getBounds())) {
          hazard.hitFlash = 1;
          this.hazardHitCount += 1;
          this.hazardNoticeTimer = 1.6;
          this._spawnImpactSparks(circle.x, circle.y, 0, 1, '#ff8e9e');
          this._spawnFloatingText(circle.x, circle.y - 12, '-5s / -30 PTS', '#ff8e9e');
          bead.destroy();

          if (context && context.score) {
            if (typeof context.score.resetCombo === 'function') {
              context.score.resetCombo();
            }
            if (typeof context.score.addPenalty === 'function') {
              context.score.addPenalty(30);
            } else {
              context.score.add(-30);
            }
          }
          if (context && context.timer) {
            context.timer.applyPenalty(5);
          }
          if (context && context.audio) {
            context.audio.playFractureHit();
          }
          return true;
        }
      }
      return false;
    }

    _checkColumnCapture(bead, context) {
      const center = bead.getCenter();
      for (const col of this.columns) {
        const zone = col.getCaptureZone();
        if (Collision.pointInRect(center.x, center.y, zone) && col.canAcceptBead()) {
          // Indirect rebound requirement: beads must meet level's minimum rebound count
          if (bead.bounces < this.minRebounds) {
            if (bead.bounces >= 1) {
              this.reboundNoticeTimer = 1.2;
            }
            return;
          }
          const wasMatched = col.isMatched;
          col.addBead(bead);
          this.placementHistory.push({ column: col, bead });
          bead.active = false;
          if (col.isOvershot) {
            col.wasOvershot = true;
          }
          if (bead.bumperRebounds > this.maxBumperReboundsCaptured) {
            this.maxBumperReboundsCaptured = bead.bumperRebounds;
          }
          if (col.isMatched && !wasMatched) {
            col.balanceFlash = 1;
            if (col.wasOvershot) {
              this.recoveredOvershot = true;
            }
            this._spawnImpactSparks(col.x, center.y, 0, -1, '#79f2be');
            this._spawnFloatingText(col.x, col.trackTop + 14, 'BALANCED!', '#79f2be');
          } else if (col.isOvershot) {
            this._spawnFloatingText(col.x, center.y - 12, `OVER +${col.getDelta()}`, '#ff8e9e');
          } else {
            const label = bead.bumperRebounds >= 2
              ? `+${bead.value} (${bead.bumperRebounds}x BANK)`
              : `+${bead.value}`;
            this._spawnFloatingText(col.x, center.y - 12, label, bead.color);
          }
          if (context && context.score) {
            if (col.isMatched && !wasMatched && typeof context.score.registerBalancedColumn === 'function') {
              context.score.registerBalancedColumn();
            } else if (col.isOvershot && typeof context.score.resetCombo === 'function') {
              context.score.resetCombo();
            }
            const reboundBonus = bead.bumperRebounds * 25;
            context.score.add((col.isMatched ? 100 : 25) + reboundBonus);
          }
          if (context && context.audio) {
            if (col.isMatched) {
              context.audio.playColumnBalanced();
            } else {
              context.audio.playChime(700, 0.08, 0.04);
            }
          }
          break;
        }
      }
    }
  }

  const exported = Object.freeze({
    AbacusBead,
    AbacusColumn,
    AbacusBumper,
    FrostFractureHazard,
    AbacusMechanism
  });

  root.CryoModules = root.CryoModules || {};
  root.CryoModules.Abacus = exported;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
