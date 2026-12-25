# Bobbles: The Hanging Garden - Engineering review

Review date: 25 December 2026  
Source version: 0.15.0

This document records source-verified findings and the checks run during the engineering review. It distinguishes automated/model checks from real-player and device validation.

## Current source of truth

- Campaign: 100 levels across six groves: 12, 16, 16, 18, 18 and 20 levels.
- Endless mode: Starlit Sky, beginning after the campaign.
- Bobbles: nine named characters; the thinker is Pebble.
- Leaf-title thresholds: 0, 8, 20, 40, 70, 110, 160, 210 and 260.
- Current app version: 0.15.0.
- `STORY.md` is the naming and story guide. Historical reports must not override current source behavior.

## Checks completed

Using the globally available TypeScript compiler (5.8.3) to compile the pure game-engine modules:

- The core engine modules compiled successfully.
- All 100 campaign levels were present and mapped to the six expected groves.
- Every campaign puzzle had at least one valid solution.
- Solver solution counts matched each level's stored `ways` metadata.
- All 100 campaign puzzle signatures were unique.
- The generated campaign exactly matched `src/levels.ts`; the builder reported zero fallback notes.
- All 13 named levels were checked; each declared special-mechanic assertion held across every solution.
- Sampled hint sequences solved their puzzles.
- The first 20 Starlit Sky levels were unique and remained stable when requested again in the same session.
- A separate 80-trial-per-level heuristic simulation was run to identify levels worth human playtesting.

These checks validate the puzzle data and pure engine. They do not prove that the complete app builds, that the controls feel good, or that the levels are fair to people.

## Changes made during this review

1. Aligned the root version metadata in `package-lock.json` with `package.json` (0.15.0). The dependency graph was not changed.
2. Replaced the hard-coded always-on tester flag with a build-time flag: development builds enable it automatically; production test builds can opt in with `VITE_TESTING=true` (for example, `VITE_TESTING=true npm run build`).
3. Gated the hidden tester controls as well as the feedback button, so an old local tester flag cannot expose jump/reset tools in a normal production build.
4. Added the Starlit Sky puzzle-history key to the Android Preferences restore list and mirrored that history when a Starlit level is opened.
5. Corrected the story guide's character name, grove level count, title thresholds, teaching-level counts, finale names, move-visibility wording and art attribution.
6. Marked the old change log and test output as historical. They describe an earlier 0.9.0 / 160-level build and are not current release evidence.

## Findings that still need work

### Release verification

A full dependency install could not be completed in this environment: `npm ci` timed out. The project-level `npm test` and `npm run build` commands therefore have not been verified here. The Android Gradle build and a signed APK/AAB have not been produced or tested on a physical device.

Before release, run on a clean Node 22 environment:

```sh
npm ci
npm test
npm run build
```

Then build and install the Android app from Android Studio or the Gradle wrapper, and test the installed release build.

### Gameplay and difficulty

The current heuristic player is useful for comparing levels, but it is not a human. In an 80-trial run, levels 26, 39, 75, 92 and 100 had zero solves for the no-Guide heuristic. Levels 26, 39, 75 and 92 deserve early human playtesting; level 100 is the campaign finale and may intentionally be much harder. These are playtest candidates, not proof that the levels are broken.

There is also a tuning mismatch to review: `guide.ts` offers Old Moss's Guide at `2 * bobbles + 4` total moves. `measure.ts` gives its simulated player the initial `bobbles` placements plus `2 * bobbles + 4` correction moves, for `3 * bobbles + 4` total moves. The simulator therefore gives itself more time before help than the live game does. Do not change this threshold without reviewing real-player data and regenerating/rechecking the campaign if the difficulty model changes.

### Accessibility

- The puzzle board is one SVG with `role="img"` and pointer interaction. It has no complete keyboard or screen-reader alternative for selecting a Bobble and choosing a hook.
- Dialogs declare `aria-modal="true"`, but the app does not currently implement focus entry, focus trapping, Escape behavior consistently, or focus restoration.
- Add accessible non-drag controls while preserving drag-and-drop as the primary interaction.

### Mobile and release readiness

- Profile touch latency, animation frame rate, audio behavior, background/resume and save restoration on low-, mid- and high-range Android devices.
- The Android manifest has `allowBackup="true"`. The in-app privacy wording was updated to disclose that Android may back up local progress when device backup is enabled.
- No iOS project is included in this archive.
- Store assets currently include app icons, but no complete screenshot/listing package was found.
- No privacy policy or support page was found in the project.
- `src/styles.css` has accumulated multiple appended styling batches. Consolidate duplicate/overridden rules after visual regression testing, not before.

## Recommended order

1. Complete a clean install, full test run and production build.
2. Resolve the Old Moss / simulator threshold decision and playtest the difficult-level shortlist.
3. Add keyboard and screen-reader puzzle controls and robust dialog focus management.
4. Profile the installed Android release on real devices and verify persistence through app restart, backgrounding and WebView data loss.
5. Finalize privacy/backup wording, support information, store screenshots and release signing.
6. Consider iOS, cloud backup and localization as separate product decisions.
