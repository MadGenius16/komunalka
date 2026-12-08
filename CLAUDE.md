# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

«Комуналка»: a utility bill calculator (water, gas, electricity day/night) for a private house. A React (JavaScript, no TypeScript) app built with Vite, published to GitHub Pages at https://madgenius16.github.io/komunalka/.

Written in a deliberately simple, beginner-friendly style (modelled on the user's `goit-react-hw-02` project): no custom hooks, no `useRef`/`useCallback`/`useMemo`; keep it that way.

## Structure

- `src/App.jsx` + `App.module.css`: all state via `useState` (`records`, `error`, `loadFailed`), handlers (`addRecord`, `deleteLast`, `exportData`, `importData`), grand total via `reduce`. Storage follows the hw-02 `localStorage` pattern:
  - user records are an array under the `komunalka-records` key, read once at module load (`readSaved`) and written by a `useEffect` on every change;
  - if the stored value is corrupt, `loadFailed` disables adding/deleting and the effect never writes, so the data is not wiped; a successful import clears it;
  - "Імпорт JSON" (hidden `<input type="file">` inside a label in `Actions`) reads a file made by "Експорт JSON", drops records already covered by `initial` (date up to the last initial date), and replaces the records after a `confirm`. This is how data moves between devices and how backups are restored.
- `src/components/<Name>/<Name>.jsx` + `<Name>.module.css`: `TariffInfo`, `ReadingForm` (own form state), `Notification` (error text), `ReadingsTable`, `Actions`. Styles imported as `css`; combine classes with template strings (no `clsx`). Icons from `react-icons/lu`. Light card theme: page background and base button styles in `src/index.css`, `.card` in `App.module.css`, service colours (water blue, gas orange, electricity yellow) in component modules.
- `src/utils/calc.js`: pure helpers `calcCost` (also returns `used`, the consumption it was based on), `checkReading`, `isValidRecord`, `recordTotal`, `diff` (rounded meter difference), `formatMoney`, `formatDate`.
- `src/data/tariffs.json`: tariffs and initial meter readings (imported directly by Vite; they end up in the public build).
- `vite.config.js`: only the React plugin and `base: "./"` (relative asset paths, so the build works under any GitHub Pages path). There is no server or API.
- `.github/workflows/pages.yml`: on push to `master`/`main` (or manual run) builds the app and deploys `dist/` to GitHub Pages. The repo's Pages source is "GitHub Actions", and the `github-pages` environment allows the `master` and `main` branches.

## Rules

- Cost per row is computed against the previous row when the row is added (water = Δm³ × perM3 + monthlyFee; gas = Δm³ × gas; electricity = Δday × day + Δnight × night). Each user record stores its own `tariffs` snapshot and `cost`, so editing `tariffs.json` affects only new records.
- The water `monthlyFee` is charged only when the previous reading is in a different calendar month.
- New readings are checked against the previous one (later date, no lower meter values) before saving.
- If there is no previous reading at all (empty `initial`), the first reading is saved as a baseline without `cost`.
- Records live only in the browser that entered them (per device, per browser); "Експорт JSON" is the backup. Tabs are not synchronised: two open tabs can overwrite each other.
- UI text is in Ukrainian; keep `lang="uk"` and `<meta charset="UTF-8">` in `index.html`.
- `.claude/` (local Claude Code settings) is git-ignored and stays off GitHub.

## Running

```powershell
npm install
npm run dev
```

Then open http://localhost:5173. `npm run build` puts the static site in `dist/` (git-ignored); the GitHub workflow does the same on push.
