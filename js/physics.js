((root) => {
  'use strict';

  const configMod =
    (root.CryoModules && root.CryoModules.Config) ||
    (typeof require === 'function' ? require('./config.js') : null);
  const { GAME_CONFIG } = configMod;

  /**
   * Reusable collision detection utilities (AABB, Circle, Point, Bounds).
   */
  const Collision = Object.freeze({
    pointInRect(px, py, rect) {
      return (
        px >= rect.x &&
        px <= rect.x + rect.width &&
        py >= rect.y &&
        py <= rect.y + rect.height
      );
    },

    pointInCircle(px, py, circle) {
      const dx = px - circle.x;
      const dy = py - circle.y;
      return dx * dx + dy * dy <= circle.radius * circle.radius;
    },

    rectsIntersect(a, b) {
      return (
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y
      );
    },

    circlesIntersect(a, b) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minDist = a.radius + b.radius;
      return dx * dx + dy * dy <= minDist * minDist;
    },

    circleRectIntersect(circle, rect) {
      const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.width));
      const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.height));
      const dx = circle.x - closestX;
      const dy = circle.y - closestY;
      return dx * dx + dy * dy <= circle.radius * circle.radius;
    },

    getRectOverlap(a, b) {
      if (!Collision.rectsIntersect(a, b)) {
        return null;
      }
      const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
      const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      return { x: overlapX, y: overlapY };
    },

    clampRectToBounds(rect, bounds) {
      const clampedX = Math.max(
        bounds.x,
        Math.min(rect.x, bounds.x + bounds.width - rect.width)
      );
      const clampedY = Math.max(
        bounds.y,
        Math.min(rect.y, bounds.y + bounds.height - rect.height)
      );
      return { x: clampedX, y: clampedY };
    },

    findCollisions(entities, filterFn = null) {
      const pairs = [];
      for (let i = 0; i < entities.length; i += 1) {
        const a = entities[i];
        if (!a.active || !a.collidable) {
          continue;
        }
        for (let j = i + 1; j < entities.length; j += 1) {
          const b = entities[j];
          if (!b.active || !b.collidable) {
            continue;
          }
          if (filterFn && !filterFn(a, b)) {
            continue;
          }
          if (a.intersects(b)) {
            pairs.push([a, b]);
          }
        }
      }
      return pairs;
    }
  });

  /**
   * Reusable frame-rate-independent 2D physics helpers.
   */
  const Physics = Object.freeze({
    integrateMotion(body, dt, options = {}) {
      const gravity = options.gravity ?? 0;
      const damping = options.damping ?? 0;
      const maxSpeed = options.maxSpeed ?? 1200;

      const ax = body.ax ?? 0;
      const ay = (body.ay ?? 0) + gravity;

      body.vx += ax * dt;
      body.vy += ay * dt;

      if (damping > 0) {
        const factor = Math.max(0, 1 - damping * dt);
        body.vx *= factor;
        body.vy *= factor;
      }

      const speed = Math.hypot(body.vx, body.vy);
      if (speed > maxSpeed && speed > 0) {
        const scale = maxSpeed / speed;
        body.vx *= scale;
        body.vy *= scale;
      }

      body.x += body.vx * dt;
      body.y += body.vy * dt;
    },

    stepFixed(accumulator, dt, fixedStep, stepFn) {
      let remaining = accumulator + dt;
      let steps = 0;
      const maxSubSteps = 10;

      while (remaining >= fixedStep && steps < maxSubSteps) {
        stepFn(fixedStep);
        remaining -= fixedStep;
        steps += 1;
      }
      return remaining;
    },

    resolveCircleBounds(body, bounds, restitution = 0.92, padding = 8) {
      const minX = bounds.x + padding;
      const maxX = bounds.x + bounds.width - body.width - padding;
      const minY = bounds.y + padding;
      const maxY = bounds.y + bounds.height - body.height - padding;
      let hit = false;

      if (body.x < minX) {
        body.x = minX;
        body.vx = Math.abs(body.vx) * restitution;
        hit = true;
      } else if (body.x > maxX) {
        body.x = maxX;
        body.vx = -Math.abs(body.vx) * restitution;
        hit = true;
      }

      if (body.y < minY) {
        body.y = minY;
        body.vy = Math.abs(body.vy) * restitution;
        hit = true;
      } else if (body.y > maxY) {
        body.y = maxY;
        body.vy = -Math.abs(body.vy) * restitution;
        hit = true;
      }

      return hit;
    },

    resolveCircleOverlap(a, b, restitution = 0.9, staticB = false) {
      const ca = a.getCircle();
      const cb = b.getCircle();
      const dx = cb.x - ca.x;
      const dy = cb.y - ca.y;
      const minDist = ca.radius + cb.radius;
      const distSq = dx * dx + dy * dy;

      if (distSq >= minDist * minDist) {
        return false;
      }

      const dist = Math.sqrt(distSq) || 0.001;
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = minDist - dist;

      if (staticB) {
        a.x -= nx * overlap;
        a.y -= ny * overlap;
      } else {
        const half = overlap * 0.5;
        a.x -= nx * half;
        a.y -= ny * half;
        b.x += nx * half;
        b.y += ny * half;
      }

      const rvx = (b.vx ?? 0) - a.vx;
      const rvy = (b.vy ?? 0) - a.vy;
      const velAlongNormal = rvx * nx + rvy * ny;

      if (velAlongNormal > 0) {
        return true;
      }

      const j = -(1 + restitution) * velAlongNormal / (staticB ? 1 : 2);
      const impulseX = j * nx;
      const impulseY = j * ny;

      a.vx -= impulseX;
      a.vy -= impulseY;
      if (!staticB) {
        b.vx += impulseX;
        b.vy += impulseY;
      }

      return true;
    },

    resolveSegmentCollision(body, x1, y1, x2, y2, restitution = 0.96, minExitSpeed = 240) {
      const circle = body.getCircle();
      const segDx = x2 - x1;
      const segDy = y2 - y1;
      const segLenSq = segDx * segDx + segDy * segDy;
      if (segLenSq === 0) {
        return null;
      }

      const t = Math.max(
        0,
        Math.min(
          1,
          ((circle.x - x1) * segDx + (circle.y - y1) * segDy) / segLenSq
        )
      );
      const closestX = x1 + t * segDx;
      const closestY = y1 + t * segDy;
      const distX = circle.x - closestX;
      const distY = circle.y - closestY;
      const distSq = distX * distX + distY * distY;

      if (distSq > circle.radius * circle.radius) {
        return null;
      }

      const dist = Math.sqrt(distSq) || 0.001;
      const nx = distX / dist;
      const ny = distY / dist;
      const dot = body.vx * nx + body.vy * ny;

      if (dot < 0) {
        body.vx = (body.vx - 2 * dot * nx) * restitution;
        body.vy = (body.vy - 2 * dot * ny) * restitution;

        // Prevent low-energy stalling on angled surfaces
        const speed = Math.hypot(body.vx, body.vy);
        if (speed > 0 && speed < minExitSpeed) {
          const scale = minExitSpeed / speed;
          body.vx *= scale;
          body.vy *= scale;
        }

        const push = circle.radius - dist + 1.5;
        body.x += nx * push;
        body.y += ny * push;
        return { x: closestX, y: closestY, nx, ny };
      }

      // Separate if overlapping without inward velocity so beads never stick
      const push = circle.radius - dist + 1;
      body.x += nx * push;
      body.y += ny * push;
      return null;
    },

    smoothMove(current, target, speed, dt) {
      const factor = 1 - Math.exp(-speed * dt);
      return current + (target - current) * factor;
    }
  });

  /**
   * Reusable base class for all game entities.
   */
  class GameObject {
    constructor(options = {}) {
      this.id = options.id || `obj_${Math.random().toString(36).slice(2, 9)}`;
      this.tag = options.tag || 'entity';
      this.x = options.x ?? 0;
      this.y = options.y ?? 0;
      this.width = options.width ?? 32;
      this.height = options.height ?? 32;
      this.radius = options.radius ?? null;
      this.vx = options.vx ?? 0;
      this.vy = options.vy ?? 0;
      this.active = options.active ?? true;
      this.visible = options.visible ?? true;
      this.collidable = options.collidable ?? true;
      this.color = options.color || GAME_CONFIG.THEME.accent;
    }

    getBounds() {
      return {
        x: this.x,
        y: this.y,
        width: this.width,
        height: this.height
      };
    }

    getCenter() {
      return {
        x: this.x + this.width / 2,
        y: this.y + this.height / 2
      };
    }

    getCircle() {
      const center = this.getCenter();
      return {
        x: center.x,
        y: center.y,
        radius: this.radius !== null ? this.radius : Math.min(this.width, this.height) / 2
      };
    }

    setPosition(x, y) {
      this.x = x;
      this.y = y;
    }

    setVelocity(vx, vy) {
      this.vx = vx;
      this.vy = vy;
    }

    move(dt) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
    }

    intersects(other) {
      if (this.radius !== null && other.radius !== null) {
        return Collision.circlesIntersect(this.getCircle(), other.getCircle());
      }
      if (this.radius !== null) {
        return Collision.circleRectIntersect(this.getCircle(), other.getBounds());
      }
      if (other.radius !== null) {
        return Collision.circleRectIntersect(other.getCircle(), this.getBounds());
      }
      return Collision.rectsIntersect(this.getBounds(), other.getBounds());
    }

    update(dt, _context) {
      if (!this.active) {
        return;
      }
      this.move(dt);
    }

    onCollision(_other) {}

    destroy() {
      this.active = false;
      this.visible = false;
    }
  }

  const exported = Object.freeze({
    Collision,
    Physics,
    GameObject
  });

  root.CryoModules = root.CryoModules || {};
  root.CryoModules.Physics = exported;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
