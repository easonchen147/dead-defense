import Phaser from 'phaser';
import { ANIM_TOKENS } from '@/game/config/animTokens';
import { COLOR_THEME, CONTROL_SURFACE_STYLE, HUD_LAYOUT, HUD_TEXT_EFFECTS, HUD_TYPOGRAPHY, UI_THEME, VISUAL_LAYERS } from '@/game/config/visualTheme';

export interface RadialOption {
  key: string;
  label: string;
  detail?: string;
  hotkey?: string;
  enabled: boolean;
  onSelect: () => void;
}

export class RadialMenu {
  private readonly container: Phaser.GameObjects.Container;
  private readonly backdrop: Phaser.GameObjects.Rectangle;
  private options: Phaser.GameObjects.Container[] = [];
  private readonly reduceMotion: boolean;
  private backdropTween: Phaser.Tweens.Tween | null = null;
  private optionsTween: Phaser.Tweens.Tween | null = null;
  private hideTween: Phaser.Tweens.Tween | null = null;
  private isClosing = false;
  private isOpen = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly onHide?: () => void
  ) {
    this.reduceMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.backdrop = scene.add.rectangle(0, 0, scene.scale.width, scene.scale.height, 0x000000, 0.001).setOrigin(0).setInteractive();

    this.backdrop.on(
      'pointerdown',
      (
        _pointer: Phaser.Input.Pointer,
        _localX: number,
        _localY: number,
        event: Phaser.Types.Input.EventData
      ) => {
        event.stopPropagation();
        this.hide();
      }
    );

    this.container = scene.add.container(0, 0, [this.backdrop]);
    this.container.setVisible(false);
    this.container.setDepth(VISUAL_LAYERS.uiOverlay);
  }

  public resize(width: number, height: number): void {
    this.backdrop.setPosition(0, 0);
    this.backdrop.setSize(width, height);

    if (this.isOpen) {
      this.hide();
    }
  }

  public show(x: number, y: number, options: RadialOption[]): void {
    this.isClosing = false;
    this.isOpen = true;
    this.hideTween?.stop();
    this.backdropTween?.stop();
    this.optionsTween?.stop();
    this.hideTween = null;
    this.backdropTween = null;
    this.optionsTween = null;
    this.scene.tweens.killTweensOf(this.backdrop);
    this.scene.tweens.killTweensOf(this.options);
    this.clearOptions();

    const radius = this.scene.sys.game.device.input.touch ? HUD_LAYOUT.radialMenu.radiusTouch : HUD_LAYOUT.radialMenu.radiusDesktop;
    const margin = HUD_LAYOUT.radialMenu.safeMargin;
    const safeX = Phaser.Math.Clamp(x, margin, this.scene.scale.width - margin);
    const safeY = Phaser.Math.Clamp(y, margin, this.scene.scale.height - margin);
    const angleStep = (Math.PI * 2) / Math.max(options.length, 1);

    const centerHalo = this.scene.add.circle(
      safeX,
      safeY,
      HUD_LAYOUT.radialMenu.centerHaloRadius,
      Number.parseInt(UI_THEME.commandDockGlow.slice(1), 16),
      CONTROL_SURFACE_STYLE.radial.centerHaloAlpha
    );
    centerHalo.setStrokeStyle(
      CONTROL_SURFACE_STYLE.shared.haloStrokeWidth,
      Number.parseInt(UI_THEME.commandDockGlow.slice(1), 16),
      CONTROL_SURFACE_STYLE.radial.centerHaloStrokeAlpha
    );

    const centerCore = this.scene.add.circle(
      safeX,
      safeY,
      HUD_LAYOUT.radialMenu.centerCoreRadius,
      Number.parseInt(UI_THEME.commandDockFill.slice(1), 16),
      CONTROL_SURFACE_STYLE.radial.centerCoreAlpha
    );
    centerCore.setStrokeStyle(
      CONTROL_SURFACE_STYLE.shared.plateStrokeWidth,
      Number.parseInt(UI_THEME.commandDockStroke.slice(1), 16),
      CONTROL_SURFACE_STYLE.radial.centerCoreStrokeAlpha
    );

    const centerDot = this.scene.add.circle(
      safeX,
      safeY,
      HUD_LAYOUT.radialMenu.centerDotRadius,
      Number.parseInt(COLOR_THEME.secondary.coinYellow.slice(1), 16),
      CONTROL_SURFACE_STYLE.radial.centerDotAlpha
    );

    const centerContainer = this.scene.add.container(0, 0, [centerHalo, centerCore, centerDot]);
    centerContainer.setDepth(VISUAL_LAYERS.uiOverlay + 1);
    this.options.push(centerContainer);
    this.container.add(centerContainer);

    if (!this.reduceMotion) {
      this.scene.tweens.add({
        targets: centerHalo,
        scaleX: CONTROL_SURFACE_STYLE.radial.centerHaloPulseScale,
        scaleY: CONTROL_SURFACE_STYLE.radial.centerHaloPulseScale,
        alpha: CONTROL_SURFACE_STYLE.radial.centerHaloPulseAlpha,
        duration: 650,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    }

    options.forEach((option, index) => {
      const angle = -Math.PI / 2 + angleStep * index;
      const optionX = safeX + Math.cos(angle) * radius;
      const optionY = safeY + Math.sin(angle) * radius;
      const cardWidth = HUD_LAYOUT.radialMenu.cardWidth;
      const cardHeight = HUD_LAYOUT.radialMenu.cardHeight;
      const cardInsetX = HUD_LAYOUT.radialMenu.cardInsetX;
      const cardInsetY = HUD_LAYOUT.radialMenu.cardInsetY;
      const accentWidth = HUD_LAYOUT.radialMenu.accentWidth;
      const haloInset = HUD_LAYOUT.radialMenu.haloInset;
      const contentLeft = optionX - cardWidth / 2 + cardInsetX + accentWidth + HUD_LAYOUT.radialMenu.contentInsetX;
      const contentRight = optionX + cardWidth / 2 - cardInsetX;
      const contentWidth = cardWidth - cardInsetX * 2 - accentWidth - HUD_LAYOUT.radialMenu.contentWidthTrim;
      const titleTop = optionY - cardHeight / 2 + cardInsetY + HUD_LAYOUT.radialMenu.titleOffsetY;
      const detailTop = titleTop + HUD_LAYOUT.radialMenu.detailOffsetY;
      const footerY = optionY + cardHeight / 2 - cardInsetY + HUD_LAYOUT.radialMenu.footerOffsetY;
      const accentColor = this.getOptionAccent(option);
      const accentValue = Number.parseInt(accentColor.slice(1), 16);
      const innerColor = option.enabled
        ? Number.parseInt(UI_THEME.commandDockFill.slice(1), 16)
        : Number.parseInt(UI_THEME.commandDockDisabledFill.slice(1), 16);
      const strokeColor = option.enabled
        ? accentValue
        : Number.parseInt(UI_THEME.buttonStroke.slice(1), 16);
      const glowAlpha = option.enabled
        ? CONTROL_SURFACE_STYLE.radial.optionHaloEnabledAlpha
        : CONTROL_SURFACE_STYLE.radial.optionHaloDisabledAlpha;

      const halo = this.scene.add.rectangle(optionX, optionY, cardWidth + haloInset * 2, cardHeight + haloInset * 2, strokeColor, glowAlpha);
      halo.setStrokeStyle(
        CONTROL_SURFACE_STYLE.shared.haloStrokeWidth,
        strokeColor,
        option.enabled
          ? CONTROL_SURFACE_STYLE.radial.optionHaloStrokeEnabledAlpha
          : CONTROL_SURFACE_STYLE.radial.optionHaloStrokeDisabledAlpha
      );

      const bg = this.scene.add.rectangle(
        optionX,
        optionY,
        HUD_LAYOUT.radialMenu.cardWidth,
        HUD_LAYOUT.radialMenu.cardHeight,
        innerColor,
        option.enabled ? CONTROL_SURFACE_STYLE.radial.optionPlateEnabledAlpha : CONTROL_SURFACE_STYLE.radial.optionPlateDisabledAlpha
      );
      bg.setStrokeStyle(
        CONTROL_SURFACE_STYLE.shared.plateStrokeWidth,
        strokeColor,
        option.enabled
          ? CONTROL_SURFACE_STYLE.radial.optionPlateStrokeEnabledAlpha
          : CONTROL_SURFACE_STYLE.radial.optionPlateStrokeDisabledAlpha
      );
      bg.setInteractive(new Phaser.Geom.Circle(0, 0, HUD_LAYOUT.radialMenu.hitRadius), Phaser.Geom.Circle.Contains);
      bg.input!.cursor = option.enabled ? 'pointer' : 'default';

      const accent = this.scene.add.rectangle(
        optionX - cardWidth / 2 + cardInsetX - accentWidth / 2,
        optionY,
        HUD_LAYOUT.radialMenu.accentWidth,
        cardHeight - cardInsetY * 2,
        strokeColor,
        option.enabled ? CONTROL_SURFACE_STYLE.radial.accentEnabledAlpha : CONTROL_SURFACE_STYLE.radial.accentDisabledAlpha
      );
      const icon = this.scene.add.text(
        contentLeft,
        titleTop,
        this.getOptionIcon(option),
        this.optionTextStyle('icon', option.enabled ? COLOR_THEME.text.strong : '#C9B4A7')
      );
      icon.setOrigin(0, 0);

      const hotkey = this.scene.add.text(
        contentRight,
        titleTop + HUD_LAYOUT.radialMenu.hotkeyOffsetY,
        option.hotkey ?? '',
        this.optionTextStyle('hotkey', option.enabled ? COLOR_THEME.secondary.coinYellow : COLOR_THEME.text.lowContrast)
      );
      hotkey.setOrigin(1, 0);

      const label = this.scene.add.text(
        contentLeft,
        titleTop + HUD_LAYOUT.radialMenu.labelOffsetY,
        option.label.toUpperCase(),
        this.optionTextStyle('label', option.enabled ? COLOR_THEME.text.strong : '#D3C2B8', contentWidth - HUD_LAYOUT.radialMenu.labelWrapTrim)
      );
      label.setOrigin(0, 0);

      const detail = this.scene.add.text(
        contentLeft,
        detailTop,
        option.detail ?? '',
        this.optionTextStyle('detail', option.enabled ? COLOR_THEME.text.muted : COLOR_THEME.text.lowContrast, contentWidth)
      );
      detail.setOrigin(0, 0);
      detail.setLineSpacing?.(HUD_TEXT_EFFECTS.controlDetail.lineSpacing);

      const tag = this.scene.add.text(
        contentRight,
        footerY,
        this.getOptionTag(option),
        this.optionTextStyle('tag', option.enabled ? accentColor : COLOR_THEME.text.lowContrast)
      );
      tag.setOrigin(1, 1);

      if (option.enabled) {
        let pointerDown = false;

        bg.on('pointerover', () => {
          this.scene.tweens.add({
            targets: [bg, halo],
            scaleX: CONTROL_SURFACE_STYLE.motion.hoverScale,
            scaleY: CONTROL_SURFACE_STYLE.motion.hoverScale,
            duration: ANIM_TOKENS.Btn_Hover.durationMs,
            ease: ANIM_TOKENS.Btn_Hover.ease
          });
          bg.setFillStyle(Number.parseInt(UI_THEME.buttonHover.slice(1), 16), CONTROL_SURFACE_STYLE.radial.hoverFillAlpha);
        });

        bg.on('pointerout', () => {
          pointerDown = false;
          this.scene.tweens.add({
            targets: [bg, halo],
            scaleX: 1,
            scaleY: 1,
            duration: ANIM_TOKENS.Btn_Hover.durationMs,
            ease: ANIM_TOKENS.Btn_Hover.ease
          });
          bg.setFillStyle(innerColor, CONTROL_SURFACE_STYLE.radial.optionPlateEnabledAlpha);
        });

        bg.on('pointerdown', () => {
          pointerDown = true;
          this.scene.tweens.add({
            targets: [bg, halo],
            scaleX: CONTROL_SURFACE_STYLE.motion.pressScale,
            scaleY: CONTROL_SURFACE_STYLE.motion.pressScale,
            duration: ANIM_TOKENS.Btn_Press.durationMs,
            ease: ANIM_TOKENS.Btn_Press.ease
          });
        });

        bg.on('pointerup', (pointer: Phaser.Input.Pointer) => {
          const moved = Math.hypot(pointer.x - pointer.downX, pointer.y - pointer.downY);
          const shouldTrigger = pointerDown && moved <= 16;
          pointerDown = false;

          this.scene.tweens.add({
            targets: [bg, halo],
            scaleX: 1,
            scaleY: 1,
            duration: ANIM_TOKENS.Btn_Press.durationMs,
            ease: ANIM_TOKENS.Btn_Press.ease
          });

          if (!shouldTrigger) {
            return;
          }

          option.onSelect();
          this.hide();
        });
      }

      const item = this.scene.add.container(0, 0, [halo, bg, accent, icon, hotkey, label, detail, tag]);
      item.setAlpha(0);
      item.setScale(0.62);
      this.options.push(item);
      this.container.add(item);
    });

    this.backdrop.setFillStyle(0x000000, 0.001);
    this.container.setVisible(true);
    if (this.reduceMotion) {
      this.backdrop.setAlpha(0.34);
      this.options.forEach((item) => {
        item.setAlpha(1);
        item.setScale(1);
      });
      return;
    }

    this.backdropTween = this.scene.tweens.add({
      targets: this.backdrop,
      alpha: 0.34,
      duration: ANIM_TOKENS.UI_PopIn.durationMs,
      ease: 'Sine.Out',
      onComplete: () => {
        this.backdropTween = null;
      }
    });

    this.optionsTween = this.scene.tweens.add({
      targets: this.options,
      alpha: 1,
      scale: 1,
      duration: ANIM_TOKENS.Radial_Stagger.durationMs,
      delay: this.scene.tweens.stagger(36, { start: 0 }),
      ease: ANIM_TOKENS.Radial_Stagger.ease,
      onComplete: () => {
        this.optionsTween = null;
      }
    });
  }

  public hide(): void {
    if (this.isClosing || !this.container.visible) {
      return;
    }

    this.isClosing = true;
    if (this.isOpen) {
      this.isOpen = false;
      this.onHide?.();
    }

    this.backdropTween?.stop();
    this.optionsTween?.stop();
    this.hideTween?.stop();
    this.backdropTween = null;
    this.optionsTween = null;
    this.hideTween = null;
    this.scene.tweens.killTweensOf(this.backdrop);
    this.scene.tweens.killTweensOf(this.options);

    if (this.reduceMotion) {
      this.container.setVisible(false);
      this.backdrop.setFillStyle(0x000000, 0.001);
      this.clearOptions();
      this.isClosing = false;
      return;
    }

    this.optionsTween = this.scene.tweens.add({
      targets: this.options,
      alpha: 0,
      scale: 0.8,
      duration: ANIM_TOKENS.UI_PopOut.durationMs,
      ease: ANIM_TOKENS.UI_PopOut.ease,
      onComplete: () => {
        this.optionsTween = null;
      }
    });

    this.hideTween = this.scene.tweens.add({
      targets: this.backdrop,
      alpha: 0,
      duration: ANIM_TOKENS.UI_PopOut.durationMs + 80,
      ease: ANIM_TOKENS.UI_PopOut.ease,
      onComplete: () => {
        this.hideTween = null;
        this.container.setVisible(false);
        this.backdrop.setFillStyle(0x000000, 0.001);
        this.clearOptions();
        this.isClosing = false;
      }
    });
  }

  private clearOptions(): void {
    this.options.forEach((item) => item.destroy(true));
    this.options = [];
  }

  private getOptionIcon(option: RadialOption): string {
    switch (option.key) {
      case 'buildMachine':
        return 'G';
      case 'buildFlame':
        return 'F';
      case 'upgrade':
        return 'U';
      case 'switchDefault':
        return 'S';
      default:
        return option.label.slice(0, 1).toUpperCase() || '?';
    }
  }

  private getOptionTag(option: RadialOption): string {
    switch (option.key) {
      case 'buildMachine':
      case 'buildFlame':
        return 'BUILD';
      case 'upgrade':
        return 'BOOST';
      case 'switchDefault':
        return 'TACTIC';
      default:
        return 'ACTION';
    }
  }

  private getOptionAccent(option: RadialOption): string {
    switch (option.key) {
      case 'buildMachine':
        return COLOR_THEME.secondary.coinYellow;
      case 'buildFlame':
        return COLOR_THEME.primary.ctaOrange;
      case 'upgrade':
        return COLOR_THEME.secondary.skyBlue;
      case 'switchDefault':
        return COLOR_THEME.text.muted;
      default:
        return UI_THEME.commandDockStroke;
    }
  }

  private optionTextStyle(
    kind: 'icon' | 'label' | 'detail' | 'hotkey' | 'tag',
    color: string,
    wrapWidth?: number
  ): Phaser.Types.GameObjects.Text.TextStyle {
    if (kind === 'icon') {
      return {
        fontFamily: UI_THEME.fontHeading,
        fontSize: `${HUD_TYPOGRAPHY.radialIcon}px`,
        color,
        stroke: UI_THEME.shadowStrong,
        strokeThickness: HUD_TEXT_EFFECTS.controlTitle.strokeThickness,
        shadow: {
          offsetX: 0,
          offsetY: 0,
          color,
          blur: HUD_TEXT_EFFECTS.controlTitle.blur,
          fill: true,
          stroke: false
        }
      };
    }

    if (kind === 'label') {
      return {
        fontFamily: UI_THEME.fontHeading,
        fontSize: `${HUD_TYPOGRAPHY.radialLabel}px`,
        color,
        stroke: UI_THEME.shadowStrong,
        strokeThickness: HUD_TEXT_EFFECTS.controlTitle.strokeThickness,
        shadow: {
          offsetX: 0,
          offsetY: 0,
          color,
          blur: HUD_TEXT_EFFECTS.controlTitle.blur,
          fill: true,
          stroke: false
        },
        wordWrap: wrapWidth != null ? { width: wrapWidth, useAdvancedWrap: true } : undefined
      };
    }

    if (kind === 'detail') {
      return {
        fontFamily: UI_THEME.fontBody,
        fontSize: `${HUD_TYPOGRAPHY.radialDetail}px`,
        color,
        stroke: UI_THEME.shadowStrong,
        strokeThickness: HUD_TEXT_EFFECTS.controlDetail.strokeThickness,
        shadow: {
          offsetX: 0,
          offsetY: 0,
          color: HUD_TEXT_EFFECTS.controlDetail.shadowColor,
          blur: HUD_TEXT_EFFECTS.controlDetail.blur,
          fill: true,
          stroke: false
        },
        wordWrap: wrapWidth != null ? { width: wrapWidth, useAdvancedWrap: true } : undefined
      };
    }

    if (kind === 'hotkey') {
      return {
        fontFamily: UI_THEME.fontMono,
        fontSize: `${HUD_TYPOGRAPHY.commandHotkey}px`,
        color,
        stroke: UI_THEME.shadowStrong,
        strokeThickness: HUD_TEXT_EFFECTS.hotkey.strokeThickness,
        shadow: {
          offsetX: 0,
          offsetY: 0,
          color,
          blur: HUD_TEXT_EFFECTS.hotkey.blur,
          fill: true,
          stroke: false
        }
      };
    }

    return {
      fontFamily: UI_THEME.fontMono,
      fontSize: `${HUD_TYPOGRAPHY.radialTag}px`,
      color,
      stroke: UI_THEME.shadowStrong,
      strokeThickness: HUD_TEXT_EFFECTS.radialTag.strokeThickness,
      shadow: {
        offsetX: 0,
        offsetY: 0,
        color,
        blur: HUD_TEXT_EFFECTS.radialTag.blur,
        fill: true,
        stroke: false
      }
    };
  }
}

