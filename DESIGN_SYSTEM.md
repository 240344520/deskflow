# DeskFlow Design System & UI Craft Baseline

This document defines the unified visual tokens, spacing scale, and component primitives for **DeskFlow**. Contributors and AI coding agents should follow these baselines when adding widgets, modals, settings, or interactive controls so the interface remains consistent across desktop and mobile.

## 1. Design Direction

- **Primary Visual Language (Apple HIG)**: Content-first hierarchy, calm pure-neutral surfaces, crisp single brand accent, translucent frosted glass on wallpapers, and restraint in borders/shadows.
- **Spacing Scale (Fluent 2 / Atlassian 4px grid)**: Strict `4px` increments (`4 / 8 / 12 / 16 / 20 / 24 / 32 / 48px`) — avoid ad-hoc odd values (`13px / 17px / 22px`).
- **Density Discipline (Carbon-inspired)**: Compact, scannable density inside desktop widgets, menus, and editors (`36–42px` desktop controls, `44px` minimum coarse-pointer touch targets).
- **Avoid**: Heavy multi-color Material tonal blocks, thick hard-bordered legacy admin grids, or muddy slate-blue input focus borders.

## 2. Core Tokens

| Token / Rule | Light Mode | Dark Mode | Notes |
| --- | --- | --- | --- |
| 4px Spacing Tokens (`src/base.css`) | `--space-1`..`--space-12` (`4/8/12/16/20/24/32/48px`) | same | Always use `:root` spacing tokens instead of ad-hoc odd pixel values |
| Concentric Radius Tokens (`src/base.css`) | `--radius-sm` `8px`, `--radius-field` `11px`, `--radius-md` `12px`, `--radius-menu` `16px`, `--radius-card` `20px`, `--radius-dialog` `24px` | same | Strictly obey `outer = inner + padding` |
| Brand Accent (`--blue`) | `#0865ed` | `#4b96ff` | Single primary focus, active, keyboard `:focus-visible`, and selected tint |
| Neutral Hairline & Soft Surface (`--line`, `--surface-soft`) | `#e6e8ec` / `#f4f5f7` | `#383838` / `#2c2c2c` | Pure neutral grays — never cold slate-blue `#dce7f3` / `#f1f6fc` |
| Soft Neutral Form Fill (`--form-bg`) | `#f4f5f7` | `#2c2f36` | Default fill for inputs, textareas, selects, search fields |
| Form Focus Surface (`--form-bg-focus`) | `#ffffff` | `#23262c` | Lifts cleanly on focus with `0 0 0 3px` translucent accent halo |
| Dark Glass Overlays & Backdrops | `rgb(24 25 28 / .86)` / `rgb(0 0 0 / .42)` | same | Pure neutral charcoal glass — never blue-black `#12223c` / `#1c2330` |
| Motion Curve & Dialog Entry (`--wb-ease`) | `cubic-bezier(.22, 1, .36, 1)` + `@starting-style` | same | Never use `transition: all`; respect `prefers-reduced-motion: reduce` |
| Tactile Press Scale | `scale(0.96)` | same | Never below `0.95`; disabled when reduced motion is preferred |
| Typography & Image Details | `h1, h2 { text-wrap: balance }`, `tabular-nums`, `1px` neutral image inset outline | same | Pure black 8% (light) / pure white 10% (dark) outline prevents edge bleed |

## 3. Reusable UI Craft Primitives

Always reuse existing primitives before creating new controls:

| Need | Component / File | Built-in Craft Behavior |
| --- | --- | --- |
| Switches / Toggles | `LiquidToggle` (`src/uiCraft.tsx`) | `role="switch"`, click + pointer drag, velocity area-preserving droplet stretch, optional `name` hidden input for native forms |
| Multi-select / Checklist Checkboxes | Custom Checkbox (`src/ui-craft.css`) | `16×16px / 5px` radius neutral border + solid brand-blue white checkmark (for multi-select/consent only; use `LiquidToggle` for settings) |
| Dynamic Numbers / Clocks | `RollingDigits` (`src/uiCraft.tsx`) | Odometer strip roll on changed digits only, `tabular-nums`, zero jitter |
| Icon State Transitions | `IconMorph` (`src/uiCraft.tsx`) | `scale 0.25→1`, `opacity 0→1`, `blur 4px→0`, `bounce: 0` spring, `initial={false}` |
| Bar / Status Mini Charts | `CraftBarChart`, `CraftStatusBar` (`src/uiCraft.tsx`) | Spring bar growth, hover/focus active readout, accessible `sr-only` data |
| Notifications | `showSiteToast()` (`src/SiteToast.tsx`) | Top-layer `popover="manual"`, 3-card spring depth stack, hover fan-out, swipe dismiss |
| Tooltips | `SiteTooltip` (`src/SiteTooltip.tsx`) | 320ms cold delay + 450ms group warmup (0ms instant glide between adjacent controls) |
| Dropdown Selects | `ChoiceField` (`src/WorkbenchChoiceField.tsx`) | Rotating 180° chevron, `16px` frosted popover, built-in search when `options.length >= 8` |
| Range Sliders | `RangeInput` (`src/RangeInput.tsx`, `src/range.css`) | `6px` pill track + `18px` elevated white glass thumb |
| Empty States | `ResourceEmptyState` (`src/ResourceEmptyState.tsx`) | Dual-ring concentric frosted icon badge + clean heading/description/action layout |
| Optional UI Micro-Sounds | `playUiSound()` (`src/uiSounds.ts`) | Synthesised Web Audio API (0 external audio files), opt-in via Appearance Settings |
