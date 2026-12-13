(function (root) {
  "use strict";

  const NS = (root.ChronicleCapstan = root.ChronicleCapstan || {});
  const { Sprites, Levels, SoundEngine } = NS;

  const STORAGE_KEY = "chronicle_capstan_progress_v1";
  const WIDTH = 1280;
  const HEIGHT = 720;
  const HUD_HEIGHT = 64;
  const FIXED_DT = 1 / 60;

  const GRAVITY = 1450;
  const MOVE_SPEED = 250;
  const JUMP_VEL = -565;
  const COYOTE_TIME = 0.1;
  const JUMP_BUFFER = 0.12;
  const CAPSTAN_REACH = 64;
  const SEAL_WINDOW_RAD = (14 * Math.PI) / 180;
  const RING_ALIGN_WINDOW_RAD = (18 * Math.PI) / 180;

  function normalizeAngle(a) {
    let x = a % (Math.PI * 2);
    if (x > Math.PI) x -= Math.PI * 2;
    if (x < -Math.PI) x += Math.PI * 2;
    return x;
  }

  function angleDiff(a, b) {
    return normalizeAngle(a - b);
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function circleRectOverlap(cx, cy, cr, r) {
    const closestX = clamp(cx, r.x, r.x + r.w);
    const closestY = clamp(cy, r.y, r.y + r.h);
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < cr * cr;
  }

  class ChronicleGame {
    constructor() {
      this.canvas = document.getElementById("gameCanvas");
      this.ctx = this.canvas.getContext("2d");
      this.sound = new SoundEngine();
      this.parchmentBg = Sprites.createParchmentCache(WIDTH, HEIGHT);

      this.overlay = document.getElementById("overlay");
      this.modalCard = document.getElementById("modalCard");
      this.modalBadge = document.getElementById("modalBadge");
      this.overlayTitle = document.getElementById("overlayTitle");
      this.overlaySubtitle = document.getElementById("overlaySubtitle");

      this.levelSelectView = document.getElementById("levelSelectView");
      this.levelGrid = document.getElementById("levelGrid");
      this.playCurrentBtn = document.getElementById("playCurrentBtn");
      this.resetProgressBtn = document.getElementById("resetProgressBtn");

      this.resultView = document.getElementById("resultView");
      this.overlayBody = document.getElementById("overlayBody");
      this.overlayStats = document.getElementById("overlayStats");
      this.resultPrimaryBtn = document.getElementById("resultPrimaryBtn");
      this.resultSecondaryBtn = document.getElementById("resultSecondaryBtn");
      this.resultHomeBtn = document.getElementById("resultHomeBtn");

      this.keys = new Set();
      this.jumpBufferTimer = 0;
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.mousePos = { x: 0, y: 0 };

      this.hudButtons = [
        { id: "home", label: "Home", x: 942, y: 14, w: 78, h: 34 },
        { id: "restart", label: "Restart [R]", x: 1026, y: 14, w: 112, h: 34 },
        { id: "mute", label: "Audio [M]", x: 1144, y: 14, w: 114, h: 34 },
      ];

      this.progress = this.loadProgress();
      this.mode = "home"; // "home" | "playing" | "won" | "lost"
      this.currentLevelNum = this.progress.unlockedUpTo;
      this.state = null;
      this.particles = [];
      this.floatingTexts = [];
      this.screenShake = 0;
      this.lastFrameTime = performance.now();
      this.accumulator = 0;

      this.bindEvents();
      this.loadLevel(this.currentLevelNum, true);
      requestAnimationFrame((t) => this.loop(t));
    }

    loadProgress() {
      try {
        const raw = root.localStorage ? root.localStorage.getItem(STORAGE_KEY) : null;
        if (raw) {
          const parsed = JSON.parse(raw);
          const unlocked = clamp(Number(parsed.unlockedUpTo) || 1, 1, Levels.TOTAL_LEVELS);
          const bestTimes = parsed.bestTimes && typeof parsed.bestTimes === "object" ? parsed.bestTimes : {};
          return { unlockedUpTo: unlocked, bestTimes };
        }
      } catch (_) {
        // Fallback silently if storage is unavailable
      }
      return { unlockedUpTo: 1, bestTimes: {} };
    }

    saveProgress() {
      try {
        if (root.localStorage) {
          root.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.progress));
        }
      } catch (_) {
        // Ignore storage write errors
      }
    }

    resetProgress() {
      this.progress = { unlockedUpTo: 1, bestTimes: {} };
      this.saveProgress();
      this.currentLevelNum = 1;
      this.renderHomeGrid();
    }

    isLevelUnlocked(levelNum) {
      return levelNum >= 1 && levelNum <= this.progress.unlockedUpTo;
    }

    bindEvents() {
      root.addEventListener("keydown", (e) => {
        const code = e.code;
        if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(code)) {
          e.preventDefault();
        }

        if (code === "KeyM") {
          this.sound.toggleMute();
          return;
        }

        if (code === "Escape" && this.mode !== "home") {
          this.showHome();
          return;
        }

        if (code === "KeyR" && this.mode !== "home") {
          this.restartCurrent();
          return;
        }

        if (code === "Enter" && this.mode === "lost") {
          this.restartCurrent();
          return;
        }

        if (!this.keys.has(code) && this.mode === "playing") {
          if (code === "Space" || code === "KeyW" || code === "ArrowUp") {
            this.jumpBufferTimer = JUMP_BUFFER;
          }
        }
        this.keys.add(code);
      });

      root.addEventListener("keyup", (e) => {
        this.keys.delete(e.code);
      });

      this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());

      this.canvas.addEventListener("mousedown", (e) => {
        const pt = this.getCanvasCoords(e);
        this.mousePos = pt;

        if (this.mode === "playing" && pt.y <= HUD_HEIGHT) {
          for (const btn of this.hudButtons) {
            if (pt.x >= btn.x && pt.x <= btn.x + btn.w && pt.y >= btn.y && pt.y <= btn.y + btn.h) {
              this.handleHudClick(btn.id);
              return;
            }
          }
        }

        if (e.button === 0) {
          this.mouseDownLeft = true;
          if (this.mode === "playing" && this.state) {
            const nearCap = this.findNearestCapstan();
            if (!nearCap) {
              const clickedCap = this.state.capstans.find(
                (c) => Math.hypot(pt.x - c.cx, pt.y - c.cy) <= c.r + 22
              );
              if (clickedCap) {
                this.spawnFloatingText(clickedCap.cx, clickedCap.cy - 44, "Stand beside capstan!", "#a8281c");
              }
            }
          }
        } else if (e.button === 2) {
          this.mouseDownRight = true;
        }
      });

      root.addEventListener("mouseup", (e) => {
        if (e.button === 0) this.mouseDownLeft = false;
        if (e.button === 2) this.mouseDownRight = false;
      });

      this.canvas.addEventListener("mousemove", (e) => {
        this.mousePos = this.getCanvasCoords(e);
      });

      this.playCurrentBtn.addEventListener("click", () => {
        this.startLevel(this.progress.unlockedUpTo);
      });

      this.resetProgressBtn.addEventListener("click", () => {
        this.resetProgress();
      });

      this.resultPrimaryBtn.addEventListener("click", () => {
        if (this.mode === "won" && this.currentLevelNum < Levels.TOTAL_LEVELS) {
          this.startLevel(this.currentLevelNum + 1);
        } else {
          this.restartCurrent();
        }
      });

      this.resultSecondaryBtn.addEventListener("click", () => {
        this.restartCurrent();
      });

      this.resultHomeBtn.addEventListener("click", () => {
        this.showHome();
      });
    }

    getCanvasCoords(e) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * WIDTH,
        y: ((e.clientY - rect.top) / rect.height) * HEIGHT,
      };
    }

    handleHudClick(id) {
      if (id === "home") this.showHome();
      else if (id === "restart") this.restartCurrent();
      else if (id === "mute") this.sound.toggleMute();
    }

    startLevel(levelNum) {
      if (!this.isLevelUnlocked(levelNum)) return false;
      this.sound.ensureContext();
      this.loadLevel(levelNum, false);
      return true;
    }

    restartCurrent() {
      this.sound.ensureContext();
      this.loadLevel(this.currentLevelNum, false);
    }

