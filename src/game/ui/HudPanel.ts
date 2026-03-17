import Phaser from 'phaser';
import type { GameStateSnapshot } from '@/game/core/GameState';
import { ANIM_TOKENS } from '@/game/config/animTokens';
import {
  BATTLE_MOOD_THEME,
  COLOR_THEME,
  HUD_FEEDBACK,
  HUD_LAYOUT,
  HUD_TEXT_EFFECTS,
  HUD_TYPOGRAPHY,
  UI_THEME,
  VISUAL_LAYERS,
  getGoldHudAnchor,
  getHealthColorByRatio,
  getKillsHudAnchor,
  type BattleMood
} from '@/game/config/visualTheme';

interface TowerFocusState {
  title: string;
  stats: string;
  accent: string;
}

interface ScorePulseOptions {
  scale: number;
  durationMs: number;
  risePx?: number;
  ease?: string;
  resetY?: number;
  onComplete?: () => void;
}

interface BattleTextTransitionOptions {
  target: Phaser.GameObjects.Text;
  nextColor: string;
  fontSize: number;
  scale: number;
  finalAlpha: number;
  peakAlpha: number;
  delayMs: number;
  onComplete?: () => void;
}

interface HudTextStyleOptions {
  fontFamily: string;
  fontSize: number;
  color: string;
  strokeThickness: number;
  blur: number;
  shadowColor: string;
}

export class HudPanel {
  private readonly container: Phaser.GameObjects.Container;
  private readonly lifeLabel: Phaser.GameObjects.Text;
  private readonly lifeValueText: Phaser.GameObjects.Text;
  private readonly lifeBarGlow: Phaser.GameObjects.Rectangle;
  private readonly lifeBarTrack: Phaser.GameObjects.Rectangle;
  private readonly lifeBarFrame: Phaser.GameObjects.Rectangle;
  private readonly lifeBarFill: Phaser.GameObjects.Rectangle;
  private readonly missionText: Phaser.GameObjects.Text;
  private readonly waveText: Phaser.GameObjects.Text;
  private readonly statusText: Phaser.GameObjects.Text;
  private readonly goldText: Phaser.GameObjects.Text;
  private readonly killsText: Phaser.GameObjects.Text;
  private readonly towerFocusFrame: Phaser.GameObjects.Rectangle;
  private readonly towerFocusAccent: Phaser.GameObjects.Rectangle;
  private readonly towerFocusTitle: Phaser.GameObjects.Text;
  private readonly towerFocusStats: Phaser.GameObjects.Text;
  private lifeTween: Phaser.Tweens.Tween | null = null;
  private damageTween: Phaser.Tweens.Tween | null = null;
  private goldTween: Phaser.Tweens.Tween | null = null;
  private goldEchoText: Phaser.GameObjects.Text | null = null;
  private missionTween: Phaser.Tweens.Tween | null = null;
  private waveTween: Phaser.Tweens.Tween | null = null;
  private statusTween: Phaser.Tweens.Tween | null = null;
  private towerTween: Phaser.Tweens.Tween | null = null;
  private lastGoldPulseAt = Number.NEGATIVE_INFINITY;
  private maxLife = 0;
  private lastLife = Number.NaN;
  private lastGold = Number.NaN;
  private lastLevel = Number.NaN;
  private lastWave = Number.NaN;
  private lastKills = Number.NaN;
  private lastStatusHint = '';
  private waveReady = false;
  private battleMood: BattleMood = 'deploy';
  private statusHint = '';

