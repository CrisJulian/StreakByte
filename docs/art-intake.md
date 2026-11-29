# StreakByte PC Build Lab — Art Intake Audit (`art-intake/`)

**Scope & Isolation:** Zero app code, JSON files, tests, or existing SVG components were modified. Untouched originals (`38` files total) remain in [`art-intake/originals/`](../art-intake/originals), processed transparent `.webp` + `.png` outputs (`3 px` padded tight trims) live in [`art-intake/processed/`](../art-intake/processed), and QA visual proofs live in [`art-intake/qa/`](../art-intake/qa). See also the full calibration & 2× DPR resolution report in [`docs/board-calibration.md`](board-calibration.md).

---

## 1. Updated Asset Inventory (38 Originals → Active Set)

### Newly Added & Replacement Assets (incl. Clean v3 24-pin & `cpu-am5-fixed`)
| Original Filename | Orig Size | Matched Part | Active Slug (`art-intake/processed/`) | Trimmed (`W × H`) | AR | Status |
|---|---:|---|---|---:|---:|---|
| `media_1795934362710_00dd754d.jpg` | `512×512` | Board base (AM5 ATX) | `board-base` | `463×455` | `1.018` | **PASS** *(solid mounting holes; 2× DPR short, see [`board-calibration.md`](board-calibration.md))* |
| `media_1795934369075_b99594fe.jpg` | `512×512` | Standard cooler (120mm fan) | `cooler-standard` | `458×458` | `1.000` | **PASS** |
| **`media_1795935177480_b17f9c37.jpg`** | **`1024×1024`** | **24-pin ATX plug *(clean single-latch v3)*** | `plug-24pin` *(replaces v1 & v2)* | `893×304` | `2.938` | **PASS** *(24 pins, wire-free, single top latch)* |
| `media_1795934364599_2d93ed19.jpg` | `512×512` | 8-pin EPS plug *(wire-free)* | `plug-8pin-eps` | `409×299` | `1.368` | **PASS** |
| `media_1795934366534_0891fb80.jpg` | `512×512` | 8-pin (6+2) PCIe plug *(wire-free)* | `plug-8pin-pcie` | `439×311` | `1.412` | **PASS** |
| `media_1795934368154_ff66edcc.jpg` | `512×512` | 4-pin ATX12V plug *(wire-free)* | `plug-4pin-atx12v` | `342×428` | `0.799` | **PASS** |
| `media_1795934414233_d2319a55.jpg` | `512×512` | RAM DDR4 face-on *(green curved)* | `ram-ddr4-face` *(supersedes `ram-face-black`)* | `466×132` | `3.530` | **FLAG** *(notch `53.85%` only `0.3%` right of DDR5)* |

