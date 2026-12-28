# OmniBoard Calculator Test Plan

Testing the simulated Casio calculator in **fx-991EX (ClassWiz)** and **fx-CG50 (PRIZM)** modes.
Every case checks both the **value** and **how it is displayed**. Angle unit is **Deg** unless stated.

Status legend: `TODO` (not run yet) · `PASS` · `FAIL` · `PENDING` (unimplemented function, must not fail silently / insert junk) · `QUERY` (expected value needs user decision) · `MANUAL` (needs a human tap-and-look check on screen; not automatable, never marked PASS by script).

Module 0 status: harness built and smoke-tested (`2+3 EXE` → `5` in both modes through real on-screen key clicks).

**Latest working checkpoint (deployable state):** calculator `?v=3.1.50`, `main.js?v=3.2.41`, service-worker cache `omniboard-cache-v1.1.81-calc`. Full rerun: M0 smoke OK; **M1–M9 = 170 PASS, 0 FAIL** (plus 6 model-specific SKIPs in M1); M10.13 offline smoke PASS on both models. M10.1–M10.12 and M10.14 automated cases remain **TODO** in `tests/calc-cases.js` — M10 is paused and is the remaining task.

Module 1 status (Keys and labels): 991EX **13/13 PASS** (3 skipped = CG50-only cases); CG50 **13/13 PASS** (3 skipped = 991EX-only cases). Total 26 PASS, 0 FAIL.

- **M1 notes:** on CG50, `AC` clears the live input line and leaves the Run-Matrix history on screen (test accepts this real-CG50 behaviour); on 991EX `AC` clears the displayed result to `0`.
- **M1 fixes applied:** 991EX keypad rebuilt to the real 50-key layout (4-key top band with blank cells under the D-pad, 3×6 scientific rows, corrected SHIFT/ALPHA legends and `(−)` SHIFT `log` → `log10(`); CG50 key definitions completed (removed `6` SHIFT `d/dx`, added `CLIP`/`PASTE`/`INS`/`UNDO`/`FORMAT`, `{`/`}` SHIFT, `θ` ALPHA, `SPACE`/`”` ALPHA, `A-LOCK`); 991EX SHIFT app keys launch the correct ClassWiz modes and CG50 SHIFT+`2` Mat opens the Matrix editor; implemented INS toggle, UNDO (ALPHA+DEL), CLIP/PASTE, FORMAT, ALPHA lock; added character-level LEFT/RIGHT cursor movement and CG50 Run-Matrix history recall; AC now cancels STO and closes the CG50 MENU popup; 991EX CALC key now evaluates the current expression.
- **Reference corrections:** 991EX keypad layout/legends and CG50 S↔D SHIFT legend (`a b/c↔d/c`, single arrow) verified against hardware photos; CG50 `6` has no SHIFT legend; 991EX `√□` live radical display now extracted correctly by the test harness.

Module 2 status (Basic arithmetic): 991EX **10/10 PASS**; CG50 **10/10 PASS**. Total 20 PASS, 0 FAIL. M0 smoke and M1 re-verified after fixes.

- **M2 fixes applied:** evaluator now gives Casio precedence to implicit multiplication (`6÷2(1+2)=1`), handles unary minus before powers (`−3²=−9`) and consecutive signs (`5−(−)3=8`); division/non-finite results show `Math ERROR` in both modes (991EX previously showed `Infinity`, CG50 silently left the previous history result visible); decimal-literal calculations start in decimal display (`0.1+0.2=0.3`, previously shown as stacked `3/10`); CG50 numeric results now use the `−` minus glyph.
- **M2 comment:** `6÷2(1+2)=1` follows Casio's omitted-multiplication priority rule (test plan expectation kept).

Module 3 status (Fractions and S↔D): 991EX **9/9 PASS**; CG50 **9/9 PASS**. Total 18 PASS, 0 FAIL. M0/M1/M2 re-verified after fixes.

- **M3 fixes applied:** typing an operator / `)` while editing a fraction, exponent or radical box now finalizes the box and continues after it (previously the operator was appended inside the denominator, breaking `1/4 + 2 3/8` and nested `1/(1/2+1/3)`); 991EX mixed-fraction results (`ab/c` mode) now wrap the whole part in `cw-res-mixed`/`cw-res-whole` so `2 5/8` renders and reads correctly.
- **M3 note:** the top-bar F↔D button exists only in CG50; 991EX uses the physical S⇔D key (test checks the top button only when present).

