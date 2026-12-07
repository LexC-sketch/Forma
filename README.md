# Forma — Generative Art & Pattern Studio

A deterministic generative art & pattern studio built with **pure HTML, CSS, and JavaScript**. Designed around a gallery mat layout with four procedural engines, curated designer palettes, shareable seed URLs, and dual-backend rendering for both high-resolution **PNG** and true vector **SVG** export.

## Features

- **Four Generative Engines**
  - **Bauhaus** — Modular geometric grid tiles (quarter-wedges, concentric rings, diagonal splits, stripes, crosshairs).
  - **Flow Field** — Seeded 2D gradient-noise vector streamlines.
  - **Ridges** — Layered topographic elevation contours with clean occlusion.
  - **Harmonic** — Radial interference orbitals and parametric waveforms.
- **Deterministic Seeds** — Reproducible artwork from any custom seed string (or click **Randomize** / `+1`).
- **Curated Palettes & Invert BG** — 8 palettes (*Bauhaus*, *Dieter Studio*, *Sumi Ink*, *Terracotta*, *Midnight*, *Botanical*, *Acid Mono*, *Nordic Slate*) with instant background inversion.
- **Symmetry & Aspect Ratios** — Toggle `None`, `Mirror`, or `4-Way` symmetry and switch between `1:1` (1080×1080), `4:5` (1080×1350), and `16:9` (1600×900).
- **True Vector SVG + High-Res PNG Export** — Downloads crisp `<svg>` paths directly from the same geometry engine used for canvas rendering.
- **Saved Snapshots & Shareable URLs** — Bookmark variations in `localStorage` or copy a URL hash that restores the exact piece.
- **Keyboard Shortcuts** — `R` randomize seed · `S` save snapshot · `E` export PNG · `T` toggle UI theme.

## Project Structure

```text
forma/
├── index.html   # Studio workspace & controls markup
├── styles.css   # Gallery framing, swatches & light/dark UI themes
├── app.js       # PRNG, 2D noise, 4 engines & Canvas/SVG dual backend
└── README.md    # Documentation & GitHub Pages guide
```

## Run & Deploy

Open `index.html` directly in any modern browser, or host on **GitHub Pages** (`Settings → Pages → Deploy from a branch → main / (root)`).
