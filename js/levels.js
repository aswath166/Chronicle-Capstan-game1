(function (root) {
  "use strict";

  const NS = (root.ChronicleCapstan = root.ChronicleCapstan || {});

  const LEVEL_META = [
    { number: 1, roman: "I", shortName: "Wharf", title: "Folio I: Apprentice's Wharf" },
    { number: 2, roman: "II", shortName: "Moorings", title: "Folio II: Twin Moorings" },
    { number: 3, roman: "III", shortName: "Gear Train", title: "Folio III: Dual Gear Train" },
    { number: 4, roman: "IV", shortName: "Serpents", title: "Folio IV: Serpents in Margin" },
    { number: 5, roman: "V", shortName: "Triad", title: "Folio V: Astrolabe Triad" },
    { number: 6, roman: "VI", shortName: "Rising Tide", title: "Folio VI: Rising Tide" },
    { number: 7, roman: "VII", shortName: "Aqueduct", title: "Folio VII: Triple Aqueduct" },
    { number: 8, roman: "VIII", shortName: "Phantom Ink", title: "Folio VIII: Phantom Script" },
    { number: 9, roman: "IX", shortName: "Iron Gale", title: "Folio IX: Gale of Iron Gall" },
    { number: 10, roman: "X", shortName: "Chronicle", title: "Folio X: Grand Chronicle" },
  ];

  function createPuzzleRing(cfg) {
    return {
      id: cfg.id,
      label: cfg.label,
      cx: cfg.cx,
      cy: cfg.cy,
      r: cfg.r,
      teeth: cfg.teeth || 24,
      angle: cfg.startAngle,
      startAngle: cfg.startAngle,
      keystoneLocalAngle: cfg.keystoneLocalAngle ?? -Math.PI * 0.5,
      targetWorldAngle: cfg.targetWorldAngle ?? -Math.PI * 0.5,
      aligned: false,
      momentum: 0,
      platforms: cfg.platforms || [],
      getPlatformRect(p) {
        const a = this.angle + p.offsetAngle;
        const px = this.cx + Math.cos(a) * (this.r + (p.radialOffset || 6));
        const py = this.cy + Math.sin(a) * (this.r + (p.radialOffset || 6));
        return {
          x: px - p.w * 0.5,
          y: py - p.h * 0.5,
          w: p.w,
          h: p.h,
        };
      },
    };
  }

  function makeFading(id, x, y, w, solid, warn, faded, phaseOffset = 0, dormant = false) {
    return {
      id,
      kind: "fading",
      x,
      y,
      w,
      h: 18,
      cycleSolid: solid,
      cycleWarn: warn,
      cycleFaded: faded,
      phaseOffset,
      dormant,
      state: "solid",
      phaseProgress: 1,
    };
  }

  function buildStandardTwoCapstan(cfg) {
    const meta = LEVEL_META[cfg.number - 1];
    const rings = [];

    rings.push(
      createPuzzleRing({
        id: "r1",
        label: "R1",
        cx: 380,
        cy: 365,
        r: 72,
        teeth: 22,
        startAngle: -Math.PI,
        platforms: [{ offsetAngle: -Math.PI * 0.5, radialOffset: 8, w: 66, h: 14 }],
      })
    );

    if (cfg.ringCount >= 2) {
      rings.push(
        createPuzzleRing({
          id: "r2",
          label: "R2",
          cx: cfg.ringCount === 2 ? 645 : 575,
          cy: 300,
          r: 80,
          teeth: 26,
          startAngle: -Math.PI,
          platforms: [{ offsetAngle: Math.PI * 0.5, radialOffset: 8, w: 72, h: 14 }],
        })
      );
    }

    if (cfg.ringCount >= 3) {
      rings.push(
        createPuzzleRing({
          id: "r3",
          label: "R3",
          cx: 775,
          cy: 345,
          r: 70,
          teeth: 22,
          startAngle: -Math.PI,
          platforms: [{ offsetAngle: -Math.PI * 0.5, radialOffset: 8, w: 66, h: 14 }],
        })
      );
    }

    const couplings = [{ fromType: "capstan", fromId: "cap_1", toType: "ring", toId: "r1" }];
    if (cfg.ringCount === 2) {
      couplings.push({ fromType: "ring", fromId: "r1", toType: "ring", toId: "r2" });
      couplings.push({ fromType: "capstan", fromId: "cap_2", toType: "ring", toId: "r2" });
    } else if (cfg.ringCount === 3) {
      couplings.push({ fromType: "ring", fromId: "r1", toType: "ring", toId: "r2" });
      couplings.push({ fromType: "capstan", fromId: "cap_2", toType: "ring", toId: "r3" });
      couplings.push({ fromType: "ring", fromId: "r3", toType: "ring", toId: "r2" });
    }

    return {
      number: cfg.number,
      title: meta.title,
      subtitle: cfg.subtitle,
      spawn: { x: 76, y: 486 },
      canal: { x: 215, y: 605, w: 1023, h: 95 },
      dormantInkSeconds: cfg.dormantInkSeconds || 0,
      inkBleedRate: cfg.inkBleedRate,
      currentSchedule: cfg.currentSchedule,
      platforms: cfg.platforms,
      barges: [
        {
          id: "barge_1",
          label: cfg.barge1Label || "Vellum Ferry",
          x: 272,
          startX: 272,
          targetX: 465,
          y: 575,
          w: 146,
          h: 36,
          vx: 0,
          progress: 0,
          docked: false,
          chainSide: "left",
          mooringX: 622,
          mooringY: 575,
        },
        {
          id: "barge_2",
          label: cfg.barge2Label || "Relic Barge",
          x: 820,
          startX: 820,
          targetX: 1060,
          y: 575,
          w: 158,
          h: 36,
          vx: 0,
          progress: 0,
          docked: false,
          chainSide: "right",
          mooringX: 1226,
          mooringY: 575,
        },
      ],
      capstans: [
        {
          id: "cap_1",
          label: "West Windlass",
          cx: 175,
          cy: 500,
          floorY: 540,
          r: 28,
          angle: 0,
          totalRotations: 2.0,
          bargeId: "barge_1",
          sealAligned: true,
          lastNotch: 0,
          haulSpeed: cfg.haulSpeed1 || 0.25,
        },
        {
          id: "cap_2",
          label: "Sanctum Capstan",
          cx: cfg.cap2X || 1155,
          cy: 315,
          floorY: 355,
          r: 28,
          angle: 0,
          totalRotations: 2.0,
          bargeId: "barge_2",
          sealAligned: true,
          lastNotch: 0,
          haulSpeed: cfg.haulSpeed2 || 0.24,
        },
      ],
      rings,
      couplings,
      updateRings(state) {
        const b1 = state.barges[0];
        const b2 = state.barges[1];
        const rList = state.rings;

        const prev0 = rList[0].angle;
        rList[0].angle = -Math.PI + b1.progress * Math.PI;
        rList[0].momentum = rList[0].angle - prev0;

        if (rList.length === 2) {
          const prev1 = rList[1].angle;
          rList[1].angle = -Math.PI + (b1.progress * 0.5 + b2.progress * 0.5) * Math.PI;
          rList[1].momentum = rList[1].angle - prev1;
        } else if (rList.length === 3) {
          const prev1 = rList[1].angle;
          const prev2 = rList[2].angle;
          rList[2].angle = -Math.PI + b2.progress * Math.PI;
          rList[1].angle = -Math.PI + (b1.progress * 0.5 + b2.progress * 0.5) * Math.PI;
          rList[1].momentum = rList[1].angle - prev1;
          rList[2].momentum = rList[2].angle - prev2;
        }
      },
      hazards: cfg.hazards || [],
    };
  }

  function buildTripleAqueduct(cfg) {
    const meta = LEVEL_META[cfg.number - 1];
    return {
      number: cfg.number,
      title: meta.title,
      subtitle: cfg.subtitle,
      spawn: { x: 66, y: 482 },
      canal: { x: 196, y: 605, w: 1042, h: 95 },
      dormantInkSeconds: 0,
      inkBleedRate: cfg.inkBleedRate,
      currentSchedule: cfg.currentSchedule,
      platforms: cfg.platforms,
      barges: [
        {
          id: "barge_1",
          label: "West Cog",
          x: 208,
          startX: 208,
          targetX: 336,
          y: 575,
          w: 114,
          h: 36,
          vx: 0,
          progress: 0,
          docked: false,
          chainSide: "left",
          mooringX: 456,
          mooringY: 575,
        },
        {
          id: "barge_2",
          label: "Mid Galley",
          x: 620,
          startX: 620,
          targetX: 738,
          y: 575,
          w: 114,
          h: 36,
          vx: 0,
          progress: 0,
          docked: false,
          chainSide: "left",
          mooringX: 856,
          mooringY: 575,
        },
        {
          id: "barge_3",
          label: "Royal Barge",
          x: 920,
          startX: 920,
          targetX: 1106,
          y: 575,
          w: 114,
          h: 36,
          vx: 0,
          progress: 0,
          docked: false,
          chainSide: "right",
          mooringX: 1228,
          mooringY: 575,
        },
      ],
      capstans: [
        {
          id: "cap_1",
          label: "West Windlass",
          cx: 142,
          cy: 495,
          floorY: 535,
          r: 26,
          angle: 0,
          totalRotations: 2.0,
          bargeId: "barge_1",
          sealAligned: true,
          lastNotch: 0,
          haulSpeed: 0.27,
        },
        {
          id: "cap_2",
          label: "Central Winch",
          cx: 536,
          cy: 465,
          floorY: 505,
          r: 26,
          angle: 0,
          totalRotations: 2.0,
          bargeId: "barge_2",
          sealAligned: true,
          lastNotch: 0,
          haulSpeed: 0.27,
        },
        {
          id: "cap_3",
          label: "Sanctum Capstan",
          cx: 1170,
          cy: 330,
          floorY: 370,
          r: 26,
          angle: 0,
          totalRotations: 2.0,
          bargeId: "barge_3",
          sealAligned: true,
          lastNotch: 0,
          haulSpeed: 0.24,
        },
      ],
      rings: [
        createPuzzleRing({
          id: "r1",
          label: "R1",
          cx: 330,
          cy: 345,
          r: 66,
          teeth: 20,
          startAngle: -Math.PI,
          platforms: [{ offsetAngle: -Math.PI * 0.5, radialOffset: 8, w: 62, h: 14 }],
        }),
        createPuzzleRing({
          id: "r2",
          label: "R2",
          cx: 560,
          cy: 270,
          r: 74,
          teeth: 24,
          startAngle: -Math.PI,
          platforms: [{ offsetAngle: Math.PI * 0.5, radialOffset: 8, w: 66, h: 14 }],
        }),
        createPuzzleRing({
          id: "r3",
          label: "R3",
          cx: 790,
          cy: 325,
          r: 66,
          teeth: 20,
          startAngle: -Math.PI,
          platforms: [{ offsetAngle: -Math.PI * 0.5, radialOffset: 8, w: 62, h: 14 }],
        }),
      ],
      couplings: [
        { fromType: "capstan", fromId: "cap_1", toType: "ring", toId: "r1" },
        { fromType: "ring", fromId: "r1", toType: "ring", toId: "r2" },
        { fromType: "capstan", fromId: "cap_2", toType: "ring", toId: "r2" },
        { fromType: "capstan", fromId: "cap_3", toType: "ring", toId: "r3" },
        { fromType: "ring", fromId: "r3", toType: "ring", toId: "r2" },
      ],
      updateRings(state) {
        const [b1, b2, b3] = state.barges;
        const [r1, r2, r3] = state.rings;
        const p1 = r1.angle;
        const p2 = r2.angle;
        const p3 = r3.angle;

        r1.angle = -Math.PI + b1.progress * Math.PI;
        r3.angle = -Math.PI + b3.progress * Math.PI;
        r2.angle = -Math.PI + ((b1.progress + b2.progress + b3.progress) / 3) * Math.PI;

        r1.momentum = r1.angle - p1;
        r2.momentum = r2.angle - p2;
        r3.momentum = r3.angle - p3;
      },
      hazards: cfg.hazards,
    };
  }