Module 4 status (Powers and roots): 991EX **9/9 PASS**; CG50 **9/9 PASS**. Total 18 PASS, 0 FAIL. M0–M3 re-verified after fixes.

- **M4 fix applied:** CG50 `×10ˣ` key now inserts `×10` plus a superscript exponent box (previously the raw text `*10^(` was appended, so `1.5×10³×2` evaluated as `1.5×10^(3×2)=1500000` instead of `3000`).
- **M4 notes:** 991EX √(−1) shows `Math ERROR`; CG50 in Real mode shows `Non-Real ERROR` (expected per plan). Surd results (`2√2`) and fractions (`1/5`) toggle to decimal (`2.828427125`, `0.2`) and back with S↔D on both models.

Module 5 status (Logs and constants): 991EX **7/7 PASS**; CG50 **7/7 PASS**. Total 14 PASS, 0 FAIL. M0–M4 re-verified after fixes.

- **M5 fixes applied:** (1) the auto-wrap for bare function calls (`log10`, `log`, `ln`, …) no longer splits `log10(1000)` into `log(10)*(1000)` (word-boundary guard after the function name); (2) irrational results (π, 2π, surds, trig/log/exp) are no longer auto-converted to rational approximations, so π shows as exact `π`, 2π as `2π` (S↔D → `3.141592654` / `6.283185307`).
- **M5 notes:** 991EX log key inserts the `log(` template (base 10 by default); base-2 log is entered as `log(2,8)` via the comma key (SHIFT + `)`); CG50 uses the MATH soft-key subbar F4 → F6 `logab` (inserts `log(2, 8)`). M5.3 checks the change-of-base route `log(8)÷log(2)=3`; M5.7 checks the log-base (2-argument) input. 991EX `e` is ALPHA + `×10ˣ`; CG50 uses `eˣ` (SHIFT + `ln`).

Module 6 status (Trig and angle units): 991EX **10/10 PASS**; CG50 **10/10 PASS**. Total 20 PASS, 0 FAIL. M0–M5 re-verified after fixes.

- **M6 fixes applied:** (1) exact trig fractions now display rationalised (`√2/2`, `√3/3`) instead of `1/√2`, `1/√3`; (2) CG50 Run-Matrix results whose source is a trig/log expression (e.g. `sin30`) now fall back to exact rational fraction display (`1/2`) instead of decimal `0.5`.
- **M6 notes:** `tan90 → Math ERROR` on both models. `Deg/Rad/Gra` top-bar button cycles and the LCD indicator (`D/R/G` on 991EX) / status bar (`Deg/Rad/Gra` on CG50) update and match the unit actually used (Deg sin90=1; Rad sin(90 rad)=0.8939966636; Gra sin100=1). M6.10: CG50 changes Angle via the SET UP screen (SHIFT+MENU → Angle row → F2 Rad); the 991EX 50-key layout has no SET UP key, so its on-screen control is the top-bar Deg/Rad/Gra button (same status + evaluation checks).

Module 7 status (Other functions): 991EX **8/8 PASS**; CG50 **8/8 PASS**. Total 16 PASS, 0 FAIL. M0–M6 re-verified after fixes.

- **M7 fixes applied:** (1) the evaluator now accepts the infix combinator form inserted by the 991EX SHIFT+`×` (`nPr`) and SHIFT+`÷` (`nCr`) keys — `10 nCr 3`, `10 nCr(3)`, `10nCr(3)` all convert to `nCr(10, 3)` / `nPr(10, 3)` before implicit multiplication; (2) CG50 CATALOG navigation no longer gets hijacked by Run-Matrix history recall (the d-pad history handler is skipped while the catalog is open).
- **M7 notes:** 991EX factorial is SHIFT+`x⁻¹` (`x!`); CG50 factorial is SHIFT+`3` (`x!`). CG50 picks `nCr`, `nPr`, `d/dx`, `∫dx`, `Σ` from the on-screen CATALOG (SHIFT+`4`, d-pad, EXE). 991EX templates: `∫dx` key → `integrate(`, SHIFT `∫dx` → `deriv(`, SHIFT `x` → `sum(`, comma and `X` via SHIFT+`)` / `x`. CG50 Abs is MATH (F4) → F1 (`Abs`). Integral `1/3` renders as a stacked fraction on both models.

