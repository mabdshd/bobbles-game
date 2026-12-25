> **Historical note:** This log records changes from an earlier development snapshot. It is not the current specification. The current release is 0.15.0 with a 100-level campaign (12, 16, 16, 18, 18 and 20 levels across the six groves). The thinker is Pebble, and current leaf-title thresholds are 0, 8, 20, 40, 70, 110, 160, 210 and 260. Use `STORY.md` and the current source code for shipped behavior; older 160-level and 0.9.0 references below are obsolete.

# Changes since the first expert review (numbers match that review)

## Fixed
- #1 Opening: new level 1 (two equal Bobbles, guide rings), level 2 (2 and 4, no rings; the lesson line appears after solving), level 3 (three Bobbles, no help).
- #2 Sizes: number badges have a minimum on-screen size; touch areas at least about 48 px; the nearest Bobble wins when touch areas overlap; easier hook snapping.
- #3 Swap: dropping on a taken hook now shows a blue swap preview and the line "Let go to swap these two Bobbles."
- #4 Saving: a solve is saved immediately; only the results card waits for the celebration.
- #5 Unfinished level: saved and restored (latest level only, by design); Home shows "Continue level N".
- #6 Parcels: same size and same sound until solved. Weight uniqueness is kept on purpose (fair deduction).
- #7 Branch state: a green tick above every branch that hangs still.
- #8 Hint: two steps. The first tap points at a Bobble (free); "Show me" hangs it (costs the second leaf).
- #9 "Numbers" is now "Guide" (Balance guide), remembered between levels.
- #10 Restart is a fresh try (moves and hints reset; Undo can bring it back). Undo never refunds a move.
- #11 Partly: loadSave keeps valid records and drops broken ones. Capacitor Preferences comes with the Android build.
- #12 Partly: Back closes the menu and How to play first. The native Back button comes with the Android build.
- #15 Tilt: a smooth curve (tanh) instead of a hard limit, so a big imbalance looks bigger.
- #16 Every grove opens with two hand-made teaching levels (46, 47, 71, 72, 101, 102, 131, 132).
- #19 Partly: Endless never repeats a campaign puzzle. Endless repeating its own earlier puzzles is still open.
- #23 "Keeper of the Hanging Garden" = all 160 levels solved. Leaf titles stop at Sky Gardener.
- #24 Kinder results wording. The blossom tip shows only after a two-leaf solve, and not if the blossom is already earned.
- #26 The in-game Reduce motion switch now also stills the Home garden.
- #29 The level-path button says "Go to level N" when viewing another grove.
- #32 The second pair of twins wears a flower instead of a heart.
- #33 "Why it balances" was removed completely (owner's decision: too school-like for the audience).
- #34 Partly: a "How to play" page in the menu (basics plus every grove card reached so far).
- #41 validArrangement() checks a restored arrangement before use (with a test).
- #45 The Kenney credit was removed from STORY.md (no Kenney audio is used). The font is bundled with @fontsource (no Google Fonts request).
- #46/#47 Positioning agreed: the gentle balance puzzle (faces, a growing garden, chimes, no pressure). Always use the full name.
- #50 Package description fixed, version 0.9.0, "Starlit Sky" used everywhere.
- Also: a compact results card (buttons always visible), the hint ring clears on solve, and a tester-only "Jump to level" tool.

## Deliberately not done (with reasons)
- #13 Full screen-reader play: large effort for a visual puzzle. Later.
- #14 Playwright UI tests: heavy for a solo non-programmer setup. Logic tests are added instead.
- #31 Making Restart less prominent: Undo already reverses a Restart.
- #36 Separate volume sliders: two sound switches are enough for now.

## Planned next
- Android build: Capacitor Preferences, native haptics and Back, target API 36, cheap-phone performance (#20, #37, #38, #39).
- Playtest tools: a richer opt-in local tester log (#42) and the 5-person playtest.
- Endless: no self-repeats and building the next level in advance (#19, #20). The level-160 finale (#21).
- After the playtest: #17, #18, #22, #25, #28, #30, #35, #40, #48, #49.
- The low sunset sun drawn in front of a floating island (scenes.tsx).
