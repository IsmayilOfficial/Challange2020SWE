# Challange2020SWE

An interactive web workbench and step-by-step algorithm visualizer ported from the [`IsmayilOfficial/Challange2020SWE`](https://github.com/IsmayilOfficial/Challange2020SWE) C console program.

It preserves the exact behavior of the original `main.c` word-packing challenge while adding a configurable **Smart Pack Mode**, a live **Strict C vs Smart Pack** diff view, an interactive execution step debugger, and a side-by-side `main.c` vs JavaScript source comparison.

---

## Languages & Technologies

| Icon | Technology | Role |
| :---: | :--- | :--- |
| ![C](docs/icons/c.svg) | **C** | Original console algorithm (`main.c` reference) |
| ![TypeScript](docs/icons/typescript.svg) | **TypeScript** | Strict C & Smart Pack engines, UI types |
| ![JavaScript](docs/icons/javascript.svg) | **JavaScript** | Portable reference engine (`packer.js`) |
| ![React](docs/icons/react.svg) | **React 19** | Interactive workbench, grid, and debugger UI |
| ![Vite](docs/icons/vite.svg) | **Vite 6** | Dev server and production bundling |
| ![HTML5](docs/icons/html5.svg) | **HTML5** | Document entry and semantic grid markup |
| ![CSS3](docs/icons/css3.svg) | **CSS3** | Dark terminal workbench layout and grid cells |
| ![Node.js](docs/icons/nodejs.svg) | **Node.js 22** | Build and runtime tooling |

---

## Screenshots

### Workbench & 10×10 Grid View
Editable `file.txt` buffer with per-line character validation (`length/width`), color-coded cell provenance (`Exact 10-char word`, `Word 1`, `Word 2`, `Padding +`), and live `stdout` output.

![Workbench Overview](docs/screenshots/workbench-overview.png)

### Live Strict C vs Smart Pack Diff & Step Debugger
Side-by-side comparison highlighting row and character differences between **Strict C Mode** and **Smart Pack Mode**, paired with an interactive execution step trace inspecting `arr[0..9]` and `sec[0..9]`.

![Step Debugger and Live Diff](docs/screenshots/step-debugger.png)

### Side-by-Side Source Comparison (`main.c` vs `packer.js`)
Collapsible source comparison showing the original `main.c` code alongside its JavaScript equivalent, with automatic phase highlighting synced to the step debugger in Strict C mode.

![Source Comparison](docs/screenshots/source-comparison.png)

---

## Key Features

- **Strict C Mode**: Faithfully replicates `main.c` — fixed `10×10` grid, `+` padding, `"word too long fix it "` length guard, `sec[0..2]` assignment rules (including `sec[2]` overwrites), and reverse printing from `sec[9]` down to `sec[0]`.
- **Smart Pack Mode**: Skips oversized words instead of halting, packs words using best-fit bin packing without overwriting rows, and supports configurable **Width** (`6–20`), **Rows** (`4–16`), and **Pad Character**.
- **Live Strict C vs Smart Pack Diff**: Real-time row-by-row and character-by-character diff table with `MATCH` / `DIFF` status, packed word counts, and a **Differences Only** filter.
- **Execution Step Trace & Memory Inspector**: Step through `read`, `exact10`, `pair`, `pad`, and `print` phases while inspecting live `arr` and `sec` buffer mutations.
- **Keyboard Shortcuts**: Navigate the step debugger with `Left` / `Right` (or `J` / `K`), toggle playback with `Space`, and jump to start/end with `Home` / `End`.
- **File I/O & Presets**: Upload or download `file.txt`, copy `stdout`, or switch between sample presets (`Original file.txt`, `Strict C Overwrite Demo`, `Multi-Row Pack`, `Word Too Long Error`).

---

## Local Development

```bash
# Install dependencies
npm install

# Start the development server on http://localhost:3000
npm run dev

# Typecheck
npm run lint

# Build for production
npm run build
```

---

## Project Structure

```text
├── docs/
│   ├── icons/              # Language & framework SVG icons
│   └── screenshots/        # Application screenshots
├── src/
│   ├── App.tsx             # Workbench UI, diff table, debugger & source panel
│   ├── codeComparison.ts   # Original main.c & JS equivalent with phase line maps
│   ├── index.css           # Terminal workbench styling & dynamic grid columns
│   ├── main.tsx            # React entry point
│   ├── packer.ts           # Strict C & Smart Pack engines + step trace generator
│   └── presets.ts          # Sample file.txt presets
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```
