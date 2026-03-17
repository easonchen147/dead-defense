import Phaser from 'phaser';
import { ANIM_TOKENS } from '@/game/config/animTokens';
import { ACCESSIBILITY_RULES, UI_THEME, VISUAL_LAYERS } from '@/game/config/visualTheme';
import { prefersReducedMotion } from '@/game/core/interactionUtils';

export class FloatingText {
  private readonly pool: Phaser.GameObjects.Text[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  public show(x: number, y: number, content: string, color = '#FFFFFF'): void {
    const reduceMotion = prefersReducedMotion();
    const item = this.obtain();
    item.setPosition(x, y);
    item.setText(content);
    item.setColor(color);
    item.setAlpha(1);
    item.setVisible(true);
    item.setDepth(VISUAL_LAYERS.floatingText);

    this.scene.tweens.add({
      targets: item,
      y: y - (reduceMotion ? 12 : 30),
      alpha: 0,
      duration: reduceMotion ? 240 : ANIM_TOKENS.Dmg_Float.durationMs,
      ease: ANIM_TOKENS.Dmg_Float.ease,
      onComplete: () => {
        item.setVisible(false);
        item.setAlpha(1);
      }
    });
  }

  private obtain(): Phaser.GameObjects.Text {
    const reusable = this.pool.find((item) => !item.visible);
    if (reusable) {
      return reusable;
    }

    const created = this.scene.add.text(0, 0, '', {
      fontFamily: UI_THEME.fontMono,
      fontSize: `${ACCESSIBILITY_RULES.minimumDamageFontSize}px`,
      stroke: UI_THEME.shadowStrong,
      strokeThickness: 3
    });
    created.setOrigin(0.5);
    created.setVisible(false);
    this.pool.push(created);
    return created;
  }
}
