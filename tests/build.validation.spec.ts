import { describe, expect, it } from 'vitest';
import { BuildSystem } from '@/game/systems/BuildSystem';
import { GameState } from '@/game/core/GameState';

describe('BuildSystem', () => {
  const buildSystem = new BuildSystem(5, 5, 64, new Set(['1,1']));

  it('路径格不可建造', () => {
    const result = buildSystem.canBuild(1, 1);
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('PATH_BLOCKED');
  });

  it('可建造格建造成功并占用', () => {
    const state = new GameState(10, 200);
    const created = buildSystem.buildTower('machineGun', 2, 2, state);
    expect(created.ok).toBe(true);
    expect(state.snapshot().gold).toBe(100);

    const duplicate = buildSystem.buildTower('machineGun', 2, 2, state);
    expect(duplicate.ok).toBe(false);
    expect(duplicate.reason).toBe('OCCUPIED');
  });

  it('升级时金币不足会被拒绝', () => {
    const state = new GameState(10, 110);
    const system = new BuildSystem(5, 5, 64, new Set());
    const created = system.buildTower('machineGun', 0, 0, state);
    expect(created.ok).toBe(true);
    const towers = created.tower ? [created.tower] : [];
    const result = system.upgradeSelectedTower(towers, state);
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('INSUFFICIENT_GOLD');
  });

  it('满级后不可继续升级', () => {
    const state = new GameState(10, 1000);
    const system = new BuildSystem(5, 5, 64, new Set());
    const created = system.buildTower('machineGun', 3, 3, state);
    expect(created.ok).toBe(true);
    const towers = created.tower ? [created.tower] : [];
    const firstUpgrade = system.upgradeSelectedTower(towers, state);
    expect(firstUpgrade.ok).toBe(true);
    const secondUpgrade = system.upgradeSelectedTower(towers, state);
    expect(secondUpgrade.ok).toBe(false);
    expect(secondUpgrade.reason).toBe('MAX_LEVEL');
  });
});

