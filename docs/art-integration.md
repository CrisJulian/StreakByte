# PC Build Lab Art Integration Report

## Stage 0 — Carry-over Fixes

### 1. Seated RAM Mirrored-Seam Check (`390 px` & `1280 px`, Dark & Light)
- **Inspection:** Captured `390x844` (`ram_top` `392 0 210 207` and `ram_bottom` `392 264 210 207`) and `1280x800` overview screenshots in dark and light themes (`art-intake/qa/stage0/`).
- **Finding:** Although the midpoint seam (`y = 222.5`) falls outside both `ram_top` (`y <= 207`) and `ram_bottom` (`y >= 264`), full-stick overview screenshots showed a faint horizontal butterfly crease where the two mirrored `ram-seated-edge-strip.webp` halves met.
- **Fix:** Updated `src/components/pcLab/svg/RamStickSvg.tsx` so only the outer 13-unit retention end caps use clipped `ram-seated-edge-strip.webp` (`preserveAspectRatio="xMidYMid meet"`), bridged across the middle by a code-drawn metallic spine using dedicated neutral tokens (`--pc-art-ram-body`, `--pc-art-ram-highlight`, `--pc-art-ram-groove`) in `src/components/pcLab/svg/pcLabPalette.css`. Re-captured dark/light `390 px` and `1280 px` views confirming zero seam or tonal step.

### 2. DDR4 vs DDR5 Mechanical Key-Notch Diagram
- **Hardware Source:** **JEDEC MO-309** (DDR4 288-pin UDIMM) vs **JEDEC MO-470** (DDR5 288-pin UDIMM). Both modules measure `133.35 mm` long with 288 pins, but the key notch sits at ~`54.2%` of edge width (`~72.25 mm` from the left edge) on DDR4 vs ~`51.9%` (`~69.2 mm`) on DDR5 to mechanically prevent cross-insertion.
- **Implementation:** Created `src/components/pcLab/DdrNotchDiagram.tsx` (art-only `--pc-art-pcb` / `--pc-art-brass` / `--pc-art-ink` + UI alignment dashed markers) and rendered it below the status banner in `src/views/labs/PcBuildLab.tsx` whenever `DDR4 RAM does not fit a DDR5 slot` is active. Left RAM art files untouched.

### 3. LGA1700 Left-Ear Speck Cleanup
- **Edit:** Sampled clean neighboring brushed-silver IHS ear pixels (`y = 207..210`, `241..244`, and `x = 29`) to paint out ONLY the small dark vertical smudge at `x = 20..28, y = 212..239` on `art-intake/processed/cpu-lga1700.png` (`384x456`). Saved to `art-intake/processed/cpu-lga1700-clean.{png,webp}` and copied to `public/art/pc-lab/cpu-lga1700.webp`. Originals in `art-intake/originals/` remain untouched. Inspected `art-intake/qa/stage0/lga1700-before-after.png` on dark and light backgrounds.

### 4. NVMe SSD Target Verification from `ram_bottom`
- **Verification:** Confirmed in `BoardZoomAndLabels.test.tsx` that selecting NVMe SSD while `ram_bottom` is zoomed auto-zooms to `'m2'` in interactive modes, AND `M2`'s dropzone (`x: 124..408, y: 345..407`) intersects `ram_bottom` (`x: 392..602, y: 264..471`) unobscured by DIMM zones (`x >= 450`) by `16` board units (`~29.7 CSS px` at `390 px`), allowing direct M.2 drops even without auto-zoom.

### Stage 0 Gate Results
- `npm test`: 43 files / 266 tests PASS (subsequent 1-line TS cleanup in `BoardZoomAndLabels.test.tsx` verified with `BoardZoomAndLabels.test.tsx` 9/9 PASS).
- `npm run build`: PASS (`tsc -b && vite build`).
- `npx playwright test --project=chromium`: 5/5 PASS.
- `npx playwright test --project=mobile-iphone`: 2/2 PASS.

## Stage 1 — PCIe Latch and GPUs

### 1. PCIe Latch (`pcie-latch.webp`)
- **File & Dimensions:** `public/art/pc-lab/pcie-latch.webp` (`456x104`, aspect `4.3846:1`).
- **Placement & Scale:** Pivot `(356, 450)` from `am5-atx.json`, hinge fraction `(0.0858, 0.6295)`, rendered at `32 x 7.30` units (`scale = 0.0702`, `preserveAspectRatio="xMidYMid meet"`) with vector fallback on `onError`.
- **Swept Footprint & Collision Check (`42°` open angle):**
  - Closed (`0°`): `x: 353.3..385.3, y: 445.4..452.7` (`100%` inside the `48x48` non-rotating hitbox `344..392, 426..474`, `+26.8` clear of chipset `x=412`).
  - Open (`42°`): `x: 353.3..380.8, y: 445.4..471.6` (`100%` inside the `48x48` hitbox, `+31.2` clear of chipset, `+37.7` clear below M.2 `y=407`, `+68` clear above PCIe x1 slot, zero hitbox overlaps). Kept `42°` open angle with no foreshortening required.

