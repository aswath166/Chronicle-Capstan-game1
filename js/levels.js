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