Module 8 status (Memory): 991EX **6/6 PASS**; CG50 **6/6 PASS**. Total 12 PASS, 0 FAIL. M0–M7 re-verified after fixes.

- **M8 fixes applied:** (1) `STO` now stores the value of the expression currently on the input line (and updates Ans) instead of a stale previous result; after STO, pressing a key with a variable legend assigns that variable directly (no ALPHA needed), on both models; (2) pressing EXE on CG50 after recalling a history entry now resets the history cursor so the next UP starts from the newest entry; (3) CG50 status bar now has the `M` independent-memory indicator (shown when M is non-zero and kept in sync on STO); (4) 991EX no longer swallows `var:` as literal text while STO is pending.
- **M8 notes:** CG50 has no M+/M− keys on its 50-key layout, so M8.5 tests M+/M− and the M indicator on 991EX and STO→M + recall `M+3=8` + M indicator on CG50. Both models seed one example history entry (`1/4 + 2 3/8 = 2.625`), so history lengths in tests are relative to that. M8.6 stores A=7 and computes 2+3=5, switches to the other model, evaluates `A+3=10`, switches back and checks A/history/Ans survive and `Ans×2=20`.

Module 9 status (Display syntax / Natural Textbook templates): 991EX **13/13 PASS**; CG50 **13/13 PASS**. Total 26 PASS, 0 FAIL (re-verified in the latest full rerun).

- **M9 change (shipped in `?v=3.1.50`):** on-screen input is now token-based and renders real Casio natural-textbook templates — stacked fractions and mixed numbers, superscript exponent boxes, radical boxes, log-base with base/argument boxes, integral / derivative / Σ with lower/upper/body boxes, empty-box placeholders, clickable boxes and d-pad cursor navigation in and out of every box, clean DEL, and no raw `sqrt(`, `^`, `integrate(` or LaTeX on screen.

## Harness

```powershell
node tests/run-calc-tests.mjs M2                         # one module, both modes
node tests/run-calc-tests.mjs M2 --model=fx-cg50         # one mode only
node tests/run-calc-tests.mjs M0                         # harness smoke check
```

- `tests/calc-harness.html` + `tests/calc-harness.js`: loads the real `ScientificCalculatorFeature` in a real DOM (headless Chrome) and drives it only through on-screen key clicks (`button[data-act].click()`), then reads the rendered LCD DOM (`#cw-lcd-body` for 991EX, `#cg-os-viewport` + status bar for CG50). No separate evaluator.
- `tests/run-calc-tests.mjs`: starts a tiny static server, launches local Chrome/Edge headless, runs **one module at a time**, prints only failures and pass counts.
- `tests/calc-cases.js`: case definitions (keys + expectations or custom `run(ctx)`).

## Calculator file map (Module 0)

| File | Role |
|---|---|
| `js/features/scientific-calculator.js` | Entire calculator implementation (~14.8k lines, 556 KB): injected CSS, key registries (`CW_SCI_KEYS`, `CW_NUM_KEYS`, inline CG50 key arrays), UI builders (`buildClassWizHtml`, `buildFxCG50Html`, `buildSimpleHtml`), event binding (`bindButtonEvents`, `bindPCKeyboardSupport`), state, `dispatchCalculatorAction`, evaluators (`evaluateMathString`, `executeCurrentInput`), LCD renderers (`renderClassWizDisplay`, `renderOSDisplay`), apps, `stampToBoard`, model/angle/setup helpers. No build step, no other calculator JS modules. |
| `js/main.js` | Registers plugin: `['scientific-calculator', './features/scientific-calculator.js?v=3.1.50']` (line ~614). |
| `js/features/shortcuts-and-touch-ux.js` | Alt+C shortcut + command-palette entry resolves `scientific-calculator` feature (line ~742). |
| `js/features/collab-podcast-and-recovery.js` | Live-session mirror hooks read `scientific-calculator` feature (line ~2107). |
| `sw.js` | Service worker; `CACHE_NAME = 'omniboard-cache-v1.1.81-calc'` and `PRECACHE_URLS` now includes `./js/features/scientific-calculator.js?v=3.1.50` (verified offline by M10.13). Bump `CACHE_NAME` and the `?v=` queries whenever app files change. |
| `tests/*` | Test harness only (not shipped to the app). |