### 2. Code-Drawn On-Board GPU Strips & Tray Icons
- **Board Strips (`GpuCardSvg.tsx` & `GpuSection.tsx`):**
  - Switched `GpuSection.tsx` slot rect to `sh sh-art` so the real PCIe x16 slot on `board-base.webp` remains visible beneath hitboxes.
  - Added `fanCount` and `powerHeaderCount` in `src/data/components/pcParts.json` (`gpu`: `fanCount: 2, powerHeaderCount: 1`; `gpu_long_x16`: `fanCount: 3, powerHeaderCount: 2`; `gpu_capture_x1`: `fanCount: 0, powerHeaderCount: 0`).
  - Rendered code-drawn dark rounded shrouds (`--pc-art-gpu-shroud`, `--pc-art-gpu-fan`, `--pc-art-gpu-fin`, `--pc-art-silver`, `--pc-art-brass`) with zero SVG `<filter>` elements, stamped steel left bracket, gold fingers, fan-ring bumps / x1 heatsink slats, and auxiliary power headers; preserved `#gpu-card-installed`, `.pcb-ram-pulse`, `data-testid="gpu-press-cue"`, and `data-gpu-status`.
  - Layered `<GpuCardSvg />` after `<PcieLatchSvg />` so long triple-fan GPUs overhang the locked latch naturally while keeping the latch uncovered when empty (`latch_closed` / `latch_open`).
- **Tray & DragOverlay (`DraggablePartButton.tsx`, `PcBuildLab.tsx`):**
  - Integrated `gpu-standard-tray.webp` (`464x185`, `2.51:1`), `gpu-long-tray.webp` (`469x178`, `2.63:1`), and `capture-card-tray.webp` (`464x273`, `1.70:1`) at `h-4` / `h-5` (`object-contain` + swatch fallback on `onError`), paired with neutral `DUAL FAN` / `TRIPLE FAN` / `X1` tags (`aria-hidden="true"` so accessible button names remain unchanged).
- **Honest Visual Assessment:**
  - *On-board strips (`1280 px` & `390 px`):* Dual-fan, triple-fan, and x1 strips read clearly over the real dark PCB and PCIe x16 slot. Highlight strips and hub ridges give depth without blurring or SVG filters.
  - *Tray icons (`16 px` height):* At `16 px` tray height, the two dark GPU shrouds look nearly identical by silhouette alone (their dark shrouds compress horizontally inside `56 px`), so the `DUAL FAN` / `TRIPLE FAN` / `X1` tags carry most of the instant visual distinction; the x1 capture card also reads well via its metallic bracket and shorter body. Notice in narrow side-by-side tray tiles `"Triple-Fan GPU 34..."` slightly ellipsizes beside the `TRIPLE FAN` tag, though still identifiable.

### Stage 1 Gate Results
- `npm test`: 43 files / 267 tests PASS.
- `npm run build`: PASS (`tsc -b && vite build`).
- `npx playwright test --project=chromium`: 5/5 PASS.
- `npx playwright test --project=mobile-iphone`: 2/2 PASS.

## Stage 2 — Cooler and Thermal Paste

### 1. Cooler Assets & Fit Ratios
- **`cooler-standard.webp`** (`458x458`, aspect `1.0000:1`): Mounted in `COOLER` JSON box (`240, 132, 151x175`, box aspect `0.8629:1`) at `132.88 x 132.88` (`scale = 0.2901`, `preserveAspectRatio="xMidYMid meet"`), centered cleanly over the socket without stretching.
- **`cooler-tall.webp`** (`457x460`, aspect `0.9935:1`): Mounted for `cooler_tall_am5` (`Tower Cooler 175mm (AM5)`) at `151.00 x 151.99` (`scale = 0.3304`, `preserveAspectRatio="xMidYMid meet"`), filling the full mount box width so the dual-tower decoy visibly differs in size on the board as well as failing the `165 mm` case clearance check (`175 mm > 165 mm`).
- **Constraints Preserved (`HitboxStability.test.tsx`):** `<CpuCoolerSvg>` preserves vector fallback on `onError` using purely `var(--pc-*)` CSS custom properties, zero inline `#hex` colors, and zero `<text>` elements. Lever (`0°` closed) and warmer outlined code-drawn paste dot (`ThermalPasteSvg.tsx`) read cleanly prior to cooler installation and sit cleanly beneath the cooler once mounted.