  constructor(private readonly scene: Phaser.Scene) {
    const width = scene.scale.width;
    const killsAnchor = getKillsHudAnchor(width);
    const goldAnchor = getGoldHudAnchor(width);
    const lifeGlowInset = HUD_LAYOUT.lifeBar.glowInset;
    const lifeFillInset = HUD_LAYOUT.lifeBar.fillInset;
    const centerX = width / 2;
    const focusCenterX = HUD_LAYOUT.towerFocus.x + HUD_LAYOUT.towerFocus.width / 2;
    const focusCenterY = HUD_LAYOUT.towerFocus.y + HUD_LAYOUT.towerFocus.height / 2;
    const focusContentX =
      HUD_LAYOUT.towerFocus.x + HUD_LAYOUT.towerFocus.paddingX + HUD_LAYOUT.towerFocus.accentWidth + HUD_LAYOUT.towerFocus.contentInsetX;
    const focusTitleY = HUD_LAYOUT.towerFocus.y + HUD_LAYOUT.towerFocus.paddingY + HUD_LAYOUT.towerFocus.titleOffsetY;
    const focusStatsY = focusTitleY + HUD_LAYOUT.towerFocus.contentGap + HUD_TYPOGRAPHY.towerTitle;

    this.lifeLabel = scene.add.text(HUD_LAYOUT.lifeLabel.x, HUD_LAYOUT.lifeLabel.y, 'LIFE', this.labelStyle(COLOR_THEME.text.muted));
    this.lifeLabel.setOrigin(0, 0);

    this.lifeBarGlow = scene.add.rectangle(
      HUD_LAYOUT.lifeBar.x - HUD_LAYOUT.lifeBar.glowInset,
      HUD_LAYOUT.lifeBar.y - lifeGlowInset,
      HUD_LAYOUT.lifeBar.width + lifeGlowInset * 2,
      HUD_LAYOUT.lifeBar.height + lifeGlowInset * 2,
      Number.parseInt(HUD_FEEDBACK.lifeDamageFlash.tint.slice(1), 16),
      0
    );
    this.lifeBarGlow.setOrigin(0, 0);

    this.lifeBarTrack = scene.add.rectangle(
      HUD_LAYOUT.lifeBar.x,
      HUD_LAYOUT.lifeBar.y,
      HUD_LAYOUT.lifeBar.width,
      HUD_LAYOUT.lifeBar.height,
      Number.parseInt(COLOR_THEME.background.lifeTrack.slice(1), 16),
      HUD_FEEDBACK.lifeBar.trackAlpha
    );
    this.lifeBarTrack.setOrigin(0, 0);

    this.lifeBarFrame = scene.add.rectangle(
      HUD_LAYOUT.lifeBar.x,
      HUD_LAYOUT.lifeBar.y,
      HUD_LAYOUT.lifeBar.width,
      HUD_LAYOUT.lifeBar.height,
      0x000000,
      0
    );
    this.lifeBarFrame.setOrigin(0, 0);
    this.lifeBarFrame.setStrokeStyle(
      HUD_FEEDBACK.lifeBar.frameThickness,
      Number.parseInt(UI_THEME.toastStroke.slice(1), 16),
      HUD_FEEDBACK.lifeBar.frameAlpha
    );

    this.lifeBarFill = scene.add.rectangle(
      HUD_LAYOUT.lifeBar.x + HUD_LAYOUT.lifeBar.fillInset,
      HUD_LAYOUT.lifeBar.y + lifeFillInset,
      HUD_LAYOUT.lifeBar.width - HUD_LAYOUT.lifeBar.fillInset * 2,
      HUD_LAYOUT.lifeBar.height - lifeFillInset * 2,
      Number.parseInt(COLOR_THEME.background.lifeGlow.slice(1), 16),
      HUD_FEEDBACK.lifeBar.fillAlpha
    );
    this.lifeBarFill.setOrigin(0, 0);

    this.lifeValueText = scene.add.text(
      HUD_LAYOUT.lifeBar.x + HUD_LAYOUT.lifeBar.width + HUD_LAYOUT.lifeBar.valueGap,
      HUD_LAYOUT.lifeBar.y + HUD_LAYOUT.lifeBar.valueOffsetY,
      '10/10',
      this.valueStyle(COLOR_THEME.text.strong)
    );
    this.lifeValueText.setOrigin(0, 0);

    this.missionText = scene.add.text(
      centerX,
      HUD_LAYOUT.centerStack.missionY,
      'SECTOR 01',
      this.textStyle(COLOR_THEME.text.muted, HUD_TYPOGRAPHY.mission)
    );
    this.missionText.setOrigin(0.5, 0);
    this.missionText.setAlpha(HUD_FEEDBACK.statusColorTransition.missionAlpha);

    this.waveText = scene.add.text(
      centerX,
      HUD_LAYOUT.centerStack.waveY,
      'WAVE 01',
      this.textStyle(COLOR_THEME.secondary.skyBlue, HUD_TYPOGRAPHY.wave)
    );
    this.waveText.setOrigin(0.5, 0);
    this.waveText.setAlpha(HUD_FEEDBACK.statusColorTransition.waveAlpha);

    this.statusText = scene.add.text(
      centerX,
      HUD_LAYOUT.centerStack.statusY,
      'DEFENSE GRID ONLINE',
      this.textStyle(COLOR_THEME.text.lowContrast, HUD_TYPOGRAPHY.status)
    );
    this.statusText.setOrigin(0.5, 0);
    this.statusText.setAlpha(BATTLE_MOOD_THEME.deploy.statusAlpha);

    this.killsText = this.createScoreReadout(killsAnchor.x, killsAnchor.y, 'KILLS x0', COLOR_THEME.semantic.safe);
    this.goldText = this.createScoreReadout(goldAnchor.x, goldAnchor.y, 'GOLD 200', COLOR_THEME.secondary.coinYellow);

    this.towerFocusFrame = scene.add.rectangle(
      focusCenterX,
      focusCenterY,
      HUD_LAYOUT.towerFocus.width,
      HUD_LAYOUT.towerFocus.height,
      Number.parseInt(UI_THEME.tacticalPanelFill.slice(1), 16),
      HUD_FEEDBACK.towerFocus.frameAlpha
    );
    this.towerFocusFrame.setOrigin(0.5);
    this.towerFocusFrame.setStrokeStyle(
      HUD_FEEDBACK.towerFocus.strokeWidth,
      Number.parseInt(UI_THEME.tacticalPanelStroke.slice(1), 16),
      HUD_FEEDBACK.towerFocus.frameAlpha
    );
    this.towerFocusFrame.setVisible(false);
    this.towerFocusFrame.setAlpha(0);

    this.towerFocusAccent = scene.add.rectangle(
      HUD_LAYOUT.towerFocus.x + HUD_LAYOUT.towerFocus.accentInset,
      focusCenterY,
      HUD_LAYOUT.towerFocus.accentWidth,
      HUD_LAYOUT.towerFocus.height - HUD_LAYOUT.towerFocus.paddingY * 2,
      Number.parseInt(COLOR_THEME.primary.ctaOrange.slice(1), 16),
      HUD_FEEDBACK.towerFocus.accentAlpha
    );
    this.towerFocusAccent.setOrigin(0, 0.5);
    this.towerFocusAccent.setVisible(false);
    this.towerFocusAccent.setAlpha(0);

    this.towerFocusTitle = scene.add.text(
      focusContentX,
      focusTitleY,
      '',
      this.textStyle(COLOR_THEME.text.strong, HUD_TYPOGRAPHY.towerTitle)
    );
    this.towerFocusTitle.setOrigin(0, 0);
    this.towerFocusTitle.setVisible(false);
    this.towerFocusTitle.setAlpha(0);

    this.towerFocusStats = scene.add.text(focusContentX, focusStatsY, '', this.towerStatsStyle());
    this.towerFocusStats.setOrigin(0, 0);
    this.towerFocusStats.setLineSpacing(HUD_TEXT_EFFECTS.towerStats.lineSpacing);
    this.towerFocusStats.setVisible(false);
    this.towerFocusStats.setAlpha(0);

    this.container = scene.add.container(0, 0, [
      this.lifeLabel,
      this.lifeBarGlow,
      this.lifeBarTrack,
      this.lifeBarFill,
      this.lifeBarFrame,
      this.lifeValueText,
      this.missionText,
      this.waveText,
      this.statusText,
      this.killsText,
      this.goldText,
      this.towerFocusFrame,
      this.towerFocusAccent,
      this.towerFocusTitle,
      this.towerFocusStats
    ]);
    this.container.setDepth(VISUAL_LAYERS.ui + 1);
  }