### Previously Audited Active Assets (including renames)
| Original Filename | Orig Size | Active Role | Active Slug (`art-intake/processed/`) | Trimmed (`W × H`) | AR | Status |
|---|---:|---|---|---:|---:|---|
| `media_1795899557382_6f9e6900.jpg` | `512×512` | 4+4 EPS plug | `plug-4plus4-eps` | `409×460` | `0.889` | **FIXABLE** *(slight half tilt; has wires)* |
| `media_1795899566111_be33ddc2.jpg` | `512×512` | SATA power plug | `plug-sata-power` | `420×201` | `2.090` | **PASS** |
| `media_1795899582713_0a0aed57.png` | `512×512` | Socket lever | `socket-lever` | `451×70` | `6.443` | **PASS** |
| `media_1795899587099_766da16a.jpg` | `512×512` | DIMM clip | `dimm-clip` | `380×213` | `1.784` | **PASS** |
| `media_1795899593526_8217e01a.png` | `512×512` | PCIe latch | `pcie-latch` | `456×104` | `4.385` | **PASS** |
| `media_1795899598772_807bf2be.jpg` | `512×512` | CPU socket frame | `cpu-socket-frame` | `400×460` | `0.870` | **PASS** |
| `media_1795899604012_cbb44e5d.jpg` | `512×512` | Socket load plate lid | `socket-load-plate-lid` | `362×459` | `0.789` | **PASS** |
| `media_1795899608431_d9b8c682.jpg` | `512×512` | CPU AM5 *(original & `cpu-am5` untouched; fixed saved as **`cpu-am5-fixed`**)* | `cpu-am5-fixed` | `454×454` | `1.000` | **PASS** *(top-left triangle painted out cleanly)* |
| `media_1795899612451_f632de3b.jpg` | `512×512` | RAM DDR5 face-on (silver) | `ram-face-silver` | `464×127` | `3.654` | **PASS** |
| `media_1795899626336_b74afb05.png` | `512×512` | RAM seated edge strip | `ram-seated-edge-strip` | `456×32` | `14.250` | **PASS** |
| `media_1795899708041_99cc1f39.jpg` | `512×512` | CPU LGA1700 *(IP fixed)* | `cpu-lga1700` | `384×456` | `0.842` | **PASS** |
| `media_1795899718111_9114f99b.jpg` | `512×512` | Cooler tall (dual-tower) | `cooler-tall` | `457×460` | `0.993` | **FIXABLE** *(asymmetric heatpipe tips)* |
| `media_1795899721674_5f9e44a9.png` | `512×512` | M.2 NVMe SSD | `m2-nvme` | `453×133` | `3.406` | **PASS** *(connector right, notch left)* |
| `media_1795899725303_0d2e958b.jpg` | `512×512` | SATA SSD *(IP fixed)* | `sata-ssd` | `320×446` | `0.717` | **FIXABLE** *(flipped 7/15-pin if label-up)* |
| `media_1795899728712_c162db72.jpg` | `512×512` | GPU standard **(tray/drag icon only)** | `gpu-standard-tray` *(renamed)* | `464×185` | `2.508` | **PASS (Tray/Drag)** |
| `media_1795899733651_8e85dc26.png` | `512×512` | GPU long **(tray/drag icon only)** | `gpu-long-tray` *(renamed)* | `469×178` | `2.635` | **PASS (Tray/Drag)** |
| `media_1795899738929_a07d4d11.png` | `512×512` | Capture card **(tray/drag icon only)** | `capture-card-tray` *(renamed)* | `464×273` | `1.700` | **PASS (Tray/Drag)** |
| `media_1795899747065_697fca12.jpg` | `512×512` | Screw | `screw` | `428×430` | `0.995` | **PASS** |
| `media_1795899751100_2388ac48.png` | `512×512` | Thermal paste *(IP fixed)* | `thermal-paste` | `446×114` | `3.912` | **PASS** |
| `media_1795899755758_147a4883.jpg` | `512×512` | Standoff *(IP fixed)* | `standoff` | `476×435` | `1.094` | **PASS** |
| `media_1795899759857_fa79e0d7.jpg` | `512×512` | ATX case *(IP fixed)* | `case-atx` | `456×463` | `0.985` | **PASS** |
| `media_1795899947824_8d3b02bf.jpg` | `512×512` | Compact case *(IP fixed)* | `case-compact` | `433×440` | `0.984` | **FLAG** *(unusual bottom-right PSU box)* |
| `media_1795899959664_c932d539.jpg` | `512×512` | I/O shield | `io-shield` | `151×463` | `0.326` | **PASS** |
| `media_1795899963953_5e28d9a4.jpg` | `512×512` | PSU 650W | `psu-650w` | `461×242` | `1.905` | **PASS** |
| `media_1795899967765_f506398d.jpg` | `512×512` | PSU 300W | `psu-300w` | `487×199` | `2.447` | **FIXABLE** *(cut wire tips on far right)* |

*(Superseded originals kept in `art-intake/originals/` for reference: old `media_1795899547162_2156b55d.jpg`, `3ad6ac9c.jpg`, `bd04e863.jpg`, `8d0469bb.jpg`, `ef21cb45.png`.)*

---

## 2. Background Removal & `board-base` Solid Mounting Hole Check

