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

    showHome() {
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.keys.clear();
      this.mode = "home";
      this.renderHomeGrid();
      this.showOverlay("home");
    }

    renderHomeGrid() {
      if (!this.levelGrid) return;
      this.levelGrid.innerHTML = "";
      const unlocked = this.progress.unlockedUpTo;

      for (const meta of Levels.LEVEL_META) {
        const btn = document.createElement("button");
        const isUnlocked = meta.number <= unlocked;
        const bestTime = this.progress.bestTimes[meta.number];
        const isCleared = bestTime !== undefined;
        const isCurrent = isUnlocked && !isCleared && meta.number === unlocked;

        btn.type = "button";
        btn.className = "lvl-card" + (isCleared ? " cleared" : "") + (isCurrent ? " current" : "");
        btn.disabled = !isUnlocked;

        const statusText = isCleared
          ? `✓ ${Number(bestTime).toFixed(1)}s`
          : isUnlocked
          ? "Ready"
          : `🔒 Clear ${meta.number - 1}`;

        btn.innerHTML = `
          <span class="lvl-num">Folio ${meta.roman}</span>
          <span class="lvl-name">${meta.shortName}</span>
          <span class="lvl-status">${statusText}</span>
        `;

        if (isUnlocked) {
          btn.addEventListener("click", () => this.startLevel(meta.number));
        }

        this.levelGrid.appendChild(btn);
      }

      const targetMeta = Levels.LEVEL_META[unlocked - 1];
      const allCleared = this.progress.bestTimes[Levels.TOTAL_LEVELS] !== undefined;
      if (allCleared) {
        this.playCurrentBtn.textContent = `Replay Folio ${targetMeta.roman}`;
      } else if (unlocked > 1) {
        this.playCurrentBtn.textContent = `Continue: Folio ${targetMeta.roman}`;
      } else {
        this.playCurrentBtn.textContent = "Start Folio I";
      }
    }

    loadLevel(levelNum, keepHome = false) {
      this.currentLevelNum = clamp(levelNum, 1, Levels.TOTAL_LEVELS);
      const lvl = Levels.buildLevel(this.currentLevelNum);

      this.state = {
        level: lvl,
        time: 0,
        hp: 3,
        maxHp: 3,
        inkBleed: 0,
        sealsLockedCount: 0,
        currentForce: lvl.currentSchedule[0].force,
        currentLabel: lvl.currentSchedule[0].label,
        surgeWarning: false,
        platforms: lvl.platforms,
        barges: lvl.barges,
        capstans: lvl.capstans,
        rings: lvl.rings,
        couplings: lvl.couplings,
        hazards: lvl.hazards,
        player: {
          x: lvl.spawn.x,
          y: lvl.spawn.y,
          w: 24,
          h: 36,
          vx: 0,
          vy: 0,
          facing: 1,
          onGround: false,
          coyoteTimer: 0,
          invuln: 0,
          cranking: false,
          crankingCapId: null,
          lastSafeX: lvl.spawn.x,
          lastSafeY: lvl.spawn.y,
          standingCarrier: null,
        },
      };

      lvl.updateRings(this.state);
      this.updateRingAlignmentFlags();

      this.particles = [];
      this.floatingTexts = [];
      this.screenShake = 0;
      this.jumpBufferTimer = 0;
      this.mouseDownLeft = false;
      this.mouseDownRight = false;

      if (keepHome) {
        this.mode = "home";
        this.renderHomeGrid();
        this.showOverlay("home");
      } else {
        this.mode = "playing";
        this.overlay.classList.remove("visible");
      }
    }

    showOverlay(kind, reasonText = "") {
      this.overlay.classList.add("visible");
      this.modalCard.classList.remove("modal-fail", "modal-win");

      if (kind === "home") {
        this.levelSelectView.classList.remove("hidden");
        this.resultView.classList.add("hidden");
        this.modalBadge.textContent = "✦ CHRONICLE CAPSTAN ✦";
        this.overlayTitle.textContent = "Select an Illuminated Folio";
        this.overlaySubtitle.textContent =
          "Clear each folio to unlock the next. Lock capstans on crimson wax seals to hold against surges.";
        return;
      }

      this.levelSelectView.classList.add("hidden");
      this.resultView.classList.remove("hidden");
      this.resultSecondaryBtn.classList.add("hidden");

      const s = this.state;
      const dockedCount = s.barges.filter((b) => b.docked).length;
      const alignedCount = s.rings.filter((r) => r.aligned).length;

      this.overlayStats.innerHTML = `
        <div class="stat-chip">Time: ${s.time.toFixed(1)}s</div>
        <div class="stat-chip">Barges: ${dockedCount}/${s.barges.length}</div>
        <div class="stat-chip">Rings: ${alignedCount}/${s.rings.length}</div>
        <div class="stat-chip">Wax Seals: ${s.sealsLockedCount}</div>
      `;

      if (kind === "won") {
        this.modalCard.classList.add("modal-win");
        const meta = Levels.LEVEL_META[this.currentLevelNum - 1];
        const hasNext = this.currentLevelNum < Levels.TOTAL_LEVELS;

        this.modalBadge.textContent = "✦ FOLIO SEALED IN GOLD LEAF ✦";
        this.overlayTitle.textContent = hasNext
          ? `Folio ${meta.roman} Cleared!`
          : "Grand Chronicle Complete!";
        this.overlaySubtitle.textContent = hasNext
          ? `Folio ${Levels.LEVEL_META[this.currentLevelNum].roman} is now unlocked.`
          : "All 10 illuminated folios moored and aligned!";
        this.overlayBody.textContent = hasNext
          ? "Every barge is moored against the shifting current and all coupled puzzle rings are aligned."
          : "You mastered every capstan, surge, and marginalia ink trial across all ten folios.";

        if (hasNext) {
          const nextMeta = Levels.LEVEL_META[this.currentLevelNum];
          this.resultPrimaryBtn.textContent = `Next: Folio ${nextMeta.roman}`;
          this.resultSecondaryBtn.textContent = "Replay Folio";
          this.resultSecondaryBtn.classList.remove("hidden");
        } else {
          this.resultPrimaryBtn.textContent = "Replay Folio X";
        }
      } else if (kind === "lost") {
        this.modalCard.classList.add("modal-fail");
        const meta = Levels.LEVEL_META[this.currentLevelNum - 1];
        this.modalBadge.textContent = "✦ ROUND FAILED ✦";
        this.overlayTitle.textContent = "Try Again";
        this.overlaySubtitle.textContent = reasonText || "Fading marginalia ink overwhelmed the stage.";
        this.overlayBody.textContent = `Folio ${meta.roman} (${meta.shortName}) was lost to the ink. Lock capstans on Crimson Wax Seals before surges hit and watch fading platform timers.`;
        this.resultPrimaryBtn.textContent = "Try Again [R]";
      }
    }

    loop(now) {
      const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
      this.lastFrameTime = now;

      if (this.mode === "playing") {
        this.accumulator += dt;
        while (this.accumulator >= FIXED_DT) {
          this.step(FIXED_DT);
          this.accumulator -= FIXED_DT;
        }
      }

      this.render();
      requestAnimationFrame((t) => this.loop(t));
    }

    findNearestCapstan() {
      const p = this.state.player;
      const pcx = p.x + p.w * 0.5;
      const pcy = p.y + p.h * 0.5;
      let best = null;
      let bestDist = CAPSTAN_REACH;
      for (const cap of this.state.capstans) {
        const d = Math.hypot(pcx - cap.cx, pcy - cap.cy);
        if (d <= bestDist) {
          bestDist = d;
          best = cap;
        }
      }
      return best;
    }

    step(dt) {
      const s = this.state;
      s.time += dt;
      if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 28);
      if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;
      if (s.player.invuln > 0) s.player.invuln = Math.max(0, s.player.invuln - dt);

      this.updateCurrent(dt);
      this.updateFadingPlatforms(dt);

      const prevRingRects = new Map();
      for (const ring of s.rings) {
        ring.platforms.forEach((rp, idx) => {
          prevRingRects.set(`${ring.id}_${idx}`, ring.getPlatformRect(rp));
        });
      }
      const prevBargeX = new Map();
      for (const b of s.barges) prevBargeX.set(b.id, b.x);

      this.updateCapstansAndBarges(dt);
      s.level.updateRings(s);
      this.updateRingAlignmentFlags();

      this.applyCarrierMotion(prevBargeX, prevRingRects);
      this.updatePlayer(dt);
      this.updateHazards(dt);
      this.updateInkBleed(dt);
      this.updateParticlesAndText(dt);
      this.checkWinLose();
    }

    updateCurrent(dt) {
      const s = this.state;
      const sched = s.level.currentSchedule;
      const totalCycle = sched.reduce((acc, seg) => acc + seg.duration, 0);
      const tMod = s.time % totalCycle;

      let elapsed = 0;
      let active = sched[0];
      let nextSeg = sched[1 % sched.length];
      let segRemaining = 0;

      for (let i = 0; i < sched.length; i++) {
        const seg = sched[i];
        if (tMod < elapsed + seg.duration) {
          active = seg;
          nextSeg = sched[(i + 1) % sched.length];
          segRemaining = elapsed + seg.duration - tMod;
          break;
        }
        elapsed += seg.duration;
      }

      const prevLabel = s.currentLabel;
      s.currentForce += (active.force - s.currentForce) * Math.min(1, dt * 4.5);
      s.currentLabel = active.label;
      s.surgeWarning = nextSeg.label === "SURGE!" && segRemaining <= 2.0 && active.label !== "SURGE!";

      if (prevLabel !== "SURGE!" && active.label === "SURGE!") {
        this.sound.playSurgeCue();
        this.screenShake = 4;
        this.spawnFloatingText(WIDTH * 0.5, 118, "CURRENT SURGE!", "#a8281c");
      }
    }

    updateFadingPlatforms(dt) {
      const s = this.state;
      const dormantCutoff = s.level.dormantInkSeconds;
      const anyHalfway = s.barges.some((b) => b.progress >= 0.92);

      for (const p of s.platforms) {
        if (p.kind !== "fading") continue;

        if (dormantCutoff > 0 && s.time < dormantCutoff && !anyHalfway) {
          p.dormant = true;
          p.state = "solid";
          p.phaseProgress = 1;
          continue;
        }

        if (p.dormant) {
          p.dormant = false;
          this.spawnFloatingText(p.x + p.w * 0.5, p.y - 16, "Ink Cycling!", "#a8281c");
        }

        const cycle = p.cycleSolid + p.cycleWarn + p.cycleFaded;
        const activeTime = Math.max(0, s.time - (dormantCutoff > 0 ? Math.min(s.time, dormantCutoff) : 0));
        const t = (activeTime + p.phaseOffset) % cycle;

        if (t < p.cycleSolid) {
          p.state = "solid";
          p.phaseProgress = 1 - t / p.cycleSolid;
        } else if (t < p.cycleSolid + p.cycleWarn) {
          p.state = "warning";
          p.phaseProgress = 1 - (t - p.cycleSolid) / p.cycleWarn;
        } else {
          p.state = "faded";
          p.phaseProgress = (t - p.cycleSolid - p.cycleWarn) / p.cycleFaded;
        }
      }
    }

    updateCapstansAndBarges(dt) {
      const s = this.state;
      const nearCap = this.findNearestCapstan();
      const crankForwardHeld =
        this.keys.has("KeyE") || this.keys.has("KeyJ") || this.keys.has("Enter") || this.mouseDownLeft;
      const crankReverseHeld = this.keys.has("KeyQ") || this.mouseDownRight;

      s.player.cranking = false;
      s.player.crankingCapId = null;

      for (const cap of s.capstans) {
        const barge = s.barges.find((b) => b.id === cap.bargeId);
        if (!barge) continue;

        const isActive = nearCap && nearCap.id === cap.id && !barge.docked;
        const crankingFwd = isActive && crankForwardHeld;
        const crankingRev = isActive && crankReverseHeld && !crankForwardHeld;

        if (crankingFwd || crankingRev) {
          s.player.cranking = true;
          s.player.crankingCapId = cap.id;
          s.player.facing = cap.cx >= s.player.x + s.player.w * 0.5 ? 1 : -1;
        }

        const prevProgress = barge.progress;
        const wasAligned = cap.sealAligned;

        if (barge.docked) {
          barge.vx = 0;
          continue;
        }

        if (crankingFwd) {
          const drag = s.currentForce * 0.14;
          const speed = Math.max(0.11, cap.haulSpeed - drag);
          barge.progress = clamp(barge.progress + speed * dt, 0, 1);
        } else if (crankingRev) {
          barge.progress = clamp(barge.progress - cap.haulSpeed * 0.85 * dt, 0, 1);
        } else {
          const sealAngle = cap.angle % (Math.PI * 0.5);
          const distToSeal = Math.min(sealAngle, Math.PI * 0.5 - sealAngle);
          if (distToSeal <= SEAL_WINDOW_RAD) {
            const nearestQuarter = Math.round(cap.angle / (Math.PI * 0.5)) * (Math.PI * 0.5);
            const targetProgress = clamp(nearestQuarter / (cap.totalRotations * Math.PI * 2), 0, 1);
            barge.progress += (targetProgress - barge.progress) * Math.min(1, dt * 16);
            cap.sealAligned = true;
          } else {
            cap.sealAligned = false;
            const slip = s.currentForce * 0.165;
            barge.progress = clamp(barge.progress - slip * dt, 0, 1);
          }
        }

        cap.angle = barge.progress * cap.totalRotations * Math.PI * 2;
        const sealRem = cap.angle % (Math.PI * 0.5);
        const distSealNow = Math.min(sealRem, Math.PI * 0.5 - sealRem);
        cap.sealAligned = distSealNow <= SEAL_WINDOW_RAD;

        const currentNotch = Math.floor(cap.angle / ((Math.PI * 2) / 12));
        if (currentNotch !== cap.lastNotch) {
          const delta = currentNotch - cap.lastNotch;
          cap.lastNotch = currentNotch;
          if (delta > 0) {
            this.sound.playRatchetTick(currentNotch % 3);
            this.spawnParticles(cap.cx, cap.cy - cap.r, 3, "#f4ce5a", 65);
          } else if (delta < 0 && !crankingFwd) {
            this.sound.playUnlatch();
          }
        }

        if (!wasAligned && cap.sealAligned && !crankingFwd && !crankingRev && barge.progress > 0.04) {
          this.sound.playSealLock();
          s.sealsLockedCount += 1;
          s.inkBleed = Math.max(0, s.inkBleed - 5);
          this.spawnParticles(cap.cx, cap.cy, 12, "#d13a2a", 120);
          this.spawnFloatingText(cap.cx, cap.cy - 42, "WAX SEAL LOCKED! (-5% Ink)", "#2d6a4f");
        }

        const newX = barge.startX + (barge.targetX - barge.startX) * barge.progress;
        barge.vx = (newX - barge.x) / dt;
        barge.x = newX;

        if (barge.progress >= 0.96 && (cap.sealAligned || barge.progress >= 0.995)) {
          barge.progress = 1;
          barge.x = barge.targetX;
          barge.vx = 0;
          barge.docked = true;
          cap.angle = cap.totalRotations * Math.PI * 2;
          cap.sealAligned = true;
          s.inkBleed = Math.max(0, s.inkBleed - 14);
          this.sound.playDockBell();
          this.screenShake = 5;
          this.spawnParticles(barge.x + barge.w * 0.5, barge.y, 20, "#f4ce5a", 150);
          this.spawnFloatingText(barge.x + barge.w * 0.5, barge.y - 34, `${barge.label} DOCKED!`, "#2d6a4f");
        } else if (prevProgress === 0 && barge.progress > 0) {
          this.spawnFloatingText(cap.cx, cap.cy - 46, "Hauling Anchor Chain...", "#221710");
        }
      }
    }

    updateRingAlignmentFlags() {
      for (const ring of this.state.rings) {
        const wasAligned = ring.aligned;
        const worldKeystone = ring.angle + ring.keystoneLocalAngle;
        ring.aligned = Math.abs(angleDiff(worldKeystone, ring.targetWorldAngle)) <= RING_ALIGN_WINDOW_RAD;
        if (!wasAligned && ring.aligned && this.state.time > 0.1) {
          this.sound.playRingAlign();
          this.spawnParticles(ring.cx, ring.cy, 16, "#49e086", 130);
          this.spawnFloatingText(ring.cx, ring.cy - ring.r - 12, `${ring.label} ALIGNED!`, "#2d6a4f");
        }
      }
    }

    applyCarrierMotion(prevBargeX, prevRingRects) {
      const p = this.state.player;
      if (!p.onGround || !p.standingCarrier) return;

      if (p.standingCarrier.type === "barge") {
        const b = this.state.barges.find((item) => item.id === p.standingCarrier.id);
        const oldX = prevBargeX.get(p.standingCarrier.id);
        if (b && oldX !== undefined) {
          p.x += b.x - oldX;
        }
      } else if (p.standingCarrier.type === "ringPlat") {
        const ring = this.state.rings.find((r) => r.id === p.standingCarrier.ringId);
        if (ring) {
          const rp = ring.platforms[p.standingCarrier.idx];
          const oldRect = prevRingRects.get(`${ring.id}_${p.standingCarrier.idx}`);
          if (rp && oldRect) {
            const newRect = ring.getPlatformRect(rp);
            p.x += newRect.x - oldRect.x;
            p.y += newRect.y - oldRect.y;
          }
        }
      }
    }

    collectSolidRects() {
      const list = [];
      for (const plat of this.state.platforms) {
        if (plat.kind === "fading" && plat.state === "faded") continue;
        list.push({ type: "plat", id: plat.id, x: plat.x, y: plat.y, w: plat.w, h: plat.h });
      }
      for (const b of this.state.barges) {
        list.push({ type: "barge", id: b.id, x: b.x - 2, y: b.y, w: b.w + 4, h: 12 });
      }
      for (const ring of this.state.rings) {
        ring.platforms.forEach((rp, idx) => {
          const r = ring.getPlatformRect(rp);
          list.push({ type: "ringPlat", ringId: ring.id, idx, x: r.x, y: r.y, w: r.w, h: r.h });
        });
      }
      return list;
    }

    updatePlayer(dt) {
      const p = this.state.player;
      const moveLeft = this.keys.has("KeyA") || this.keys.has("ArrowLeft");
      const moveRight = this.keys.has("KeyD") || this.keys.has("ArrowRight");

      let dir = 0;
      if (moveLeft) dir -= 1;
      if (moveRight) dir += 1;

      if (dir !== 0) {
        p.vx = dir * MOVE_SPEED;
        p.facing = dir;
      } else {
        p.vx *= Math.pow(0.0005, dt);
        if (Math.abs(p.vx) < 4) p.vx = 0;
      }

      if (p.onGround) {
        p.coyoteTimer = COYOTE_TIME;
      } else if (p.coyoteTimer > 0) {
        p.coyoteTimer -= dt;
      }

      if (this.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
        p.vy = JUMP_VEL;
        p.onGround = false;
        p.coyoteTimer = 0;
        p.standingCarrier = null;
        this.jumpBufferTimer = 0;
        this.sound.playJump();
        this.spawnParticles(p.x + p.w * 0.5, p.y + p.h, 6, "#d4b67d", 75);
      }

      p.vy = Math.min(920, p.vy + GRAVITY * dt);

      const solids = this.collectSolidRects();

      p.x += p.vx * dt;
      p.x = clamp(p.x, 34, WIDTH - 34 - p.w);

      for (const r of solids) {
        if (r.type === "barge" || r.type === "ringPlat") continue;
        if (rectsOverlap(p, r)) {
          if (p.vx > 0) p.x = r.x - p.w;
          else if (p.vx < 0) p.x = r.x + r.w;
          p.vx = 0;
        }
      }

      const wasOnGround = p.onGround;
      const prevBottom = p.y + p.h;
      p.y += p.vy * dt;
      p.onGround = false;
      p.standingCarrier = null;

      if (p.y < HUD_HEIGHT + 4) {
        p.y = HUD_HEIGHT + 4;
        if (p.vy < 0) p.vy = 0;
      }

      for (const r of solids) {
        const isOneWay = r.type === "barge" || r.type === "ringPlat";
        if (isOneWay) {
          if (
            p.vy >= 0 &&
            prevBottom <= r.y + 10 &&
            p.x + p.w > r.x + 2 &&
            p.x < r.x + r.w - 2 &&
            p.y + p.h >= r.y &&
            p.y + p.h <= r.y + r.h + 12
          ) {
            p.y = r.y - p.h;
            if (!wasOnGround && p.vy > 180) this.sound.playLand();
            p.vy = 0;
            p.onGround = true;
            p.standingCarrier = r;
          }
        } else if (rectsOverlap(p, r)) {
          if (p.vy > 0) {
            p.y = r.y - p.h;
            if (!wasOnGround && p.vy > 180) this.sound.playLand();
            p.vy = 0;
            p.onGround = true;
            p.standingCarrier = r;
            if (r.type === "plat" && !r.id.startsWith("fade")) {
              p.lastSafeX = clamp(p.x, r.x + 8, r.x + r.w - p.w - 8);
              p.lastSafeY = r.y - p.h;
            }
          } else if (p.vy < 0) {
            p.y = r.y + r.h;
            p.vy = 0;
          }
        }
      }

      const canal = this.state.level.canal;
      if (p.y + p.h > canal.y + 24) {
        this.damagePlayer(1, "Fell into the Ink Canal!", true);
      }
    }

    updateHazards(dt) {
      const s = this.state;
      const p = s.player;

      for (const h of s.hazards) {
        if (h.kind === "serpent") {
          h.x += h.vx * dt;
          if (h.x <= h.minX) {
            h.x = h.minX;
            h.vx = Math.abs(h.vx);
          } else if (h.x >= h.maxX) {
            h.x = h.maxX;
            h.vx = -Math.abs(h.vx);
          }
        } else if (h.kind === "wisp") {
          h.x = h.baseX + Math.sin(s.time * h.freq + h.phase) * h.ampX;
          h.y = h.baseY + Math.cos(s.time * h.freq * 1.15 + h.phase) * h.ampY;
        }

        if (p.invuln <= 0 && circleRectOverlap(h.x, h.y, h.r, p)) {
          this.damagePlayer(1, "Struck by Marginalia Ink!", false);
          p.vy = -290;
          p.vx = (p.x + p.w * 0.5 < h.x ? -1 : 1) * 210;
        }
      }
    }

    damagePlayer(dmg, text, respawnSafe) {
      const s = this.state;
      const p = s.player;
      s.hp = Math.max(0, s.hp - dmg);
      s.inkBleed = clamp(s.inkBleed + 7, 0, 100);
      p.invuln = 1.25;
      this.screenShake = 8;
      this.sound.playInkHit();
      this.spawnParticles(p.x + p.w * 0.5, p.y + p.h * 0.5, 16, "#171112", 160);
      this.spawnFloatingText(p.x + p.w * 0.5, p.y - 16, text, "#a8281c");

      if (respawnSafe && s.hp > 0) {
        p.x = p.lastSafeX;
        p.y = p.lastSafeY - 8;
        p.vx = 0;
        p.vy = 0;
      }
    }

    updateInkBleed(dt) {
      const s = this.state;
      const dormant = s.level.dormantInkSeconds;
      if (dormant > 0 && s.time < dormant) return;
      s.inkBleed = clamp(s.inkBleed + s.level.inkBleedRate * dt, 0, 100);
    }

    checkWinLose() {
      const s = this.state;
      if (s.hp <= 0) {
        this.mode = "lost";
        this.sound.playDefeat();
        this.showOverlay("lost", "All three Quill Seals were shattered by marginalia ink.");
        return;
      }
      if (s.inkBleed >= 100) {
        this.mode = "lost";
        this.sound.playDefeat();
        this.showOverlay("lost", "Fading marginalia ink overwhelmed the manuscript page.");
        return;
      }

      const allDocked = s.barges.every((b) => b.docked);
      const allAligned = s.rings.every((r) => r.aligned);
      if (allDocked && allAligned) {
        this.mode = "won";
        const prevBest = this.progress.bestTimes[this.currentLevelNum];
        if (prevBest === undefined || s.time < prevBest) {
          this.progress.bestTimes[this.currentLevelNum] = Number(s.time.toFixed(1));
        }
        if (this.currentLevelNum >= this.progress.unlockedUpTo && this.currentLevelNum < Levels.TOTAL_LEVELS) {
          this.progress.unlockedUpTo = this.currentLevelNum + 1;
        }
        this.saveProgress();
        this.sound.playVictory();
        this.showOverlay("won");
      }
    }

    spawnParticles(x, y, count, color, speed) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.75);
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 35,
          life: 0.4 + Math.random() * 0.35,
          maxLife: 0.75,
          r: 2 + Math.random() * 2.5,
          color,
        });
      }
    }

    spawnFloatingText(x, y, text, color) {
      this.floatingTexts.push({
        x: clamp(x, 120, WIDTH - 120),
        y,
        text,
        color,
        life: 1.55,
        maxLife: 1.55,
      });
    }

    updateParticlesAndText(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 320 * dt;
        pt.life -= dt;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y -= 24 * dt;
        ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }
    }

    render() {
      const ctx = this.ctx;
      const s = this.state;

      ctx.save();
      if (this.screenShake > 0) {
        const sx = (Math.random() - 0.5) * this.screenShake;
        const sy = (Math.random() - 0.5) * this.screenShake;
        ctx.translate(sx, sy);
      }

      ctx.drawImage(this.parchmentBg, 0, 0);

      Sprites.drawCanal(ctx, s.level.canal, s.currentForce, s.currentLabel, s.time);
      for (const b of s.barges) {
        Sprites.drawMooringTarget(ctx, b.mooringX, b.mooringY, b.docked, s.time);
      }

      for (const c of s.couplings) {
        const from =
          c.fromType === "capstan"
            ? s.capstans.find((x) => x.id === c.fromId)
            : s.rings.find((x) => x.id === c.fromId);
        const to =
          c.toType === "ring"
            ? s.rings.find((x) => x.id === c.toId)
            : s.capstans.find((x) => x.id === c.toId);
        if (from && to) {
          const active =
            (c.fromType === "capstan" && s.player.crankingCapId === from.id) ||
            (to.momentum !== undefined && Math.abs(to.momentum) > 0.0004);
          Sprites.drawGearCoupling(ctx, from.cx, from.cy, to.cx, to.cy, active, s.time);
        }
      }

      for (const ring of s.rings) {
        Sprites.drawPuzzleRing(ctx, ring, s.time);
      }

      for (const plat of s.platforms) {
        Sprites.drawPlatform(ctx, plat, s.time);
      }

      for (const b of s.barges) {
        Sprites.drawBarge(ctx, b, s.time);
      }

      const nearCap = this.findNearestCapstan();
      for (const cap of s.capstans) {
        const barge = s.barges.find((b) => b.id === cap.bargeId);
        const isNear = nearCap && nearCap.id === cap.id && !barge.docked;
        const isCranking = s.player.crankingCapId === cap.id;
        Sprites.drawCapstan(ctx, cap, barge, isNear, isCranking, s.time);
      }

      for (const haz of s.hazards) {
        Sprites.drawInkHazard(ctx, haz, s.time);
      }

      Sprites.drawPlayer(ctx, s.player, s.time);

      for (const pt of this.particles) {
        ctx.save();
        ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (const ft of this.floatingTexts) {
        ctx.save();
        ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
        ctx.font = "bold 13px Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#fff8e8";
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      Sprites.drawMarginaliaEncroachment(ctx, s.inkBleed, WIDTH, HEIGHT, s.time);

      ctx.restore();

      this.renderHud(ctx);
    }

    renderHud(ctx) {
      const s = this.state;
      ctx.save();

      const hudGrad = ctx.createLinearGradient(0, 0, 0, HUD_HEIGHT);
      hudGrad.addColorStop(0, "#2c1e14");
      hudGrad.addColorStop(1, "#1b120c");
      ctx.fillStyle = hudGrad;
      ctx.fillRect(0, 0, WIDTH, HUD_HEIGHT);

      ctx.strokeStyle = "#c9962c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, HUD_HEIGHT);
      ctx.lineTo(WIDTH, HUD_HEIGHT);
      ctx.stroke();

      // 1. Level Title + Quill Seals
      ctx.fillStyle = "#f4ce5a";
      ctx.font = "bold 13px Georgia, serif";
      ctx.textAlign = "left";
      ctx.fillText(`${s.level.title} (${s.level.number}/${Levels.TOTAL_LEVELS})`, 16, 23);

      ctx.fillStyle = "#e8d6b3";
      ctx.font = "11px Georgia, serif";
      ctx.fillText("Quill Seals:", 16, 46);
      for (let i = 0; i < s.maxHp; i++) {
        const sx = 92 + i * 22;
        const sy = 42;
        ctx.beginPath();
        ctx.arc(sx, sy, 7.5, 0, Math.PI * 2);
        ctx.fillStyle = i < s.hp ? "#c42c1f" : "#3d2c20";
        ctx.fill();
        ctx.strokeStyle = i < s.hp ? "#f4ce5a" : "#6c523b";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // 2. River Current Gauge
      const curX = 315;
      ctx.fillStyle = "#e8d6b3";
      ctx.font = "bold 11px Georgia, serif";
      ctx.fillText("RIVER CURRENT", curX, 21);

      const isSurge = s.currentLabel === "SURGE!";
      ctx.fillStyle = isSurge ? "#ff6854" : s.surgeWarning ? "#f4ce5a" : "#9bd0ff";
      ctx.font = "bold 12px Consolas, monospace";
      const curText = s.surgeWarning ? `${s.currentLabel} (SURGE SOON)` : s.currentLabel;
      ctx.fillText(curText, curX, 41);

      ctx.fillStyle = "#39271b";
      ctx.fillRect(curX, 48, 140, 6);
      ctx.fillStyle = isSurge ? "#e03e2d" : "#4a92cf";
      ctx.fillRect(curX, 48, 140 * clamp(s.currentForce / 0.85, 0, 1), 6);

      // 3. Barges & Rings Status
      const objX = 492;
      const dockedCount = s.barges.filter((b) => b.docked).length;
      ctx.fillStyle = "#e8d6b3";
      ctx.font = "bold 11px Georgia, serif";
      ctx.fillText(`BARGES MOORED: ${dockedCount}/${s.barges.length}`, objX, 21);

      ctx.font = "bold 11px Consolas, monospace";
      s.rings.forEach((ring, i) => {
        const rx = objX + i * 50;
        const ry = 31;
        ctx.fillStyle = ring.aligned ? "#2d6a4f" : "#3c2b1e";
        ctx.fillRect(rx, ry, 44, 21);
        ctx.strokeStyle = ring.aligned ? "#69e89b" : "#8b673c";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(rx, ry, 44, 21);
        ctx.fillStyle = ring.aligned ? "#ffffff" : "#e3cfa8";
        ctx.textAlign = "center";
        ctx.fillText(ring.aligned ? `${ring.label}✓` : ring.label, rx + 22, ry + 14);
      });
      ctx.textAlign = "left";

      // 4. Marginalia Ink Bleed Meter
      const inkX = 696;
      ctx.fillStyle = "#e8d6b3";
      ctx.font = "bold 11px Georgia, serif";
      const dormantRem = Math.max(0, Math.ceil(s.level.dormantInkSeconds - s.time));
      const inkLabel =
        dormantRem > 0
          ? `INK BLEED: DORMANT (${dormantRem}s)`
          : `MARGINALIA INK BLEED: ${Math.round(s.inkBleed)}%`;
      ctx.fillText(inkLabel, inkX, 22);

      ctx.fillStyle = "#3a291c";
      ctx.fillRect(inkX, 31, 210, 18);
      const bleedRatio = clamp(s.inkBleed / 100, 0, 1);
      ctx.fillStyle = s.inkBleed > 75 ? "#d13a2a" : "#1b1417";
      ctx.fillRect(inkX + 2, 33, 206 * bleedRatio, 14);
      ctx.strokeStyle = "#c9962c";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(inkX, 31, 210, 18);

      // 5. Home, Restart & Audio HUD Buttons
      for (const btn of this.hudButtons) {
        const hovered =
          this.mousePos.x >= btn.x &&
          this.mousePos.x <= btn.x + btn.w &&
          this.mousePos.y >= btn.y &&
          this.mousePos.y <= btn.y + btn.h;

        ctx.fillStyle = btn.id === "home" ? (hovered ? "#9e291d" : "#7c1e15") : hovered ? "#4f3723" : "#342316";
        ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
        ctx.strokeStyle = btn.id === "home" ? "#f4ce5a" : "#9c7438";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(btn.x, btn.y, btn.w, btn.h);

        let text = btn.label;
        if (btn.id === "mute") text = this.sound.muted ? "Muted [M]" : "Audio [M]";

        ctx.fillStyle = "#fff3d6";
        ctx.font = "bold 11px Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillText(text, btn.x + btn.w * 0.5, btn.y + 21);
      }

      ctx.restore();
    }
  }

  root.addEventListener("DOMContentLoaded", () => {
    NS.game = new ChronicleGame();
  });
})(window);
