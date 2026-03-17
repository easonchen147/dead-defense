import { describe, expect, it } from 'vitest';
import {
  canTriggerUpgradeAction,
  canTriggerWaveAction,
  getEffectiveDelta,
  getHudReservedBounds,
  isInHudReservedArea,
  normalizeShortcutKey,
  prefersReducedMotion,
  resolveBuildPreviewVisualState,
  toggleSpeed
} from '@/game/core/interactionUtils';

describe('interaction controls', () => {
  it('returns 0 delta when paused', () => {
    expect(getEffectiveDelta(16, true, 1)).toBe(0);
  });

  it('toggles speed between x1 and x2', () => {
    expect(toggleSpeed(1)).toBe(2);
    expect(toggleSpeed(2)).toBe(1);
  });

  it('falls back to x1 for invalid speed values', () => {
    expect(getEffectiveDelta(20, false, 0)).toBe(20);
    expect(getEffectiveDelta(20, false, Number.NaN)).toBe(20);
  });

  it('clamps large frame gaps to avoid timeline spikes', () => {
    expect(getEffectiveDelta(300, false, 1)).toBe(50);
    expect(getEffectiveDelta(300, false, 2)).toBe(100);
  });

  it('normalizes shortcut keys with case and spaces', () => {
    expect(normalizeShortcutKey(' P ')).toBe('p');
    expect(normalizeShortcutKey('Space')).toBe('space');
  });

  it('respects pause gate for wave and upgrade actions', () => {
    expect(canTriggerWaveAction(true, false)).toBe(true);
    expect(canTriggerWaveAction(false, false)).toBe(false);
    expect(canTriggerWaveAction(true, true)).toBe(false);

    expect(canTriggerUpgradeAction(false)).toBe(true);
    expect(canTriggerUpgradeAction(true)).toBe(false);
  });

  it('matches HUD reserved hit-area behavior', () => {
    const width = 1120;
    expect(isInHudReservedArea(100, 40, width, false)).toBe(true);
    expect(isInHudReservedArea(width - 40, 40, width, false)).toBe(true);
    expect(isInHudReservedArea(width / 2, 700, width)).toBe(true);
    expect(isInHudReservedArea(500, 300, width)).toBe(false);
  });

  it('defaults reduced-motion to false in test runtime', () => {
    expect(prefersReducedMotion()).toBe(false);
  });

  it('keeps touch HUD bounds larger on both sides and reserves the command dock zone', () => {
    const desktop = getHudReservedBounds(1120, false);
    const touch = getHudReservedBounds(1120, true);

    expect(touch.left.width).toBeGreaterThan(desktop.left.width);
    expect(touch.right.width).toBeGreaterThan(desktop.right.width);
    expect(desktop.right.width).toBeGreaterThan(0);
    expect(desktop.bottom.width).toBeGreaterThan(260);
    expect(touch.bottom.height).toBeGreaterThan(desktop.bottom.height);
  });

  it('keeps blocked path tiles visible as invalid build-preview targets', () => {
    expect(resolveBuildPreviewVisualState(false, 'PATH_BLOCKED', true)).toBe('blocked');
    expect(resolveBuildPreviewVisualState(false, undefined, false)).toBe('invalid');
    expect(resolveBuildPreviewVisualState(false, undefined, true)).toBe('valid');
    expect(resolveBuildPreviewVisualState(true, 'OCCUPIED', true)).toBe('hidden');
    expect(resolveBuildPreviewVisualState(false, 'INVALID_CELL', true)).toBe('hidden');
  });
});
