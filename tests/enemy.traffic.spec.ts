import { describe, expect, it } from 'vitest';
import { resolveEnemyLaneSpacing } from '@/game/core/enemyTraffic';
import { Enemy } from '@/game/entities/Enemy';

const PATH = [
  { x: 0, y: 0 },
  { x: 120, y: 0 },
  { x: 240, y: 0 }
];

describe('enemy traffic spacing', () => {
  it('keeps later-spawned enemies behind the enemy ahead of them on the same lane', () => {
    const lead = new Enemy({
      maxHp: 40,
      speedPxPerSecond: 60,
      rewardGold: 20,
      path: PATH
    });
    const trail = new Enemy({
      maxHp: 40,
      speedPxPerSecond: 60,
      rewardGold: 20,
      path: PATH
    });

    lead.setPathProgress(118);
    trail.setPathProgress(112);

    resolveEnemyLaneSpacing([trail, lead]);

    const minimumGap = lead.getCollisionRadius() + trail.getCollisionRadius() + 6;
    expect(lead.pathProgress - trail.pathProgress).toBeGreaterThanOrEqual(minimumGap);
    expect(trail.x).toBeLessThan(lead.x);
  });

  it('reserves a larger queue gap when a boss enters behind regular enemies', () => {
    const escort = new Enemy({
      maxHp: 40,
      speedPxPerSecond: 60,
      rewardGold: 20,
      path: PATH
    });
    const boss = new Enemy({
      maxHp: 600,
      speedPxPerSecond: 45,
      rewardGold: 120,
      path: PATH,
      isBoss: true
    });

    escort.setPathProgress(156);
    boss.setPathProgress(154);

    resolveEnemyLaneSpacing([escort, boss]);

    const minimumGap = escort.getCollisionRadius() + boss.getCollisionRadius() + 6;
    expect(escort.pathProgress - boss.pathProgress).toBeGreaterThanOrEqual(minimumGap);
    expect(boss.x).toBeLessThan(escort.x);
  });
});
