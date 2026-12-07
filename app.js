(() => {
  "use strict";

  const STORAGE_THEME = "forma.theme.v1";
  const STORAGE_SNAPS = "forma.snapshots.v1";

  const PALETTES = [
    { id: "bauhaus", name: "Bauhaus", bg: "#F4EFE6", colors: ["#181816", "#D94E28", "#E3A832", "#26547C"] },
    { id: "braun", name: "Dieter Studio", bg: "#ECEAE4", colors: ["#1B1B19", "#C84B31", "#7D7A72", "#4B5D67"] },
    { id: "sumi", name: "Sumi Ink", bg: "#F7F5F0", colors: ["#141413", "#3D3C38", "#706D65", "#A6A298"] },
    { id: "terracotta", name: "Terracotta", bg: "#F5ECE3", colors: ["#2B2118", "#C85A32", "#E2955A", "#6B705C"] },
    { id: "cobalt", name: "Midnight", bg: "#0F172A", colors: ["#F8FAFC", "#38BDF8", "#818CF8", "#F472B6"] },
    { id: "botanical", name: "Botanical", bg: "#EEF2EA", colors: ["#1B3022", "#3A6B4C", "#84A98C", "#D4A373"] },
    { id: "acid", name: "Acid Mono", bg: "#121311", colors: ["#D9FF4D", "#F4F4EE", "#748B28", "#4D5447"] },
    { id: "nordic", name: "Nordic Slate", bg: "#E9EEF2", colors: ["#1E293B", "#475569", "#0EA5E9", "#E11D48"] }
  ];

  const ASPECTS = {
    "1:1": { w: 1080, h: 1080 },
    "4:5": { w: 1080, h: 1350 },
    "16:9": { w: 1600, h: 900 }
  };

  const ENGINE_LABELS = {
    bauhaus: "Bauhaus",
    flow: "Flow Field",
    ridges: "Ridges",
    harmonic: "Harmonic"
  };

  const DEFAULT_ART = {
    engine: "bauhaus",
    seed: "FORMA-042",
    paletteId: "bauhaus",
    inverted: false,
    density: 6,
    complexity: 55,
    stroke: 3,
    margin: 6,
    symmetry: "none",
    aspect: "1:1"
  };

  let art = loadFromHash() || { ...DEFAULT_ART };
  let uiTheme = localStorage.getItem(STORAGE_THEME) || "light";
  let snapshots = loadSnapshots();
  let toastTimer = null;

  // DOM References
  const artCanvas = document.getElementById("artCanvas");
  const ctx = artCanvas.getContext("2d");

  const engineBtns = document.querySelectorAll("#enginePicker .seg-btn");
  const seedInput = document.getElementById("seedInput");
  const randomizeBtn = document.getElementById("randomizeBtn");
  const stepSeedBtn = document.getElementById("stepSeedBtn");
  const invertPaletteBtn = document.getElementById("invertPaletteBtn");
  const paletteGrid = document.getElementById("paletteGrid");

  const densityLabel = document.getElementById("densityLabel");
  const densitySlider = document.getElementById("densitySlider");
  const densityVal = document.getElementById("densityVal");

  const complexityLabel = document.getElementById("complexityLabel");
  const complexitySlider = document.getElementById("complexitySlider");
  const complexityVal = document.getElementById("complexityVal");

  const strokeLabel = document.getElementById("strokeLabel");
  const strokeSlider = document.getElementById("strokeSlider");
  const strokeVal = document.getElementById("strokeVal");

  const marginSlider = document.getElementById("marginSlider");
  const marginVal = document.getElementById("marginVal");

  const symBtns = document.querySelectorAll("#symmetryPicker .pill-btn");
  const aspectBtns = document.querySelectorAll("#aspectPicker .pill-btn");

  const captionTitle = document.getElementById("captionTitle");
  const captionMeta = document.getElementById("captionMeta");

  const themeToggle = document.getElementById("themeToggle");
  const exportPngBtn = document.getElementById("exportPngBtn");
  const exportSvgBtn = document.getElementById("exportSvgBtn");
  const saveFavBtn = document.getElementById("saveFavBtn");
  const shareBtn = document.getElementById("shareBtn");
  const clearFavsBtn = document.getElementById("clearFavsBtn");
  const snapshotsList = document.getElementById("snapshotsList");
  const toast = document.getElementById("toast");

  // Deterministic PRNG & 2D Noise
  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    const text = String(str || "FORMA");
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(seedInt) {
    let a = seedInt >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createNoise2D(rng) {
    const perm = new Uint8Array(512);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = p[i];
      p[i] = p[j];
      p[j] = tmp;
    }
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];

    const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    const lerp = (a, b, t) => a + (b - a) * t;
    const grad = (hash, x, y) => {
      const h = hash & 7;
      const u = h < 4 ? x : y;
      const v = h < 4 ? y : x;
      return ((h & 1) ? -u : u) + ((h & 2) ? -2 * v : 2 * v);
    };

    return function noise(x, y) {
      const X = Math.floor(x) & 255;
      const Y = Math.floor(y) & 255;
      const xf = x - Math.floor(x);
      const yf = y - Math.floor(y);
      const u = fade(xf);
      const v = fade(yf);

      const aa = perm[perm[X] + Y];
      const ab = perm[perm[X] + Y + 1];
      const ba = perm[perm[X + 1] + Y];
      const bb = perm[perm[X + 1] + Y + 1];

      const x1 = lerp(grad(aa, xf, yf), grad(ba, xf - 1, yf), u);
      const x2 = lerp(grad(ab, xf, yf - 1), grad(bb, xf - 1, yf - 1), u);
      return lerp(x1, x2, v) * 0.5;
    };
  }

  // Color Utilities
  function resolvePalette() {
    const base = PALETTES.find((p) => p.id === art.paletteId) || PALETTES[0];
    if (!art.inverted) return { bg: base.bg, colors: base.colors };
    const [first, ...rest] = base.colors;
    return { bg: first, colors: [base.bg, ...rest] };
  }

  // Dual Backends: Canvas 2D & Vector SVG
  function createCanvasBackend(context, width, height) {
    return {
      bg(color) {
        context.fillStyle = color;
        context.fillRect(0, 0, width, height);
      },
      rect(x, y, w, h, fill, stroke = null, strokeWidth = 0) {
        if (fill) {
          context.fillStyle = fill;
          context.fillRect(x, y, w, h);
        }
        if (stroke && strokeWidth > 0) {
          context.strokeStyle = stroke;
          context.lineWidth = strokeWidth;
          context.strokeRect(x, y, w, h);
        }
      },
      circle(cx, cy, r, fill, stroke = null, strokeWidth = 0) {
        context.beginPath();
        context.arc(cx, cy, r, 0, Math.PI * 2);
        if (fill) {
          context.fillStyle = fill;
          context.fill();
        }
        if (stroke && strokeWidth > 0) {
          context.strokeStyle = stroke;
          context.lineWidth = strokeWidth;
          context.stroke();
        }
      },
      quarterArc(cx, cy, r, quadrant, fill) {
        const startAngles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
        const a0 = startAngles[quadrant % 4];
        context.beginPath();
        context.moveTo(cx, cy);
        context.arc(cx, cy, r, a0, a0 + Math.PI * 0.5);
        context.closePath();
        context.fillStyle = fill;
        context.fill();
      },
      polygon(points, fill, stroke = null, strokeWidth = 0) {
        if (points.length < 2) return;
        context.beginPath();
        context.moveTo(points[0][0], points[0][1]);
        for (let i = 1; i < points.length; i++) {
          context.lineTo(points[i][0], points[i][1]);
        }
        context.closePath();
        if (fill) {
          context.fillStyle = fill;
          context.fill();
        }
        if (stroke && strokeWidth > 0) {
          context.strokeStyle = stroke;
          context.lineWidth = strokeWidth;
          context.stroke();
        }
      },
      polyline(points, stroke, strokeWidth, fill = null, closed = false, opacity = 1) {
        if (points.length < 2) return;
        context.save();
        context.globalAlpha = opacity;
        context.beginPath();
        context.moveTo(points[0][0], points[0][1]);
        for (let i = 1; i < points.length; i++) {
          context.lineTo(points[i][0], points[i][1]);
        }
        if (closed) context.closePath();
        if (fill) {
          context.fillStyle = fill;
          context.fill();
        }
        if (stroke && strokeWidth > 0) {
          context.strokeStyle = stroke;
          context.lineWidth = strokeWidth;
          context.lineCap = "round";
          context.lineJoin = "round";
          context.stroke();
        }
        context.restore();
      }
    };
  }

  function createSvgBackend(width, height) {
    const items = [];
    const n = (v) => Number(v.toFixed(2));

    return {
      bg(color) {
        items.push(`<rect width="${width}" height="${height}" fill="${color}"/>`);
      },
      rect(x, y, w, h, fill, stroke = null, strokeWidth = 0) {
        const f = fill || "none";
        const s = stroke && strokeWidth > 0 ? ` stroke="${stroke}" stroke-width="${n(strokeWidth)}"` : "";
        items.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${f}"${s}/>`);
      },
      circle(cx, cy, r, fill, stroke = null, strokeWidth = 0) {
        const f = fill || "none";
        const s = stroke && strokeWidth > 0 ? ` stroke="${stroke}" stroke-width="${n(strokeWidth)}"` : "";
        items.push(`<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="${f}"${s}/>`);
      },
      quarterArc(cx, cy, r, quadrant, fill) {
        const a0 = (quadrant % 4) * (Math.PI * 0.5);
        const a1 = a0 + Math.PI * 0.5;
        const x0 = cx + Math.cos(a0) * r;
        const y0 = cy + Math.sin(a0) * r;
        const x1 = cx + Math.cos(a1) * r;
        const y1 = cy + Math.sin(a1) * r;
        const d = `M ${n(cx)} ${n(cy)} L ${n(x0)} ${n(y0)} A ${n(r)} ${n(r)} 0 0 1 ${n(x1)} ${n(y1)} Z`;
        items.push(`<path d="${d}" fill="${fill}"/>`);
      },
      polygon(points, fill, stroke = null, strokeWidth = 0) {
        const pts = points.map((p) => `${n(p[0])},${n(p[1])}`).join(" ");
        const f = fill || "none";
        const s = stroke && strokeWidth > 0 ? ` stroke="${stroke}" stroke-width="${n(strokeWidth)}"` : "";
        items.push(`<polygon points="${pts}" fill="${f}"${s}/>`);
      },
      polyline(points, stroke, strokeWidth, fill = null, closed = false, opacity = 1) {
        if (points.length < 2) return;
        const cmd = points.map((p, idx) => `${idx === 0 ? "M" : "L"} ${n(p[0])} ${n(p[1])}`).join(" ");
        const d = closed ? `${cmd} Z` : cmd;
        const f = fill || "none";
        const s = stroke && strokeWidth > 0 ? ` stroke="${stroke}" stroke-width="${n(strokeWidth)}" stroke-linecap="round" stroke-linejoin="round"` : "";
        const op = opacity < 1 ? ` opacity="${n(opacity)}"` : "";
        items.push(`<path d="${d}" fill="${f}"${s}${op}/>`);
      },
      serialize() {
        return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n  ${items.join("\n  ")}\n</svg>\n`;
      }
    };
  }

  // Symmetry Helper for Points
  function emitSymmetricPolyline(backend, pts, w, h, stroke, sw, fill, closed, opacity) {
    backend.polyline(pts, stroke, sw, fill, closed, opacity);
    if (art.symmetry === "mirror" || art.symmetry === "quad") {
      backend.polyline(pts.map(([x, y]) => [w - x, y]), stroke, sw, fill, closed, opacity);
    }
    if (art.symmetry === "quad") {
      backend.polyline(pts.map(([x, y]) => [x, h - y]), stroke, sw, fill, closed, opacity);
      backend.polyline(pts.map(([x, y]) => [w - x, h - y]), stroke, sw, fill, closed, opacity);
    }
  }

  // Generative Engines
  function renderBauhaus(backend, w, h, rng, palette) {
    const pad = Math.min(w, h) * (art.margin / 100);
    const innerW = w - pad * 2;
    const innerH = h - pad * 2;

    const cols = Math.max(2, Math.round(art.density * (w / Math.min(w, h))));
    const rows = Math.max(2, Math.round(art.density * (h / Math.min(w, h))));
    const cellW = innerW / cols;
    const cellH = innerH / rows;
    const unit = Math.min(cellW, cellH);
    const sw = Math.max(1, (art.stroke / 12) * (unit * 0.14));
    const complexProb = art.complexity / 100;

    // Pre-generate tile specs so symmetry can mirror cells cleanly
    const grid = [];
    for (let r = 0; r < rows; r++) {
      grid[r] = [];
      for (let c = 0; c < cols; c++) {
        let srcR = r;
        let srcC = c;
        let flipX = false;
        let flipY = false;

        if ((art.symmetry === "mirror" || art.symmetry === "quad") && c >= Math.ceil(cols / 2)) {
          srcC = cols - 1 - c;
          flipX = true;
        }
        if (art.symmetry === "quad" && r >= Math.ceil(rows / 2)) {
          srcR = rows - 1 - r;
          flipY = true;
        }

        if (srcR === r && srcC === c) {
          const c1 = palette.colors[Math.floor(rng() * palette.colors.length)];
          let c2 = palette.colors[Math.floor(rng() * palette.colors.length)];
          if (c2 === c1 && palette.colors.length > 1) {
            c2 = palette.colors[(palette.colors.indexOf(c1) + 1) % palette.colors.length];
          }
          grid[r][c] = {
            motif: Math.floor(rng() * 8),
            rot: Math.floor(rng() * 4),
            c1,
            c2,
            hasBgFill: rng() < complexProb * 0.55,
            hasDot: rng() < complexProb * 0.65
          };
        } else {
          const base = grid[srcR][srcC];
          let rot = base.rot;
          if (flipX) rot = (5 - rot) % 4;
          if (flipY) rot = (3 - rot + 4) % 4;
          grid[r][c] = { ...base, rot };
        }
      }
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const spec = grid[r][c];
        const x = pad + c * cellW;
        const y = pad + r * cellH;
        const cx = x + cellW * 0.5;
        const cy = y + cellH * 0.5;

        if (spec.hasBgFill) {
          backend.rect(x, y, cellW + 0.5, cellH + 0.5, spec.c2);
        }

        const corners = [
          [x, y],
          [x + cellW, y],
          [x + cellW, y + cellH],
          [x, y + cellH]
        ];

        switch (spec.motif) {
          case 0: {
            // Quarter wedge anchored at corner
            const corner = corners[spec.rot];
            backend.quarterArc(corner[0], corner[1], unit, spec.rot, spec.c1);
            if (spec.hasDot) {
              backend.circle(cx, cy, unit * 0.14, palette.bg);
            }
            break;
          }
          case 1: {
            // Centered circle + optional inner ring
            backend.circle(cx, cy, unit * 0.42, spec.c1);
            if (spec.hasDot) {
              backend.circle(cx, cy, unit * 0.18, palette.bg);
            }
            break;
          }
          case 2: {
            // Diagonal split triangle
            const a = corners[spec.rot];
            const b = corners[(spec.rot + 1) % 4];
            const d = corners[(spec.rot + 2) % 4];
            backend.polygon([a, b, d], spec.c1);
            break;
          }
          case 3: {
            // Concentric target rings
            backend.circle(cx, cy, unit * 0.42, null, spec.c1, sw);
            backend.circle(cx, cy, unit * 0.24, null, spec.c1, sw);
            if (spec.hasDot) backend.circle(cx, cy, unit * 0.09, spec.c1);
            break;
          }
          case 4: {
            // Opposing quarter wedges
            const q1 = corners[spec.rot];
            const q2 = corners[(spec.rot + 2) % 4];
            backend.quarterArc(q1[0], q1[1], unit * 0.5, spec.rot, spec.c1);
            backend.quarterArc(q2[0], q2[1], unit * 0.5, (spec.rot + 2) % 4, spec.c1);
            break;
          }
          case 5: {
            // Striped bars
            const count = 4;
            const horiz = spec.rot % 2 === 0;
            for (let i = 0; i < count; i++) {
              if (i % 2 === 0) {
                if (horiz) {
                  backend.rect(x, y + (i * cellH) / count, cellW, cellH / (count * 1.4), spec.c1);
                } else {
                  backend.rect(x + (i * cellW) / count, y, cellW / (count * 1.4), cellH, spec.c1);
                }
              }
            }
            break;
          }
          case 6: {
            // Minimal arch / pill block
            if (spec.rot % 2 === 0) {
              backend.rect(x + cellW * 0.12, y + cellH * 0.12, cellW * 0.76, cellH * 0.76, null, spec.c1, sw);
            } else {
              backend.circle(cx, cy, unit * 0.26, spec.c1);
            }
            break;
          }
          default: {
            // Crosshair + dot
            backend.polyline([[x + cellW * 0.15, cy], [x + cellW * 0.85, cy]], spec.c1, sw);
            backend.polyline([[cx, y + cellH * 0.15], [cx, y + cellH * 0.85]], spec.c1, sw);
            if (spec.hasDot) backend.circle(cx, cy, unit * 0.15, spec.c2);
            break;
          }
        }
      }
    }
  }

  function renderFlow(backend, w, h, rng, palette) {
    const noise = createNoise2D(rng);
    const pad = Math.min(w, h) * (art.margin / 100);
    const count = Math.round(40 + art.density * 26);
    const freq = 0.0012 + (art.complexity / 100) * 0.0045;
    const steps = Math.round(35 + (art.complexity / 100) * 65);
    const stepLen = Math.min(w, h) * 0.011;
    const sw = Math.max(1, art.stroke * 0.9);

    for (let i = 0; i < count; i++) {
      let x = pad + rng() * (w - pad * 2);
      let y = pad + rng() * (h - pad * 2);
      const pts = [[x, y]];
      const color = palette.colors[Math.floor(rng() * palette.colors.length)];
      const opacity = 0.55 + rng() * 0.45;

      for (let s = 0; s < steps; s++) {
        const n = noise(x * freq, y * freq);
        const angle = n * Math.PI * 4.2;
        x += Math.cos(angle) * stepLen;
        y += Math.sin(angle) * stepLen;

        if (x < pad || x > w - pad || y < pad || y > h - pad) break;
        pts.push([x, y]);
      }

      if (pts.length > 3) {
        emitSymmetricPolyline(backend, pts, w, h, color, sw, null, false, opacity);
      }
    }
  }

  function renderRidges(backend, w, h, rng, palette) {
    const noise = createNoise2D(rng);
    const padX = w * (art.margin / 100);
    const padY = h * Math.max(0.08, art.margin / 100);
    const layers = Math.max(8, art.density * 3);
    const amp = (h / layers) * (1.2 + (art.complexity / 100) * 3.8);
    const freq = 0.003 + (art.complexity / 100) * 0.006;
    const sw = Math.max(1, art.stroke * 0.75);
    const xSamples = 96;

    for (let i = 0; i < layers; i++) {
      const baseY = padY + (i / (layers - 1)) * (h - padY * 2);
      const pts = [];

      for (let s = 0; s <= xSamples; s++) {
        const t = s / xSamples;
        const x = padX + t * (w - padX * 2);
        const sampleX = art.symmetry !== "none" ? padX + Math.abs(t - 0.5) * 2 * (w - padX * 2) : x;
        // Taper displacement softly near edges
        const envelope = Math.sin(t * Math.PI);
        const n = noise(sampleX * freq + i * 0.21, i * 0.43);
        const y = baseY - Math.abs(n) * amp * (0.25 + 0.95 * envelope);
        pts.push([x, y]);
      }

      // Closed polygon back to bottom of band so ridges cleanly occlude layers behind
      const fillPts = [
        ...pts,
        [w - padX, baseY + amp * 0.4],
        [padX, baseY + amp * 0.4]
      ];
      const strokeColor = palette.colors[i % palette.colors.length];
      backend.polyline(fillPts, null, 0, palette.bg, true, 1);
      backend.polyline(pts, strokeColor, sw, null, false, 0.95);
    }
  }

  function renderHarmonic(backend, w, h, rng, palette) {
    const pad = Math.min(w, h) * (art.margin / 100 + 0.06);
    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxR = Math.min(w, h) * 0.5 - pad;
    const rings = Math.max(3, art.density);
    const sw = Math.max(1, art.stroke * 0.75);
    const ratioBase = 2 + Math.floor((art.complexity / 100) * 9);
    const phaseShift = rng() * Math.PI * 2;

    for (let rIdx = 0; rIdx < rings; rIdx++) {
      const ratio = ratioBase + (rIdx % 3);
      const radius = maxR * (0.28 + 0.72 * ((rIdx + 1) / rings));
      const wobble = radius * (0.12 + (art.complexity / 100) * 0.25);
      const color = palette.colors[rIdx % palette.colors.length];
      const pts = [];
      const steps = 260;

      for (let i = 0; i <= steps; i++) {
        const theta = (i / steps) * Math.PI * 2;
        const mod = Math.sin(theta * ratio + phaseShift + rIdx * 0.45);
        const rad = radius + mod * wobble;
        pts.push([cx + Math.cos(theta) * rad, cy + Math.sin(theta) * rad]);
      }

      emitSymmetricPolyline(backend, pts, w, h, color, sw, null, true, 0.85);
    }
  }

  function renderToBackend(backend, w, h) {
    const palette = resolvePalette();
    const rng = mulberry32(hashSeed(art.seed));

    backend.bg(palette.bg);

    if (art.engine === "bauhaus") {
      renderBauhaus(backend, w, h, rng, palette);
    } else if (art.engine === "flow") {
      renderFlow(backend, w, h, rng, palette);
    } else if (art.engine === "ridges") {
      renderRidges(backend, w, h, rng, palette);
    } else {
      renderHarmonic(backend, w, h, rng, palette);
    }
  }

  function renderCanvas() {
    const dims = ASPECTS[art.aspect] || ASPECTS["1:1"];
    if (artCanvas.width !== dims.w || artCanvas.height !== dims.h) {
      artCanvas.width = dims.w;
      artCanvas.height = dims.h;
    }

    const backend = createCanvasBackend(ctx, dims.w, dims.h);
    renderToBackend(backend, dims.w, dims.h);

    captionTitle.textContent = `${ENGINE_LABELS[art.engine]} — ${art.seed}`;
    captionMeta.textContent = `${dims.w} × ${dims.h} px · Vector Ready`;
    updateHash();
  }

  // UI Sync
  function renderPaletteCards() {
    paletteGrid.innerHTML = "";
    PALETTES.forEach((pal) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `palette-card${art.paletteId === pal.id ? " is-active" : ""}`;
      btn.setAttribute("aria-pressed", String(art.paletteId === pal.id));

      const name = document.createElement("span");
      name.className = "palette-name";
      name.textContent = pal.name;

      const swatches = document.createElement("div");
      swatches.className = "swatches";
      const previewCols = [pal.bg, ...pal.colors];
      previewCols.forEach((hex) => {
        const s = document.createElement("span");
        s.style.background = hex;
        swatches.appendChild(s);
      });

      btn.append(name, swatches);
      btn.addEventListener("click", () => {
        art.paletteId = pal.id;
        syncControls();
        renderCanvas();
      });
      paletteGrid.appendChild(btn);
    });
  }

  function syncControls() {
    engineBtns.forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.engine === art.engine);
    });
    symBtns.forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.sym === art.symmetry);
    });
    aspectBtns.forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.aspect === art.aspect);
    });

    seedInput.value = art.seed;
    densitySlider.value = art.density;
    densityVal.textContent = art.density;
    complexitySlider.value = art.complexity;
    complexityVal.textContent = `${art.complexity}%`;
    strokeSlider.value = art.stroke;
    strokeVal.textContent = art.stroke;
    marginSlider.value = art.margin;
    marginVal.textContent = `${art.margin}%`;
    invertPaletteBtn.textContent = art.inverted ? "Normal BG" : "Invert BG";

    // Contextual slider labels per engine
    if (art.engine === "bauhaus") {
      densityLabel.textContent = "Grid Size";
      complexityLabel.textContent = "Motif Mix";
      strokeLabel.textContent = "Stroke Weight";
    } else if (art.engine === "flow") {
      densityLabel.textContent = "Streamlines";
      complexityLabel.textContent = "Turbulence";
      strokeLabel.textContent = "Line Width";
    } else if (art.engine === "ridges") {
      densityLabel.textContent = "Strata Count";
      complexityLabel.textContent = "Elevation";
      strokeLabel.textContent = "Line Width";
    } else {
      densityLabel.textContent = "Orbitals";
      complexityLabel.textContent = "Harmonics";
      strokeLabel.textContent = "Line Width";
    }

    renderPaletteCards();
  }

  // Export & Share
  function showToast(msg) {
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 2200);
  }

  function exportPng() {
    const link = document.createElement("a");
    link.download = `forma-${art.engine}-${slugSeed()}.png`;
    link.href = artCanvas.toDataURL("image/png");
    link.click();
    showToast("Exported high-res PNG");
  }

  function exportSvg() {
    const dims = ASPECTS[art.aspect] || ASPECTS["1:1"];
    const svgBackend = createSvgBackend(dims.w, dims.h);
    renderToBackend(svgBackend, dims.w, dims.h);
    const svgText = svgBackend.serialize();

    const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.download = `forma-${art.engine}-${slugSeed()}.svg`;
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Exported vector SVG");
  }

  function slugSeed() {
    return (art.seed || "seed").toLowerCase().replace(/[^a-z0-9-_]+/g, "-");
  }

  // URL Hash Persistence
  function updateHash() {
    const params = new URLSearchParams({
      e: art.engine,
      s: art.seed,
      p: art.paletteId,
      i: art.inverted ? "1" : "0",
      d: String(art.density),
      c: String(art.complexity),
      w: String(art.stroke),
      m: String(art.margin),
      y: art.symmetry,
      a: art.aspect
    });
    history.replaceState(null, "", `#${params.toString()}`);
  }

  function loadFromHash() {
    if (!location.hash || location.hash.length < 2) return null;
    try {
      const p = new URLSearchParams(location.hash.slice(1));
      const engine = p.get("e");
      if (!ENGINE_LABELS[engine]) return null;
      return {
        engine,
        seed: p.get("s") || DEFAULT_ART.seed,
        paletteId: p.get("p") || DEFAULT_ART.paletteId,
        inverted: p.get("i") === "1",
        density: clampNum(p.get("d"), 2, 16, DEFAULT_ART.density),
        complexity: clampNum(p.get("c"), 5, 100, DEFAULT_ART.complexity),
        stroke: clampNum(p.get("w"), 1, 12, DEFAULT_ART.stroke),
        margin: clampNum(p.get("m"), 0, 18, DEFAULT_ART.margin),
        symmetry: ["none", "mirror", "quad"].includes(p.get("y")) ? p.get("y") : "none",
        aspect: ASPECTS[p.get("a")] ? p.get("a") : "1:1"
      };
    } catch {
      return null;
    }
  }

  function clampNum(val, min, max, fallback) {
    const num = Number(val);
    if (Number.isNaN(num)) return fallback;
    return Math.max(min, Math.min(max, num));
  }

  // Snapshots (LocalStorage)
  function loadSnapshots() {
    try {
      const raw = localStorage.getItem(STORAGE_SNAPS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveSnapshots() {
    try {
      localStorage.setItem(STORAGE_SNAPS, JSON.stringify(snapshots));
    } catch {
      // Ignore storage quota errors
    }
  }

  function saveSnapshot() {
    const thumbCanvas = document.createElement("canvas");
    thumbCanvas.width = 220;
    thumbCanvas.height = Math.round(220 * (artCanvas.height / artCanvas.width));
    thumbCanvas.getContext("2d").drawImage(artCanvas, 0, 0, thumbCanvas.width, thumbCanvas.height);

    snapshots.unshift({
      id: Date.now(),
      thumb: thumbCanvas.toDataURL("image/jpeg", 0.8),
      art: { ...art }
    });
    snapshots = snapshots.slice(0, 10);
    saveSnapshots();
    renderSnapshots();
    showToast("Saved snapshot");
  }

  function renderSnapshots() {
    clearFavsBtn.hidden = snapshots.length === 0;
    snapshotsList.innerHTML = "";

    if (snapshots.length === 0) {
      snapshotsList.innerHTML = `<p class="empty-snapshots">Click <strong>Save Snapshot</strong> or press <kbd>S</kbd> to bookmark a variation while exploring.</p>`;
      return;
    }

    snapshots.forEach((snap) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "snap-card";
      card.title = `Load ${snap.art.engine} (${snap.art.seed})`;

      const img = document.createElement("img");
      img.src = snap.thumb;
      img.alt = `${snap.art.engine} snapshot`;

      const label = document.createElement("span");
      label.className = "snap-meta";
      label.textContent = `${ENGINE_LABELS[snap.art.engine]} · ${snap.art.seed}`;

      card.append(img, label);
      card.addEventListener("click", () => {
        art = { ...DEFAULT_ART, ...snap.art };
        syncControls();
        renderCanvas();
      });
      snapshotsList.appendChild(card);
    });
  }

  // Randomization Helpers
  function randomizeSeed() {
    const words = ["FORMA", "ATLAS", "SOLIS", "KINETIC", "MONO", "DRIFT", "LINEA", "PRISM"];
    const word = words[Math.floor(Math.random() * words.length)];
    const num = String(Math.floor(Math.random() * 900) + 100);
    art.seed = `${word}-${num}`;
    syncControls();
    renderCanvas();
  }

  function stepSeed() {
    const m = art.seed.match(/^(.*?)(\d+)$/);
    if (m) {
      const next = String(Number(m[2]) + 1).padStart(m[2].length, "0");
      art.seed = `${m[1]}${next}`;
    } else {
      art.seed = `${art.seed}-01`;
    }
    syncControls();
    renderCanvas();
  }

  function toggleTheme() {
    uiTheme = uiTheme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", uiTheme);
    localStorage.setItem(STORAGE_THEME, uiTheme);
  }

  // Event Bindings
  engineBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      art.engine = btn.dataset.engine;
      syncControls();
      renderCanvas();
    });
  });

  symBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      art.symmetry = btn.dataset.sym;
      syncControls();
      renderCanvas();
    });
  });

  aspectBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      art.aspect = btn.dataset.aspect;
      syncControls();
      renderCanvas();
    });
  });

  seedInput.addEventListener("input", () => {
    art.seed = seedInput.value || "FORMA";
    renderCanvas();
  });

  randomizeBtn.addEventListener("click", randomizeSeed);
  stepSeedBtn.addEventListener("click", stepSeed);

  invertPaletteBtn.addEventListener("click", () => {
    art.inverted = !art.inverted;
    syncControls();
    renderCanvas();
  });

  densitySlider.addEventListener("input", () => {
    art.density = Number(densitySlider.value);
    densityVal.textContent = art.density;
    renderCanvas();
  });

  complexitySlider.addEventListener("input", () => {
    art.complexity = Number(complexitySlider.value);
    complexityVal.textContent = `${art.complexity}%`;
    renderCanvas();
  });

  strokeSlider.addEventListener("input", () => {
    art.stroke = Number(strokeSlider.value);
    strokeVal.textContent = art.stroke;
    renderCanvas();
  });

  marginSlider.addEventListener("input", () => {
    art.margin = Number(marginSlider.value);
    marginVal.textContent = `${art.margin}%`;
    renderCanvas();
  });

  themeToggle.addEventListener("click", toggleTheme);
  exportPngBtn.addEventListener("click", exportPng);
  exportSvgBtn.addEventListener("click", exportSvg);
  saveFavBtn.addEventListener("click", saveSnapshot);

  shareBtn.addEventListener("click", async () => {
    updateHash();
    try {
      await navigator.clipboard.writeText(location.href);
      showToast("Shareable link copied");
    } catch {
      showToast("URL updated in address bar");
    }
  });

  clearFavsBtn.addEventListener("click", () => {
    snapshots = [];
    saveSnapshots();
    renderSnapshots();
  });

  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    if (e.key === "r" || e.key === "R") {
      randomizeSeed();
    } else if (e.key === "s" || e.key === "S") {
      e.preventDefault();
      saveSnapshot();
    } else if (e.key === "e" || e.key === "E") {
      exportPng();
    } else if (e.key === "t" || e.key === "T") {
      toggleTheme();
    }
  });

  // Init
  document.documentElement.setAttribute("data-theme", uiTheme);
  syncControls();
  renderSnapshots();
  renderCanvas();
})();
