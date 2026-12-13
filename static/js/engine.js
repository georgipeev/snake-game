/**
 * Core game engine for Snake Quest 2.5D.
 * Implements smooth turning, river+bridge & obstacle physics,
 * human pursuit AI, tail-lash attack (3s cooldown), grab/net spacebar escape,
 * infinite level restarts, boss battle, and automated sister rescue ending.
 */
class SnakeGameEngine {
  constructor() {
    this.canvas = document.getElementById("game-canvas");
    this.minimapCanvas = document.getElementById("minimap-canvas");
    this.renderer = new GameRenderer(this.canvas, this.minimapCanvas);

    // UI Elements
    this.hudEl = document.getElementById("hud");
    this.minimapWrap = document.getElementById("minimap-wrap");
    this.hudLevel = document.getElementById("hud-level");
    this.hudHpText = document.getElementById("hud-hp-text");
    this.hudHpBar = document.getElementById("hud-hp-bar");
    this.hudCdText = document.getElementById("hud-cd-text");
    this.hudCdBar = document.getElementById("hud-cd-bar");
    this.hudObjective = document.getElementById("hud-objective");

    this.trapBanner = document.getElementById("trap-banner");
    this.trapTitle = document.getElementById("trap-title");
    this.trapSubtitle = document.getElementById("trap-subtitle");
    this.trapFill = document.getElementById("trap-progress-fill");
    this.trapCounter = document.getElementById("trap-counter");

    this.toastBanner = document.getElementById("toast-banner");
    this.toastTitle = document.getElementById("toast-title");
    this.toastSub = document.getElementById("toast-sub");

    this.startScreen = document.getElementById("start-screen");
    this.helpModal = document.getElementById("help-modal");
    this.pauseModal = document.getElementById("pause-modal");
    this.highscoresModal = document.getElementById("highscores-modal");
    this.highscoresModalBody = document.getElementById("highscores-modal-body");
    this.victoryScreen = document.getElementById("victory-screen");
    this.victoryStats = document.getElementById("victory-stats");
    this.hsForm = document.getElementById("highscore-entry-form");
    this.hsNameInput = document.getElementById("highscore-name-input");
    this.hsStatus = document.getElementById("highscore-status");
    this.victoryHighscoresWrap = document.getElementById("victory-highscores-wrap");

    this.btnMusic = document.getElementById("btn-music");
    this.btnSfx = document.getElementById("btn-sfx");
    this.btnPause = document.getElementById("btn-pause");

    this.finalTimeSeconds = 0;
    this.finalRestarts = 0;
    this.scoreSubmitted = false;

    // Input state
    this.keys = {};
    this.paused = false;

    // Touch controls state
    this.touchControlsEl = document.getElementById("touch-controls");
    this.btnTouchToggle = document.getElementById("btn-touch-toggle");
    this.btnSteerMode = document.getElementById("btn-steer-mode");
    this.joystickZone = document.getElementById("touch-joystick-zone");
    this.dpadZone = document.getElementById("touch-dpad-zone");
    this.joystickBase = document.getElementById("joystick-base");
    this.joystickKnob = document.getElementById("joystick-knob");
    this.btnTouchLash = document.getElementById("btn-touch-lash");
    this.touchLashLabel = document.getElementById("touch-lash-label");
    this.touchLashSub = document.getElementById("touch-lash-sub");

    this.touchEnabled =
      "ontouchstart" in window ||
      navigator.maxTouchPoints > 0 ||
      (window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
    this.steerMode = "stick"; // "stick" | "buttons"
    this.joystickPointerId = null;
    this.joystickTouchId = null;
    this.touchStick = { active: false, angle: 0 };
    this.touchButtons = { left: false, up: false, right: false };

    // Game state
    this.phase = "menu"; // menu | playing | restarting | transitioning | ending | victory
    this.levelIndex = 0;
    this.time = 0;
    this.runTime = 0;
    this.restartsCount = 0;

    this.state = {
      level: window.GAME_LEVELS[0],
      phase: "menu",
      time: 0,
      cam: { x: 0, y: 0 },
      snake: null,
      sister: null,
      cage: null,
      humans: [],
      nets: [],
      particles: [],
      floatingTexts: [],
      trapped: null,
      shakeTimer: 0,
      shakeIntensity: 0,
    };

    this.endingTimer = 0;
    this.toastTimer = 0;
    this.lastTs = 0;

    this.bindEvents();
    this.setTouchEnabled(this.touchEnabled);
    this.resize();
    this.loadLevel(0);
    requestAnimationFrame((ts) => this.loop(ts));
  }

  setTouchEnabled(enabled) {
    this.touchEnabled = enabled;
    document.body.classList.toggle("touch-ui", enabled);
    if (this.phase === "playing") {
      this.touchControlsEl.classList.toggle("hidden", !enabled);
    } else {
      this.touchControlsEl.classList.add("hidden");
    }
    this.btnSteerMode.classList.toggle("hidden", !enabled);
    this.btnTouchToggle.textContent = enabled ? "🕹️ Touch On" : "🕹️ Touch Off";
    this.resetTouchInputs();
  }

  setSteerMode(mode) {
    this.steerMode = mode;
    this.joystickZone.classList.toggle("hidden", mode !== "stick");
    this.dpadZone.classList.toggle("hidden", mode !== "buttons");
    this.btnSteerMode.textContent = mode === "stick" ? "🎛️ Stick" : "➕ Pad";
    this.resetTouchInputs();
  }

  resetTouchInputs() {
    this.joystickPointerId = null;
    this.joystickTouchId = null;
    this.touchStick.active = false;
    this.joystickKnob.style.transform = "translate(0px, 0px)";
    this.touchButtons = { left: false, up: false, right: false };
    if (this.dpadPointerSets) {
      for (const s of this.dpadPointerSets) s.clear();
    }
    for (const id of ["btn-touch-left", "btn-touch-up", "btn-touch-right"]) {
      const el = document.getElementById(id);
      if (el) el.classList.remove("active");
    }
  }

  bindEvents() {
    window.addEventListener("resize", () => this.resize());

    window.addEventListener("keydown", (e) => {
      const target = e.target;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }

      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
        e.preventDefault();
      }
      this.keys[e.code] = true;
      window.soundManager.unlock();

      if (!e.repeat) {
        if (e.code === "KeyM") {
          this.toggleMusic();
          return;
        }
        if (e.code === "KeyS") {
          this.toggleSfx();
          return;
        }
        if (e.code === "Escape") {
          if (!this.highscoresModal.classList.contains("hidden")) {
            this.highscoresModal.classList.add("hidden");
          } else if (!this.helpModal.classList.contains("hidden")) {
            this.paused = false;
            this.helpModal.classList.add("hidden");
            window.soundManager.resumeBgm();
          } else if (this.phase === "playing") {
            this.togglePause();
          }
          return;
        }
        if (e.code === "Space" && this.phase === "playing" && !this.paused) {
          this.handleSpacePress();
        }
      }
    });