  public resize(width: number): void {
    const centerX = width / 2;
    const killsAnchor = getKillsHudAnchor(width);
    const goldAnchor = getGoldHudAnchor(width);

    this.missionText.setX(centerX);
    this.waveText.setX(centerX);
    this.statusText.setX(centerX);
    this.killsText.setPosition(killsAnchor.x, killsAnchor.y);
    this.goldText.setPosition(goldAnchor.x, goldAnchor.y);

    if (this.goldEchoText) {
      this.goldEchoText.setX(goldAnchor.x);
    }
  }

  public update(snapshot: GameStateSnapshot): void {
    if (snapshot.life > this.maxLife) {
      this.maxLife = snapshot.life;
    }

    if (snapshot.life !== this.lastLife) {
      const previousLife = this.lastLife;
      this.lastLife = snapshot.life;
      const maxLife = Math.max(this.maxLife, snapshot.life, 1);
      const lifeRatio = Phaser.Math.Clamp(snapshot.life / maxLife, 0, 1);
      this.lifeValueText.setText(`${snapshot.life}/${maxLife}`);
      this.animateLifeBar(lifeRatio);

      if (!Number.isNaN(previousLife) && snapshot.life < previousLife) {
        this.flashLifeDamage();
      }
    }

    if (snapshot.gold !== this.lastGold) {
      this.lastGold = snapshot.gold;
      this.goldText.setText(`GOLD ${snapshot.gold}`);
    }

    if (snapshot.currentLevelIndex !== this.lastLevel) {
      this.lastLevel = snapshot.currentLevelIndex;
      this.missionText.setText(`SECTOR ${(snapshot.currentLevelIndex + 1).toString().padStart(2, '0')}`);
    }

    if (snapshot.currentWave !== this.lastWave) {
      this.lastWave = snapshot.currentWave;
      this.waveText.setText(`WAVE ${snapshot.currentWave.toString().padStart(2, '0')}`);
    }

    if (snapshot.totalKills !== this.lastKills) {
      this.lastKills = snapshot.totalKills;
      this.killsText.setText(`KILLS x${snapshot.totalKills}`);
      this.pulseScoreReadout(this.killsText, {
        scale: HUD_FEEDBACK.scorePulse.scale,
        durationMs: HUD_FEEDBACK.scorePulse.durationMs,
        resetY: getKillsHudAnchor(this.scene.scale.width).y
      });
    }

    this.renderBattleReadout(false);
  }