Persistence keys: `omniboard_calc_model` (`fx-991ex` / `fx-cg50`), `omniboard_calc_mode` (`scientific` / `simple`).

### How the two modes differ

| Aspect | fx-991EX (ClassWiz) | fx-CG50 (PRIZM) |
|---|---|---|
| Layout / DOM | `buildClassWizHtml()`: top band (OPTN/CALC/∫dx/x with blank cells under D-pad) + 3×6 scientific + 4×5 numeric grids (`CW_SCI_KEYS`, `CW_NUM_KEYS`), LCD `#cw-lcd-body`, top indicators `#cw-lcd-topbar` (S, A, M, STO, D/R/G, Math), REPLAY d-pad, MENU/ON. | `buildFxCG50Html()`: F1–F6 row, control deck (SHIFT/OPTN/VARS/MENU, ALPHA/x²/∧/EXIT) + round d-pad, 2×6 scientific + 4×5 numeric keys, color LCD `#cg-os-viewport`, status bar `#cg-stat-*` (shift, alpha, Math/Line, Deg/Rad/Gra, Norm/Fix/Sci, d/c/a b/c, Real), soft-key bar `#cg-softkey-bar`, overlay `#cg-main-menu`. |
| Display renderer | `renderClassWizDisplay()` → monochrome textbooks; Calculate in `renderCwCalculate()` (`#cw-lcd-body .cw-lcd-expr` / `.cw-lcd-result`); 12 mode LCDs. | `renderOSDisplay()` → per-app OS screens; Run-Matrix history in `#cg-os-viewport .cg-hist-entry` / `.cg-hist-res`, live input line `.cg-active-input-line`; many apps (Run-Matrix, Stat, Spreadsheet, Graph, Dyna, Table, Recursion, Conic, Equation, Program, eActivity, Financial, E-CON4, System, etc.). |
| Action dispatch | Shared `dispatchCalculatorAction(act)` → for `frac`/`mixed-frac` routes to `handleClassWizAction`, otherwise shared branches; ClassWiz Calculate specifics in `handleCwCalculateAction(act)`. | Shared `dispatchCalculatorAction(act)`; frac keys call `insertFractionToken()`; CG50 app behavior via `activeAppId`, OPTN/VARS/CATALOG handlers, `handleSoftKeyPress(fNum)`. |
| Input / templates | Natural-display templates as tokens in `calcInputState` (`insertFractionToken`, `insertExponentToken`, `insertRadicalToken`), rendered by `renderClassWizLiveInputHTML()` / `formatClassWizTokenString()`; cursor navigation `handleFracDpad`, `handleFracDel`. | Same token state where templates are used, rendered by `renderCasioLiveInputHTML()` / `formatCasioTokenString()`. |
| Angle unit | `angleUnit` (`Deg`/`Rad`/`Gra`), mirrored to `setupSettings.angle`; indicator `D/R/G` in `#cw-ind-angle`; top `Deg` button `[data-top-act="deg-rad"]` cycles via `toggleAngleUnit()`. | `setupSettings.angle` (also mirrored by `toggleAngleUnit()`); status box `#cg-stat-angle` + top `Deg` button. |
| Fraction display | `fracDisplayMode` (`d/c`/`ab/c`/`dec`) + history `displayMode`; result HTML from `formatClassWizResultHTML()`. | Same `fracDisplayMode` / history `displayMode`, but `setupSettings.fracResult` (`d/c`/`ab/c`) also shown in status bar; result HTML from `trySymbolicSurdOrFractionHTML()` / `formatNumericResult()` in `renderOSDisplay()` Run-Matrix. |
| SET UP / menus | `setup` act toggles `setupOpen`; MENU opens 12-app icon menu. | `setup` act → `renderSetupScreen()` / `getSetupItems()` / `applySetupOption()`; MENU opens `#cg-main-menu` 4×3 paged tiles. |
| Errors | `Math ERROR`, `Syntax ERROR` rendered in `.cw-lcd-result`. | `Math ERROR`, `Syntax ERROR`, `Non-Real ERROR` (Real complex mode) rendered in `.cg-hist-res`; `evaluateMathString` runs in both. |
| Shared core | `currentInput`, `calcInputState`, `historyEntries`, `ansValue`, `vars`, `independentMemoryM`, `evaluateMathString()`, `executeCurrentInput()`, `syncStatusIndicators()`, history navigation. | Same shared core. |

