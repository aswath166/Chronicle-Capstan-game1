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

  function buildLevel(levelNumber) {
    switch (levelNumber) {
      case 1: {
        // Tutorial: 1 Capstan, 1 Barge, 1 Ring
        return {
          number: 1,
          title: LEVEL_META[0].title,
          subtitle: "Hold [E] or Click to crank the capstan; stop on crimson seals before surges hit.",
          spawn: { x: 82, y: 486 },
          canal: { x: 245, y: 605, w: 993, h: 95 },
          dormantInkSeconds: 24,
          inkBleedRate: 0.5,
          currentSchedule: [
            { duration: 10.0, force: 0.08, label: "CALM" },
            { duration: 4.5, force: 0.28, label: "EBB" },
            { duration: 4.5, force: 0.4, label: "SURGE!" },
          ],
          platforms: [
            { id: "west_pier", kind: "solid", x: 42, y: 540, w: 225, h: 160 },
            { id: "east_pier", kind: "solid", x: 930, y: 515, w: 308, h: 185 },
          ],
          barges: [
            {
              id: "barge_1",
              label: "Vellum Skiff",
              x: 310,
              startX: 310,
              targetX: 740,
              y: 575,
              w: 165,
              h: 36,
              vx: 0,
              progress: 0,
              docked: false,
              chainSide: "left",
              mooringX: 912,
              mooringY: 575,
            },
          ],
          capstans: [
            {
              id: "cap_1",
              label: "Apprentice Windlass",
              cx: 185,
              cy: 500,
              floorY: 540,
              r: 28,
              angle: 0,
              totalRotations: 2.0,
              bargeId: "barge_1",
              sealAligned: true,
              lastNotch: 0,
              haulSpeed: 0.28,
            },
          ],
          rings: [
            createPuzzleRing({
              id: "r1",
              label: "R1",
              cx: 540,
              cy: 380,
              r: 76,
              teeth: 22,
              startAngle: -Math.PI,
              platforms: [{ offsetAngle: -Math.PI * 0.5, radialOffset: 8, w: 70, h: 14 }],
            }),
          ],
          couplings: [{ fromType: "capstan", fromId: "cap_1", toType: "ring", toId: "r1" }],
          updateRings(state) {
            const b1 = state.barges[0];
            const r1 = state.rings[0];
            const prev = r1.angle;
            r1.angle = -Math.PI + b1.progress * Math.PI;
            r1.momentum = r1.angle - prev;
          },
          hazards: [],
        };
      }

      case 2:
        return buildStandardTwoCapstan({
          number: 2,
          subtitle: "Haul two barges & cross the fading ink ledge once cycling begins.",
          dormantInkSeconds: 16,
          inkBleedRate: 0.65,
          ringCount: 1,
          currentSchedule: [
            { duration: 9.0, force: 0.12, label: "CALM" },
            { duration: 4.5, force: 0.44, label: "SURGE!" },
            { duration: 7.0, force: 0.22, label: "EBB" },
          ],
          platforms: [
            { id: "west_pier", kind: "solid", x: 42, y: 540, w: 220, h: 160 },
            { id: "mid_pier", kind: "solid", x: 645, y: 515, w: 185, h: 185 },
            { id: "step_1", kind: "solid", x: 825, y: 450, w: 94, h: 20 },
            makeFading("fade_2", 936, 392, 96, 2.9, 1.0, 1.15, 0, true),
            { id: "east_sanctum", kind: "solid", x: 1052, y: 355, w: 186, h: 26 },
          ],
        });

      case 3:
        return buildStandardTwoCapstan({
          number: 3,
          subtitle: "Both capstans feed coupled gears into Puzzle Ring R2.",
          dormantInkSeconds: 6,
          inkBleedRate: 0.72,
          ringCount: 2,
          currentSchedule: [
            { duration: 7.5, force: 0.18, label: "EBB" },
            { duration: 4.8, force: 0.5, label: "SURGE!" },
            { duration: 6.5, force: 0.12, label: "CALM" },
          ],
          platforms: [
            { id: "west_pier", kind: "solid", x: 42, y: 540, w: 220, h: 160 },
            { id: "mid_pier", kind: "solid", x: 640, y: 510, w: 185, h: 190 },
            { id: "step_1", kind: "solid", x: 830, y: 448, w: 88, h: 20 },
            makeFading("fade_3", 934, 392, 92, 2.5, 0.9, 1.2, 0, true),
            { id: "east_sanctum", kind: "solid", x: 1044, y: 355, w: 194, h: 26 },
          ],
        });

      case 4:
        return buildStandardTwoCapstan({
          number: 4,
          subtitle: "Leap cleanly over the marginalia ink serpent patrolling the mid-pier.",
          dormantInkSeconds: 0,
          inkBleedRate: 0.78,
          ringCount: 2,
          currentSchedule: [
            { duration: 7.0, force: 0.22, label: "EBB" },
            { duration: 4.5, force: 0.56, label: "SURGE!" },
            { duration: 6.0, force: 0.14, label: "CALM" },
          ],
          platforms: [
            { id: "west_pier", kind: "solid", x: 42, y: 540, w: 220, h: 160 },
            { id: "mid_pier", kind: "solid", x: 635, y: 510, w: 195, h: 190 },
            makeFading("fade_4a", 845, 445, 88, 2.4, 0.9, 1.2, 0),
            { id: "step_4", kind: "solid", x: 948, y: 392, w: 82, h: 18 },
            { id: "east_sanctum", kind: "solid", x: 1048, y: 355, w: 190, h: 26 },
          ],
          hazards: [
            { id: "s4_1", kind: "serpent", x: 690, y: 498, minX: 648, maxX: 816, vx: 86, r: 12 },
          ],
        });

      case 5:
        return buildStandardTwoCapstan({
          number: 5,
          subtitle: "Three coupled rings transfer momentum across staggered fading ledges.",
          dormantInkSeconds: 0,
          inkBleedRate: 0.85,
          ringCount: 3,
          currentSchedule: [
            { duration: 6.5, force: 0.24, label: "EBB" },
            { duration: 4.5, force: 0.6, label: "SURGE!" },
            { duration: 5.5, force: 0.14, label: "CALM" },
          ],
          platforms: [
            { id: "west_pier", kind: "solid", x: 42, y: 540, w: 220, h: 160 },
            { id: "mid_pier", kind: "solid", x: 635, y: 510, w: 180, h: 190 },
            makeFading("fade_5a", 830, 448, 88, 2.25, 0.85, 1.2, 0),
            makeFading("fade_5b", 936, 396, 88, 2.25, 0.85, 1.2, 2.15),
            { id: "east_sanctum", kind: "solid", x: 1044, y: 355, w: 194, h: 26 },
          ],
          hazards: [
            { id: "s5_1", kind: "serpent", x: 680, y: 498, minX: 648, maxX: 800, vx: 90, r: 12 },
          ],
        });