- **`board-base` (`463×455`):** Processed with **exterior border BFS flood-fill ONLY** (interior cutout pass skipped). Confirmed visually in [`qa-new7-400pct.png`](../art-intake/qa/qa-new7-400pct.png) and pixel-verified (`interiorTransparentPx = 0`, `residMag = 0`): **all 9 silver mounting holes stay 100% solid metal** (`alpha = 255`), and the lower-left pink 3.5 mm audio jack stays 100% opaque.
- **`cooler-standard` (`458×458`):** Exterior flood-fill + interior bright-magenta cutouts cleared the 4 corner shroud airflow openings cleanly (`interiorTransparentPx = 6416`, `residMag = 0`) with crisp dark shroud borders on both `#0b1020` and `#f1f5f9`.
- **4 Wire-Free Plugs & `ram-ddr4-face`:** All 4 plugs (`plug-24pin`, `plug-8pin-eps`, `plug-8pin-pcie`, `plug-4pin-atx12v`) cleared interior gaps around retention latches and the `6+2` split with `0` pink fringe. `ram-ddr4-face` (`120` interior/side notch cutout pixels) reads cleanly on both `#0b1020` and `#f1f5f9`.

---

## 3. Pure Image-Processing Fixes (Before / After on Dark `#0b1020` & Light `#f1f5f9`)

Processed strictly in [`art-intake/processed/`](../art-intake/processed) from untouched originals; visual comparison saved in [`art-intake/qa/qa-before-after-fixes.png`](../art-intake/qa/qa-before-after-fixes.png):

| Asset | Before (400% Audit) | After Pure-IP Fix | Dark (`#0b1020`) Result | Light (`#f1f5f9`) Result |
|---|---|---|---|---|
| `case-atx` | Sub-pixel magenta bleed trapped inside rear honeycomb & PCIe vent mesh | Targeted pore flood-fill (`m > 0.13`, grow `0.09`) + neutral steel rim despill (no frame erosion) | Pink pores gone; solid left frame intact | Clean rear mesh openings; solid vertical steel rail intact |
| `case-compact` | Pink bleed in rear exhaust grille pores | Targeted pore flood-fill (`m > 0.13`, grow `0.09`) + neutral steel despill | Rear grille & PCIe slots crisp | Clean white show-through in mesh pores; zero frame chewing |
| `standoff` | Dark maroon/plum `#FF00FF` bounce inside threaded center bore (`BEFORE · Light`) | Interior dark-bore despill (`dist < 0.28 × minDim`, `lum < 0.26`: `R ≤ 1.07G`, `B ≤ 0.93G`) | Clean dark metallic bore | Maroon reflection completely neutralized to neutral charcoal/black |
| `cpu-lga1700` | 2–3 px nibbles along bottom-left & bottom-right chamfered PCB corners | Re-keyed from untouched original with green-PCB guard (`G > 0.13`, `G ≥ 0.72R, 0.72B`) + higher `m > 0.22` | Crisp full corner chamfers | Zero nibbles; `0` interior holes; solid green corners |
| `sata-ssd` | Faint dark/cool 1 px bounce rim along top lip | Neutral luminance rim clamp on `nearBg ≤ 2` neutral pixels | Crisp metal outline | Subtle top rim smoothed cleanly |
| `thermal-paste` | Faint green despill artifact on left clear plastic finger flange | Neutral luminance rim clamp on `nearBg ≤ 2` (`cMax - cMin < 0.16`) | Clean silhouette | Translucent flange cast neutralized |

---

## 4. Calibrated `board-base` Slot Map & Revised Size Check

Disregarding old placeholder JSON boxes and bare-PCB proportions, all board-stage assets were measured directly against the **calibrated slot pixels on `board-base` (`463 × 455 px`, `~1.90 px/mm` scale; display target `624 × 613 px`)**, verified in [`art-intake/qa/qa-board-calibration.png`](../art-intake/qa/qa-board-calibration.png):

