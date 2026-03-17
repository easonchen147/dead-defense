import { describe, expect, it } from 'vitest';
import { WaveSystem } from '@/game/systems/WaveSystem';
import { SpawnSystem } from '@/game/systems/SpawnSystem';
import { GameState } from '@/game/core/GameState';
import { ProgressionSystem } from '@/game/systems/ProgressionSystem';
import { EffectManager, type EffectEvent } from '@/game/systems/EffectManager';
import { Enemy } from '@/game/entities/Enemy';
import { LEVELS } from '@/game/config/levels';

describe('WaveSystem & ProgressionSystem', () => {
  it('allows the first wave to start immediately and gates later waves until the field is clear', () => {
    const waves = [
      { count: 5, hp: 40, speedPxPerSecond: 60, rewardGold: 20, spawnIntervalSeconds: 1, isBossWave: false },
      { count: 5, hp: 50, speedPxPerSecond: 60, rewardGold: 20, spawnIntervalSeconds: 1, isBossWave: false }
    ];
    const waveSystem = new WaveSystem(waves);

    const first = waveSystem.startNextWave(false, 0);
    expect(first.ok).toBe(true);
    expect(first.waveNumber).toBe(1);

    const blocked = waveSystem.startNextWave(true, 2);
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toBe('WAVE_NOT_READY');

    const second = waveSystem.startNextWave(false, 0);
    expect(second.ok).toBe(true);
    expect(second.waveNumber).toBe(2);
  });

  it('lets the scene preview the upcoming wave without consuming it', () => {
    const waves = [
      { count: 5, hp: 40, speedPxPerSecond: 60, rewardGold: 20, spawnIntervalSeconds: 1, isBossWave: false },
      { count: 1, hp: 120, speedPxPerSecond: 45, rewardGold: 40, spawnIntervalSeconds: 1, isBossWave: true, bossHp: 800, bossSpeedPxPerSecond: 42 }
    ];
    const waveSystem = new WaveSystem(waves);

    expect(waveSystem.peekNextWave()).toMatchObject({ isBossWave: false });

    waveSystem.startNextWave(false, 0);

    expect(waveSystem.peekNextWave()).toMatchObject({ isBossWave: true, bossHp: 800 });
    expect(waveSystem.getStartedWaveCount()).toBe(1);
  });

  it('does not consume the next wave slot when a boss wave configuration is invalid', () => {
    const invalidBossWave = {
      count: 1,
      hp: 120,
      speedPxPerSecond: 55,
      rewardGold: 30,
      spawnIntervalSeconds: 1,
      isBossWave: true as const
    };
    const waves = [invalidBossWave];
    const waveSystem = new WaveSystem(waves);

    const invalidAttempt = waveSystem.startNextWave(false, 0);
    expect(invalidAttempt.ok).toBe(false);
    expect(invalidAttempt.reason).toBe('INVALID_WAVE_CONFIG');
    expect(waveSystem.getStartedWaveCount()).toBe(0);

    Object.assign(invalidBossWave, {
      bossHp: 900,
      bossSpeedPxPerSecond: 42
    });

    const recoveredAttempt = waveSystem.startNextWave(false, 0);
    expect(recoveredAttempt.ok).toBe(true);
    expect(recoveredAttempt.waveNumber).toBe(1);
    expect(waveSystem.getStartedWaveCount()).toBe(1);
  });

  it('emits coin-fly effects with enemy coordinates for gold fly-in feedback', () => {
    const progression = new ProgressionSystem();
    const state = new GameState(10, 200);
    const effects = new EffectManager();
    const enemy = new Enemy({
      maxHp: 10,
      speedPxPerSecond: 40,
      rewardGold: 25,
      path: [
        { x: 16, y: 24 },
        { x: 64, y: 24 }
      ]
    });
    enemy.isDead = true;
    enemy.x = 92;
    enemy.y = 148;

    progression.handleEnemyKilled(enemy, state, effects);
    const coinEvent = effects.drain().find((event: EffectEvent) => event.type === 'coin-fly');

    expect(coinEvent).toMatchObject({
      payload: {
        reward: 25,
        x: 92,
        y: 148
      }
    });
    expect(state.snapshot().gold).toBe(225);
    expect(state.snapshot().totalKills).toBe(1);
  });

  it('awards a larger wave-clear salvage bonus when a boss wave is next', () => {
    const progression = new ProgressionSystem();

    expect(progression.getWaveClearBonus(null)).toBe(0);
    expect(
      progression.getWaveClearBonus({ count: 5, hp: 40, speedPxPerSecond: 60, rewardGold: 20, spawnIntervalSeconds: 1, isBossWave: false })
    ).toBe(12);
    expect(
      progression.getWaveClearBonus({
        count: 1,
        hp: 120,
        speedPxPerSecond: 45,
        rewardGold: 40,
        spawnIntervalSeconds: 1,
        isBossWave: true,
        bossHp: 800,
        bossSpeedPxPerSecond: 42
      })
    ).toBe(20);
  });

  it('spawns enemies on interval and stops after the wave ends', () => {
    const spawn = new SpawnSystem();
    spawn.startWave({
      count: 2,
      hp: 40,
      speedPxPerSecond: 60,
      rewardGold: 20,
      spawnIntervalSeconds: 1,
      isBossWave: false
    });

    let spawned = 0;
    spawn.update(0.5, () => {
      spawned += 1;
    });
    expect(spawned).toBe(0);

    spawn.update(0.5, () => {
      spawned += 1;
    });
    spawn.update(1, () => {
      spawned += 1;
    });

    expect(spawned).toBe(2);
    expect(spawn.isSpawning()).toBe(false);
  });

  it('reports the next level without mutating game state until the scene confirms transition', () => {
    const state = new GameState(10, 200);
    state.addGold(320);
    const progression = new ProgressionSystem();

    const result = progression.resolveLevelProgress(state, true, false, 0, LEVELS);

    expect(result.advancedToNextLevel).toBe(true);
    expect(result.nextLevelIndex).toBe(1);
    expect(result.nextLevelInitialGold).toBe(200);
    expect(state.snapshot().gold).toBe(520);
    expect(state.snapshot().currentLevelIndex).toBe(0);
  });

  it('exposes a seven-level campaign after the expansion pass', () => {
    expect(LEVELS).toHaveLength(7);
    expect(LEVELS[6]?.id).toBe(7);
  });

  it('still advances from sector 6 into sector 7 before final victory', () => {
    const state = new GameState(10, 200);
    state.advanceToLevel(5, 200);
    const progression = new ProgressionSystem();

    const result = progression.resolveLevelProgress(state, true, false, 0, LEVELS);

    expect(result.advancedToNextLevel).toBe(true);
    expect(result.reachedVictory).toBe(false);
    expect(result.nextLevelIndex).toBe(6);
    expect(result.nextLevelInitialGold).toBe(LEVELS[6]?.initialGold);
  });

  it('starts with wave 1 selected', () => {
    const state = new GameState(10, 200);
    expect(state.snapshot().currentWave).toBe(1);
  });

  it('does not advance when life has already reached zero', () => {
    const state = new GameState(1, 200);
    state.applyDamageToLife(1);
    const progression = new ProgressionSystem();

    const result = progression.resolveLevelProgress(state, true, false, 0, LEVELS);
    expect(result.advancedToNextLevel).toBe(false);
    expect(result.reachedVictory).toBe(false);
  });

  it('rejects boss waves with missing boss configuration', () => {
    const spawn = new SpawnSystem();
    expect(() =>
      spawn.startWave({
        count: 5,
        hp: 100,
        speedPxPerSecond: 60,
        rewardGold: 20,
        spawnIntervalSeconds: 1,
        isBossWave: true
      })
    ).toThrow('INVALID_BOSS_CONFIG');
  });

  it('clamps invalid spawn intervals to avoid dead loops', () => {
    const spawn = new SpawnSystem();
    spawn.startWave({
      count: 1,
      hp: 40,
      speedPxPerSecond: 60,
      rewardGold: 20,
      spawnIntervalSeconds: 0,
      isBossWave: false
    });

    let spawned = 0;
    spawn.update(0.05, () => {
      spawned += 1;
    });

    expect(spawned).toBe(1);
  });

  it('boss waves stage companion enemies first and hold the boss body for the final entrance', () => {
    const spawn = new SpawnSystem();
    spawn.startWave({
      count: 2,
      hp: 100,
      speedPxPerSecond: 60,
      rewardGold: 20,
      spawnIntervalSeconds: 0.5,
      isBossWave: true,
      bossHp: 500,
      bossSpeedPxPerSecond: 45,
      bossRewardGold: 120,
      bossCompanionCount: 3,
      bossCompanionHp: 110
    });

    const spawnOrder: string[] = [];
    const onSpawn = (isBoss: boolean) => {
      spawnOrder.push(isBoss ? 'boss' : 'normal');
    };

    spawn.update(1, onSpawn);
    expect(spawnOrder).toEqual(['normal', 'normal']);
    expect(spawn.isSpawning()).toBe(true);

    spawn.update(0.5, onSpawn);
    expect(spawnOrder).toEqual(['normal', 'normal', 'normal']);
    expect(spawn.isSpawning()).toBe(true);

    spawn.update(0.5, onSpawn);
    expect(spawnOrder).toEqual(['normal', 'normal', 'normal', 'normal']);
    expect(spawn.isSpawning()).toBe(true);

    spawn.update(0.5, onSpawn);
    expect(spawnOrder).toEqual(['normal', 'normal', 'normal', 'normal', 'normal']);
    expect(spawn.isSpawning()).toBe(true);

    spawn.update(0.5, onSpawn);
    expect(spawnOrder).toEqual(['normal', 'normal', 'normal', 'normal', 'normal', 'boss']);
    expect(spawn.isSpawning()).toBe(false);
  });
});