  public setBattleMood(mood: BattleMood): void {
    if (this.battleMood === mood) {
      return;
    }

    this.battleMood = mood;
    this.renderBattleReadout(true);
  }

  public setStatusHint(text: string): void {
    this.statusHint = text.trim();
    this.renderBattleReadout(true);
  }

  public setWaveReady(canStart: boolean): void {
    this.waveReady = canStart;
    this.renderBattleReadout(false);
  }

  public setTowerFocus(focus: TowerFocusState | null): void {
    if (!focus) {
      this.hideTowerFocus();
      return;
    }

    const accentValue = Number.parseInt(focus.accent.slice(1), 16);
    this.towerFocusAccent.setFillStyle(accentValue, HUD_FEEDBACK.towerFocus.accentAlpha);
    this.towerFocusFrame.setStrokeStyle(
      HUD_FEEDBACK.towerFocus.strokeWidth,
      accentValue,
      HUD_FEEDBACK.towerFocus.frameAlpha
    );
    this.towerFocusTitle.setText(focus.title);
    this.towerFocusStats.setText(focus.stats);
    this.towerFocusTitle.setStyle(this.textStyle(focus.accent, HUD_TYPOGRAPHY.towerTitle));

    this.showTowerFocus();
  }

  public pulseGoldFeedback(): void {
    if (this.scene.time.now - this.lastGoldPulseAt < 90) {
      return;
    }

    this.lastGoldPulseAt = this.scene.time.now;
    this.goldTween?.stop();
    const goldBaseY = getGoldHudAnchor(this.scene.scale.width).y;
    this.goldText.setScale(1);
    this.goldText.setY(goldBaseY);

    if (this.goldEchoText) {
      this.scene.tweens.killTweensOf(this.goldEchoText);
      this.goldEchoText.destroy();
      this.goldEchoText = null;
    }

    const echo = this.scene.add.text(
      this.goldText.x,
      this.goldText.y,
      this.goldText.text,
      this.textStyle(COLOR_THEME.secondary.coinYellow, HUD_TYPOGRAPHY.score)
    );
    echo.setOrigin(1, 0);
    echo.setAlpha(HUD_FEEDBACK.scoreDrift.echoAlpha);
    echo.setDepth(VISUAL_LAYERS.ui + 1);
    this.goldEchoText = echo;

    this.goldTween = this.pulseScoreReadout(this.goldText, {
      scale: HUD_FEEDBACK.goldPulse.scale,
      durationMs: HUD_FEEDBACK.goldPulse.durationMs,
      risePx: HUD_FEEDBACK.goldPulse.risePx + HUD_FEEDBACK.scoreDrift.risePx,
      ease: 'Back.easeOut',
      resetY: goldBaseY,
      onComplete: () => {
        this.goldTween = null;
      }
    });

    this.scene.tweens.add({
      targets: echo,
      scaleX: HUD_FEEDBACK.scoreDrift.echoScale,
      scaleY: HUD_FEEDBACK.scoreDrift.echoScale,
      y: goldBaseY - HUD_FEEDBACK.scoreDrift.echoRisePx,
      alpha: 0,
      duration: HUD_FEEDBACK.scoreDrift.durationMs,
      ease: 'Quad.easeOut',
      onComplete: () => {
        echo.destroy();
        if (this.goldEchoText === echo) {
          this.goldEchoText = null;
        }
      }
    });
  }

