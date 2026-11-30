# StreakByte PC Build Lab — Full Board Calibration & Resolution Report

**Status:** Proposed calibration ONLY — **zero** app source code, JSON files, tests, or existing SVG assets were modified. All calibrated screenshots and pixel proofs live in [`art-intake/qa/`](../art-intake/qa).

---

## 1. Resolution Check (All 38 Originals vs. 1024×1024 & 2× DPR Budget)

### A. Original Upload Dimensions (`art-intake/originals/` — 38 files)
Of the **38** originals received, **only 4** arrived at `>= 1024 px` wide; the remaining **34** arrived at **`512×512`** (**2× linear downscale / 4× pixel loss** compared to `1024×1024`), including `board-base` (`media_1795934362710_00dd754d.jpg`), which was intended at `1024×1024`:

| Resolution Group | Files (`art-intake/originals/`) | Downscale vs. `1024×1024` |
|---|---|---|
| **`1024 × 1024`** (`3`) | `media_1795899547162_2156b55d.jpg` (old 24-pin), `media_1795899553016_3ad6ac9c.jpg` (old EPS), **`media_1795935177480_b17f9c37.jpg`** (clean v3 24-pin) | `1.0×` (none) |
| **`1024 × 571`** (`1`) | `media_1795934370078_cf784ea8.jpg` (v2 24-pin) | `1.0×` width (`16:9` crop) |
| **`512 × 512`** (`34`) | **`media_1795934362710_00dd754d.jpg` (`board-base`)** + all other 33 uploads (`case-atx`, `case-compact`, `cooler-standard`, `cooler-tall`, `cpu-am5`, `cpu-lga1700`, `ram-*`, `m2-nvme`, `sata-ssd`, `psu-*`, `io-shield`, tray GPUs/capture, clips/lever/latch, screw/standoff/paste, v2 `8-pin`/`4-pin` plugs) | **`2.0×` linear (`4.0×` fewer pixels)** |

### B. Effective 2× DPR Source Resolution Audit (Board at `624 CSS px` wide)
Using calibrated board CSS scale (`boardRect = 624 × 613 CSS px`, `1 viewBox unit = 1 CSS px`), `Required 2× DPR = 2 × cssW × 2 × cssH`:

| Asset (`art-intake/processed/`) | Processed (`W×H`) | Display CSS (`W×H`) | Required `2×` DPR | `Actual / Req` | Flag & Target Upload Res |
|---|---:|---:|---:|---:|---|
| **`board-base`** | `463×455` | `624×613` | **`1248×1226`** | **`0.37×`** | **SHORT (`2.70×`!)** — re-upload at **`>= 1536×1536`** (or min `1024×1024` → `~1.48×` DPR) |
| **`case-atx`** | `456×463` | `568×576` | **`1136×1152`** | **`0.40×`** | **SHORT (`2.49×`!)** — re-upload at **`>= 1536×1536`** (or `1024×1024` → `~1.6×` DPR) |
| **`case-compact`** | `433×440` | `508×516` | **`1016×1032`** | **`0.43×`** | **SHORT (`2.35×`!)** — re-upload at **`>= 1200×1200`** / `1024×1024` |
| **`ram-seated-edge-strip`** | `456×32` | `345×24` | **`690×48`** | **`0.66×`** | **SHORT (`1.51×`)** — re-upload at **`1024×1024`** (`~912×64`) |
| **`m2-nvme`** | `453×133` | `260×76` | **`520×152`** | **`0.87×`** | **SHORT (`1.15×`)** — re-upload at **`1024×1024`** (`~906×266`) |
| `psu-650w` / `psu-300w` | `461×242` / `487×199` | `176×92` / `176×72` | `352×184` / `352×144` | `1.31×` / `1.38×` | **PASS** *(still sharper at `1024`)* |
| `cooler-standard` / `cooler-tall` | `458×458` / `457×460` | `151×151` | `302×302` | `1.52×` / `1.51×` | **PASS** |
| `ram-face-silver` / `ram-ddr4-face` | `464×127` / `466×132` | `140×38` / `140×40` | `280×76` / `280×80` | `1.66×` / `1.65×` | **PASS** *(if zoomed `>230 CSS px`, needs `1024`)* |
| `cpu-socket-frame` / `socket-load-plate-lid` | `400×460` / `362×459` | `115×124` / `105×124` | `230×248` / `210×248` | `1.74×` / `1.72×` | **PASS** |
| `sata-ssd` | `320×446` | `90×125` | `180×250` | `1.78×` | **PASS** |
| `socket-lever` | `451×70` | `117×18` | `234×36` | `1.93×` | **PASS** |
| `io-shield` | `151×463` | `24×116` | `48×232` | `2.00×` | **PASS** |
| `cpu-am5-fixed` / `cpu-lga1700` | `454×454` / `384×456` | `96×96` / `90×106` | `192×192` / `180×212` | `2.36×` / `2.13×` | **PASS** |
| `thermal-paste` | `446×114` | `96×25` | `192×50` | `2.28×` | **PASS** |
| `plug-24pin` | `893×304` | `146×47` | `292×94` | `3.06×` | **PASS** (`1024×1024` source) |
| `gpu-standard-tray` / `gpu-long-tray` / `capture-card-tray` | `464×185` / `469×178` / `464×273` | `60–72 × 27–35` | `120–144 × 54–70` | `3.19×–3.87×` | **PASS** (tray/drag icon use) |
| `plug-8pin-eps` / `4+4` / `pcie` / `sata` / `4-pin` | `342–439 × 201–460` | `40–48 × 23–53` | `80–96 × 46–106` | `4.27×–4.67×` | **PASS** |
| `pcie-latch` / `dimm-clip` / `screw` / `standoff` | `380–476 × 104–435` | `16–40 × 9–18` | `32–80 × 18–36` | `5.70×–13.59×` | **PASS** |