### 2. Tray & Drag Icons
- Integrated `thermal-paste.webp` (`446x114`, `3.9123:1`), `cooler-standard.webp` (`cooler` & `cooler_lga1700`), and `cooler-tall.webp` (`cooler_tall_am5`) in `DraggablePartButton.tsx` and `DragOverlay` (`PcBuildLab.tsx`) with `onError` swatch fallbacks.

### Stage 2 Gate Results
- `npm test`: 43 files / 268 tests PASS.
- `npm run build`: PASS (`tsc -b && vite build`).
- `npx playwright test --project=chromium`: 5/5 PASS.
- `npx playwright test --project=mobile-iphone`: 2/2 PASS.

## Stage 3 — M.2, SATA Decoy, Standoff, and Screw

### 1. M.2 Board Holes & Calibration (`am5-atx.json`)
Measured all 4 standoff holes on `board-base.png` along centerline `y = 392` from connector mouth `x = 384` (scale `~2.31` units/mm):
- **2242:** `cx = 286.6` (`97.4` units = `42 mm` * `2.32`)
- **2260:** `cx = 249.2` (`134.8` units = `60 mm` * `2.25`)
- **2280:** `cx = 199.0` (`185.0` units = `80 mm` * `2.31`) <-- **Selected for `m2_slot_1.hotspots.standoff`** (`cx: 199, cy: 392`, hitbox `x: 175, y: 368, w: 48, h: 48`).
- **22110:** `cx = 130.0` (`254.0` units = `110 mm` * `2.31`) (previous placeholder was at `135, 391`).
- Moved `connector.pivot` to `{ x: 384, y: 392 }` and `m2_slot_1.labelPos.y` to `428` (clears SSD bottom `420` and PCIe dropzone `436`). Stage-wide non-overlap check passes cleanly (`0` overlaps).

### 2. Asset Integration & Fallbacks
- **`m2-nvme.webp`** (`453x133`, `3.4060:1`, connector RIGHT, screw notch LEFT): Fitted in `M2SsdSvg.tsx` at `190 x 55.78` (`scale = 0.4194`, `x = 194`, `y = 364.11`, `preserveAspectRatio="xMidYMid meet"`). Rotates via CSS (`angledDeg = 28°`) about `{ x: 384, y: 392 }` while `"Press flat"` remains non-rotating in `BoardOverlayLayer.tsx`. Preserved `#m2-ssd-stick`, `.pcb-ram-pulse`, `data-testid` cues, and vector fallback on `onError`. Switched `M2Section.tsx` slot rect to `sh sh-art`.
- **`standoff.webp`** (`476x435`, `1.0943:1`) & **`screw.webp`** (`428x430`, `0.9953:1`): Integrated in `M2ScrewSvg.tsx` at `(199, 392)` (`13.5x12.34` standoff, `14x14.07` screw, `preserveAspectRatio="xMidYMid meet"`, `onError` vector fallbacks). Preserved `#m2-standoff-screw`, `.pcb-screw`, `.pcb-screw-spin`, and `data-testid` cues.
- **`sata-ssd.webp`** (`320x446`, `0.7175:1`): Tray & `DragOverlay` icon alongside `m2-nvme.webp` and `screw.webp`. Confirmed `pcCompatibility.ts` rejection explicitly explains: `2.5" SATA SSD uses a SATA data and power cable connector, not the M.2 2280 NVMe slot.`

### Stage 3 Gate Results
- `npm test`: 43 files / 269 tests PASS.
- `npm run build`: PASS (`tsc -b && vite build`).
- `npx playwright test --project=chromium`: 5/5 PASS.
- `npx playwright test --project=mobile-iphone`: 2/2 PASS.

## Stage 4 — Form-Factor Change (Micro-ATX Board + Mini-ITX Decoy Case)

### 1. Files, Renames, Strings, and Tests Touched
- **Identifier rename:** `case_matx_compact` -> `case_itx_compact` across `src/types/streakbyte.ts` (`CaseId`), `src/data/cases/cases.json`, `src/domain/rules/pcBuild.ts`, `src/domain/rules/caseStage.ts`, `src/domain/rules/__tests__/compatibilityEngine.test.ts`, and `src/domain/rules/__tests__/caseStage.test.ts`.
- **Motherboard & Assembled Board JSON:**
  - `src/data/motherboards/am5-atx.json`: `name` -> `"AM5 Micro-ATX Motherboard"`, `formFactor` -> `"Micro-ATX"`.
  - `src/data/components/pcParts.json`: `assembled_board` `formFactor` -> `"Micro-ATX"` (kept tray label `"Assembled AM5 board"` so existing UI/E2E selectors stay intact).