  private createScoreReadout(x: number, y: number, text: string, color: string): Phaser.GameObjects.Text {
    const readout = this.scene.add.text(x, y, text, this.textStyle(color, HUD_TYPOGRAPHY.score));
    readout.setOrigin(1, 0);
    readout.setAlpha(HUD_FEEDBACK.scoreDrift.baseAlpha);
    return readout;
  }

  private pulseScoreReadout(target: Phaser.GameObjects.Text, options: ScorePulseOptions): Phaser.Tweens.Tween {
    const {
      scale,
      durationMs,
      risePx = HUD_FEEDBACK.scoreDrift.risePx,
      ease = 'Quad.easeOut',
      resetY = target.y,
      onComplete
    } = options;
    this.scene.tweens.killTweensOf(target);
    target.setScale(1);
    target.setY(resetY);
    target.setAlpha(HUD_FEEDBACK.scoreDrift.baseAlpha);

    return this.scene.tweens.add({
      targets: target,
      scaleX: scale,
      scaleY: scale,
      y: resetY - risePx,
      alpha: HUD_FEEDBACK.scoreDrift.boostAlpha,
      duration: durationMs,
      ease,
      yoyo: true,
      onComplete: () => {
        target.setScale(1);
        target.setY(resetY);
        target.setAlpha(HUD_FEEDBACK.scoreDrift.baseAlpha);
        onComplete?.();
      }
    });
  }

  private renderBattleReadout(animate: boolean): void {
    const moodTheme = BATTLE_MOOD_THEME[this.battleMood];
    const hintText = this.statusHint.trim();
    const nextStatusText = hintText || moodTheme.statusLabel;
    const nextStatusAlpha = hintText ? 1 : moodTheme.statusAlpha;
    const nextStatusColor = hintText ? moodTheme.waveColor : moodTheme.statusColor;
    const waveColor = this.waveReady ? COLOR_THEME.secondary.coinYellow : moodTheme.waveColor;
    const missionAlpha = HUD_FEEDBACK.statusColorTransition.missionAlpha;
    const waveAlpha = HUD_FEEDBACK.statusColorTransition.waveAlpha;
    const renderSignature = [this.battleMood, this.waveReady ? 1 : 0, nextStatusText].join('|');

    this.statusText.setText(nextStatusText);

    if (!animate && renderSignature === this.lastStatusHint && (this.missionTween || this.waveTween || this.statusTween)) {
      return;
    }

    if (!animate || renderSignature === this.lastStatusHint) {
      this.missionText.setStyle(this.textStyle(moodTheme.missionColor, HUD_TYPOGRAPHY.mission));
      this.missionText.setAlpha(missionAlpha);
      this.missionText.setScale(1);
      this.waveText.setStyle(this.textStyle(waveColor, HUD_TYPOGRAPHY.wave));
      this.waveText.setAlpha(waveAlpha);
      this.waveText.setScale(1);
      this.statusText.setStyle(this.textStyle(nextStatusColor, HUD_TYPOGRAPHY.status));
      this.statusText.setAlpha(nextStatusAlpha);
      this.statusText.setScale(1);
      this.lastStatusHint = renderSignature;
      return;
    }

    this.lastStatusHint = renderSignature;
    this.pulseBattleReadout(Boolean(hintText), moodTheme.missionColor, waveColor, nextStatusColor, nextStatusAlpha);
  }