**Summary:** **`5` assets fall short at 2× DPR** (`board-base`, `case-atx`, `case-compact`, `ram-seated-edge-strip`, `m2-nvme`), all caused by `512×512` downscaling.

---

## 2. Proposed Resolution-Independent Board `viewBox`

- **Board image trimmed aspect ratio (`463 × 455 px`):** `1.01758 : 1` (not the old `624×424` `1.47:1` placeholder rectangle!).
- **Proposed `viewBox`:** **`0 0 640 630`** (exact `8`-unit margin on all 4 sides around **`boardRect: { x: 8, y: 8, width: 624, height: 613 }`**, preserving `624 / 613 = 1.01794` within `0.035%` of `463 / 455`).
- **Scale factor (`viewBox` units per trimmed `board-base` px):**
  - `scaleX = 624 / 463 = 1.34773` viewBox units/px (`scaleY = 613 / 455 = 1.34725`)
  - `<image href="..." x={boardRect.x} y={boardRect.y} width={boardRect.width} height={boardRect.height} />` locks artwork to fixed viewBox units. Dropping in a `1024×1024`, `1536×1536`, or `2048×2048` replacement trimmed with matching `~3px` relative border requires **zero coordinate edits** in `am5-atx.json`.

---

## 3. Calibrated Coordinates (`viewBox="0 0 640 630"` Units)

