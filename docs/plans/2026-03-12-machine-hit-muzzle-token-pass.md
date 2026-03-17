# Machine Hit And Muzzle Token Pass Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Move tower muzzle flash and machine-hit feedback sizing/alpha/timing out of `GameScene` hardcoded values into shared visual tokens.

**Architecture:** Extend `src/game/config/visualTheme.ts` with a focused combat feedback token block, then update `src/game/scenes/GameScene.ts` to consume those tokens for tower fire flash and machine-hit effects. Guard the change with test-first updates in the visual readability and combat source-usage specs.

**Tech Stack:** TypeScript, Phaser 3, Vitest, Vite.

---

### Task 1: Add failing coverage for shared combat feedback tokens

**Files:**
- Modify: `tests/visual.readability.spec.ts`
- Modify: `tests/visual.combat.spec.ts`

**Step 1: Write the failing test**
- Add readability assertions for a new shared combat feedback token export.
- Add source-usage assertions proving `GameScene` consumes those tokens for muzzle flash and machine-hit visuals.

**Step 2: Run test to verify it fails**
- Run: `npm test -- --run tests/visual.readability.spec.ts tests/visual.combat.spec.ts`
- Expected: FAIL because the new token export and source references do not exist yet.

### Task 2: Implement the minimal shared token pass

**Files:**
- Modify: `src/game/config/visualTheme.ts`
- Modify: `src/game/scenes/GameScene.ts`

**Step 3: Write minimal implementation**
- Add a compact shared token object for muzzle flash and machine-hit rings/flashes/sparks.
- Replace local hardcoded radii, alpha, travel, and duration values with token reads.

**Step 4: Run test to verify it passes**
- Run: `npm test -- --run tests/visual.readability.spec.ts tests/visual.combat.spec.ts`
- Expected: PASS.

### Task 3: Verify no regressions in the touched area

**Files:**
- Test: `tests/visual.readability.spec.ts`
- Test: `tests/visual.combat.spec.ts`

**Step 5: Run broader verification**
- Run: `npm test -- --run`
- Run: `npm run build`
- Expected: PASS, aside from any existing non-blocking build warnings.