| `board-base` Real Feature | Measured Native Box (`463×455`) | Matched Part(s) & Processed AR | Fit Assessment Against Calibrated `board-base` |
|---|---|---|---|
| **CPU Socket Bezel** | `185, 113` · `85 × 92 px` (`0.92:1`) | `cpu-socket-frame` (`0.87:1`), `socket-load-plate-lid` (`0.79:1`), `cpu-am5` (`1.00:1`), `cpu-lga1700` (`0.84:1`), `socket-lever` (`6.44:1`) | **Fits cleanly:** frame (`0.87`) & lid (`0.79`) track the `85×92` housing; `cpu-am5` (`1.00`) & `cpu-lga1700` (`0.84`) fit inside the inner socket cavity; `socket-lever` rotated `±90°` spans ~92 px along the right bezel edge. |
| **Cooler Mount Holes** | `192..268 × 95..217` (`~110×110` body clearance between VRM `x=119` & DIMM A1 `x=330`) | `cooler-standard` (`1.00:1`), `cooler-tall` (`0.99:1`) | **Fits cleanly:** square `~115–130 px` cooler footprint centers over socket without clipping VRM (`x≤119`) or DIMM `A1` (`x≥330`). |
| **4× DIMM Slots (`A1..B2`)** | `x=330, 347, 365, 382`, `y=31` · **`12–14 × 256 px` each** (`18 px` pitch) | `ram-seated-edge-strip` (`456×32`, `14.25:1`), `dimm-clip` (`380×213`, `1.78:1`) | **Fits cleanly:** rotating `ram-seated-edge-strip` `90°` to `18 × 256 px` (`AR 14.2:1`) fills each `12–14 px` slot at `18 px` pitch cleanly; `dimm-clip` scales to `~14×25 px` latch ends. |
| **M.2 2280 Slot** | `86, 250` · **`211 × 46 px`** (left standoff `(94, 284)` to right connector `(259..297)`) | `m2-nvme` (`453×133`, `3.41:1`), `standoff` (`1.09:1`), `screw` (`1.00:1`) | **Fits cleanly:** `m2-nvme` at `42–46 px` height spans `143–157 px` (or full `192 px` span at `~56 px` tall) cleanly between right M.2 connector and left standoff. |
| **PCIe x16 & x1 Slots** | **x16:** `94, 320` · `155 × 15 px`<br>**x1:** `94, 404` · `64 × 8 px` | `pcie-latch` (`456×104`, `4.38:1`) + **Code-drawn strips** (`§5`) | **Fits cleanly:** `pcie-latch` mounts cleanly right of the `155×15 px` x16 slot (`x ≥ 249`). GPU/Capture cards use tray images in tray only and code strips on board (`§5`). |
| **24-pin ATX & 8-pin EPS** | **24-pin:** `420, 120` · `35 × 108 px` (`AR 3.09` vert.)<br>**8-pin EPS:** `89, 4` · `35 × 26 px` (`AR 1.35`) | `plug-24pin` (`3.04:1`), `plug-8pin-eps` (`1.37:1`) | **Exact geometric match:** rotated `90°` `plug-24pin` (`3.04:1`) matches the board's `3.09:1` 24-pin header; `plug-8pin-eps` (`1.37:1`) matches `1.35:1`. |

---

## 5. GPU, Long GPU & Capture Card: Tray Icons + Proposed Code-Drawn On-Board Strips