| Element (`am5-atx.json`) | Native `board-base` (`463×455`) | Calibrated `viewBox` (`640×630`) | Notes |
|---|---|---|---|
| `boardRect` | `0, 0 · 463 × 455` | **`8, 8 · 624 × 613`** | Includes protruding Rear I/O edge |
| `mountingHoles` (`9×`, `r=10`) | `(38,25) (212,19) (444,21)`<br>`(43,231) (332,253) (444,241)`<br>`(43,430) (253,427) (443,435)` | `(59,42) (294,34) (606,36)`<br>`(66,319) (455,349) (606,333)`<br>`(66,587) (349,583) (605,594)` | All 9 stay solid metal in `board-base`; omit `.hole` cyan draw when photo base is active |
| `decorations.rearIo` | `5, 12 · 61 × 259` | **`15, 24 · 82 × 349`** | labelPos `(56, 390)` |
| `decorations.vrm` | `64, 36 · 55 × 201` | **`94, 57 · 74 × 271`** | labelPos `(131, 344)` |
| `decorations.chipset` | `300, 306 · 94 × 81` | **`412, 420 · 127 × 109`** | labelPos `(476, 546)` |
| `decorations.cmos` | `cx=260, cy=395, r=25` | **`cx=358, cy=540, r=34`** | labelPos `(358, 588)` |
| `decorations.sata` | `305..405, 420..450` | **`(419,574 52×22)` & `(496,574 52×22)`** | labelPos `(483, 610)` |
| `decorations.power24Pin` | `420, 120 · 35 × 108` | **`574, 170 · 47 × 146`** | labelPos `(598, 334)` |
| `cpu_socket_am5` (`CPU`) | `185, 113 · 85 × 92` | **`257, 160 · 115 × 124`** | CPU chip inside frame: `96×96` at `(267, 174)` |
| `cpu_cooler_mount` (`COOLER`) | `172, 92 · 112 × 130` | **`240, 132 · 151 × 175`** | Centered over 4 mount holes; `pasteZone (315, 222)` |
| `dimm_a1..b2` (`A1,A2,B1,B2`) | `x=330,347,365,382, y=31, 12×256` | **`x=453,477,501,525, y=50, 16 × 345`** | `24`-unit pitch! `topClip` `y=6..50`, `bottomClip` `y=395..439` |
| `m2_slot_1` (`M2`) | `86, 250 · 211 × 46` | **`124, 345 · 284 × 62`** | `standoff (135, 391)` (`113,369 44×44`), `connector pivot (384, 376)` |
| `pcie_x16_1` (`PCIE`) | `94, 320 · 155 × 15` | **`135, 439 · 209 × 20`** | `latch` box `344, 428 · 44×44`, `pivot (356, 450)` |

---

## 4. Lever Open-Angle Analysis on the Calibrated Layout

Testing lever rotation with arm bar `{ x: 376, y: 166, w: 16, h: 117 }` right of CPU bezel (`x=257..372, y=160..284`), M.2 top edge `y=345`, and DIMM A1 left edge `x=453` (`A1` clip left `x=450`):

### Option A — Keep Bottom-Right Pivot `(384, 276)` (`0°` closed points UP)
| Angle | Open Arm AABB (`x..right, y..bottom`) | Clears M.2 (`y=345`)? | Clears DIMM A1 (`x=450`)? | Verdict |
|---:|---|---|---|---:|
| **`180°`** | `376..392, 269..386` | **NO (`-41` units into M.2 connector!)** | YES (`+61`) | **COLLIDES** |
| `170°` / `165°` | `374..420, 267..386` | **NO (`-41` / `-39` into M.2)** | YES (`+42` / `+33`) | **COLLIDES** |
| `150°` / `145°` | `373..454, 266..375` | **NO (`-30` / `-26` into M.2)** | Borderline (`+7` / `-1`) | **COLLIDES** |
| `135°` | `373..467, 265..359` | **NO (`-14` into M.2)** | **NO (`-14` into A1)** | **COLLIDES BOTH** |
| `120°` | `374..483, 266..338` | YES (`+7`) | **NO (`-30` over A1)** | **COLLIDES A1** |
| `-145°` / `-150°` | `314..395, 266..375` | **NO (`-26` / `-30` into M.2)** | YES (`+58`) | Collides M.2 & socket |

### Option B — Move Pivot to **Top-Right `(384, 168)`** (`0°` closed hangs DOWN `y=166..283`, **`180°` open swings UP**) — **RECOMMENDED**
- **Open AABB at `180°`:** **`x: 376..392, y: 51..175`** (shown in cyan on [`qa-calibrated-ref-art.png`](../art-intake/qa/qa-calibrated-ref-art.png))
- **M.2 Clearance:** `345 - 175 = +170` units clear.
- **DIMM A1 & `A1.topClip` Clearance:** `453 - 392 = +61` units to slot A1, `+58` units clear horizontally from `A1.topClip` (`x = 450..472`)!
- **Hitboxes (non-rotating, `44×124`, `0px` overlap everywhere):** `closedHitbox: { x: 362, y: 160, w: 44, h: 124 }`, `openHitbox: { x: 362, y: 50, w: 44, h: 125 }`.
- *(Fallback if bottom-right pivot `(384, 276)` must remain: shrink lever art length from `117` to **`60` units** so `180°` ends at `y = 336 < 345` — less true-to-scale vertically than Top-Right `(384, 168)`.)*

---

## 5. Hitbox Collisions & Impossible Interactions Audit