  private pulseBattleReadout(
    hasHint: boolean,
    missionColor: string,
    waveColor: string,
    statusColor: string,
    statusAlpha: number
  ): void {
    const missionScale = hasHint ? HUD_FEEDBACK.statusPulse.missionScale : Math.max(1.01, HUD_FEEDBACK.statusPulse.missionScale - 0.01);
    const waveScale = hasHint ? HUD_FEEDBACK.statusPulse.waveScale : Math.max(1.02, HUD_FEEDBACK.statusPulse.waveScale - 0.01);
    const statusScale = hasHint ? HUD_FEEDBACK.statusPulse.statusScale : Math.max(1.03, HUD_FEEDBACK.statusPulse.statusScale - 0.01);
    const staggerMs = HUD_FEEDBACK.statusColorTransition.staggerMs;

    this.missionTween?.stop();
    this.waveTween?.stop();
    this.statusTween?.stop();

    this.missionTween = this.transitionBattleText({
      target: this.missionText,
      nextColor: missionColor,
      fontSize: HUD_TYPOGRAPHY.mission,
      scale: missionScale,
      finalAlpha: HUD_FEEDBACK.statusColorTransition.missionAlpha,
      peakAlpha: 1,
      delayMs: 0,
      onComplete: () => {
        this.missionTween = null;
      }
    });

    this.waveTween = this.transitionBattleText({
      target: this.waveText,
      nextColor: waveColor,
      fontSize: HUD_TYPOGRAPHY.wave,
      scale: waveScale,
      finalAlpha: HUD_FEEDBACK.statusColorTransition.waveAlpha,
      peakAlpha: 1,
      delayMs: staggerMs,
      onComplete: () => {
        this.waveTween = null;
      }
    });

    this.statusTween = this.transitionBattleText({
      target: this.statusText,
      nextColor: statusColor,
      fontSize: HUD_TYPOGRAPHY.status,
      scale: statusScale,
      finalAlpha: statusAlpha,
      peakAlpha: HUD_FEEDBACK.statusColorTransition.statusAlpha,
      delayMs: staggerMs * 2,
      onComplete: () => {
        this.statusTween = null;
      }
    });
  }

