import { describe, expect, it } from 'vitest';
import { applyDifficultyToWaves, type WaveEnemyConfig } from '@/game/config/levels';

describe('difficulty wave scaling', () => {
  const baseWaves: WaveEnemyConfig[] = [
    {
      count: 5,
      hp: 60,
      speedPxPerSecond: 60,
      rewardGold: 20,
      spawnIntervalSeconds: 1,
      isBossWave: false
    },
    {
      count: 6,
      hp: 90,
      speedPxPerSecond: 55,
      rewardGold: 28,
      spawnIntervalSeconds: 0.9,
      isBossWave: true,
      bossHp: 800,
      bossSpeedPxPerSecond: 42,
      bossRewardGold: 140,
      bossCompanionCount: 3,
      bossCompanionHp: 120
    }
  ];

  it('keeps easy difficulty identical while cloning the wave definitions', () => {
    const easy = applyDifficultyToWaves(baseWaves, 'easy');

    expect(easy).toEqual(baseWaves);
    expect(easy).not.toBe(baseWaves);
    expect(easy[0]).not.toBe(baseWaves[0]);
    expect(easy[1]).not.toBe(baseWaves[1]);
  });

  it('scales hard difficulty pressure without mutating the source wave list', () => {
    const originalSnapshot = structuredClone(baseWaves);

    const hard = applyDifficultyToWaves(baseWaves, 'hard');

    expect(baseWaves).toEqual(originalSnapshot);
    expect(hard[0].count).toBeGreaterThan(baseWaves[0].count);
    expect(hard[0].hp).toBeGreaterThan(baseWaves[0].hp);
    expect(hard[0].speedPxPerSecond).toBeGreaterThan(baseWaves[0].speedPxPerSecond);
    expect(hard[0].spawnIntervalSeconds).toBeLessThan(baseWaves[0].spawnIntervalSeconds);
    expect(hard[1].count).toBeGreaterThan(baseWaves[1].count);
    expect(hard[1].hp).toBeGreaterThan(baseWaves[1].hp);
    expect(hard[1].bossHp).toBeGreaterThan(baseWaves[1].bossHp ?? 0);
    expect(hard[1].spawnIntervalSeconds).toBeLessThan(baseWaves[1].spawnIntervalSeconds);
    expect(hard[1].bossCompanionCount).toBeGreaterThan(baseWaves[1].bossCompanionCount ?? 0);
    expect(hard[1].bossCompanionHp).toBeGreaterThan(baseWaves[1].bossCompanionHp ?? 0);
    expect(hard[1].bossSpeedPxPerSecond).toBeGreaterThan(baseWaves[1].bossSpeedPxPerSecond ?? 0);
  });

  it('ramps late hard waves beyond early waves and tightens their pacing', () => {
    const flatBaseWaves: WaveEnemyConfig[] = [
      {
        count: 5,
        hp: 70,
        speedPxPerSecond: 60,
        rewardGold: 20,
        spawnIntervalSeconds: 1,
        isBossWave: false
      },
      {
        count: 5,
        hp: 70,
        speedPxPerSecond: 60,
        rewardGold: 20,
        spawnIntervalSeconds: 1,
        isBossWave: false
      },
      {
        count: 5,
        hp: 70,
        speedPxPerSecond: 60,
        rewardGold: 20,
        spawnIntervalSeconds: 1,
        isBossWave: false
      }
    ];

    const hard = applyDifficultyToWaves(flatBaseWaves, 'hard');

    expect(hard[0].speedPxPerSecond).toBeGreaterThan(flatBaseWaves[0].speedPxPerSecond);
    expect(hard[0].spawnIntervalSeconds).toBeLessThan(flatBaseWaves[0].spawnIntervalSeconds);
    expect(hard[2].count).toBeGreaterThan(hard[0].count);
    expect(hard[2].hp).toBeGreaterThan(hard[0].hp);
    expect(hard[2].speedPxPerSecond).toBeGreaterThan(hard[0].speedPxPerSecond);
    expect(hard[2].spawnIntervalSeconds).toBeLessThan(hard[0].spawnIntervalSeconds);
  });

  it('makes hard boss waves arrive faster and hit harder on every axis', () => {
    const bossWave: WaveEnemyConfig[] = [
      {
        count: 6,
        hp: 90,
        speedPxPerSecond: 58,
        rewardGold: 28,
        spawnIntervalSeconds: 0.9,
        isBossWave: true,
        bossHp: 800,
        bossSpeedPxPerSecond: 42,
        bossRewardGold: 140,
        bossCompanionCount: 3,
        bossCompanionHp: 120
      }
    ];

    const [hardBoss] = applyDifficultyToWaves(bossWave, 'hard');

    expect(hardBoss.spawnIntervalSeconds).toBeLessThan(bossWave[0].spawnIntervalSeconds);
    expect(hardBoss.speedPxPerSecond).toBeGreaterThan(bossWave[0].speedPxPerSecond);
    expect(hardBoss.bossHp).toBeGreaterThan(bossWave[0].bossHp ?? 0);
    expect(hardBoss.bossSpeedPxPerSecond).toBeGreaterThan(bossWave[0].bossSpeedPxPerSecond ?? 0);
    expect(hardBoss.bossCompanionCount).toBeGreaterThan(bossWave[0].bossCompanionCount ?? 0);
    expect(hardBoss.bossCompanionHp).toBeGreaterThan(bossWave[0].bossCompanionHp ?? 0);
  });
});