1. **CRITICAL — DIMM `24`-unit pitch vs `32×44` Clip Hitbox Overlap:**
   - Current clip hitboxes are `32 px` wide (`dimmPitch` used to be `32 px`). On calibrated `board-base`, DIMM pitch is **`24` units** (`453, 477, 501, 525`). Keeping `32`-wide hitboxes causes every adjacent clip (`A1↔A2`, `A2↔B1`, `B1↔B2`) to **overlap by `8` units**, failing the zero-overlap hitbox test!
   - **Fix options (before integration):** shrink clip hitboxes to **`22 × 44`** (`cx - 11`, leaving `2` units clear between neighbors — note violates strict 44px width touch guideline unless `A1/B1` and `A2/B2` clip hitboxes are **vertically staggered** OR clicking either the `16×345` slot dropzone / keyboard button also toggles closed clips!).
2. **`CpuSection.tsx` Hardcoded `+25 / +17` and `size={100}` Chip Offset:**
   - Current code hardcodes `x={cpuSlot.position.x + 25} y={cpuSlot.position.y + 17} size={100}`. On the tighter calibrated CPU socket (`115×124`), `25 + 100 = 125 > 115` and `17 + 100 = 117` pushes the chip into the socket frame bezel! Must derive chip offset proportionally (e.g. `position + {10, 14}, size={96}`).
3. **M.2 Angled `28°` Hitbox (`60%` Rule):**
   - Already flagged in Phase 1 (`20.2%` overlap against static dropzone). With the calibrated `284×62` M.2 slot, rotated `+28°` around `(384, 376)` swings the left end up to `y ≈ 235` (**`141` units above the flat slot**, overlapping the bottom edge of `CPU`/`COOLER` if rotated `+28°`! Swinging `-18°`..`-22°` CCW upward stays clearer, or keep `pointerEvents="auto"` on the `<g>` + add an angled/open hitbox box).
4. **PCIE Latch vs M.2 Standoff / Chipset:**
   - Calibrated `pcie_x16_1.latch` (`344, 428 · 44×44`) has `15`-unit clearance below `M2.standoff` (`y = 369..413`) and sits left of `chipset` (`x = 412`) — **`0 px` collision**.
5. **768p Laptop Viewport Height (`src/index.css` L342):**
   - `viewBox="0 0 640 630"` is `43%` taller than `640×440`. `svg.pcb { max-height: calc(100dvh - 210px); width: auto; }` keeps the board scaled cleanly within `~558px` tall on a `768px`-tall viewport (width scales smoothly to `~566px`).

---

## 6. Proposed `am5-atx.json` Unified Diff *(Proposed Only — File Untouched)*