- **Case Specs (`src/data/cases/cases.json`):**
  - `case_atx_mid`: `formFactorLabel` -> `"ATX / Micro-ATX / Mini-ITX"`, `supportedFormFactors` -> `["ATX", "Micro-ATX", "Mini-ITX"]`.
  - `case_itx_compact`: `name` -> `"Compact Mini-ITX Case"`, `formFactorLabel` -> `"Mini-ITX only"`, `supportedFormFactors` -> `["Mini-ITX"]`.
- **Rules & Messages:**
  - `src/domain/rules/compatibilityEngine.ts`: updated `checkCaseFormFactor` to use grammatical `a`/`an` + beginner-friendly explanation (`"AM5 Micro-ATX Motherboard is a Micro-ATX board, which is too large for Compact Mini-ITX Case (supports Mini-ITX only). Choose a case that supports Micro-ATX (like an ATX mid-tower)."`).
  - `src/domain/rules/caseStage.ts`: updated `CASE_BAY` wrong-part message from `"ATX PC case"` to `"compatible PC case"`.
- **Tests Updated:** `src/domain/rules/__tests__/compatibilityEngine.test.ts`, `src/domain/rules/__tests__/caseStage.test.ts`, and `src/views/labs/__tests__/labs.test.tsx`. General curriculum lessons (`hw.ts`, `quizBank.ts`) remain unchanged.

### 2. Standoff & Screw Counts Used
- Kept **4 corner standoffs and 4 motherboard screws** (`boardScrewCount: 4`, `mb_screw_1..4`) for the Micro-ATX board inside the ATX Mid-Tower bay (real-world Micro-ATX boards commonly use 6–8 standoffs inside an ATX chassis, while the 4 corner standoffs represent the mounting footprint without altering step count, scoring, or E2E cadence).

### Stage 4 Gate Results
- `npm test`: 43 files / 269 tests PASS.
- `npm run build`: PASS (`tsc -b && vite build`).
- `npx playwright test --project=chromium`: 5/5 PASS.
- `npx playwright test --project=mobile-iphone`: 2/2 PASS.

## Stage 5 — Case Stage Art, Mounted Board & Plugs

### 1. Art Cleanup & Integration
- `psu-300w.png`: stripped a single `16 px` disconnected magenta-halo speck (`x=473..483, y=133..136`) to `art-intake/processed/psu-300w-clean.{png,webp}` and copied to `public/art/pc-lab/psu-300w.webp` (`487x199`, `27.62 KB`).
- Copied `case-atx.webp` (`456x463`), `case-compact.webp` (`433x440`), `io-shield.webp` (`151x463`), `psu-650w.webp` (`461x242`), and all 6 plug images (`plug-24pin.webp`, `plug-8pin-eps.webp`, `plug-4plus4-eps.webp`, `plug-8pin-pcie.webp`, `plug-4pin-atx12v.webp`, `plug-sata-power.webp`) to `public/art/pc-lab/`.
- `CaseChassisSvg.tsx`, `IoShieldSvg.tsx`, `CasePsuSvg.tsx`, `CaseScrewSvg.tsx`, `MountedBoardSvg.tsx`, `PowerCablesSvg.tsx`, `PlugCompareCard.tsx`, `DraggablePartButton.tsx`, and `PcBuildLab.tsx`: integrated WebP art with `preserveAspectRatio="xMidYMid meet"` everywhere, CSS-var vector fallbacks on `onError`, mounted board parts + GPU/cooler clearance overflow indicators, PSU/header plug housings, tray/drag thumbnails, and a live PCIe-vs-EPS keyed-pin comparison card (`PlugCompareCard`) on wrong-plug errors.

### 2. Aspect Ratios & JSON Container Fit (`case_atx_mid`)
- `case-atx.webp` (`456x463`, ratio `0.985`) inside `chassisRect` inset (`556x360`, ratio `1.544`) with `xMidYMid meet`: letterboxed horizontally (`scale = 0.778`, `~354.5x360` art centered in `556x360`) over `--pc-art-ink` chassis backing — zero crop or distortion.
- `io-shield.webp` (`151x463`, ratio `0.326`) inside `ioCutout` (`22x116`, ratio `0.190`) with `xMidYMid meet`: scaled to width `22x67.5`, centered vertically inside `22x116`.
- `psu-650w.webp` (`461x242`, ratio `1.905`) & `psu-300w.webp` (`487x199`, ratio `2.447`) inside `psuBay` (`176x72`, ratio `2.444`): `psu-300w` fills `99.9%`, `psu-650w` sits at `137x72` centered over PSU backing.
- `board-base.webp` (`463x455`, ratio `1.018`) inside `motherboardBay.boardRect` (`336x212`, ratio `1.585`) with `xMidYMid meet`: renders at `215.7x212` centered in `motherboardBay`, showing realistic mounted PCB alongside code-drawn GPU/cooler clearance bars.