    window.addEventListener("keyup", (e) => {
      this.keys[e.code] = false;
    });

    document.getElementById("btn-start").addEventListener("click", (e) => {
      window.soundManager.unlock();
      if (e.pointerType === "touch" && !this.touchEnabled) {
        this.setTouchEnabled(true);
      }
      this.startScreen.classList.add("hidden");
      this.hudEl.classList.remove("hidden");
      this.minimapWrap.classList.remove("hidden");
      this.runTime = 0;
      this.restartsCount = 0;
      this.loadLevel(0);
      this.phase = "playing";
      this.state.phase = "playing";
      this.setTouchEnabled(this.touchEnabled);
      window.soundManager.playBgm("adventure");
    });

    // Auto-enable touch controls if user touches screen on start
    window.addEventListener(
      "touchstart",
      () => {
        if (!this.touchEnabled) this.setTouchEnabled(true);
      },
      { passive: true, once: true }
    );

    this.btnTouchToggle.addEventListener("click", () => {
      this.setTouchEnabled(!this.touchEnabled);
    });

    this.btnSteerMode.addEventListener("click", () => {
      this.setSteerMode(this.steerMode === "stick" ? "buttons" : "stick");
    });

    // Prevent double-tap-to-zoom and pinch-zoom on mobile Safari/Chrome
    document.addEventListener("dblclick", (e) => e.preventDefault(), { passive: false });
    for (const evt of ["gesturestart", "gesturechange", "gestureend"]) {
      document.addEventListener(evt, (e) => e.preventDefault(), { passive: false });
    }
    let lastTouchEnd = 0;
    const syncStickTouchEnd = (e) => {
      if (this.joystickTouchId !== null) {
        const stillDown = e.touches && Array.from(e.touches).some((t) => t.identifier === this.joystickTouchId);
        if (!stillDown) {
          this.joystickPointerId = null;
          this.joystickTouchId = null;
          this.touchStick.active = false;
          this.joystickKnob.style.transform = "translate(0px, 0px)";
        }
      }
      if (!e.touches || e.touches.length === 0) {
        this.resetTouchInputs();
      }
    };
    document.addEventListener(
      "touchend",
      (e) => {
        const now = Date.now();
        if (e.target.closest("#touch-controls, #game-canvas") || now - lastTouchEnd <= 350) {
          e.preventDefault();
        }
        lastTouchEnd = now;
        syncStickTouchEnd(e);
      },
      { passive: false }
    );
    document.addEventListener("touchcancel", syncStickTouchEnd);
    window.addEventListener("blur", () => this.resetTouchInputs());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.resetTouchInputs();
    });

    this.bindTouchControls();

    this.btnMusic.addEventListener("click", () => {
      window.soundManager.unlock();
      this.toggleMusic();
    });

    this.btnSfx.addEventListener("click", () => {
      window.soundManager.unlock();
      this.toggleSfx();
    });

    this.btnPause.addEventListener("click", () => {
      if (this.phase === "playing") {
        this.togglePause();
      }
    });

    document.getElementById("btn-resume").addEventListener("click", () => {
      this.togglePause(false);
    });

    document.getElementById("btn-restart-level").addEventListener("click", () => {
      this.togglePause(false);
      this.loadLevel(this.levelIndex);
      this.phase = "playing";
      this.state.phase = "playing";
    });

    document.getElementById("btn-highscores-open").addEventListener("click", async () => {
      this.highscoresModal.classList.remove("hidden");
      this.highscoresModalBody.innerHTML = `<div class="hs-empty">Loading high scores...</div>`;
      const data = await this.fetchHighScores();
      this.renderHighScoresTable(this.highscoresModalBody, data.scores);
    });

    document.getElementById("btn-close-highscores").addEventListener("click", () => {
      this.highscoresModal.classList.add("hidden");
    });

    this.hsForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (this.scoreSubmitted) return;
      this.scoreSubmitted = true;
      const saveBtn = document.getElementById("btn-save-highscore");
      saveBtn.disabled = true;
      try {
        const res = await fetch("api/highscores", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: this.hsNameInput.value.trim() || "Anonymous",
            time_seconds: this.finalTimeSeconds,
            restarts: this.finalRestarts,
          }),
        });
        const data = await res.json();
        this.hsForm.classList.add("hidden");
        this.hsStatus.classList.remove("hidden");
        if (data.saved) {
          this.hsStatus.textContent = `🏆 Score saved! Ranked #${data.rank} on the global board.`;
        } else {
          this.hsStatus.textContent = "Another player beat that cutoff — try again!";
        }
        this.renderHighScoresTable(this.victoryHighscoresWrap, data.scores || [], data.rank || null);
      } catch (_) {
        this.scoreSubmitted = false;
        saveBtn.disabled = false;
        this.hsStatus.classList.remove("hidden");
        this.hsStatus.textContent = "Could not save score to server.";
      }
    });

    document.getElementById("btn-help").addEventListener("click", () => {
      this.paused = true;
      this.resetTouchInputs();
      window.soundManager.pauseBgm();
      this.helpModal.classList.remove("hidden");
    });

    document.getElementById("btn-close-help").addEventListener("click", () => {
      this.paused = false;
      this.helpModal.classList.add("hidden");
      window.soundManager.resumeBgm();
    });

    document.getElementById("btn-play-again").addEventListener("click", () => {
      this.victoryScreen.classList.add("hidden");
      this.runTime = 0;
      this.restartsCount = 0;
      this.loadLevel(0);
      this.phase = "playing";
      this.state.phase = "playing";
      this.setTouchEnabled(this.touchEnabled);
      window.soundManager.playBgm("adventure");
    });
  }

  bindTouchControls() {
    // Virtual Joystick
    const updateStickFromEvent = (e) => {
      const rect = this.joystickBase.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const maxR = rect.width * 0.36;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, maxR);
      const ang = Math.atan2(dy, dx);
      const kx = Math.cos(ang) * clamped;
      const ky = Math.sin(ang) * clamped;
      this.joystickKnob.style.transform = `translate(${kx}px, ${ky}px)`;
      if (dist > 10) {
        this.touchStick.active = true;
        this.touchStick.angle = ang;
      } else {
        this.touchStick.active = false;
      }
    };

    this.joystickZone.addEventListener(
      "touchstart",
      (e) => {
        if (e.changedTouches && e.changedTouches.length > 0) {
          this.joystickTouchId = e.changedTouches[0].identifier;
        }
      },
      { passive: true }
    );

    this.joystickZone.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      window.soundManager.unlock();
      this.joystickPointerId = e.pointerId;
      try {
        this.joystickZone.setPointerCapture(e.pointerId);
      } catch (_) {}
      updateStickFromEvent(e);
    });

    window.addEventListener("pointermove", (e) => {
      if (this.joystickPointerId === null || e.pointerId !== this.joystickPointerId) return;
      updateStickFromEvent(e);
    });

    const releaseStick = (e) => {
      if (this.joystickPointerId === null || e.pointerId !== this.joystickPointerId) return;
      this.joystickPointerId = null;
      this.joystickTouchId = null;
      this.touchStick.active = false;
      this.joystickKnob.style.transform = "translate(0px, 0px)";
    };
    window.addEventListener("pointerup", releaseStick);
    window.addEventListener("pointercancel", releaseStick);
    this.joystickZone.addEventListener("lostpointercapture", releaseStick);

    // Explicit Left / Forward / Right Touch Buttons
    const dirMap = [
      ["btn-touch-left", "left"],
      ["btn-touch-up", "up"],
      ["btn-touch-right", "right"],
    ];
    this.dpadPointerSets = [];
    for (const [elId, key] of dirMap) {
      const btn = document.getElementById(elId);
      const activePointers = new Set();
      this.dpadPointerSets.push(activePointers);
      const setActive = (on) => {
        this.touchButtons[key] = on;
        btn.classList.toggle("active", on);
      };
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        window.soundManager.unlock();
        activePointers.add(e.pointerId);
        try {
          btn.setPointerCapture(e.pointerId);
        } catch (_) {}
        setActive(true);
      });
      const releaseBtn = (e) => {
        if (!activePointers.has(e.pointerId)) return;
        activePointers.delete(e.pointerId);
        if (activePointers.size === 0) setActive(false);
      };
      window.addEventListener("pointerup", releaseBtn);
      window.addEventListener("pointercancel", releaseBtn);
      btn.addEventListener("lostpointercapture", releaseBtn);
    }

    // Right Action Button: Tail Lash / Mash Spacebar Escape
    this.btnTouchLash.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      window.soundManager.unlock();
      this.btnTouchLash.classList.add("active");
      if (this.phase === "playing" && !this.paused) {
        this.handleSpacePress();
      }
    });
    const releaseLash = () => this.btnTouchLash.classList.remove("active");
    this.btnTouchLash.addEventListener("pointerup", releaseLash);
    this.btnTouchLash.addEventListener("pointercancel", releaseLash);
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  loadLevel(index) {
    this.levelIndex = index;
    const lvl = window.GAME_LEVELS[index];
    this.state.level = lvl;
    this.state.nets = [];
    this.state.particles = [];
    this.state.floatingTexts = [];
    this.state.trapped = null;
    this.state.shakeTimer = 0;
    this.trapBanner.classList.add("hidden");

    // Initialize player snake with trail history
    const snake = {
      x: lvl.spawn.x,
      y: lvl.spawn.y,
      angle: lvl.spawn.angle,
      radius: 17,
      speed: 235,
      turnSpeed: 3.25,
      health: 100,
      attackCooldown: 0,
      lashTimer: 0,
      graceTimer: 0,
      trail: [],
      segments: [],
    };
    const segCount = 14;
    const segSpacing = 10;
    for (let i = 0; i < segCount * 5; i++) {
      snake.trail.push({
        x: snake.x - Math.cos(snake.angle) * i * 2.2,
        y: snake.y - Math.sin(snake.angle) * i * 2.2,
      });
    }
    this.updateSnakeSegments(snake, segCount, segSpacing);
    this.state.snake = snake;

    // Humans
    this.state.humans = lvl.enemies.map((e, i) => ({
      x: e.x,
      y: e.y,
      radius: 16,
      speed: e.speed,
      angle: Math.PI,
      incapacitatedTimer: 0,
      grabbing: false,
      isBoss: false,
      seed: i * 1.7 + index,
      wanderPhase: i * 2.1,
    }));

    // Boss & Cage on Level 6
    if (lvl.isBoss && lvl.boss && lvl.cage) {
      this.state.humans.push({
        x: lvl.boss.x,
        y: lvl.boss.y,
        radius: 25,
        speed: lvl.boss.speed,
        angle: Math.PI,
        incapacitatedTimer: 0,
        grabbing: false,
        isBoss: true,
        seed: 99,
        wanderPhase: 0,
        netTimer: 2.2,
        windupTimer: 0,
      });

      this.state.cage = {
        x: lvl.cage.x,
        y: lvl.cage.y,
        width: lvl.cage.width,
        height: lvl.cage.height,
        strength: lvl.cage.maxStrength,
        maxStrength: lvl.cage.maxStrength,
        hitFlash: 0,
        broken: false,
      };

      const sister = {
        x: lvl.cage.x,
        y: lvl.cage.y + 4,
        angle: Math.PI,
        free: false,
        showHeart: false,
        segments: [],
        trail: [],
      };
      for (let i = 0; i < 40; i++) {
        sister.trail.push({ x: sister.x + i * 1.5, y: sister.y });
      }
      this.updateSnakeSegments(sister, 11, 8);
      this.state.sister = sister;
    } else {
      this.state.cage = null;
      this.state.sister = null;
    }

    this.centerCameraImmediate();
    this.showToast(lvl.title, lvl.subtitle, 2.8);
    this.updateHud();

    if (this.phase === "playing") {
      window.soundManager.playBgm(lvl.isBoss ? "boss" : "adventure");
    }
  }

  showToast(title, sub, duration = 2.4) {
    this.toastTitle.textContent = title;
    this.toastSub.textContent = sub;
    this.toastBanner.classList.remove("hidden");
    this.toastTimer = duration;
  }

  centerCameraImmediate() {
    const { snake, level, cam } = this.state;
    const scale = this.renderer.getViewScale();
    const vw = this.canvas.width / scale;
    const vh = this.canvas.height / scale;
    cam.x = Math.max(0, Math.min(level.worldWidth - vw, snake.x - vw / 2));
    cam.y = Math.max(0, Math.min(level.worldHeight - vh, snake.y - vh / 2));
  }

  updateCamera(dt, targetX, targetY) {
    const { level, cam } = this.state;
    const scale = this.renderer.getViewScale();
    const vw = this.canvas.width / scale;
    const vh = this.canvas.height / scale;
    const desiredX = Math.max(0, Math.min(level.worldWidth - vw, targetX - vw / 2));
    const desiredY = Math.max(0, Math.min(level.worldHeight - vh, targetY - vh / 2));
    const t = Math.min(1, dt * 6.5);
    cam.x += (desiredX - cam.x) * t;
    cam.y += (desiredY - cam.y) * t;
  }

  // ---- Geometry & Terrain Helpers ----
  distPointToSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) return Math.hypot(px - ax, py - ay);
    let t = ((px - ax) * dx + (py - ay) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  isOnBridge(x, y, margin = 0) {
    for (const b of this.state.level.bridges) {
      if (b.orientation === "h") {
        if (x >= b.x - margin && x <= b.x + b.w + margin && y >= b.y + 8 - margin && y <= b.y + b.h - 8 + margin) {
          return true;
        }
      } else {
        if (x >= b.x + 8 - margin && x <= b.x + b.w - 8 + margin && y >= b.y - margin && y <= b.y + b.h + margin) {
          return true;
        }
      }
    }
    return false;
  }

  isInUnbridgedRiver(x, y, extraRadius = 0) {
    if (this.isOnBridge(x, y, 2)) return false;
    for (const r of this.state.level.rivers) {
      const pts = r.points;
      for (let i = 0; i < pts.length - 1; i++) {
        if (this.distPointToSegment(x, y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) <= r.halfWidth + extraRadius) {
          return true;
        }
      }
    }
    return false;
  }

  resolveObstacleCollisions(entity, radius) {
    const lvl = this.state.level;

    // World bounds
    entity.x = Math.max(24 + radius, Math.min(lvl.worldWidth - 24 - radius, entity.x));
    entity.y = Math.max(24 + radius, Math.min(lvl.worldHeight - 24 - radius, entity.y));

    // Boulders (circle vs circle)
    for (const b of lvl.boulders) {
      const dx = entity.x - b.x;
      const dy = entity.y - b.y;
      const dist = Math.hypot(dx, dy);
      const minDist = radius + b.r * 0.88;
      if (dist < minDist && dist > 0.0001) {
        const push = minDist - dist;
        entity.x += (dx / dist) * push;
        entity.y += (dy / dist) * push;
      }
    }

    // Buildings (circle vs AABB)
    for (const bld of lvl.buildings) {
      this.pushOutOfRect(entity, radius, bld.x, bld.y, bld.w, bld.h);
    }

    // Cage solid box (if unbroken)
    if (this.state.cage && !this.state.cage.broken) {
      const c = this.state.cage;
      this.pushOutOfRect(entity, radius, c.x - c.width / 2, c.y - c.height / 2, c.width, c.height);
    }
  }

  pushOutOfRect(entity, radius, rx, ry, rw, rh) {
    const cx = Math.max(rx, Math.min(rx + rw, entity.x));
    const cy = Math.max(ry, Math.min(ry + rh, entity.y));
    const dx = entity.x - cx;
    const dy = entity.y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < radius) {
      if (dist > 0.0001) {
        const push = radius - dist;
        entity.x += (dx / dist) * push;
        entity.y += (dy / dist) * push;
      } else {
        // Inside rect fallback
        const dLeft = Math.abs(entity.x - rx);
        const dRight = Math.abs(rx + rw - entity.x);
        const dTop = Math.abs(entity.y - ry);
        const dBot = Math.abs(ry + rh - entity.y);
        const min = Math.min(dLeft, dRight, dTop, dBot);
        if (min === dLeft) entity.x = rx - radius;
        else if (min === dRight) entity.x = rx + rw + radius;
        else if (min === dTop) entity.y = ry - radius;
        else entity.y = ry + rh + radius;
      }
    }
  }

  moveWithTerrain(entity, dx, dy, radius) {
    const prevX = entity.x;
    const prevY = entity.y;

    // Try full move
    entity.x = prevX + dx;
    entity.y = prevY + dy;
    this.resolveObstacleCollisions(entity, radius);

    if (!this.isInUnbridgedRiver(entity.x, entity.y, radius * 0.55)) {
      return;
    }

    // Slide along X only
    entity.x = prevX + dx;
    entity.y = prevY;
    this.resolveObstacleCollisions(entity, radius);
    if (!this.isInUnbridgedRiver(entity.x, entity.y, radius * 0.55)) {
      return;
    }

    // Slide along Y only
    entity.x = prevX;
    entity.y = prevY + dy;
    this.resolveObstacleCollisions(entity, radius);
    if (!this.isInUnbridgedRiver(entity.x, entity.y, radius * 0.55)) {
      return;
    }

    // Revert if completely blocked by water
    entity.x = prevX;
    entity.y = prevY;
  }

  // ---- Combat & Wiggle Escape ----
  handleSpacePress() {
    const snake = this.state.snake;
    const trapped = this.state.trapped;

    if (trapped) {
      // Cannot start counting escape presses until cooldown is up!
      if (snake.attackCooldown > 0) {
        this.spawnFloatingText(snake.x, snake.y - 34, `Cooldown ${snake.attackCooldown.toFixed(1)}s!`, "#fbbf24");
        return;
      }
      trapped.presses += 1;
      window.soundManager.playSfx("wiggle", 0.55);
      this.state.shakeTimer = 0.08;
      this.state.shakeIntensity = 4;

      if (trapped.presses >= trapped.requiredPresses) {
        this.breakFreeFromTrap();
      }
      return;
    }

    // Normal Tail Lash Attack
    if (snake.attackCooldown > 0) return;
    this.performTailLash();
  }

  performTailLash() {
    const snake = this.state.snake;
    snake.attackCooldown = 3.0;
    snake.lashTimer = 0.28;
    window.soundManager.playSfx("lash", 0.72);

    const fx = Math.cos(snake.angle);
    const fy = Math.sin(snake.angle);
    const reach = 134;

    // Sparks along lash arc
    for (let i = 0; i < 10; i++) {
      const a = snake.angle + (Math.random() - 0.5) * 1.6;
      const spd = 120 + Math.random() * 140;
      this.spawnParticle(
        snake.x + Math.cos(a) * 42,
        snake.y + Math.sin(a) * 42,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        0.25,
        4,
        "#86efac"
      );
    }

    // Check humans in front of snake
    let hitAny = false;
    for (const h of this.state.humans) {
      if (h.incapacitatedTimer > 0) continue;
      const dx = h.x - snake.x;
      const dy = h.y - snake.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= reach + h.radius) {
        const dot = dist > 0.01 ? (dx * fx + dy * fy) / dist : 1;
        if (dot >= 0.28 || dist < 44) {
          this.tripHuman(h);
          hitAny = true;
        }
      }
    }

    // Check Boss Cage in front of snake
    const cage = this.state.cage;
    if (cage && !cage.broken) {
      const closestX = Math.max(cage.x - cage.width / 2, Math.min(cage.x + cage.width / 2, snake.x));
      const closestY = Math.max(cage.y - cage.height / 2, Math.min(cage.y + cage.height / 2, snake.y));
      const dx = closestX - snake.x;
      const dy = closestY - snake.y;
      const dist = Math.hypot(dx, dy);
      const toCenterDx = cage.x - snake.x;
      const toCenterDy = cage.y - snake.y;
      const cDist = Math.hypot(toCenterDx, toCenterDy);
      const dot = cDist > 0.01 ? (toCenterDx * fx + toCenterDy * fy) / cDist : 1;
      if (dist <= 118 && dot >= 0.25) {
        this.damageCage();
        hitAny = true;
      }
    }

    if (hitAny) {
      this.state.shakeTimer = 0.16;
      this.state.shakeIntensity = 7;
    }
  }

  tripHuman(h) {
    const dur = h.isBoss ? 3.0 : 5.0;
    h.incapacitatedTimer = dur;
    h.grabbing = false;
    h.windupTimer = 0;
    window.soundManager.playSfx("trip", 0.72);
    this.spawnFloatingText(h.x, h.y - 36, h.isBoss ? "BOSS TRIPPED! (3s)" : "TRIPPED! (5s)", "#fde047");
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      this.spawnParticle(h.x, h.y, Math.cos(a) * 95, Math.sin(a) * 95, 0.4, 4, "#fde047");
    }
  }

  breakFreeFromTrap() {
    const snake = this.state.snake;
    const trapped = this.state.trapped;
    window.soundManager.playSfx("escape", 0.8);
    snake.lashTimer = 0.28;
    snake.attackCooldown = 3.0;
    snake.graceTimer = 0.55;

    if (trapped.type === "human" || trapped.type === "boss") {
      if (trapped.enemy) {
        this.tripHuman(trapped.enemy);
      }
    } else if (trapped.type === "net") {
      this.spawnFloatingText(snake.x, snake.y - 38, "NET TORN FREE!", "#86efac");
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2;
        this.spawnParticle(snake.x, snake.y, Math.cos(a) * 140, Math.sin(a) * 140, 0.45, 3.5, "#e2e8f0");
      }
    }

    this.state.trapped = null;
    this.trapBanner.classList.add("hidden");
  }

  damageCage() {
    const cage = this.state.cage;
    if (!cage || cage.broken) return;
    cage.strength = Math.max(0, cage.strength - 1);
    cage.hitFlash = 0.25;
    window.soundManager.playSfx("cage_hit", 0.8);
    this.spawnFloatingText(cage.x, cage.y - 72, `CLANG! (${cage.strength}/${cage.maxStrength})`, "#fde047");

    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      this.spawnParticle(cage.x, cage.y, Math.cos(a) * 150, Math.sin(a) * 150, 0.4, 4, "#facc15");
    }

    if (cage.strength <= 0) {
      this.startEndingSequence();
    }
  }

  startEndingSequence() {
    const cage = this.state.cage;
    cage.broken = true;
    this.state.trapped = null;
    this.state.nets = [];
    this.trapBanner.classList.add("hidden");

    this.phase = "ending";
    this.state.phase = "ending";
    this.endingTimer = 0;
    this.state.snake.lashTimer = 0;
    this.state.snake.attackCooldown = 0;
    this.touchControlsEl.classList.add("hidden");
    this.resetTouchInputs();

    window.soundManager.playSfx("cage_break", 0.85);
    window.soundManager.playBgm("victory");

    // Knock boss out for the ending cutscene
    for (const h of this.state.humans) {
      h.incapacitatedTimer = 99;
      h.grabbing = false;
    }

    // Debris particles from shattered iron bars
    for (let i = 0; i < 36; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 210;
      this.spawnParticle(cage.x, cage.y, Math.cos(a) * spd, Math.sin(a) * spd, 0.9, 5, i % 2 ? "#cbd5e1" : "#facc15");
    }

    // Free the sister snake!
    const sister = this.state.sister;
    if (sister) {
      sister.free = true;
      sister.showHeart = true;
      sister.x = cage.x;
      sister.y = cage.y + 8;
    }

    this.showToast("Cage Shattered!", "Sister rescued — escaping the Boss together!", 3.2);
  }

  // ---- Human AI with River/Bridge Navigation & Obstacle Avoidance ----
  segmentCrossesUnbridgedRiver(ax, ay, bx, by) {
    const dist = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(2, Math.ceil(dist / 26));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = ax + (bx - ax) * t;
      const py = ay + (by - ay) * t;
      if (this.isInUnbridgedRiver(px, py, 2)) return true;
    }
    return false;
  }

  findPursuitTarget(h, snake) {
    // If direct path crosses no unbridged river, steer generally toward snake
    if (!this.segmentCrossesUnbridgedRiver(h.x, h.y, snake.x, snake.y)) {
      return { x: snake.x, y: snake.y };
    }

    // Small shortest-path over bridge midpoints so hunters reliably cross bridges
    const bridges = this.state.level.bridges.map((b) => ({
      x: b.x + b.w / 2,
      y: b.y + b.h / 2,
    }));
    const nodes = [{ x: h.x, y: h.y }, ...bridges, { x: snake.x, y: snake.y }];
    const n = nodes.length;
    const distArr = new Array(n).fill(Infinity);
    const prev = new Array(n).fill(-1);
    const visited = new Array(n).fill(false);
    distArr[0] = 0;

    for (let iter = 0; iter < n; iter++) {
      let u = -1;
      for (let i = 0; i < n; i++) {
        if (!visited[i] && (u === -1 || distArr[i] < distArr[u])) u = i;
      }
      if (u === -1 || distArr[u] === Infinity) break;
      visited[u] = true;
      for (let v = 0; v < n; v++) {
        if (visited[v] || u === v) continue;
        if (!this.segmentCrossesUnbridgedRiver(nodes[u].x, nodes[u].y, nodes[v].x, nodes[v].y)) {
          const d = Math.hypot(nodes[v].x - nodes[u].x, nodes[v].y - nodes[u].y);
          if (distArr[u] + d < distArr[v]) {
            distArr[v] = distArr[u] + d;
            prev[v] = u;
          }
        }
      }
    }

    let cur = n - 1;
    if (prev[cur] !== -1) {
      while (prev[cur] !== 0 && prev[cur] !== -1) {
        cur = prev[cur];
      }
      return nodes[cur];
    }

    // Fallback: head toward nearest bridge
    let best = bridges[0] || { x: snake.x, y: snake.y };
    let bestScore = Infinity;
    for (const br of bridges) {
      const sc = Math.hypot(br.x - h.x, br.y - h.y) + Math.hypot(snake.x - br.x, snake.y - br.y);
      if (sc < bestScore) {
        bestScore = sc;
        best = br;
      }
    }
    return best;
  }

  isPointBlockedForAI(x, y, radius) {
    const lvl = this.state.level;
    if (x < 28 || x > lvl.worldWidth - 28 || y < 28 || y > lvl.worldHeight - 28) return true;
    if (this.isInUnbridgedRiver(x, y, radius * 0.6)) return true;
    for (const b of lvl.boulders) {
      if (Math.hypot(x - b.x, y - b.y) < b.r * 0.92 + radius) return true;
    }
    for (const bld of lvl.buildings) {
      if (x >= bld.x - radius && x <= bld.x + bld.w + radius && y >= bld.y - radius && y <= bld.y + bld.h + radius) {
        return true;
      }
    }
    if (this.state.cage && !this.state.cage.broken) {
      const c = this.state.cage;
      if (
        x >= c.x - c.width / 2 - radius &&
        x <= c.x + c.width / 2 + radius &&
        y >= c.y - c.height / 2 - radius &&
        y <= c.y + c.height / 2 + radius
      ) {
        return true;
      }
    }
    return false;
  }

  updateHumans(dt) {
    const snake = this.state.snake;
    for (const h of this.state.humans) {
      if (h.incapacitatedTimer > 0) {
        h.incapacitatedTimer = Math.max(0, h.incapacitatedTimer - dt);
        continue;
      }

      // If this human is actively holding the snake, stay latched next to snake
      if (this.state.trapped && this.state.trapped.enemy === h) {
        h.grabbing = true;
        h.angle = Math.atan2(snake.y - h.y, snake.x - h.x);
        continue;
      }
      h.grabbing = false;

      const target = this.findPursuitTarget(h, snake);
      const baseAngle = Math.atan2(target.y - h.y, target.x - h.x);
      // Organic non-optimal sway ("general direction towards snake, not necessarily minimum path")
      const sway = Math.sin(this.time * 0.9 + h.wanderPhase) * 0.24;
      let desiredAngle = baseAngle + sway;

      // Local whisker steering around boulders, buildings, and riverbanks
      const offsets = [0, 0.45, -0.45, 0.95, -0.95, 1.45, -1.45, 2.2, -2.2];
      let chosenAngle = desiredAngle;
      for (const off of offsets) {
        const testA = desiredAngle + off;
        const look1X = h.x + Math.cos(testA) * 38;
        const look1Y = h.y + Math.sin(testA) * 38;
        const look2X = h.x + Math.cos(testA) * 68;
        const look2Y = h.y + Math.sin(testA) * 68;
        if (!this.isPointBlockedForAI(look1X, look1Y, h.radius) && !this.isPointBlockedForAI(look2X, look2Y, h.radius)) {
          chosenAngle = testA;
          break;
        }
      }

      // Smoothly rotate human heading
      let diff = chosenAngle - h.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      h.angle += diff * Math.min(1, dt * 6);

      const moveDist = h.speed * dt;
      this.moveWithTerrain(h, Math.cos(h.angle) * moveDist, Math.sin(h.angle) * moveDist, h.radius);

      // Boss Net Attack
      if (h.isBoss) {
        this.updateBossNetShooting(h, snake, dt);
      }

      // Check touch -> Grab Snake!
      if (!this.state.trapped && snake.graceTimer <= 0) {
        const touchDist = Math.hypot(snake.x - h.x, snake.y - h.y);
        if (touchDist < snake.radius + h.radius + 4) {
          this.grabSnake(h);
        }
      }
    }
  }

  updateBossNetShooting(boss, snake, dt) {
    const dist = Math.hypot(snake.x - boss.x, snake.y - boss.y);
    if (boss.windupTimer > 0) {
      boss.windupTimer -= dt;
      if (boss.windupTimer <= 0) {
        // Launch net forward toward snake
        const shootAngle = Math.atan2(snake.y - boss.y, snake.x - boss.x);
        this.state.nets.push({
          x: boss.x + Math.cos(shootAngle) * 28,
          y: boss.y + Math.sin(shootAngle) * 28,
          vx: Math.cos(shootAngle) * 340,
          vy: Math.sin(shootAngle) * 340,
          angle: shootAngle,
          radius: 19,
          life: 3.2,
        });
        window.soundManager.playSfx("net", 0.7);
      }
      return;
    }

    boss.netTimer -= dt;
    if (boss.netTimer <= 0 && dist < 720) {
      boss.windupTimer = 0.42;
      boss.netTimer = 3.2;
    }
  }

  grabSnake(human) {
    window.soundManager.playSfx("grab", 0.78);
    this.state.trapped = {
      type: human.isBoss ? "boss" : "human",
      enemy: human,
      requiredPresses: 7,
      presses: 0,
    };
    this.state.shakeTimer = 0.2;
    this.state.shakeIntensity = 6;
    this.trapBanner.classList.remove("hidden");
  }

  trapSnakeWithNet(net) {
    window.soundManager.playSfx("grab", 0.78);
    this.state.trapped = {
      type: "net",
      enemy: null,
      requiredPresses: 10,
      presses: 0,
    };
    this.state.shakeTimer = 0.2;
    this.state.shakeIntensity = 6;
    this.trapBanner.classList.remove("hidden");
  }

  updateNets(dt) {
    const snake = this.state.snake;
    for (let i = this.state.nets.length - 1; i >= 0; i--) {
      const net = this.state.nets[i];
      net.x += net.vx * dt;
      net.y += net.vy * dt;
      net.life -= dt;

      // Hit obstacle -> vanish
      let hitWall = net.life <= 0;
      const lvl = this.state.level;
      if (!hitWall) {
        for (const b of lvl.boulders) {
          if (Math.hypot(net.x - b.x, net.y - b.y) < b.r * 0.85 + net.radius * 0.6) {
            hitWall = true;
            break;
          }
        }
      }
      if (!hitWall) {
        for (const bld of lvl.buildings) {
          if (net.x >= bld.x && net.x <= bld.x + bld.w && net.y >= bld.y && net.y <= bld.y + bld.h) {
            hitWall = true;
            break;
          }
        }
      }

      if (hitWall) {
        this.state.nets.splice(i, 1);
        continue;
      }

      // Check collision with snake
      if (!this.state.trapped && snake.graceTimer <= 0) {
        if (Math.hypot(net.x - snake.x, net.y - snake.y) < snake.radius + net.radius) {
          this.state.nets.splice(i, 1);
          this.trapSnakeWithNet(net);
        }
      }
    }
  }

  updateSnakeSegments(snake, count, spacing) {
    const segs = [{ x: snake.x, y: snake.y }];
    let trailIdx = 0;
    let prev = segs[0];
    while (segs.length < count && trailIdx < snake.trail.length) {
      const pt = snake.trail[trailIdx];
      const d = Math.hypot(pt.x - prev.x, pt.y - prev.y);
      if (d >= spacing) {
        segs.push({ x: pt.x, y: pt.y });
        prev = pt;
      }
      trailIdx++;
    }
    while (segs.length < count) {
      const last = segs[segs.length - 1];
      segs.push({ x: last.x, y: last.y });
    }
    snake.segments = segs;
  }

  spawnParticle(x, y, vx, vy, life, size, color) {
    this.state.particles.push({ x, y, vx, vy, life, maxLife: life, size, color });
  }

  spawnFloatingText(x, y, text, color) {
    this.state.floatingTexts.push({ x, y, text, color, life: 1.0, maxLife: 1.0 });
  }

  // ---- Main Update Loop ----
  update(dt) {
    this.time += dt;
    this.state.time = this.time;

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toastBanner.classList.add("hidden");
      }
    }

    if (this.state.shakeTimer > 0) {
      this.state.shakeTimer = Math.max(0, this.state.shakeTimer - dt);
    }

    if (this.state.cage && this.state.cage.hitFlash > 0) {
      this.state.cage.hitFlash = Math.max(0, this.state.cage.hitFlash - dt);
    }

    // Update particles & floating texts
    for (let i = this.state.particles.length - 1; i >= 0; i--) {
      const p = this.state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.state.particles.splice(i, 1);
    }
    for (let i = this.state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.state.floatingTexts[i];
      ft.y -= 28 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.state.floatingTexts.splice(i, 1);
    }

    if (this.state.snake && this.state.snake.lashTimer > 0) {
      this.state.snake.lashTimer = Math.max(0, this.state.snake.lashTimer - dt);
    }

    if (this.phase === "playing") {
      this.runTime += dt;
      this.updatePlaying(dt);
    } else if (this.phase === "ending") {
      this.updateEndingSequence(dt);
    }
  }

  updatePlaying(dt) {
    const snake = this.state.snake;
    const lvl = this.state.level;

    if (snake.attackCooldown > 0) snake.attackCooldown = Math.max(0, snake.attackCooldown - dt);
    if (snake.graceTimer > 0) snake.graceTimer = Math.max(0, snake.graceTimer - dt);

    if (this.state.trapped) {
      // Snake held in place; health drains
      snake.health = Math.max(0, snake.health - 13.5 * dt);
      if (snake.health <= 0) {
        this.restartsCount += 1;
        window.soundManager.playSfx("gameover", 0.78);
        this.phase = "restarting";
        this.state.phase = "restarting";
        this.trapBanner.classList.add("hidden");
        this.showToast("Caught!", "Restarting level at full health...", 1.2);
        setTimeout(() => {
          this.loadLevel(this.levelIndex);
          this.phase = "playing";
          this.state.phase = "playing";
        }, 1200);
        this.updateHud();
        return;
      }
    } else {
      // Smooth turning with Left / Right arrows or Touch D-Pad
      const turnLeft = this.keys["ArrowLeft"] || this.touchButtons.left;
      const turnRight = this.keys["ArrowRight"] || this.touchButtons.right;
      if (turnLeft) snake.angle -= snake.turnSpeed * dt;
      if (turnRight) snake.angle += snake.turnSpeed * dt;

      // Smooth steering toward Virtual Joystick angle
      let stickForward = false;
      if (this.touchStick.active) {
        let diff = this.touchStick.angle - snake.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const maxTurn = snake.turnSpeed * dt;
        if (Math.abs(diff) <= maxTurn) {
          snake.angle = this.touchStick.angle;
        } else {
          snake.angle += Math.sign(diff) * maxTurn;
        }
        stickForward = true;
      }

      // Forward movement with Up arrow, Touch Up button, or active Joystick
      if (this.keys["ArrowUp"] || this.touchButtons.up || stickForward) {
        const dist = snake.speed * dt;
        const oldX = snake.x;
        const oldY = snake.y;
        this.moveWithTerrain(snake, Math.cos(snake.angle) * dist, Math.sin(snake.angle) * dist, snake.radius);
        if (Math.hypot(snake.x - oldX, snake.y - oldY) > 0.3) {
          snake.trail.unshift({ x: snake.x, y: snake.y });
          if (snake.trail.length > 180) snake.trail.pop();
          this.updateSnakeSegments(snake, 14, 10);
        }
      }
    }

    this.updateHumans(dt);
    this.updateNets(dt);
    this.updateCamera(dt, snake.x, snake.y);

    // Portal check (Levels 1-5)
    if (lvl.portal) {
      const d = Math.hypot(snake.x - lvl.portal.x, snake.y - lvl.portal.y);
      if (d < lvl.portal.radius + 8) {
        window.soundManager.playSfx("portal", 0.8);
        this.phase = "transitioning";
        this.state.phase = "transitioning";
        this.showToast("Portal Reached!", `Advancing to Level ${this.levelIndex + 2}...`, 1.1);
        setTimeout(() => {
          this.loadLevel(this.levelIndex + 1);
          this.phase = "playing";
          this.state.phase = "playing";
        }, 1050);
      }
    }

    this.updateHud();
  }

  updateEndingSequence(dt) {
    this.endingTimer += dt;
    const snake = this.state.snake;
    const sister = this.state.sister;
    const cage = this.state.cage;

    if (this.endingTimer < 1.1) {
      // Phase 1: Sister slithers out toward player snake
      const targetX = snake.x + 28;
      const targetY = snake.y - 26;
      const dx = targetX - sister.x;
      const dy = targetY - sister.y;
      const d = Math.hypot(dx, dy);
      if (d > 6) {
        sister.angle = Math.atan2(dy, dx);
        sister.x += (dx / d) * 145 * dt;
        sister.y += (dy / d) * 145 * dt;
        sister.trail.unshift({ x: sister.x, y: sister.y });
        if (sister.trail.length > 100) sister.trail.pop();
        this.updateSnakeSegments(sister, 11, 8);
      }
    } else {
      // Phase 2: Both snakes turn away from boss and run away across the meadow together!
      const escapeAngle = Math.PI; // Run left across bridge/meadow away from boss
      for (const [idx, s] of [snake, sister].entries()) {
        let diff = escapeAngle - s.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        s.angle += diff * Math.min(1, dt * 5);

        const spd = 225;
        const laneOffsetY = idx === 0 ? 18 : -18;
        const targetY = cage.y + laneOffsetY;
        const vy = (targetY - s.y) * 2.5;
        s.x += Math.cos(s.angle) * spd * dt;
        s.y += vy * dt;
        s.trail.unshift({ x: s.x, y: s.y });
        if (s.trail.length > 160) s.trail.pop();
        this.updateSnakeSegments(s, idx === 0 ? 14 : 11, idx === 0 ? 10 : 8);
      }
    }

    this.updateCamera(dt, (snake.x + sister.x) / 2, (snake.y + sister.y) / 2);

    if (this.endingTimer >= 4.8) {
      this.enterVictoryScreen();
    }
  }

  toggleMusic() {
    const muted = window.soundManager.toggleMusic();
    this.btnMusic.textContent = muted ? "🔇 Music" : "🎵 Music";
    this.btnMusic.classList.toggle("muted", muted);
    if (this.phase === "playing" && this.state.snake) {
      this.spawnFloatingText(this.state.snake.x, this.state.snake.y - 36, muted ? "Music Off" : "Music On", "#a7f3d0");
    }
  }

  toggleSfx() {
    const muted = window.soundManager.toggleSfx();
    this.btnSfx.textContent = muted ? "🔇 SFX" : "🔊 SFX";
    this.btnSfx.classList.toggle("muted", muted);
    if (this.phase === "playing" && this.state.snake) {
      this.spawnFloatingText(this.state.snake.x, this.state.snake.y - 36, muted ? "SFX Off" : "SFX On", "#fde68a");
    }
  }

  togglePause(forceState = null) {
    const nextPaused = forceState !== null ? forceState : !this.paused;
    this.paused = nextPaused;
    if (nextPaused) {
      this.resetTouchInputs();
      this.keys = {};
      window.soundManager.pauseBgm();
      this.pauseModal.classList.remove("hidden");
      this.btnPause.textContent = "▶ Resume";
    } else {
      this.pauseModal.classList.add("hidden");
      window.soundManager.resumeBgm();
      this.btnPause.textContent = "⏸ Pause";
    }
  }

  formatTime(sec) {
    if (sec < 60) return `${sec.toFixed(1)}s`;
    const mins = Math.floor(sec / 60);
    const rem = (sec % 60).toFixed(1).padStart(4, "0");
    return `${mins}m ${rem}s`;
  }

  escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async fetchHighScores() {
    try {
      const res = await fetch("api/highscores", { cache: "no-store" });
      if (!res.ok) return { max_entries: 10, scores: [] };
      return await res.json();
    } catch (_) {
      return { max_entries: 10, scores: [] };
    }
  }

  doesScoreQualify(timeSeconds, restarts, data) {
    const scores = data.scores || [];
    const maxEntries = data.max_entries || 10;
    if (scores.length < maxEntries) return true;
    const last = scores[scores.length - 1];
    if (timeSeconds < last.time_seconds) return true;
    if (timeSeconds === last.time_seconds && restarts < last.restarts) return true;
    return false;
  }

  renderHighScoresTable(container, scores, highlightRank = null) {
    if (!scores || scores.length === 0) {
      container.innerHTML = `<div class="hs-empty">No high scores recorded yet — be the first!</div>`;
      return;
    }
    const rows = scores
      .map((s, idx) => {
        const rank = idx + 1;
        const cls = highlightRank === rank ? ' class="hs-highlight"' : "";
        return `<tr${cls}>
          <td>#${rank}</td>
          <td>${this.escapeHtml(s.name)}</td>
          <td>${this.formatTime(Number(s.time_seconds))}</td>
          <td>${Number(s.restarts)}</td>
        </tr>`;
      })
      .join("");
    container.innerHTML = `
      <table class="hs-table">
        <thead>
          <tr><th>Rank</th><th>Player</th><th>Time</th><th>Restarts</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>`;
  }

  async enterVictoryScreen() {
    this.phase = "victory";
    this.state.phase = "victory";
    this.finalTimeSeconds = Number(this.runTime.toFixed(1));
    this.finalRestarts = this.restartsCount;
    this.scoreSubmitted = false;

    const saveBtn = document.getElementById("btn-save-highscore");
    saveBtn.disabled = false;
    this.hsNameInput.value = "";
    this.hsForm.classList.add("hidden");
    this.hsStatus.classList.add("hidden");

    this.victoryStats.innerHTML =
      `Completed all 6 levels in <strong>${this.formatTime(this.finalTimeSeconds)}</strong> &bull; Level Restarts: <strong>${this.finalRestarts}</strong>`;
    this.victoryHighscoresWrap.innerHTML = `<div class="hs-empty">Loading global high scores...</div>`;
    this.victoryScreen.classList.remove("hidden");

    const data = await this.fetchHighScores();
    this.renderHighScoresTable(this.victoryHighscoresWrap, data.scores);

    if (this.doesScoreQualify(this.finalTimeSeconds, this.finalRestarts, data)) {
      this.hsForm.classList.remove("hidden");
      setTimeout(() => this.hsNameInput.focus(), 60);
    } else {
      this.hsStatus.classList.remove("hidden");
      this.hsStatus.textContent = `Top ${data.max_entries || 10} is currently faster — try again!`;
    }
  }

  updateHud() {
    const lvl = this.state.level;
    const snake = this.state.snake;
    this.hudLevel.textContent = `${lvl.id} / 6`;

    const hp = Math.ceil(snake.health);
    this.hudHpText.textContent = `${hp}%`;
    this.hudHpBar.style.width = `${hp}%`;
    this.hudHpBar.classList.toggle("low", hp <= 35);

    if (snake.attackCooldown <= 0) {
      this.hudCdText.textContent = "READY";
      this.hudCdText.className = "value-sm ready";
      this.hudCdBar.style.width = "100%";
      this.hudCdBar.classList.add("ready");
    } else {
      this.hudCdText.textContent = `${snake.attackCooldown.toFixed(1)}s`;
      this.hudCdText.className = "value-sm waiting";
      const pct = Math.max(0, (1 - snake.attackCooldown / 3.0) * 100);
      this.hudCdBar.style.width = `${pct}%`;
      this.hudCdBar.classList.remove("ready");
    }

    if (lvl.isBoss && this.state.cage) {
      this.hudObjective.textContent = `Break the Cage (${this.state.cage.strength}/${this.state.cage.maxStrength}) — Dodge Boss & Nets!`;
    } else {
      const count = lvl.enemies.length;
      this.hudObjective.textContent = `Reach the Portal — Avoid ${count} ${count === 1 ? "Hunter" : "Hunters"}`;
    }

    if (this.state.trapped) {
      const tr = this.state.trapped;
      this.trapTitle.textContent =
        tr.type === "net" ? "TRAPPED IN BOSS NET!" : tr.type === "boss" ? "GRABBED BY THE BOSS!" : "GRABBED BY HUNTER!";
      if (snake.attackCooldown > 0) {
        this.trapSubtitle.textContent = `Wait for Tail Lash cooldown (${snake.attackCooldown.toFixed(1)}s) before tapping!`;
      } else {
        this.trapSubtitle.textContent = `Tap SPACE / LASH rapidly (${tr.requiredPresses} times) to break free!`;
      }
      this.trapFill.style.width = `${(tr.presses / tr.requiredPresses) * 100}%`;
      this.trapCounter.textContent = `${tr.presses} / ${tr.requiredPresses}`;
    }

    // Update Touch Action Button state
    if (this.btnTouchLash) {
      this.btnTouchLash.classList.remove("cooling", "trapped");
      if (this.state.trapped) {
        this.btnTouchLash.classList.add("trapped");
        if (snake.attackCooldown > 0) {
          this.touchLashLabel.textContent = "WAIT";
          this.touchLashSub.textContent = `${snake.attackCooldown.toFixed(1)}s`;
        } else {
          this.touchLashLabel.textContent = "TAP!";
          this.touchLashSub.textContent = `${this.state.trapped.presses} / ${this.state.trapped.requiredPresses}`;
        }
      } else if (snake.attackCooldown > 0) {
        this.btnTouchLash.classList.add("cooling");
        this.touchLashLabel.textContent = "WAIT";
        this.touchLashSub.textContent = `${snake.attackCooldown.toFixed(1)}s`;
      } else {
        this.touchLashLabel.textContent = "LASH";
        this.touchLashSub.textContent = "READY";
      }
    }
  }

  loop(ts) {
    if (!this.lastTs) this.lastTs = ts;
    const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
    this.lastTs = ts;

    if (!this.paused) {
      this.update(dt);
    }
    this.renderer.render(this.state);
    requestAnimationFrame((nextTs) => this.loop(nextTs));
  }
}

window.addEventListener("DOMContentLoaded", () => {
  window.game = new SnakeGameEngine();
});