---

## M1 — Keys and labels

| Case | What it checks | 991EX | CG50 |
|---|---|---|---|
| M1.1 | 991EX keypad key set and main labels match real fx-991EX | PASS | — |
| M1.2 | CG50 keypad key set and main labels match real fx-CG50 | — | PASS |
| M1.3 | 991EX SHIFT/ALPHA legends attached to correct keys | PASS | — |
| M1.4 | CG50 SHIFT/ALPHA legends attached to correct keys (incl. eˣ/EXE check) | — | PASS |
| M1.5 | Every key responds to a normal press (991EX) | PASS | — |
| M1.6 | Every key responds to a normal press (CG50) | — | PASS |
| M1.7 | Every SHIFT function works or is listed PENDING (no junk/silent fail) | PASS | PASS |
| M1.8 | Every ALPHA function works or is listed PENDING (no junk/silent fail) | PASS | PASS |
| M1.9 | SHIFT indicator toggles on/off and cancels ALPHA | PASS | PASS |
| M1.10 | ALPHA indicator toggles on/off and cancels SHIFT | PASS | PASS |
| M1.11 | DEL deletes last token/template part cleanly | PASS | PASS |
| M1.12 | AC clears input, result and indicators | PASS | QUERY |
| M1.13 | Cursor arrows move within input and history | PASS | PASS |
| M1.14 | INS toggles insert mode and inserts at cursor | PASS | PASS |
| M1.15 | UNDO restores last edit (ALPHA+DEL) | PASS | PASS |
| M1.16 | Unimplemented functions listed PENDING, never silent or junk | PASS | PASS |

## M2 — Basic arithmetic

| Case | What it checks | 991EX | CG50 |
|---|---|---|---|
| M2.1 | 2+3×4=14 | PASS | PASS |
| M2.2 | (−3)²=9 | PASS | PASS |
| M2.3 | −3²=−9 | PASS | PASS |
| M2.4 | 6÷2(1+2)=1 | PASS | PASS |
| M2.5 | 7−10=−3 | PASS | PASS |
| M2.6 | 0.1+0.2=0.3 | PASS | PASS |
| M2.7 | 1÷0 → Math ERROR | PASS | PASS |
| M2.8 | 2+×3 → Syntax ERROR | PASS | PASS |
| M2.9 | Negative sign key vs subtraction operator | PASS | PASS |
| M2.10 | Result numeric display formatting | PASS | PASS |

## M3 — Fractions and S↔D

| Case | What it checks | 991EX | CG50 |
|---|---|---|---|
| M3.1 | 1/4 + 2 3/8 = 21/8 (fraction shown first on CG50) | PASS | PASS |
| M3.2 | 1/3 + 1/6 = 1/2 | PASS | PASS |
| M3.3 | 5/6 − 3/4 = 1/12 | PASS | PASS |
| M3.4 | S↔D / F↔D toggles 21/8 ↔ 2.625 | PASS | PASS |
| M3.5 | Mixed ↔ improper fraction conversion (a b/c ↔ d/c) | PASS | PASS |
| M3.6 | S↔D returns to fraction after decimal | PASS | PASS |
| M3.7 | Nested fractions 1/(1/2+1/3) = 6/5 | PASS | PASS |
| M3.8 | Fraction template input with multi-digit parts | PASS | PASS |
| M3.9 | Negative fraction result display and sign | PASS | PASS |

## M4 — Powers and roots

| Case | What it checks | 991EX | CG50 |
|---|---|---|---|
| M4.1 | 2^10=1024 | PASS | PASS |
| M4.2 | √8=2√2 | PASS | PASS |
| M4.3 | √2×√8=4 | PASS | PASS |
| M4.4 | ∛27=3 | PASS | PASS |
| M4.5 | 5⁻¹=1/5 | PASS | PASS |
| M4.6 | 1.5×10³×2=3000 | PASS | PASS |
| M4.7 | √(−1) → Math ERROR (991EX) / Non-Real ERROR (CG50 Real) | PASS | PASS |
| M4.8 | x² key: 3²=9 | PASS | PASS |
| M4.9 | S↔D toggles surd/fraction result to decimal | PASS | PASS |

## M5 — Logs and constants