### 3. Honest Readability & Contrast Findings
- Dark plug housings (`plug-8pin-eps`, `plug-8pin-pcie`, `plug-4pin-atx12v`) and case chassis thumbnails (`case-atx`, `case-compact`) rendered at small tray/socket sizes against dark backgrounds have low internal black-on-dark-slate edge contrast without code-drawn outline badges; keying pins remain clearly legible inside the `PlugCompareCard` close-up.

### Stage 5 Gate Results
- `npm test`: 43 files / 270 tests PASS (including `MountedBoardSvg.test.tsx` 5/5 PASS).
- `npm run build`: PASS (`tsc -b && vite build`).
- `npx playwright test --project=chromium`: 5/5 PASS.
- `npx playwright test --project=mobile-iphone`: 2/2 PASS.

## Stage 6 — Board Resolution Check (Conditional)

### 1. Original File Audit
- Inspected all **38 files** in `art-intake/originals/` using headless Chromium `naturalWidth`/`naturalHeight`: **0 files exceed `1600 px` wide** (maximum dimension across all originals is `1024 px`; the uploaded board source is `512x512`).
- Because no higher-resolution board file was supplied, `public/art/pc-lab/board-base.webp` remains untouched at **`463x455` px** (`81.38 KB` / `83,336 B`), rendered inside `boardRect = { x: 8, y: 8, width: 624, height: 613 }` (`viewBox 640x630`).

### 2. Achieved Source-to-CSS Pixel Ratio (`board-base.webp`, 463 source px wide)
Computed from live rendered `svg.pcb` CSS widths (`344.00 CSS px` at `390x844` mobile and `599.36 CSS px` at `1280x800` desktop) using `boardCssWidth = (624 / viewBoxWidth) * svgCssWidth`:

| Viewport / Region | ViewBox Width (units) | Rendered SVG Width (CSS px) | Board Width on Screen (CSS px) | 1x (`src px / CSS px`) | 2x DPR (`src px / dev px`) | 3x DPR (`src px / dev px`) |
| --- | --- | --- | --- | --- | --- | --- |
| Desktop `overview` (`1280x800`) | 640 | 599.36 | 584.38 | 0.792 | 0.396 | 0.264 |
| Mobile `overview` (`390x844`) | 640 | 344.00 | 335.40 | 1.380 | 0.690 | 0.460 |
| Mobile `cpu` (`174 32 300 295`) | 300 | 344.00 | 715.52 | 0.647 | 0.324 | 0.216 |
| Mobile `ram_top` (`392 0 210 207`) | 210 | 344.00 | 1022.17 | 0.453 | 0.226 | 0.151 |
| Mobile `ram_bottom` (`392 264 210 207`) | 210 | 344.00 | 1022.17 | 0.453 | 0.226 | 0.151 |
| Mobile `m2` (`96 210 324 319`) | 324 | 344.00 | 662.52 | 0.699 | 0.349 | 0.233 |
| Mobile `pcie` (`122 314 280 276`) | 280 | 344.00 | 766.63 | 0.604 | 0.302 | 0.201 |

> Only mobile `overview` exceeds `1.0x` at 1x CSS DPR (`1.380`); zoomed mobile regions (`0.453`–`0.699` at 1x, `0.226`–`0.349` at 2x DPR) and desktop `overview` (`0.396` at 2x DPR) upscale the `463 px` board texture. Generating/re-exporting a `1200–2048 px` board original will drop directly into `public/art/pc-lab/board-base.webp` with zero JSON coordinate changes.

---

## Stage 7 — Final Audit, Performance, Accessibility & Asset Manifest

