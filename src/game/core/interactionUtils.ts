import type { BuildFailureReason } from '@/game/systems/BuildSystem';
import { HUD_LAYOUT } from '@/game/config/visualTheme';

export interface HudReservedBounds {
  left: { x: number; y: number; width: number; height: number };
  right: { x: number; y: number; width: number; height: number };
  bottom: { x: number; y: number; width: number; height: number };
}

export type BuildPreviewVisualState = 'hidden' | 'valid' | 'invalid' | 'blocked';

function resolveBoundsArgs(screenHeightOrTouchMode: number | boolean = 720, touchMode = false): { screenHeight: number; touchMode: boolean } {
  if (typeof screenHeightOrTouchMode === 'boolean') {
    return {
      screenHeight: 720,
      touchMode: screenHeightOrTouchMode
    };
  }

  return {
    screenHeight: screenHeightOrTouchMode,
    touchMode
  };
}

export function getEffectiveDelta(deltaMs: number, isPaused: boolean, speedMultiplier: number): number {
  if (isPaused) {
    return 0;
  }

  const safeSpeed = Number.isFinite(speedMultiplier) && speedMultiplier > 0 ? speedMultiplier : 1;
  const clampedDelta = Math.min(Math.max(deltaMs, 0), 50);
  return Math.min(clampedDelta * safeSpeed, 100);
}

export function toggleSpeed(currentMultiplier: number): number {
  return currentMultiplier >= 2 ? 1 : 2;
}

export function normalizeShortcutKey(rawKey: string): string {
  return rawKey.trim().toLowerCase();
}

export function canTriggerWaveAction(canStartWave: boolean, isPaused: boolean): boolean {
  return canStartWave && !isPaused;
}

export function canTriggerUpgradeAction(isPaused: boolean): boolean {
  return !isPaused;
}

export function resolveBuildPreviewVisualState(
  hasExistingTower: boolean,
  buildFailureReason: BuildFailureReason | undefined,
  hasGold: boolean
): BuildPreviewVisualState {
  if (hasExistingTower || buildFailureReason === 'OCCUPIED') {
    return 'hidden';
  }

  if (buildFailureReason === 'INVALID_CELL') {
    return 'hidden';
  }

  if (buildFailureReason === 'PATH_BLOCKED') {
    return 'blocked';
  }

  if (!hasGold) {
    return 'invalid';
  }

  return buildFailureReason ? 'invalid' : 'valid';
}

export function getHudReservedBounds(screenWidth: number, screenHeightOrTouchMode: number | boolean = 720, touchMode = false): HudReservedBounds {
  const resolved = resolveBoundsArgs(screenHeightOrTouchMode, touchMode);
  const leftWidth = HUD_LAYOUT.lifeBar.width + (resolved.touchMode ? 108 : 88);
  const leftHeight = HUD_LAYOUT.towerFocus.y + HUD_LAYOUT.towerFocus.height - 12;
  const rightWidth = resolved.touchMode ? 228 : 210;
  const rightHeight = resolved.touchMode ? 98 : 86;
  const rightY = 14;
  const bottomWidth =
    HUD_LAYOUT.commandDock.cardWidth * 3 +
    HUD_LAYOUT.commandDock.gap * 2 +
    (resolved.touchMode ? 96 : 64);
  const bottomHeight = HUD_LAYOUT.commandDock.cardHeight + (resolved.touchMode ? 40 : 28);
  const bottomX = screenWidth / 2 - bottomWidth / 2;
  const bottomY = resolved.screenHeight - HUD_LAYOUT.commandDock.bottomInset - bottomHeight + 20;

  return {
    left: { x: 16, y: 12, width: leftWidth, height: leftHeight },
    right: { x: screenWidth - rightWidth - 16, y: rightY, width: rightWidth, height: rightHeight },
    bottom: { x: bottomX, y: bottomY, width: bottomWidth, height: bottomHeight }
  };
}

export function isInHudReservedArea(
  x: number,
  y: number,
  screenWidth: number,
  screenHeightOrTouchMode: number | boolean = 720,
  touchMode = false
): boolean {
  const bounds = getHudReservedBounds(screenWidth, screenHeightOrTouchMode, touchMode);
  const inLeftHud =
    x >= bounds.left.x &&
    y >= bounds.left.y &&
    x <= bounds.left.x + bounds.left.width &&
    y <= bounds.left.y + bounds.left.height;
  const inTopRightHud =
    x >= bounds.right.x &&
    y >= bounds.right.y &&
    x <= bounds.right.x + bounds.right.width &&
    y <= bounds.right.y + bounds.right.height;
  const inBottomDock =
    x >= bounds.bottom.x &&
    y >= bounds.bottom.y &&
    x <= bounds.bottom.x + bounds.bottom.width &&
    y <= bounds.bottom.y + bounds.bottom.height;

  return inLeftHud || inTopRightHud || inBottomDock;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
