import { describe, expect, it } from 'vitest';
import { Enemy } from '@/game/entities/Enemy';

const VERTICAL_EXIT_PATH = [
  { x: 88, y: 88 },
  { x: 88, y: 188 }
];

describe('enemy exit collision', () => {
  it('marks a regular lobster as reaching the exit when any part of its body hits the final obstacle', () => {
    const enemy = new Enemy({
      maxHp: 40,
      speedPxPerSecond: 60,
      rewardGold: 20,
      path: VERTICAL_EXIT_PATH
    });

    enemy.setPathProgress(81);
    expect(enemy.reachedEnd).toBe(false);

    enemy.setPathProgress(82);
    expect(enemy.reachedEnd).toBe(true);
  });

  it('uses the larger boss radius for the same final obstacle contact rule', () => {
    const boss = new Enemy({
      maxHp: 400,
      speedPxPerSecond: 45,
      rewardGold: 120,
      path: VERTICAL_EXIT_PATH,
      isBoss: true
    });

    boss.setPathProgress(69);
    expect(boss.reachedEnd).toBe(false);

    boss.setPathProgress(70);
    expect(boss.reachedEnd).toBe(true);
  });
});