### 1. End-to-End Flow & Visual Audit (`art-intake/qa/final/`)
Verified complete guided build end-to-end (Board -> Case -> Cables -> Power On POST -> `12 / 12` Summary) at `390x844` (`hasTouch: true`) and desktop `1280x800` (including oversized cooler/GPU rejection check against ATX mid-tower limits, dark & light themes, and Debug/Ref Art ON & OFF overlays). Screenshots saved in `art-intake/qa/final/` and visually inspected:
- Board empty dark/light & Debug+Ref Art (`desktop-board-empty-dark-off.png`, `desktop-board-empty-light-off.png`, `desktop-board-empty-dark-debug-ref.png`): board image, socket frame, lid, lever, clips, standoff, PCIe latch, and filtered debug pills render crisply with legible labels in both themes.
- Board assembled (`desktop-board-assembled-dark.png`, `mobile-board-assembled-dark.png`): standard & tall dual-tower coolers, DDR5 sticks, NVMe M.2 with screw, and data-driven GPU bars render in clean z-order.
- Case stage & POST boot (`mobile-case-cabled-dark.png`, `mobile-boot-post-dark.png`): case chassis, I/O shield, 650W PSU, mounted board, routed cables/plugs, POST health screen, and `12 / 12` summary verified; minor pre-existing quirk noted where the top-left `"ATX Mid-Tower Case (side view)"` overlay label slightly clips `"ATX Mid-"` at `x=0` in `CaseView`.

### 2. Performance (`vite preview` Production Build)
- **Asset footprint (`public/art/pc-lab/`):** `32` WebP files totaling **`1,113,234 B` (`1,087.14 KB` / `1.06 MB`)**.
- **Largest file:** `board-base.webp` at **`81.38 KB` (`83,336 B`)** — every asset is far under the `400 KB` threshold.
- **Page & asset timings (`performance.getEntriesByType` at `1280x800`):**
  - `first-paint`: **`92.0 ms`**, `first-contentful-paint`: **`300.0 ms`**
  - `domContentLoadedEventEnd`: **`134.6 ms`**, `loadEventEnd`: **`134.6 ms`**
  - Board-stage WebPs observed in resource timing: `21` requests, `board-base.webp` **`13.6 ms`** (`83,636` transfer bytes), slowest `.webp` **`44.7 ms`** (`gpu-long-tray.webp`).

### 3. Mobile (`390x844`) Zoomed Target Accessibility (`getBoundingClientRect()`)
All `24` interactive targets measured across every zoomed region exceed the `24x24` visible CSS px minimum (minimum observed across all regions: `36.0 x 31.9 CSS px`):

| Region | Target | Raw `w x h` (CSS px) | Visible Clipped `w x h` (CSS px) |
| --- | --- | --- | --- |
| `ram_top` | `ram-clip-top-A1..B2` (x4) | `36.0 x 72.1` | `36.0 x 72.1` |
| `ram_top` | `ram_top dropzone A1..B2` (x4) | `36.0 x 565.1` | `36.0 x 257.2` |
| `ram_bottom` | `ram-clip-bottom-A1..B2` (x4) | `36.0 x 72.1` | `36.0 x 72.1` |
| `ram_bottom` | `ram_bottom dropzone A1..B2` (x4) | `36.0 x 565.1` | `36.0 x 214.6` |
| `m2` | `m2-standoff-screw` | `51.0 x 51.0` | `51.0 x 51.0` |
| `m2` | `m2 dropzone` | `301.5 x 65.8` | `301.5 x 65.8` |
| `pcie` | `pcie-x16-latch` | `59.0 x 59.0` | `59.0 x 59.0` |
| `pcie` | `pcie dropzone` | `256.8 x 31.9` | `256.8 x 31.9` |
| `cpu` | `cpu-socket-lever (closed)` | `55.0 x 142.2` | `55.0 x 142.2` |
| `cpu` | `cpu-socket-lever (open)` | `55.0 x 143.3` | `55.0 x 143.3` |
| `cpu` | `cpu dropzone` | `131.9 x 142.2` | `131.9 x 142.2` |
| `cpu` | `cooler dropzone` | `173.1 x 200.7` | `173.1 x 200.7` |

### 4. Final Asset Manifest Table (All 32 Files in `public/art/pc-lab/`)