```diff
--- a/src/data/motherboards/am5-atx.json
+++ b/src/data/motherboards/am5-atx.json
@@ -13,204 +13,182 @@
   "ramDualChannelSlots": ["A2", "B2"],
   "ramSeatHoldMs": 450,
   "viewBox": {
     "width": 640,
-    "height": 440
+    "height": 630
   },
   "boardRect": {
     "x": 8,
     "y": 8,
     "width": 624,
-    "height": 424
+    "height": 613
   },
   "mountingHoles": [
-    { "cx": 30, "cy": 30, "r": 8 },
-    { "cx": 610, "cy": 30, "r": 8 },
-    { "cx": 30, "cy": 410, "r": 8 },
-    { "cx": 610, "cy": 410, "r": 8 }
+    { "cx": 59, "cy": 42, "r": 10 },
+    { "cx": 294, "cy": 34, "r": 10 },
+    { "cx": 606, "cy": 36, "r": 10 },
+    { "cx": 66, "cy": 319, "r": 10 },
+    { "cx": 455, "cy": 349, "r": 10 },
+    { "cx": 606, "cy": 333, "r": 10 },
+    { "cx": 66, "cy": 587, "r": 10 },
+    { "cx": 349, "cy": 583, "r": 10 },
+    { "cx": 605, "cy": 594, "r": 10 }
   ],
   "decorations": {
-    "rearIo": { "x": 48, "y": 54, "w": 76, "h": 114, "label": "Rear I/O", "labelPos": { "x": 86, "y": 186 } },
-    "vrm": { "x": 136, "y": 54, "w": 16, "h": 114, "label": "VRM", "labelPos": { "x": 144, "y": 186 } },
-    "chipset": { "x": 424, "y": 246, "w": 104, "h": 88, "label": "Chipset", "labelPos": { "x": 476, "y": 354 } },
-    "cmos": { "cx": 268, "cy": 396, "r": 15, "label": "CMOS battery", "labelPos": { "x": 332, "y": 401 } },
-    "sata": { "ports": [{ "x": 424, "y": 374, "w": 36, "h": 14 }, { "x": 468, "y": 374, "w": 36, "h": 14 }], "label": "SATA", "labelPos": { "x": 444, "y": 408 } },
-    "power24Pin": { "x": 500, "y": 56, "w": 92, "h": 106, "label": "24-pin power", "labelPos": { "x": 546, "y": 182 } }
+    "rearIo": { "x": 15, "y": 24, "w": 82, "h": 349, "label": "Rear I/O", "labelPos": { "x": 56, "y": 390 } },
+    "vrm": { "x": 94, "y": 57, "w": 74, "h": 271, "label": "VRM", "labelPos": { "x": 131, "y": 344 } },
+    "chipset": { "x": 412, "y": 420, "w": 127, "h": 109, "label": "Chipset", "labelPos": { "x": 476, "y": 546 } },
+    "cmos": { "cx": 358, "cy": 540, "r": 34, "label": "CMOS battery", "labelPos": { "x": 358, "y": 588 } },
+    "sata": { "ports": [{ "x": 419, "y": 574, "w": 52, "h": 22 }, { "x": 496, "y": 574, "w": 52, "h": 22 }], "label": "SATA", "labelPos": { "x": 483, "y": 610 } },
+    "power24Pin": { "x": 574, "y": 170, "w": 47, "h": 146, "label": "24-pin power", "labelPos": { "x": 598, "y": 334 } }
   },
   "ramGroup": {
     "label": "RAM slots (DIMM)",
-    "labelPos": { "x": 403, "y": 218 },
-    "badge": { "cx": 387, "cy": 20, "num": 3 }
+    "labelPos": { "x": 497, "y": 462 },
+    "badge": { "cx": 497, "cy": 26, "num": 3 }
   },
   "slots": [
     {
       "id": "cpu_socket_am5",
       "slotId": "CPU",
       "labelPos": { "x": 315, "y": 300 },
-      "position": { "x": 168, "y": 44 },
-      "size": { "w": 150, "h": 134 },
-      "badge": { "cx": 188, "cy": 64, "num": 1 },
+      "position": { "x": 257, "y": 160 },
+      "size": { "w": 115, "h": 124 },
+      "badge": { "cx": 272, "cy": 176, "num": 1 },
       "hotspots": {
-        "dropzone": { "x": 168, "y": 44, "w": 150, "h": 134 },
+        "dropzone": { "x": 257, "y": 160, "w": 115, "h": 124 },
         "lever": {
-          "x": 300, "y": 82, "w": 44, "h": 92,
+          "x": 362, "y": 160, "w": 44, "h": 124,
           "openAngleDeg": 180,
-          "closedHitbox": { "x": 300, "y": 82, "w": 44, "h": 92 },
-          "openHitbox": { "x": 295, "y": 158, "w": 44, "h": 92 },
-          "pivot": { "x": 326, "y": 166 }
+          "closedHitbox": { "x": 362, "y": 160, "w": 44, "h": 124 },
+          "openHitbox": { "x": 362, "y": 50, "w": 44, "h": 125 },
+          "pivot": { "x": 384, "y": 168 }
         }
       }
     },
     {
       "id": "cpu_cooler_mount",
       "slotId": "COOLER",
-      "labelPos": { "x": 243, "y": 198 },
-      "position": { "x": 168, "y": 44 },
-      "size": { "w": 150, "h": 134 },
-      "badge": { "cx": 188, "cy": 64, "num": 2 },
-      "pasteZone": { "cx": 243, "cy": 111, "radii": { "too_little": 4, "good": 10, "too_much": 20 } },
-      "hotspots": { "dropzone": { "x": 168, "y": 44, "w": 150, "h": 134 } }
+      "labelPos": { "x": 315, "y": 324 },
+      "position": { "x": 240, "y": 132 },
+      "size": { "w": 151, "h": 175 },
+      "badge": { "cx": 256, "cy": 148, "num": 2 },
+      "pasteZone": { "cx": 315, "cy": 222, "radii": { "too_little": 4, "good": 10, "too_much": 20 } },
+      "hotspots": { "dropzone": { "x": 240, "y": 132, "w": 151, "h": 175 } }
     },
     {
       "id": "dimm_a1", "slotId": "A1",
-      "labelPos": { "x": 355, "y": 198 }, "position": { "x": 344, "y": 44 }, "size": { "w": 22, "h": 134 },
+      "labelPos": { "x": 461, "y": 448 }, "position": { "x": 453, "y": 50 }, "size": { "w": 16, "h": 345 },
       "hotspots": {
-        "dropzone": { "x": 344, "y": 44, "w": 22, "h": 134 },
-        "topClip": { "x": 339, "y": 0, "w": 32, "h": 44, "pivot": { "x": 355, "y": 44 } },
-        "bottomClip": { "x": 339, "y": 178, "w": 32, "h": 44, "pivot": { "x": 355, "y": 178 } }
+        "dropzone": { "x": 453, "y": 50, "w": 16, "h": 345 },
+        "topClip": { "x": 450, "y": 6, "w": 22, "h": 44, "pivot": { "x": 461, "y": 50 } },
+        "bottomClip": { "x": 450, "y": 395, "w": 22, "h": 44, "pivot": { "x": 461, "y": 395 } }
       }
     },
     { "id": "dimm_a2", "slotId": "A2", /* same y/h/w, shifted +24 x -> x=477, cx=485, clips x=474 w=22 */ },
     { "id": "dimm_b1", "slotId": "B1", /* shifted +24 x -> x=501, cx=509, clips x=498 w=22 */ },
     { "id": "dimm_b2", "slotId": "B2", /* shifted +24 x -> x=525, cx=533, clips x=522 w=22 */ },
     {
       "id": "m2_slot_1",
       "slotId": "M2",
-      "labelPos": { "x": 185, "y": 298 },
-      "position": { "x": 130, "y": 254 },
-      "size": { "w": 210, "h": 24 },
-      "badge": { "cx": 240, "cy": 266, "num": 4 },
+      "labelPos": { "x": 266, "y": 420 },
+      "position": { "x": 124, "y": 345 },
+      "size": { "w": 284, "h": 62 },
+      "badge": { "cx": 266, "cy": 376, "num": 4 },
       "hotspots": {
-        "dropzone": { "x": 130, "y": 254, "w": 210, "h": 24 },
-        "standoff": { "x": 120, "y": 244, "w": 44, "h": 44, "cx": 142, "cy": 266 },
-        "connector": { "x": 324, "y": 254, "w": 16, "h": 24, "pivot": { "x": 332, "y": 266 } }
+        "dropzone": { "x": 124, "y": 345, "w": 284, "h": 62 },
+        "standoff": { "x": 113, "y": 369, "w": 44, "h": 44, "cx": 135, "cy": 391 },
+        "connector": { "x": 357, "y": 345, "w": 51, "h": 62, "pivot": { "x": 384, "y": 376 } }
       }
     },
     {
       "id": "pcie_x16_1",
       "slotId": "PCIE",
-      "labelPos": { "x": 115, "y": 378 },
-      "position": { "x": 48, "y": 336 },
-      "size": { "w": 320, "h": 22 },
-      "badge": { "cx": 208, "cy": 347, "num": 5 },
+      "labelPos": { "x": 240, "y": 476 },
+      "position": { "x": 135, "y": 439 },
+      "size": { "w": 209, "h": 20 },
+      "badge": { "cx": 240, "cy": 449, "num": 5 },
       "hotspots": {
-        "dropzone": { "x": 48, "y": 336, "w": 320, "h": 22 },
-        "latch": { "x": 362, "y": 325, "w": 44, "h": 44, "pivot": { "x": 368, "y": 347 } }
+        "dropzone": { "x": 135, "y": 439, "w": 209, "h": 20 },
+        "latch": { "x": 344, "y": 428, "w": 44, "h": 44, "pivot": { "x": 356, "y": 450 } }
       }
     }
   ]
 }
```

