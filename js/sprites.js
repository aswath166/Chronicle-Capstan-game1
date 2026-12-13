(function (root) {
  "use strict";

  const NS = (root.ChronicleCapstan = root.ChronicleCapstan || {});

  const PALETTE = {
    vellumLight: "#f6ebd0",
    vellumMid: "#ead6a9",
    vellumDark: "#d4b67d",
    ink: "#221710",
    inkSoft: "#4e3928",
    vermilion: "#a8281c",
    vermilionBright: "#d13a2a",
    gold: "#c9962c",
    goldBright: "#f4ce5a",
    lapis: "#1f4e78",
    lapisLight: "#3b76a8",
    emerald: "#2d6a4f",
  };

  function createParchmentCache(width, height) {
    const off = document.createElement("canvas");
    off.width = width;
    off.height = height;
    const ctx = off.getContext("2d");

    // Base vellum gradient
    const bg = ctx.createRadialGradient(width * 0.5, height * 0.48, 80, width * 0.5, height * 0.5, width * 0.72);
    bg.addColorStop(0, PALETTE.vellumLight);
    bg.addColorStop(0.7, PALETTE.vellumMid);
    bg.addColorStop(1, "#caa86c");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Subtle paper grain & speckles (deterministic pseudo-random)
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 1800; i++) {
      const x = rand() * width;
      const y = rand() * height;
      const r = 0.6 + rand() * 1.4;
      ctx.fillStyle = rand() > 0.5 ? "rgba(110, 75, 38, 0.05)" : "rgba(255, 250, 236, 0.09)";
      ctx.fillRect(x, y, r, r);
    }

    // Faint calligraphy ruling lines across manuscript body
    ctx.strokeStyle = "rgba(130, 88, 48, 0.09)";
    ctx.lineWidth = 1;
    for (let y = 92; y < height - 50; y += 26) {
      ctx.beginPath();
      ctx.moveTo(42, y);
      ctx.lineTo(width - 42, y);
      ctx.stroke();
    }

    // Double rubricated manuscript frame
    ctx.strokeStyle = "rgba(168, 40, 28, 0.55)";
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 16, width - 40, height - 32);

    ctx.strokeStyle = "rgba(201, 150, 44, 0.7)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(26, 22, width - 52, height - 44);

    // Illuminated corner medallions
    const corners = [
      [30, 26],
      [width - 30, 26],
      [30, height - 26],
      [width - 30, height - 26],
    ];
    corners.forEach(([cx, cy]) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.vermilion;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.lapis;
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Subtle botanical marginalia vines along left & right inner margins
    ctx.strokeStyle = "rgba(62, 85, 52, 0.22)";
    ctx.lineWidth = 1.5;
    [34, width - 34].forEach((mx, side) => {
      ctx.beginPath();
      for (let y = 90; y <= height - 90; y += 12) {
        const offset = Math.sin(y * 0.05 + side) * 5;
        if (y === 90) ctx.moveTo(mx + offset, y);
        else ctx.lineTo(mx + offset, y);
      }
      ctx.stroke();
    });

    return off;
  }

  function drawGearTeeth(ctx, cx, cy, outerR, innerR, teeth, angle, fill, stroke) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.beginPath();
    const step = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const a1 = a0 + step * 0.22;
      const a2 = a0 + step * 0.34;
      const a3 = a0 + step * 0.66;
      const a4 = a0 + step * 0.78;
      if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      ctx.lineTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR);
      ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      ctx.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
      ctx.lineTo(Math.cos(a4) * innerR, Math.sin(a4) * innerR);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  function drawPlatform(ctx, plat, time) {
    if (plat.kind === "fading") {
      // Phase states: solid, warning, faded
      const alpha = plat.state === "solid" ? 1 : plat.state === "warning" ? 0.52 + 0.3 * Math.sin(time * 26) : 0.18;
      ctx.save();
      ctx.globalAlpha = alpha;

      if (plat.state === "faded") {
        ctx.setLineDash([6, 5]);
        ctx.strokeStyle = PALETTE.inkSoft;
        ctx.lineWidth = 2;
        ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(34, 23, 16, 0.08)";
        ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
      } else {
        const grad = ctx.createLinearGradient(plat.x, plat.y, plat.x, plat.y + plat.h);
        grad.addColorStop(0, plat.state === "warning" ? "#5a3228" : "#251c1b");
        grad.addColorStop(1, "#130e0d");
        ctx.fillStyle = grad;
        ctx.fillRect(plat.x, plat.y, plat.w, plat.h);

        ctx.strokeStyle = plat.state === "warning" ? PALETTE.vermilionBright : PALETTE.gold;
        ctx.lineWidth = 2;
        ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);

        // Ink droplet fringe underneath
        ctx.fillStyle = "#191211";
        for (let dx = 10; dx < plat.w - 8; dx += 18) {
          const dropLen = 4 + Math.sin(time * 4 + dx) * 2.5;
          ctx.beginPath();
          ctx.arc(plat.x + dx, plat.y + plat.h + dropLen * 0.6, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Small ink-cycle bar above fading platform
      if (!plat.dormant) {
        const barW = Math.min(48, plat.w * 0.6);
        const bx = plat.x + (plat.w - barW) * 0.5;
        const by = plat.y - 8;
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = "rgba(34,23,16,0.35)";
        ctx.fillRect(bx, by, barW, 4);
        ctx.fillStyle = plat.state === "faded" ? "#998569" : plat.state === "warning" ? PALETTE.vermilionBright : PALETTE.goldBright;
        ctx.fillRect(bx, by, barW * Math.max(0, Math.min(1, plat.phaseProgress || 0)), 4);
      }

      ctx.restore();
      return;
    }

    // Solid illuminated masonry/parchment ledge
    ctx.save();
    const grad = ctx.createLinearGradient(plat.x, plat.y, plat.x, plat.y + plat.h);
    grad.addColorStop(0, "#d7ba83");
    grad.addColorStop(0.25, "#be9a5b");
    grad.addColorStop(1, "#8d6836");
    ctx.fillStyle = grad;
    ctx.fillRect(plat.x, plat.y, plat.w, plat.h);

    // Gilded top cap
    ctx.fillStyle = PALETTE.goldBright;
    ctx.fillRect(plat.x, plat.y, plat.w, 4);

    // Border & stone block seams
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);

    ctx.strokeStyle = "rgba(34, 23, 16, 0.28)";
    ctx.lineWidth = 1;
    for (let sx = plat.x + 36; sx < plat.x + plat.w - 10; sx += 36) {
      ctx.beginPath();
      ctx.moveTo(sx, plat.y + 4);
      ctx.lineTo(sx, plat.y + plat.h);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCanal(ctx, canal, currentForce, currentLabel, time) {
    const { x, y, w, h } = canal;
    ctx.save();

    // Water gradient (lapis lazuli illuminated pigment)
    const waterGrad = ctx.createLinearGradient(x, y, x, y + h);
    waterGrad.addColorStop(0, "#2d689b");
    waterGrad.addColorStop(0.4, "#1e4b73");
    waterGrad.addColorStop(1, "#122f4b");
    ctx.fillStyle = waterGrad;
    ctx.fillRect(x, y, w, h);

    // Animated water ripples & current flow chevrons
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    const flowDir = currentForce >= 0 ? -1 : 1; // positive current pushes barges left (-x)
    const flowSpeed = 32 + Math.abs(currentForce) * 160;
    const shift = (time * flowSpeed * flowDir) % 72;

    ctx.strokeStyle = currentLabel === "SURGE!" ? "rgba(255, 224, 150, 0.42)" : "rgba(218, 239, 255, 0.28)";
    ctx.lineWidth = 2;
    for (let wx = x - 72; wx < x + w + 72; wx += 72) {
      const px = wx + shift;
      // Wave crest
      ctx.beginPath();
      ctx.moveTo(px, y + 10);
      ctx.quadraticCurveTo(px + 18, y + 3, px + 36, y + 10);
      ctx.quadraticCurveTo(px + 54, y + 17, px + 72, y + 10);
      ctx.stroke();

      // Current chevron arrow
      const cy = y + 36;
      const dir = flowDir;
      ctx.beginPath();
      ctx.moveTo(px + 28 - dir * 7, cy - 6);
      ctx.lineTo(px + 28 + dir * 7, cy);
      ctx.lineTo(px + 28 - dir * 7, cy + 6);
      ctx.stroke();
    }
    ctx.restore();

    // Gold/Ink canal rim
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    ctx.restore();
  }

  function drawMooringTarget(ctx, x, y, docked, time) {
    ctx.save();
    const pulse = 0.7 + 0.3 * Math.sin(time * 4.5);
    ctx.strokeStyle = docked ? "#49c97b" : `rgba(244, 206, 90, ${pulse})`;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(x, y - 48);
    ctx.lineTo(x, y + 12);
    ctx.stroke();
    ctx.setLineDash([]);

    // Mooring post & banner
    ctx.fillStyle = "#5c3c22";
    ctx.fillRect(x - 5, y - 42, 10, 48);
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - 5, y - 42, 10, 48);

    ctx.fillStyle = docked ? PALETTE.emerald : PALETTE.vermilion;
    ctx.beginPath();
    ctx.moveTo(x + 5, y - 40);
    ctx.lineTo(x + 30, y - 33);
    ctx.lineTo(x + 5, y - 26);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawBarge(ctx, barge, time) {
    const bob = Math.sin(time * 3.1 + barge.id.length) * 2.2;
    const bx = barge.x;
    const by = barge.y + bob;
    const w = barge.w;
    const h = barge.h;

    ctx.save();

    // Wake foam when moving
    if (Math.abs(barge.vx) > 4) {
      ctx.fillStyle = "rgba(232, 245, 255, 0.45)";
      const wakeX = barge.vx > 0 ? bx - 10 : bx + w + 4;
      ctx.beginPath();
      ctx.ellipse(wakeX, by + h - 4, 12, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hull
    ctx.beginPath();
    ctx.moveTo(bx + 12, by + h);
    ctx.lineTo(bx + w - 12, by + h);
    ctx.lineTo(bx + w + 4, by + 8);
    ctx.lineTo(bx - 4, by + 8);
    ctx.closePath();
    const hullGrad = ctx.createLinearGradient(bx, by, bx, by + h);
    hullGrad.addColorStop(0, "#7b4e29");
    hullGrad.addColorStop(1, "#442814");
    ctx.fillStyle = hullGrad;
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Solid deck top (walkable)
    ctx.fillStyle = barge.docked ? "#54a86e" : PALETTE.gold;
    ctx.fillRect(bx - 2, by, w + 4, 8);
    ctx.strokeStyle = PALETTE.ink;
    ctx.strokeRect(bx - 2, by, w + 4, 8);

    // Ornate cargo scroll & chest on deck center-back (visual depth, doesn't block player)
    const cx = bx + w * 0.5;
    ctx.fillStyle = "#c9a86a";
    ctx.fillRect(cx - 22, by - 14, 24, 14);
    ctx.strokeRect(cx - 22, by - 14, 24, 14);
    ctx.fillStyle = barge.docked ? "#4ad682" : PALETTE.vermilion;
    ctx.beginPath();
    ctx.arc(cx + 16, by - 8, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bow shackle ring
    ctx.strokeStyle = "#d9d0bd";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(bx + (barge.chainSide === "left" ? 4 : w - 4), by + 16, 5, 0, Math.PI * 2);
    ctx.stroke();

    // Progress label above barge
    const pct = Math.round(barge.progress * 100);
    ctx.font = "bold 11px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(barge.docked ? `${barge.label} • DOCKED` : `${barge.label} (${pct}%)`, cx, by - 22);

    ctx.restore();
  }

  function drawGearCoupling(ctx, x1, y1, x2, y2, active, time) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = active ? "rgba(244, 206, 90, 0.85)" : "rgba(84, 58, 35, 0.35)";
    ctx.lineWidth = active ? 3 : 2;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = active ? -time * 42 : 0;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawPuzzleRing(ctx, ring, time) {
    const { cx, cy, r, angle, aligned, platforms } = ring;
    ctx.save();

    // Outer gear teeth
    drawGearTeeth(
      ctx,
      cx,
      cy,
      r + 8,
      r - 2,
      ring.teeth || 24,
      angle,
      aligned ? "#d8a83c" : "#9c7438",
      PALETTE.ink
    );

    // Ring track body
    ctx.beginPath();
    ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
    ctx.arc(cx, cy, r - 22, 0, Math.PI * 2, true);
    ctx.fillStyle = aligned ? "#ebd494" : "#d8be89";
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner astrolabe cross-spokes
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.strokeStyle = "rgba(56, 37, 20, 0.45)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
      ctx.lineTo(Math.cos(a) * (r - 22), Math.sin(a) * (r - 22));
      ctx.stroke();
    }

    // Keystone Seal Emblem on the rotating ring (aligned when at top: -PI/2 local -> targetAngle)
    const kx = Math.cos(ring.keystoneLocalAngle) * (r - 12);
    const ky = Math.sin(ring.keystoneLocalAngle) * (r - 12);
    ctx.fillStyle = aligned ? "#34b86b" : PALETTE.vermilion;
    ctx.beginPath();
    ctx.arc(kx, ky, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.goldBright;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Fixed Target Alignment Socket at top of ring (targetWorldAngle)
    const tx = cx + Math.cos(ring.targetWorldAngle) * (r + 14);
    const ty = cy + Math.sin(ring.targetWorldAngle) * (r + 14);
    ctx.fillStyle = aligned ? "#49e086" : PALETTE.goldBright;
    ctx.beginPath();
    ctx.moveTo(tx, ty + 8);
    ctx.lineTo(tx - 7, ty - 5);
    ctx.lineTo(tx + 7, ty - 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Center hub
    ctx.fillStyle = aligned ? "#2d6a4f" : "#5e3e22";
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#fff5dc";
    ctx.font = "bold 10px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(ring.label, cx, cy);

    // Draw solid carried rim platforms
    platforms.forEach((p) => {
      const worldRect = ring.getPlatformRect(p);
      ctx.fillStyle = aligned ? "#d7aa3d" : "#b88940";
      ctx.fillRect(worldRect.x, worldRect.y, worldRect.w, worldRect.h);
      ctx.fillStyle = PALETTE.goldBright;
      ctx.fillRect(worldRect.x, worldRect.y, worldRect.w, 3);
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(worldRect.x, worldRect.y, worldRect.w, worldRect.h);
    });

    ctx.restore();
  }

  function drawCapstan(ctx, cap, barge, isNear, isCranking, time) {
    const { cx, cy, r, angle, sealAligned, label } = cap;
    ctx.save();

    // Anchor chain linking capstan drum to barge
    if (barge) {
      const bargeAttachX = barge.x + (barge.chainSide === "left" ? 4 : barge.w - 4);
      const bargeAttachY = barge.y + 16;
      ctx.strokeStyle = "#3b2c20";
      ctx.lineWidth = 3.5;
      ctx.setLineDash([6, 4]);
      ctx.lineDashOffset = -barge.progress * 90;
      ctx.beginPath();
      ctx.moveTo(cx, cy + 4);
      // Slight catenary droop when unstrained
      const midX = (cx + bargeAttachX) * 0.5;
      const midY = Math.max(cy, bargeAttachY) + 18 * (1 - barge.progress * 0.6);
      ctx.quadraticCurveTo(midX, midY, bargeAttachX, bargeAttachY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Wooden pedestal legs
    ctx.fillStyle = "#5c3c22";
    ctx.fillRect(cx - 18, cy + 10, 8, cap.floorY - (cy + 10));
    ctx.fillRect(cx + 10, cy + 10, 8, cap.floorY - (cy + 10));
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(cx - 18, cy + 10, 8, cap.floorY - (cy + 10));
    ctx.strokeRect(cx + 10, cy + 10, 8, cap.floorY - (cy + 10));

    // Alignment glow aura
    if (sealAligned) {
      ctx.beginPath();
      ctx.arc(cx, cy, r + 13 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(244, 206, 90, 0.85)";
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (isNear) {
      ctx.beginPath();
      ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(168, 40, 28, 0.45)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Ratchet gear wheel (12 teeth)
    drawGearTeeth(ctx, cx, cy, r + 4, r - 4, 12, angle, "#b7883e", PALETTE.ink);

    // Parchment drum face
    ctx.beginPath();
    ctx.arc(cx, cy, r - 6, 0, Math.PI * 2);
    ctx.fillStyle = "#f2e1b8";
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Rotating spokes & 4 Cardinal Crimson Wax Seals (at 0, 90, 180, 270 deg)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.strokeStyle = "#6e4b2a";
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * (r - 6), Math.sin(a) * (r - 6));
      ctx.stroke();

      // Crimson Wax Seal on each spoke rim
      const sx = Math.cos(a) * (r - 11);
      const sy = Math.sin(a) * (r - 11);
      ctx.fillStyle = sealAligned ? "#d93829" : PALETTE.vermilion;
      ctx.beginPath();
      ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.goldBright;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
    ctx.restore();

    // Center capstan boss
    ctx.fillStyle = "#3f2a19";
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();

    // Top Brass Pawl & Alignment Arch (12 o'clock)
    const pawlDip = isCranking ? Math.sin(time * 28) * 3 : sealAligned ? 3 : 0;
    ctx.fillStyle = sealAligned ? "#49c97b" : PALETTE.goldBright;
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy - r - 12);
    ctx.lineTo(cx + 8, cy - r - 12);
    ctx.lineTo(cx, cy - r - 1 + pawlDip);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Label & Prompt
    ctx.textAlign = "center";
    ctx.font = "bold 11px Georgia, serif";
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(label, cx, cy - r - 20);

    if (sealAligned) {
      ctx.font = "bold 10px Georgia, serif";
      ctx.fillStyle = PALETTE.emerald;
      ctx.fillText("SEAL LOCKED", cx, cy + r + 15);
    }

    if (isNear) {
      const promptY = cy - r - 35;
      ctx.fillStyle = "rgba(34, 23, 16, 0.88)";
      ctx.fillRect(cx - 72, promptY - 12, 144, 17);
      ctx.strokeStyle = PALETTE.goldBright;
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 72, promptY - 12, 144, 17);
      ctx.fillStyle = "#fff4d9";
      ctx.font = "bold 10px Consolas, monospace";
      ctx.fillText("[E / Hold Click] Crank", cx, promptY);
    }

    ctx.restore();
  }

  function drawInkHazard(ctx, haz, time) {
    ctx.save();
    if (haz.kind === "serpent") {
      const x = haz.x;
      const y = haz.y;
      const dir = haz.vx >= 0 ? 1 : -1;

      // Trailing ink blobs
      for (let i = 3; i >= 0; i--) {
        const tx = x - dir * i * 9;
        const ty = y + Math.sin(time * 9 + i * 1.1) * 3;
        const rad = 11 - i * 2;
        ctx.fillStyle = i === 0 ? "#171112" : "rgba(25, 17, 19, 0.82)";
        ctx.beginPath();
        ctx.arc(tx, ty, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glowing amber eyes
      ctx.fillStyle = "#ffcb47";
      ctx.beginPath();
      ctx.arc(x + dir * 4, y - 2, 2.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (haz.kind === "wisp") {
      const pulse = 1 + 0.14 * Math.sin(time * 6 + haz.phase);
      const r = haz.r * pulse;
      const grad = ctx.createRadialGradient(haz.x, haz.y, 2, haz.x, haz.y, r + 8);
      grad.addColorStop(0, "#120c0e");
      grad.addColorStop(0.65, "rgba(28, 17, 22, 0.92)");
      grad.addColorStop(1, "rgba(168, 40, 28, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(haz.x, haz.y, r + 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ff5940";
      ctx.beginPath();
      ctx.arc(haz.x - 4, haz.y - 2, 2.2, 0, Math.PI * 2);
      ctx.arc(haz.x + 4, haz.y - 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPlayer(ctx, p, time) {
    ctx.save();
    if (p.invuln > 0 && Math.floor(time * 18) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    const cx = p.x + p.w * 0.5;
    const bottom = p.y + p.h;
    ctx.translate(cx, bottom);
    ctx.scale(p.facing, 1);

    const walkCycle = p.onGround && Math.abs(p.vx) > 15 ? Math.sin(time * 16) : 0;
    const crankCycle = p.cranking ? Math.sin(time * 18) * 4 : 0;

    // Boots
    ctx.fillStyle = "#2b1c12";
    ctx.fillRect(-7 + walkCycle * 4, -7, 6, 7);
    ctx.fillRect(1 - walkCycle * 4, -7, 6, 7);

    // Tunic & Vermilion Scribe Cloak
    ctx.fillStyle = "#274d6e";
    ctx.fillRect(-9, -23, 18, 17);

    ctx.fillStyle = PALETTE.vermilion;
    ctx.beginPath();
    ctx.moveTo(-11, -24);
    ctx.lineTo(8, -24);
    ctx.lineTo(10, -8);
    ctx.lineTo(-13, -7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Gold sash
    ctx.fillStyle = PALETTE.goldBright;
    ctx.fillRect(-9, -14, 18, 3);

    // Head & Hood
    ctx.fillStyle = "#f2d6b3";
    ctx.beginPath();
    ctx.arc(1, -29, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Scribe hood + feather quill
    ctx.fillStyle = PALETTE.vermilion;
    ctx.beginPath();
    ctx.arc(-1, -30, 8, Math.PI * 0.75, Math.PI * 1.95);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "#fff4d9";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-4, -35);
    ctx.quadraticCurveTo(-11, -43, -15, -40);
    ctx.stroke();

    // Eye
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.arc(4.5, -29.5, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Arm (reaches forward when cranking)
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(2, -20);
    ctx.lineTo(11 + crankCycle, p.cranking ? -21 : -13);
    ctx.stroke();

    ctx.restore();
  }

  function drawMarginaliaEncroachment(ctx, bleedPct, width, height, time) {
    if (bleedPct <= 1) return;
    const t = Math.min(1, bleedPct / 100);
    const creep = 14 + t * 88;

    ctx.save();
    // Dark ink border creep around edges
    const leftGrad = ctx.createLinearGradient(0, 0, creep, 0);
    leftGrad.addColorStop(0, `rgba(18, 12, 14, ${0.42 + t * 0.48})`);
    leftGrad.addColorStop(1, "rgba(18, 12, 14, 0)");
    ctx.fillStyle = leftGrad;
    ctx.fillRect(0, 0, creep, height);

    const rightGrad = ctx.createLinearGradient(width, 0, width - creep, 0);
    rightGrad.addColorStop(0, `rgba(18, 12, 14, ${0.42 + t * 0.48})`);
    rightGrad.addColorStop(1, "rgba(18, 12, 14, 0)");
    ctx.fillStyle = rightGrad;
    ctx.fillRect(width - creep, 0, creep, height);

    // Animated ink tendrils creeping inward along borders
    ctx.fillStyle = "rgba(22, 14, 16, 0.75)";
    for (let y = 80; y < height - 40; y += 54) {
      const sway = Math.sin(time * 2.2 + y * 0.05) * 8;
      const len = 8 + t * 44 + sway;
      ctx.beginPath();
      ctx.moveTo(0, y - 6);
      ctx.quadraticCurveTo(len * 0.7, y, len, y + 3);
      ctx.quadraticCurveTo(len * 0.5, y + 8, 0, y + 9);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(width, y + 18);
      ctx.quadraticCurveTo(width - len * 0.7, y + 22, width - len, y + 25);
      ctx.quadraticCurveTo(width - len * 0.5, y + 30, width, y + 31);
      ctx.fill();
    }
    ctx.restore();
  }

  NS.Sprites = {
    PALETTE,
    createParchmentCache,
    drawPlatform,
    drawCanal,
    drawMooringTarget,
    drawBarge,
    drawGearCoupling,
    drawPuzzleRing,
    drawCapstan,
    drawInkHazard,
    drawPlayer,
    drawMarginaliaEncroachment,
  };
})(window);