| Case | What it checks | 991EX | CG50 |
|---|---|---|---|
| M5.1 | log(1000)=3 | PASS | PASS |
| M5.2 | ln(e²)=2 | PASS | PASS |
| M5.3 | log base 2 of 8 = 3 | PASS | PASS |
| M5.4 | π value and exact display | PASS | PASS |
| M5.5 | e value and exact display | PASS | PASS |
| M5.6 | 2π implicit multiplication | PASS | PASS |
| M5.7 | Log-base template input log₂(8)=3 | PASS | PASS |

## M6 — Trig and angle units

| Case | What it checks | 991EX | CG50 |
|---|---|---|---|
| M6.1 | sin30=1/2 | PASS | PASS |
| M6.2 | cos60=1/2 | PASS | PASS |
| M6.3 | tan45=1 | PASS | PASS |
| M6.4 | cos45=√2/2 | PASS | PASS |
| M6.5 | sin⁻¹(0.5)=30 | PASS | PASS |
| M6.6 | tan90 → Math ERROR | PASS | PASS |
| M6.7 | Rad: sin(π/6)=1/2 | PASS | PASS |
| M6.8 | Gra: sin100=1 | PASS | PASS |
| M6.9 | Deg button and status bar match unit actually used | PASS | PASS |
| M6.10 | Angle unit changed via SET UP updates status and evaluation | PASS | PASS |

## M7 — Other functions

| Case | What it checks | 991EX | CG50 |
|---|---|---|---|
| M7.1 | 5!=120 | PASS | PASS |
| M7.2 | 10C3=120 | PASS | PASS |
| M7.3 | 10P3=720 | PASS | PASS |
| M7.4 | Abs(−7)=7 | PASS | PASS |
| M7.5 | d/dx(x²) at x=3 → 6 | PASS | PASS |
| M7.6 | ∫0→1 x² dx = 1/3 | PASS | PASS |
| M7.7 | Σ x for x=1..10 = 55 | PASS | PASS |
| M7.8 | Function templates entered via on-screen keys produce result | PASS | PASS |

## M8 — Memory

| Case | What it checks | 991EX | CG50 |
|---|---|---|---|
| M8.1 | 5 EXE then Ans×2=10 | PASS | PASS |
| M8.2 | STO 7→A then A+3=10 | PASS | PASS |
| M8.3 | History scrolling up/down | PASS | PASS |
| M8.4 | Recall history entry and re-evaluate | PASS | PASS |
| M8.5 | M+/M− and independent memory indicator | PASS | PASS (STO→M; no M+/M− keys) |
| M8.6 | Memory and history behaviour when switching 991EX↔CG50 | PASS | PASS |

## M9 — Display syntax

| Case | What it checks | 991EX | CG50 |
|---|---|---|---|
| M9.1 | Fraction template renders stacked, no raw text | PASS | PASS |
| M9.2 | Mixed-fraction template renders stacked, no raw text | PASS | PASS |
| M9.3 | Power template renders superscript box | PASS | PASS |
| M9.4 | Root template renders radical box | PASS | PASS |
| M9.5 | Log-base template renders base box | PASS | PASS |
| M9.6 | Integral template renders bounds boxes | PASS | PASS |
| M9.7 | Derivative template renders d/dx template | PASS | PASS |
| M9.8 | Σ template renders Σ boxes | PASS | PASS |
| M9.9 | Cursor moves in and out of every template box | PASS | PASS |
| M9.10 | Empty template boxes show placeholders | PASS | PASS |
| M9.11 | DEL removes template cleanly | PASS | PASS |
| M9.12 | Long expressions scroll without breaking layout | PASS | PASS |
| M9.13 | No raw "sqrt(" or "^" shown on screen | PASS | PASS |

## M10 — UI (remaining task; automated cases not yet implemented)

> Status: **paused / remaining work.** M10.1–M10.12 and M10.14 are still `todo(...)` stubs in `tests/calc-cases.js`; M10.13 (offline after reload) is automated and **PASS** on both models with the current precache. The table below records the last manually-verified state and the checklist further down remains the QA reference until the automated M10 cases are written and any defects they expose are fixed.