---

## 7. Dependent Files & Tests Audit

1. **Board Components (Hardcoded Offsets / Legacy Decor):**
   - `BoardView.tsx`: uses `board.viewBox`, `board.boardRect`, and still renders raw inline SVG shapes for `mountingHoles`, `rearIo`, `vrm`, `chipset`, `cmos`, `sata`, `power24Pin` (when swapping in `board-base`, these inline vectors should hide behind `<image>` rather than overwriting the board art).
   - `CpuSection.tsx` (lines 143–145, 194–196) & `DroppableSlot.tsx` (lines 88–90): **hardcode** `x + 25`, `y + 17`, `size={100}` — must move to JSON `cpuArtBox` or calibrated offset inside `115×124`.
   - `BoardOverlayLayer.tsx` (line 105–106): **hardcodes** `cpuSlot.position.x + 75, y + 71` for socket silkscreen text instead of `position.x + size.w / 2`.
   - `CpuSocketLeverSvg.tsx` (line 34): assumes lever bar runs UP from `pivot.y` (`barTopY = hotspot.y + 8`, `barHeight = pivot.y - barTopY`); switching to Top-Right pivot `(384, 168)` needs downward bar orientation or rotated base sprite (`barBottomY - pivot.y`).
   - `M2SsdSvg.tsx`, `GpuCardSvg.tsx`, `RamStickSvg.tsx`: contain hardcoded SVG dimensions (`x+12, w-18`; `x+4, y-3, h+6`) derived from old `210×24`, `320×22`, `22×134` proportions.
   - `ReferenceArtOverlay.tsx`: reads `am5-atx.json` dynamically (`BoardReferenceArtOverlay`) so it updates automatically!
