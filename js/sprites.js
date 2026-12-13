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