- **Tray/Drag Icons (`art-intake/processed/`):** Renamed strictly for tray & `@dnd-kit` drag-overlay use (`gpu-standard-tray.{png,webp}`, `gpu-long-tray.{png,webp}`, `capture-card-tray.{png,webp}`).
- **Proposed Code-Drawn On-Board Strips (visual mock in [`art-intake/qa/qa-gpu-strip-mock.png`](../art-intake/qa/qa-gpu-strip-mock.png)):**
  Drawn directly with `pcLabPalette.css` art tokens (`#0b1020` ink, `#cbd5e1`/`#e2e8f0` brushed steel left bracket, `#334155`/`#1e293b` matte gunmetal shroud, `#475569`/`#64748b`/`#94a3b8` bevel highlights & fan-ring bumps):
  - **Standard Dual-Fan GPU Strip:** `383 × 26 px` (`AR 14.73:1` at `624 px` board scale) — dark rounded bar (`rx=4`), left steel bracket flange, **2 subtle fan-ring bumps** (`r=9`), central cooling fin vent recess, and **single 8-pin power header** near top-right.
  - **Long Triple-Fan GPU Strip:** `496 × 28 px` (`AR 17.71:1` at `624 px` board scale) — extends nearly full board width past the chipset top edge, **3 subtle fan-ring bumps**, darker `#1e293b` shroud, and **dual 8-pin power headers** near top-right.
  - **Capture Card Strip:** `196 × 18 px` (`AR 10.89:1` at `624 px` board scale) — slim single-slot spine over PCIe x1 with left steel bracket tab and top vent slot.

---

## 6. Fact-Check on Newly Regenerated Plugs & DDR4 vs DDR5

| Asset | Key Check & Observation | Verdict |
|---|---|---|
| `plug-24pin` | Clean wire-free **`12 × 2 = 24`** cavities. **Artifact:** has a retention latch on **both** top and bottom (real ATX 24-pin has only 1 top latch). | **FIXABLE** *(or regenerate if strict)* |
| `plug-8pin-eps` | Wire-free **`4 × 2 = 8`** cavities, centered top latch, alternating square/chamfered pin cavities. | **PASS** |
| `plug-8pin-pcie` | Wire-free **`6 + 2` (`3×2 + 1×2`) = 8** cavities, latch over 6-pin section, square + rounded-D keying. | **PASS** |
| `plug-4pin-atx12v` | Wire-free upright **`2 × 2 = 4`** cavities, top latch, exact diagonal square + D-chamfer keying. | **PASS** |
| `ram-ddr4-face` | Clean wire/label-free green PCB with 8 DRAM ICs and curved outer gold contact fingers. **Notch offset check:** measured at `x = 249.0 / 466` (**`53.85%` of pin span** vs `ram-face-silver` DDR5 **`53.55%`** — only ~`1.4 px` further right rather than real DDR4's ~`56%` offset). | **FLAG / REGENERATE** |

*(Fact-check proof saved in [`art-intake/qa/qa-new7-factcheck.png`](../art-intake/qa/qa-new7-factcheck.png).)*

---

## 7. User Regeneration & Re-Upload List

- **`plug-24pin`** (`media_1795935177480_b17f9c37.jpg`, `1024×1024`) — **RESOLVED · PASS** *(wire-free 12×2, single top latch, flat bottom; [`qa-plug-24pin-v3.png`](../art-intake/qa/qa-plug-24pin-v3.png))*
- **`cpu-am5-fixed`** (`art-intake/processed/cpu-am5-fixed.{png,webp}`) — **RESOLVED · PASS** *(painted out extra top-left triangle using `x:10..26, y:9..26` neighboring green PCB; original `media_1795899608431_d9b8c682.jpg` & `cpu-am5.{png,webp}` untouched; [`qa-cpu-am5-fixed-before-after.png`](../art-intake/qa/qa-cpu-am5-fixed-before-after.png))*
- **`ram-ddr4-face`** (`media_1795934414233_d2319a55.jpg`) — **Optional Regeneration** *(curved gold contact edge + green PCB fixed, but notch at `53.85%` sits very close to DDR5's `53.55%`)*
  - Prompt fix: `Same straight-on green DDR4 DIMM on #FF00FF with curved gold contact edge, shifting the bottom keying notch visibly further right (~56–58% from the left edge).`
- **2× DPR Full-Resolution Re-Uploads (`5` assets below 2× DPR — see [`docs/board-calibration.md`](board-calibration.md) §1):**
  - Re-upload at **`>= 1024×1024` (ideally `1536×1536` for board/cases):** **`board-base`**, **`case-atx`**, **`case-compact`**, **`ram-seated-edge-strip`**, **`m2-nvme`** *(all arrived downscaled at `512×512`)*.