| Part | File | Pixel & File Size | Fit Ratio / Behavior (`xMidYMid meet`) | Used Where | Fallback (`onError`) |
| --- | --- | --- | --- | --- | --- |
| Motherboard Base | `board-base.webp` | `463x455` (`81.38 KB`) | `1.018` in `624x613` (`1.018`); letterboxed `215.7x212` in Case bay | `BoardView`, `MountedBoardSvg` | Solid PCB `<rect>` + vector trace layout |
| CPU Socket Frame | `cpu-socket-frame.webp` | `400x460` (`37.14 KB`) | `0.870` in CPU socket box `96x110` (`0.873`) | `CpuSection` | Vector socket bezel `<rect>` |
| Socket Load Plate Lid | `socket-load-plate-lid.webp` | `362x459` (`30.79 KB`) | `0.789` in lid box; closed & hinged-up flip (`scaleY(-1)`) | `CpuSection` | Vector stamped steel plate `<g>` |
| Socket Lever | `socket-lever.webp` | `70x451` (`5.90 KB`) | `0.155`; rotated `0°` / `-180°` about `(384, 168)` | `CpuSection` | Vector retention arm `<path>` |
| CPU AM5 | `cpu-am5-fixed.webp` | `454x454` (`68.38 KB`) | `1.000` in `96x96`; rotated by `cpuRotation`; pin-1 corner triangle | `CpuChipSvg`, `DraggablePartButton`, `PcBuildLab` DragOverlay | Code-drawn AM5 IHS SVG |
| CPU LGA1700 | `cpu-lga1700.webp` | `384x456` (`45.01 KB`) | `0.842` in `96x96`; pin-1 corner triangle in tray/drag | `CpuChipSvg`, `DraggablePartButton`, `PcBuildLab` DragOverlay | Code-drawn LGA1700 IHS SVG |
| Standard Cooler | `cooler-standard.webp` | `458x458` (`68.06 KB`) | `1.000` in `132.88x132.88` centered at socket | `CpuCoolerSvg`, `DraggablePartButton`, `PcBuildLab` DragOverlay | `--pc-art-*` heatsink & 9-blade fan SVG |
| Tall Dual-Tower Cooler | `cooler-tall.webp` | `457x460` (`54.73 KB`) | `0.993` in `151x152` centered at socket | `CpuCoolerSvg`, `DraggablePartButton`, `PcBuildLab` DragOverlay | `--pc-art-*` heatsink & fan SVG |
| Thermal Paste Syringe | `thermal-paste.webp` | `446x114` (`5.93 KB`) | `3.912` in tray/drag thumbnail (`100%`) | `DraggablePartButton`, `PcBuildLab` DragOverlay (dot stays code-drawn) | Code-drawn paste blob SVG |
| DDR5 RAM Face | `ram-ddr5-face.webp` | `464x127` (`20.24 KB`) | `3.654` in tray/drag; `22%` cropped broadside in `MountedBoardSvg` | `DraggablePartButton`, `PcBuildLab`, `MountedBoardSvg` | Code-drawn DDR5 PCB stick |
| DDR4 RAM Face | `ram-ddr4-face.webp` | `466x132` (`23.65 KB`) | `3.530` in tray/drag | `DraggablePartButton`, `PcBuildLab`, `MountedBoardSvg` | Code-drawn DDR4 decoy stick |
| RAM Seated Edge Strip | `ram-seated-edge-strip.webp` | `456x32` (`3.62 KB`) | Two `13`-unit end caps + `--pc-art-ram-*` bridge (`14.25` src) | `RamStickSvg` | Code-drawn DIMM spreader edge |
| DIMM Clip | `dimm-clip.webp` | `380x213` (`22.64 KB`) | `1.784`; closed / `-35°` open at top & bottom clips | `RamClipSvg` | Vector angled clip latch |
| M.2 NVMe SSD | `m2-nvme.webp` | `453x133` (`14.42 KB`) | `3.406` in `190x55.78` pivoting at `(384, 392)` | `M2SsdSvg`, `DraggablePartButton`, `PcBuildLab` | Vector M.2 PCB + gold notch |
| SATA 2.5" SSD | `sata-ssd.webp` | `320x446` (`29.16 KB`) | `0.717` in tray/drag thumbnail | `DraggablePartButton`, `PcBuildLab` | Code-drawn SATA casing |
| M.2 Standoff | `standoff.webp` | `476x435` (`64.52 KB`) | `1.094` centered at 2280 hole `(199, 392)` | `M2ScrewSvg`, `M2Section` | Brass standoff hex vector |
| Screw (M.2 / Case) | `screw.webp` | `428x430` (`68.02 KB`) | `0.995` centered at screw holes & Loose Screws tray | `M2ScrewSvg`, `CaseScrewSvg`, `DraggablePartButton`, `PcBuildLab` | Phillips metal screw vector |
| PCIe Latch | `pcie-latch.webp` | `456x104` (`12.70 KB`) | `4.385` (`32x7.30`) rotating `0°` / `42°` around `(356, 450)` | `PcieLatchSvg` | Vector retaining tab |
| Standard GPU (Tray/Mount) | `gpu-standard-tray.webp` | `464x185` (`19.45 KB`) | `2.508` in tray/drag & Case broadside mount | `DraggablePartButton`, `PcBuildLab`, `MountedBoardSvg` | Vector GPU silhouette |
| Long Triple-Fan GPU (Tray/Mount) | `gpu-long-tray.webp` | `469x178` (`16.79 KB`) | `2.635` in tray/drag & Case broadside mount | `DraggablePartButton`, `PcBuildLab`, `MountedBoardSvg` | Vector long GPU silhouette |
| Capture Card x1 (Tray/Mount) | `capture-card-tray.webp` | `464x273` (`15.94 KB`) | `1.700` in tray/drag | `DraggablePartButton`, `PcBuildLab` | Vector x1 card silhouette |
| ATX Mid-Tower Case | `case-atx.webp` | `456x463` (`29.47 KB`) | `0.985` inside `556x360` (`1.544`) chassis backing (letterboxed, `0` crop) | `CaseChassisSvg`, `DraggablePartButton`, `PcBuildLab` | Vector dark chassis bay |
| Compact Mini-ITX Case | `case-compact.webp` | `433x440` (`28.79 KB`) | `0.984` inside `512x344` (`1.488`) chassis backing (letterboxed) | `CaseChassisSvg`, `DraggablePartButton`, `PcBuildLab` | Vector compact chassis bay |
| Rear I/O Shield | `io-shield.webp` | `151x463` (`24.46 KB`) | `0.326` inside `22x116` (`0.190`) `ioCutout` | `IoShieldSvg`, `DraggablePartButton`, `PcBuildLab` | Vector punched shield cutouts |
| 650W Modular PSU | `psu-650w.webp` | `461x242` (`40.29 KB`) | `1.905` in `176x72` (`2.444`) `psuBay` | `CasePsuSvg`, `DraggablePartButton`, `PcBuildLab` | Vector PSU box + specs label |
| 300W Budget PSU | `psu-300w.webp` | `487x199` (`27.62 KB`) | `2.447` in `176x72` (`2.444`, `99.9%` fill) | `CasePsuSvg`, `DraggablePartButton`, `PcBuildLab` | Vector budget PSU box |
| 24-pin ATX Plug | `plug-24pin.webp` | `893x304` (`52.02 KB`) | `2.938` in port/header/tray | `PowerCablesSvg`, `DraggablePartButton`, `PcBuildLab` | Vector keyed housing |
| 8-pin EPS Plug | `plug-8pin-eps.webp` | `409x299` (`31.20 KB`) | `1.368` in port/header/tray/PlugCompareCard | `PowerCablesSvg`, `PlugCompareCard`, `DraggablePartButton` | Vector EPS housing |
| 4+4 EPS Plug | `plug-4plus4-eps.webp` | `409x460` (`43.11 KB`) | `0.889` in tray/drag | `PowerCablesSvg`, `DraggablePartButton`, `PcBuildLab` | Vector split EPS housing |
| 8-pin PCIe Plug | `plug-8pin-pcie.webp` | `439x311` (`44.97 KB`) | `1.412` in port/header/tray/PlugCompareCard | `PowerCablesSvg`, `PlugCompareCard`, `DraggablePartButton` | Vector PCIe housing |
| 4-pin ATX12V Plug | `plug-4pin-atx12v.webp` | `342x428` (`37.38 KB`) | `0.799` in tray/drag | `PowerCablesSvg`, `DraggablePartButton`, `PcBuildLab` | Vector 4-pin housing |
| SATA Power Plug | `plug-sata-power.webp` | `420x201` (`19.36 KB`) | `2.090` in port/tray/drag | `PowerCablesSvg`, `DraggablePartButton`, `PcBuildLab` | Vector L-keyed SATA housing |

### 5. Weak / Regenerate Candidates List
1. **Higher-res `board-base.webp` (`>= 1200–2048 px` square):** Current `463x455` drops to `0.226–0.349` source px per device px on zoomed `2x` mobile regions (`ram_top`, `cpu`, `pcie`, `m2`).
2. **Brighter edge rim / key lighting on dark plug & case photos (`plug-8pin-eps`, `plug-8pin-pcie`, `plug-4pin-atx12v`, `case-atx`, `case-compact`):** Black plastic housings blend into `#0f172a` dark tray tiles and cable sockets at thumbnail scale without extra rim lighting.
3. **Wider ~`1.5:1` chassis renders (`case-atx`, `case-compact`):** Current `~0.985` square crops leave left/right letterboxing inside the `556x360` (`1.544`) `chassisRect`.
4. **Top-left Case stage label (`CaseView`):** Pre-existing `<text>` label `"ATX Mid-Tower Case (side view)"` clips its left prefix at `x=0` in `CaseView`.
