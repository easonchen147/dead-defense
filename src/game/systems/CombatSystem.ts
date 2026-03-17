import { Tower } from '@/game/entities/Tower';
import { Enemy } from '@/game/entities/Enemy';
import { EffectManager } from '@/game/systems/EffectManager';

export class CombatSystem {
  public update(
    deltaSeconds: number,
    towers: Tower[],
    enemies: Enemy[],
    effectManager: EffectManager,
    onEnemyKilled: (enemy: Enemy) => void
  ): void {
    const killedInThisTick = new Set<string>();

    for (const tower of towers) {
      tower.updateCooldown(deltaSeconds);
      if (!tower.canShoot()) {
        continue;
      }

      const activeEnemies = enemies.filter((enemy) => !enemy.isDead && !enemy.reachedEnd);
      const targetsInRange = activeEnemies.filter((enemy) => this.isInRange(tower, enemy));
      if (targetsInRange.length === 0) {
        continue;
      }

      if (tower.kind === 'machineGun') {
        const target = targetsInRange.sort((left, right) => right.pathProgress - left.pathProgress)[0];
        if (!target || target.isDead || target.reachedEnd) {
          continue;
        }

        const damage = tower.getDamage();
        target.takeDamage(damage);
        tower.markShotFired();

        effectManager.push({
          type: 'tower-shoot',
          payload: {
            towerId: tower.id,
            towerKind: tower.kind,
            targetId: target.id,
            targetIds: [target.id]
          }
        });

        effectManager.push({
          type: 'enemy-hit',
          payload: { enemyId: target.id, damage, towerKind: tower.kind }
        });

        if (target.isDead && !killedInThisTick.has(target.id)) {
          killedInThisTick.add(target.id);
          onEnemyKilled(target);
        }

        continue;
      }

      let hasAnyHit = false;
      const hitTargetIds: string[] = [];
      for (const enemy of targetsInRange) {
        if (enemy.isDead || enemy.reachedEnd) {
          continue;
        }

        hasAnyHit = true;
        hitTargetIds.push(enemy.id);
        const damage = tower.getDamage();
        enemy.takeDamage(damage);

        effectManager.push({
          type: 'enemy-hit',
          payload: { enemyId: enemy.id, damage, towerKind: tower.kind }
        });

        if (enemy.isDead && !killedInThisTick.has(enemy.id)) {
          killedInThisTick.add(enemy.id);
          onEnemyKilled(enemy);
        }
      }

      if (hasAnyHit) {
        tower.markShotFired();
        effectManager.push({
          type: 'tower-shoot',
          payload: {
            towerId: tower.id,
            towerKind: tower.kind,
            targetIds: hitTargetIds
          }
        });
      }
    }
  }

  private isInRange(tower: Tower, enemy: Enemy): boolean {
    const dx = enemy.x - tower.x;
    const dy = enemy.y - tower.y;
    const distance = Math.hypot(dx, dy);
    return distance <= tower.getRange();
  }
}
