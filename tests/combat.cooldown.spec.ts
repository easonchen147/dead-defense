import { describe, expect, it } from 'vitest';
import { Tower } from '@/game/entities/Tower';
import { Enemy } from '@/game/entities/Enemy';
import { CombatSystem } from '@/game/systems/CombatSystem';
import { EffectManager } from '@/game/systems/EffectManager';

const PATH = [
  { x: 0, y: 0 },
  { x: 200, y: 0 }
];

describe('CombatSystem', () => {
  it('机枪塔优先攻击最接近终点的敌人', () => {
    const tower = new Tower('machineGun', 0, 0, 0, 0);
    const nearEnemy = new Enemy({ maxHp: 100, speedPxPerSecond: 0, rewardGold: 20, path: PATH });
    nearEnemy.x = 80;
    nearEnemy.pathProgress = 80;
    const farEnemy = new Enemy({ maxHp: 100, speedPxPerSecond: 0, rewardGold: 20, path: PATH });
    farEnemy.x = 40;
    farEnemy.pathProgress = 40;

    const combat = new CombatSystem();
    const effect = new EffectManager();
    combat.update(0.5, [tower], [nearEnemy, farEnemy], effect, () => {});

    expect(nearEnemy.hp).toBe(85);
    expect(farEnemy.hp).toBe(100);
  });

  it('火焰塔每个 tick 对范围内全部敌人结算一次', () => {
    const tower = new Tower('flame', 0, 0, 0, 0);
    const enemyA = new Enemy({ maxHp: 100, speedPxPerSecond: 0, rewardGold: 20, path: PATH });
    enemyA.x = 50;
    const enemyB = new Enemy({ maxHp: 100, speedPxPerSecond: 0, rewardGold: 20, path: PATH });
    enemyB.x = 70;

    const combat = new CombatSystem();
    const effect = new EffectManager();
    combat.update(1, [tower], [enemyA, enemyB], effect, () => {});

    expect(enemyA.hp).toBe(86);
    expect(enemyB.hp).toBe(86);
  });

  it('冷却按 delta 累计，分帧与整帧结果一致', () => {
    const towerA = new Tower('machineGun', 0, 0, 0, 0);
    const towerB = new Tower('machineGun', 0, 0, 0, 0);

    const enemyA = new Enemy({ maxHp: 100, speedPxPerSecond: 0, rewardGold: 20, path: PATH });
    enemyA.x = 60;
    const enemyB = new Enemy({ maxHp: 100, speedPxPerSecond: 0, rewardGold: 20, path: PATH });
    enemyB.x = 60;

    const combat = new CombatSystem();
    const effectA = new EffectManager();
    const effectB = new EffectManager();

    combat.update(0.5, [towerA], [enemyA], effectA, () => {});

    combat.update(0.25, [towerB], [enemyB], effectB, () => {});
    combat.update(0.25, [towerB], [enemyB], effectB, () => {});

    expect(enemyA.hp).toBe(enemyB.hp);
  });

  it('同 tick 多塔不会继续攻击已死亡目标', () => {
    const towerA = new Tower('machineGun', 0, 0, 0, 0);
    const towerB = new Tower('machineGun', 1, 0, 0, 0);
    const fragileEnemy = new Enemy({ maxHp: 10, speedPxPerSecond: 0, rewardGold: 20, path: PATH });
    fragileEnemy.x = 30;
    fragileEnemy.pathProgress = 30;

    const combat = new CombatSystem();
    const effect = new EffectManager();
    let kills = 0;

    combat.update(0.5, [towerA, towerB], [fragileEnemy], effect, () => {
      kills += 1;
    });

    expect(kills).toBe(1);
    expect(towerB.cooldownRemaining).toBe(0);
  });

  it('命中特效携带伤害值与塔类型', () => {
    const tower = new Tower('machineGun', 0, 0, 0, 0);
    const enemy = new Enemy({ maxHp: 100, speedPxPerSecond: 0, rewardGold: 20, path: PATH });
    enemy.x = 60;
    enemy.pathProgress = 60;

    const combat = new CombatSystem();
    const effect = new EffectManager();
    combat.update(0.5, [tower], [enemy], effect, () => {});

    const hitEvent = effect.drain().find((event) => event.type === 'enemy-hit');
    expect(hitEvent).toBeDefined();
    expect(hitEvent?.payload?.damage).toBe(15);
    expect(hitEvent?.payload?.towerKind).toBe('machineGun');
  });

  it('火焰塔命中特效可区分塔类型', () => {
    const tower = new Tower('flame', 0, 0, 0, 0);
    const enemy = new Enemy({ maxHp: 100, speedPxPerSecond: 0, rewardGold: 20, path: PATH });
    enemy.x = 70;
    enemy.pathProgress = 70;

    const combat = new CombatSystem();
    const effect = new EffectManager();
    combat.update(1, [tower], [enemy], effect, () => {});

    const hitEvent = effect.drain().find((event) => event.type === 'enemy-hit');
    expect(hitEvent).toBeDefined();
    expect(hitEvent?.payload?.damage).toBe(14);
    expect(hitEvent?.payload?.towerKind).toBe('flame');
  });
});
