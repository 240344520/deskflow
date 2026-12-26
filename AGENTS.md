# DeskFlow AI Contributor Guide

When adding features, widgets, modals, or UI updates to **DeskFlow**, follow these baselines so the codebase stays cohesive across contributors and AI tools:

1. **Design System & Visual Tokens**: Read [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) before editing any UI.
   - Anchor aesthetics in **Apple HIG** (pure neutral surfaces, single brand accent `--blue`, frosted glass) + **Fluent 2 / Atlassian 4px spacing tokens** (`--space-1`..`--space-12` and `--radius-*` in `src/base.css`) + **Carbon compact widget density**.
   - Always reuse shared primitives (`LiquidToggle`, `IconMorph`, `RollingDigits`, `CraftStatusBar`, `CraftBarChart`, `ChoiceField`, `RangeInput`, `showSiteToast`, `SiteTooltip`, `ResourceEmptyState`, `playUiSound`, and the unified custom checkbox in `src/ui-craft.css`).
   - Use `@starting-style` + `cubic-bezier(.22, 1, .36, 1)` for modal/popover entry, never use `transition: all`, and honor `prefers-reduced-motion: reduce`.
2. **Privacy & Open-Source Hygiene**: Never commit private domains, LAN IPs, personal data, credentials, or third-party proprietary copy into this public repository.
3. **Verification**: Run `npx tsc --noEmit && npm run build` (and verify Demo mode when touching persistence/routes) before committing.