| Case | What it checks | 991EX | CG50 |
|---|---|---|---|
| M10.1 | Model switching 991EX ↔ CG50 | MANUAL | MANUAL |
| M10.2 | CG50 F1–F6 soft keys follow active app | N/A (no F-keys) | MANUAL |
| M10.3 | 991EX soft keys / F-key functions in Calculate | MANUAL | N/A |
| M10.4 | CG50 MAIN MENU opens, navigates and launches apps | N/A | MANUAL |
| M10.5 | 991EX MENU opens, navigates and launches apps | MANUAL | N/A |
| M10.6 | SET UP options take effect (angle, input/output, frac result, display) | MANUAL | MANUAL |
| M10.7 | Stamp places rendered expression and result on board | MANUAL | MANUAL |
| M10.8 | Close and reopen calculator | MANUAL | MANUAL |
| M10.9 | Mouse input on keys | MANUAL | MANUAL |
| M10.10 | Touch input on keys | MANUAL | MANUAL |
| M10.11 | Stylus/pointer input on keys | MANUAL | MANUAL |
| M10.12 | Small phone screen layout (no clipped/overlapping keys) | MANUAL | MANUAL |
| M10.13 | Offline after reload (SW caches calculator assets) | PASS | PASS |
| M10.14 | Simple mode still works | MANUAL | MANUAL |

---

## Manual checklist (M10 — remaining task; never marked PASS without seeing the screen)

**M9 — Display syntax** (automated DOM/geometry checks pass on both models; optional visual eye-check by tapping each key and looking at the LCD)

- [ ] M9.1–M9.2: `■□` (`frac`) and SHIFT `■□` (`mixed-frac`) show a stacked fraction / stacked mixed-fraction template; no `\frac`, `frac(`, `_` or raw text on screen.
- [ ] M9.3–M9.4: `x■` shows a superscript exponent box; `√□` shows a radical with an inside box (`³√□` shows cube-root index); no raw `^` or `sqrt(`.
- [ ] M9.5–M9.8: log key shows base + argument boxes; `∫dx` shows integral signs with lower/upper bound boxes; SHIFT `∫dx` shows d/dx template; SHIFT `x` shows Σ with boxes.
- [ ] M9.9–M9.10: arrow keys move the cursor into and out of every box; an empty box shows a placeholder (not blank/garbled); typing an operator closes the box and continues after it.
- [ ] M9.11: DEL inside a template removes the last character, then removes the whole template cleanly; expression stays valid.
- [ ] M9.12–M9.13: type `123456789+123456789+123456789+123456789` — input scrolls inside the LCD without pushing the result or keys off-screen; inspect all templates above for raw `sqrt(`, `^`, `integrate(` or `\` text.

**M10 — UI**

- [ ] M10.1: click model pills 991EX ↔ CG50 ↔ Simple — window rebuilds with the right keypad/LCD; current history/Ans survive; model choice persists after reload.
- [ ] M10.2: on CG50, F1–F6 soft-key labels change with the active app (Run-Matrix, Stat, Graph, etc.) and pressing each F-key (or clicking its label) performs the shown action.
- [ ] M10.3: on 991EX, soft-key/F-key functions in Calculate (e.g. OPTN menu items) appear and work; no dead labels.
- [ ] M10.4–M10.5: CG50 MENU and 991EX MENU open; d-pad moves the highlight, EXE launches the highlighted app, EXIT/AC closes the menu; 991EX launches with number/letter keys as labelled.
- [ ] M10.6: SET UP (CG50 SHIFT+MENU; 991EX top-bar controls) — Angle (Deg/Rad/Gra), Input/Output, Frac Result (d/c ↔ ab/c), Display (Norm/Fix/Sci) each update the status bar/indicator and change the next calculation's result/format.
- [ ] M10.7: press Stamp on both models — rendered expression + result appear on the whiteboard as math (no raw syntax), and closing the calculator leaves no stray objects/handles.
- [ ] M10.8: close calculator (X / top-bar Close / Alt+K), reopen (toolbar button / Alt+K) — last model, history, Ans and memory return.
- [ ] M10.9–M10.11: tap several keys with mouse, touch and stylus/pen (if available) — every tap registers once, no double-input or missed key, SHIFT/ALPHA behave.
- [ ] M10.12: resize window to phone width (~360–390 px) — all 50 keys visible, none clipped/overlapping, LCD readable, d-pad and F-keys usable.
- [ ] M10.13: with the app loaded once, go offline and reload — calculator still opens (service worker cache), or note the exact network error if it does not.
- [ ] M10.14: Simple mode — `7+8=15`, C clears, digits/operators/percent work; switching back restores scientific mode.