  private transitionBattleText(options: BattleTextTransitionOptions): Phaser.Tweens.Tween {
    const { target, nextColor, fontSize, scale, finalAlpha, peakAlpha, delayMs, onComplete } = options;
    const currentColor = this.readTextColor(target, nextColor);
    const maxAlpha = Math.max(finalAlpha, peakAlpha);
    target.setStyle(this.textStyle(currentColor, fontSize));
    target.setScale(1);
    target.setAlpha(finalAlpha);

    return this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: HUD_FEEDBACK.statusColorTransition.durationMs,
      delay: delayMs,
      ease: 'Quad.easeOut',
      onUpdate: (tween) => {
        const progress = Phaser.Math.Clamp(tween.getValue() ?? 0, 0, 1);
        const pulseProgress = progress <= 0.5 ? progress * 2 : (1 - progress) * 2;
        target.setStyle(this.textStyle(this.lerpHexColor(currentColor, nextColor, progress), fontSize));
        target.setScale(Phaser.Math.Linear(1, scale, pulseProgress));
        target.setAlpha(Phaser.Math.Linear(finalAlpha, maxAlpha, pulseProgress));
      },
      onComplete: () => {
        target.setStyle(this.textStyle(nextColor, fontSize));
        target.setScale(1);
        target.setAlpha(finalAlpha);
        onComplete?.();
      }
    });
  }

  private showTowerFocus(): void {
    this.towerTween?.stop();
    const targets = [this.towerFocusFrame, this.towerFocusAccent, this.towerFocusTitle, this.towerFocusStats];
    this.scene.tweens.killTweensOf(targets);
    this.towerFocusFrame.setVisible(true);
    this.towerFocusAccent.setVisible(true);
    this.towerFocusTitle.setVisible(true);
    this.towerFocusStats.setVisible(true);

    this.towerTween = this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: HUD_FEEDBACK.towerFocus.durationMs,
      ease: ANIM_TOKENS.UI_PopIn.ease,
      onUpdate: (tween) => {
        const progress = Phaser.Math.Clamp(tween.getValue() ?? 0, 0, 1);
        const scale = Phaser.Math.Linear(HUD_FEEDBACK.towerFocus.introScale, 1, progress);
        this.towerFocusFrame.setAlpha(HUD_FEEDBACK.towerFocus.frameAlpha * progress);
        this.towerFocusAccent.setAlpha(HUD_FEEDBACK.towerFocus.accentAlpha * progress);
        this.towerFocusTitle.setAlpha(HUD_FEEDBACK.towerFocus.titleAlpha * progress);
        this.towerFocusStats.setAlpha(HUD_FEEDBACK.towerFocus.statsAlpha * progress);
        this.towerFocusFrame.setScale(1, scale);
        this.towerFocusAccent.setScale(1, scale);
        this.towerFocusTitle.setScale(scale);
        this.towerFocusStats.setScale(scale);
      },
      onComplete: () => {
        this.towerFocusFrame.setAlpha(HUD_FEEDBACK.towerFocus.frameAlpha);
        this.towerFocusAccent.setAlpha(HUD_FEEDBACK.towerFocus.accentAlpha);
        this.towerFocusTitle.setAlpha(HUD_FEEDBACK.towerFocus.titleAlpha);
        this.towerFocusStats.setAlpha(HUD_FEEDBACK.towerFocus.statsAlpha);
        this.towerFocusFrame.setScale(1);
        this.towerFocusAccent.setScale(1);
        this.towerFocusTitle.setScale(1);
        this.towerFocusStats.setScale(1);
        this.towerTween = null;
      }
    });
  }

  private hideTowerFocus(): void {
    if (!this.towerFocusFrame.visible && !this.towerFocusTitle.visible) {
      return;
    }

    this.towerTween?.stop();
    const targets = [this.towerFocusFrame, this.towerFocusAccent, this.towerFocusTitle, this.towerFocusStats];
    this.scene.tweens.killTweensOf(targets);

    this.towerTween = this.scene.tweens.addCounter({
      from: 1,
      to: 0,
      duration: HUD_FEEDBACK.towerFocus.hideDurationMs,
      ease: 'Quad.easeIn',
      onUpdate: (tween) => {
        const progress = Phaser.Math.Clamp(tween.getValue() ?? 0, 0, 1);
        const scale = Phaser.Math.Linear(HUD_FEEDBACK.towerFocus.introScale, 1, progress);
        this.towerFocusFrame.setAlpha(HUD_FEEDBACK.towerFocus.frameAlpha * progress);
        this.towerFocusAccent.setAlpha(HUD_FEEDBACK.towerFocus.accentAlpha * progress);
        this.towerFocusTitle.setAlpha(HUD_FEEDBACK.towerFocus.titleAlpha * progress);
        this.towerFocusStats.setAlpha(HUD_FEEDBACK.towerFocus.statsAlpha * progress);
        this.towerFocusFrame.setScale(1, scale);
        this.towerFocusAccent.setScale(1, scale);
        this.towerFocusTitle.setScale(scale);
        this.towerFocusStats.setScale(scale);
      },
      onComplete: () => {
        this.towerFocusFrame.setVisible(false);
        this.towerFocusAccent.setVisible(false);
        this.towerFocusTitle.setVisible(false);
        this.towerFocusStats.setVisible(false);
        this.towerFocusFrame.setAlpha(0);
        this.towerFocusAccent.setAlpha(0);
        this.towerFocusTitle.setAlpha(0);
        this.towerFocusStats.setAlpha(0);
        this.towerFocusFrame.setScale(1);
        this.towerFocusAccent.setScale(1);
        this.towerFocusTitle.setScale(1);
        this.towerFocusStats.setScale(1);
        this.towerTween = null;
      }
    });
  }

  private readTextColor(target: Phaser.GameObjects.Text, fallback: string): string {
    const styleColor = target.style.color;
    return typeof styleColor === 'string' && /^#[0-9A-F]{6}$/i.test(styleColor) ? styleColor : fallback;
  }

  private lerpHexColor(from: string, to: string, progress: number): string {
    const start = this.parseHexColor(from);
    const end = this.parseHexColor(to);
    const clamped = Phaser.Math.Clamp(progress, 0, 1);
    const r = Phaser.Math.Linear(start.r, end.r, clamped);
    const g = Phaser.Math.Linear(start.g, end.g, clamped);
    const b = Phaser.Math.Linear(start.b, end.b, clamped);
    return `#${[r, g, b].map((value) => Math.round(value).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
  }

  private parseHexColor(hex: string): { r: number; g: number; b: number } {
    const normalized = hex.replace('#', '').padStart(6, '0');
    return {
      r: Number.parseInt(normalized.slice(0, 2), 16),
      g: Number.parseInt(normalized.slice(2, 4), 16),
      b: Number.parseInt(normalized.slice(4, 6), 16)
    };
  }

  private animateLifeBar(ratio: number): void {
    const clampedRatio = Phaser.Math.Clamp(ratio, 0.001, 1);
    const fillColor = this.getCurrentLifeColor(clampedRatio);
    this.lifeBarFill.setFillStyle(fillColor, HUD_FEEDBACK.lifeBar.fillAlpha);
    this.lifeBarFrame.setStrokeStyle(HUD_FEEDBACK.lifeBar.frameThickness, fillColor, HUD_FEEDBACK.lifeBar.frameAlpha);
    this.lifeTween?.stop();
    this.lifeTween = this.scene.tweens.add({
      targets: this.lifeBarFill,
      scaleX: clampedRatio,
      duration: HUD_FEEDBACK.lifeBar.transitionMs,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.lifeTween = null;
      }
    });
  }

  private flashLifeDamage(): void {
    const flashColor = Number.parseInt(HUD_FEEDBACK.lifeDamageFlash.tint.slice(1), 16);
    const restoredColor = this.getCurrentLifeColor();
    this.damageTween?.stop();
    this.container.setX(0);
    this.lifeBarGlow.setFillStyle(flashColor, HUD_FEEDBACK.lifeDamageFlash.glowAlpha);
    this.lifeBarGlow.setAlpha(HUD_FEEDBACK.lifeDamageFlash.glowAlpha);
    this.lifeBarFrame.setStrokeStyle(HUD_FEEDBACK.lifeDamageFlash.frameThickness, flashColor, 1);

    this.damageTween = this.scene.tweens.add({
      targets: this.container,
      x: HUD_FEEDBACK.lifeDamageFlash.offsetPx,
      duration: HUD_FEEDBACK.lifeDamageFlash.durationMs / 4,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: 2,
      onComplete: () => {
        this.container.setX(0);
        this.damageTween = null;
      }
    });

    this.scene.tweens.add({
      targets: this.lifeBarGlow,
      alpha: 0,
      duration: HUD_FEEDBACK.lifeDamageFlash.durationMs,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.lifeBarFrame.setStrokeStyle(HUD_FEEDBACK.lifeBar.frameThickness, restoredColor, HUD_FEEDBACK.lifeBar.frameAlpha);
      }
    });

    this.scene.tweens.add({
      targets: this.lifeValueText,
      scaleX: HUD_FEEDBACK.lifeDamageFlash.valueScale,
      scaleY: HUD_FEEDBACK.lifeDamageFlash.valueScale,
      duration: HUD_FEEDBACK.lifeDamageFlash.durationMs / 2,
      ease: 'Quad.easeOut',
      yoyo: true
    });
  }

  private getCurrentLifeColor(ratio = Phaser.Math.Clamp(this.lastLife / Math.max(this.maxLife, this.lastLife, 1), 0, 1)): number {
    return Number.parseInt(getHealthColorByRatio(ratio).slice(1), 16);
  }

  private labelStyle(color: string): Phaser.Types.GameObjects.Text.TextStyle {
    return this.hudTextStyle({
      fontFamily: UI_THEME.fontBody,
      fontSize: HUD_TYPOGRAPHY.label,
      color,
      strokeThickness: HUD_TEXT_EFFECTS.label.strokeThickness,
      blur: HUD_TEXT_EFFECTS.label.blur,
      shadowColor: HUD_TEXT_EFFECTS.label.shadowColor
    });
  }

  private valueStyle(color: string): Phaser.Types.GameObjects.Text.TextStyle {
    return this.hudTextStyle({
      fontFamily: UI_THEME.fontHeading,
      fontSize: HUD_TYPOGRAPHY.value,
      color,
      strokeThickness: HUD_TEXT_EFFECTS.value.strokeThickness,
      blur: HUD_TEXT_EFFECTS.value.blur,
      shadowColor: color
    });
  }

  private textStyle(color: string, fontSize: number): Phaser.Types.GameObjects.Text.TextStyle {
    return this.hudTextStyle({
      fontFamily: UI_THEME.fontHeading,
      fontSize,
      color,
      strokeThickness: HUD_TEXT_EFFECTS.battle.strokeThickness,
      blur: HUD_TEXT_EFFECTS.battle.blur,
      shadowColor: color
    });
  }

  private towerStatsStyle(): Phaser.Types.GameObjects.Text.TextStyle {
    return this.hudTextStyle({
      fontFamily: UI_THEME.fontBody,
      fontSize: HUD_TYPOGRAPHY.towerStats,
      color: COLOR_THEME.text.muted,
      strokeThickness: HUD_TEXT_EFFECTS.towerStats.strokeThickness,
      blur: HUD_TEXT_EFFECTS.towerStats.blur,
      shadowColor: HUD_TEXT_EFFECTS.towerStats.shadowColor
    });
  }

  private hudTextStyle(options: HudTextStyleOptions): Phaser.Types.GameObjects.Text.TextStyle {
    const { fontFamily, fontSize, color, strokeThickness, blur, shadowColor } = options;
    return {
      fontFamily,
      fontSize: `${fontSize}px`,
      color,
      stroke: UI_THEME.shadowStrong,
      strokeThickness,
      shadow: {
        offsetX: 0,
        offsetY: 0,
        color: shadowColor,
        blur,
        fill: true,
        stroke: false
      }
    };
  }
}