2. **Case Stage (`MountedBoardSvg.tsx` & `cases.json`):**
   - `MountedBoardSvg.tsx` reads `pcCase.motherboardBay.boardRect` (`336×212` rotated landscape in `cases.json`) and draws side-view cooler/RAM/M.2/GPU silhouettes at hardcoded offsets (`boardRect.x + 76`, `boardRect.x + 168 + idx * 12`, `boardRect.x + 90`). Those are **side-view Case-stage silhouettes** (`640×420` Case viewBox) driven by `cases.json` + `MountedBoardSvg.test.tsx`, so changing `am5-atx.json` alone does NOT break `MountedBoardSvg.tsx` (its own tests check `data-mounted-*` attributes against `DEFAULT_CASE`).
   - Still check `BoardView`'s `board-base` visual aspect (`~1:1` square top-down ATX/mATX) — no conflict with Case side-view `boardRect` (`336×212`).
3. **CSS (`src/index.css`):**
   - Line 342: `svg.pcb { max-height: calc(100dvh - 210px); width: auto; }` keeps the taller `640×630` SVG responsive inside desktop viewports; verify mobile `<1100px` scrolls cleanly.
4. **Tests with Hardcoded Old Coordinates / Angles:**
   - `src/components/pcLab/__tests__/RamClipsSeating.test.tsx`: lines **36, 37, 72, 73** assert hardcoded `transformOrigin === '387px 44px'` and `'387px 178px'` (must update to calibrated `485px 50px` & `485px 395px`).
   - `src/components/pcLab/__tests__/GpuLatchSeating.test.tsx`: line **29** asserts hardcoded `transformOrigin === '368px 347px'` (must update to `356px 450px`).
   - `src/components/pcLab/__tests__/HitboxStability.test.tsx`: asserts RAM clip hitbox width `=== 32` (`lines 108, 110`), open lever angle `'180'` (`line 100`), open lever clearance against old `A1`/`M2` coords, and 60% overlap ratios.
   - `src/components/pcLab/__tests__/MountedBoardSvg.test.tsx`, `src/views/labs/__tests__/labs.test.tsx`, `e2e/smoke.spec.ts`: query ARIA labels (`Lift CPU socket lever`, `Open RAM slot A2 clips`, `Open PCIe latch`) rather than coordinates — resilient once hitboxes don't overlap!

---

## 8. Calibrated Ref Art Overlay Screenshot

Visual proof over `board-base` (`viewBox="0 0 640 630"`, `boardRect: 8, 8, 624, 613`): [`art-intake/qa/qa-calibrated-ref-art.png`](../art-intake/qa/qa-calibrated-ref-art.png).
