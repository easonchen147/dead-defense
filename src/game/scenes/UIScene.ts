import Phaser from 'phaser';
import { EVENT_BUS, EVENTS } from '@/game/core/EventBus';
import type { GameScene } from '@/game/scenes/GameScene';
import type { GameStateSnapshot } from '@/game/core/GameState';
import {
  canTriggerUpgradeAction,
  getHudReservedBounds,
  normalizeShortcutKey,
  prefersReducedMotion
} from '@/game/core/interactionUtils';
import { ANIM_TOKENS } from '@/game/config/animTokens';
import {
  BATTLE_MOOD_THEME,
  COLOR_THEME,
  CONTROL_SURFACE_STYLE,
  CONTROL_TEXT_STATE,
  HUD_LAYOUT,
  HUD_TEXT_EFFECTS,
  HUD_TYPOGRAPHY,
  UI_THEME,
  VISUAL_LAYERS,
  getCommandDockAnchor,
  type BattleMood
} from '@/game/config/visualTheme';
import { TOWER_DEFINITIONS, type TowerKind } from '@/game/config/towers';
import { HudPanel } from '@/game/ui/HudPanel';
import { RadialMenu, type RadialOption } from '@/game/ui/RadialMenu';

interface CommandButton {
  key: string;
  container: Phaser.GameObjects.Container;
  glow: Phaser.GameObjects.Rectangle;
  plate: Phaser.GameObjects.Rectangle;
  accent: Phaser.GameObjects.Rectangle;
  title: Phaser.GameObjects.Text;
  detail: Phaser.GameObjects.Text;
  hotkey: Phaser.GameObjects.Text;
  enabled: boolean;
  baseScale: number;
}

interface TowerSelectionInfo {
  selected: boolean;
  kind?: TowerKind;
  level?: number;
  damage?: number;
  cooldownSeconds?: number;
  rangePx?: number;
  nextUpgradeCost?: number | null;
  canUpgrade?: boolean;
}

interface WaveForecastInfo {
  nextWaveNumber: number;
  isBossWave: boolean;
  enemyCount: number;
  salvageBonus: number;
  rewardGold: number;
  statusLabel: string;
}

interface RadialMenuPayload {
  x: number;
  y: number;
  gridX: number;
  gridY: number;
  hasTower: boolean;
  canBuildMachine: boolean;
  canBuildFlame: boolean;
  canUpgrade: boolean;
}

export class UIScene extends Phaser.Scene {
  private hudPanel!: HudPanel;
  private radialMenu!: RadialMenu;
  private buttons = new Map<string, CommandButton>();
  private blockers: Phaser.GameObjects.Rectangle[] = [];
  private selectedTowerType: TowerKind = 'machineGun';
  private paused = false;
  private canUpgrade = false;
  private waveCanStart = false;
  private isTouchMode = false;
  private reducedMotion = false;
  private latestSnapshot: GameStateSnapshot | null = null;
  private lastRadialPayload: RadialMenuPayload | null = null;
  private towerSelectionInfo: TowerSelectionInfo = { selected: false };
  private waveForecast: WaveForecastInfo | null = null;
  private battleMood: BattleMood = 'deploy';

  constructor() {
    super('UIScene');
  }

  public create(): void {
    this.isTouchMode = this.sys.game.device.input.touch;
    this.reducedMotion = prefersReducedMotion();
    this.hudPanel = new HudPanel(this);
    this.radialMenu = new RadialMenu(this, () => {
      this.lastRadialPayload = null;
    });
    this.createCommandDock();
    this.createInputBlockers();
    this.bindEvents();
    this.bindShortcuts();

    const gameScene = this.scene.get('GameScene') as GameScene | undefined;
    if (gameScene) {
      this.latestSnapshot = gameScene.getSnapshotForUi();
      this.selectedTowerType = this.latestSnapshot.selectedTowerType;
      this.canUpgrade = gameScene.canUpgradeSelectedForUi();
      this.waveForecast = gameScene.getWaveForecastForUi();
      this.battleMood = gameScene.getBattleMoodForUi();
      this.hudPanel.setBattleMood(this.battleMood);
      this.hudPanel.update(this.latestSnapshot);
    }

    this.refreshTowerTypeHighlight();
    this.refreshActionButtonLabels();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize, this);
      this.unbindShortcuts();
      this.unbindEvents();
      this.blockers.forEach((blocker) => blocker.destroy());
      this.blockers = [];
    });
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    if (gameSize.width <= 0 || gameSize.height <= 0) {
      return;
    }

    this.hudPanel.resize(gameSize.width);
    this.layoutCommandDock(gameSize.width, gameSize.height);
    this.rebuildInputBlockers();
    this.radialMenu.resize(gameSize.width, gameSize.height);
  }

  private bindEvents(): void {
    EVENT_BUS.on(EVENTS.HUD_UPDATE, this.handleHudUpdate, this);
    EVENT_BUS.on(EVENTS.STATUS_HINT, this.handleStatusHint, this);
    EVENT_BUS.on(EVENTS.WAVE_CAN_START, this.handleWaveCanStart, this);
    EVENT_BUS.on(EVENTS.TOWER_CAN_UPGRADE, this.handleTowerCanUpgrade, this);
    EVENT_BUS.on(EVENTS.TOWER_SELECTION_INFO, this.handleTowerSelectionInfo, this);
    EVENT_BUS.on(EVENTS.HUD_COIN_PULSE, this.handleCoinPulse, this);
    EVENT_BUS.on(EVENTS.WAVE_FORECAST_CHANGED, this.handleWaveForecastChanged, this);
    EVENT_BUS.on(EVENTS.BATTLE_MOOD_CHANGED, this.handleBattleMoodChanged, this);
    EVENT_BUS.on(EVENTS.SHOW_RADIAL_MENU, this.handleShowRadialMenu, this);
    EVENT_BUS.on(EVENTS.HIDE_RADIAL_MENU, this.handleHideRadialMenu, this);
  }

  private unbindEvents(): void {
    EVENT_BUS.off(EVENTS.HUD_UPDATE, this.handleHudUpdate, this);
    EVENT_BUS.off(EVENTS.STATUS_HINT, this.handleStatusHint, this);
    EVENT_BUS.off(EVENTS.WAVE_CAN_START, this.handleWaveCanStart, this);
    EVENT_BUS.off(EVENTS.TOWER_CAN_UPGRADE, this.handleTowerCanUpgrade, this);
    EVENT_BUS.off(EVENTS.TOWER_SELECTION_INFO, this.handleTowerSelectionInfo, this);
    EVENT_BUS.off(EVENTS.HUD_COIN_PULSE, this.handleCoinPulse, this);
    EVENT_BUS.off(EVENTS.WAVE_FORECAST_CHANGED, this.handleWaveForecastChanged, this);
    EVENT_BUS.off(EVENTS.BATTLE_MOOD_CHANGED, this.handleBattleMoodChanged, this);
    EVENT_BUS.off(EVENTS.SHOW_RADIAL_MENU, this.handleShowRadialMenu, this);
    EVENT_BUS.off(EVENTS.HIDE_RADIAL_MENU, this.handleHideRadialMenu, this);
  }

  private bindShortcuts(): void {
    this.input.keyboard?.on('keydown', this.onKeyDown, this);
  }

  private unbindShortcuts(): void {
    this.input.keyboard?.off('keydown', this.onKeyDown, this);
  }

  private onKeyDown(event: KeyboardEvent): void {
    const key = normalizeShortcutKey(event.key);
    const shouldDebounceRepeat = key === 'u' || key === 'r' || key === 'tab';

    if (event.repeat && shouldDebounceRepeat) {
      return;
    }

    const radialScopedKey = key === '1' || key === '2' || key === 'u' || key === 'r' || key === 'escape' || key === 'esc';
    if (this.lastRadialPayload && radialScopedKey) {
      event.preventDefault();
      if (key === 'escape' || key === 'esc') {
        EVENT_BUS.emit(EVENTS.HIDE_RADIAL_MENU);
        return;
      }
      this.handleRadialShortcut(key);
      return;
    }

    if (key === '1' || key === 'q') {
      this.selectTowerType('machineGun');
      return;
    }

    if (key === '2' || key === 'e') {
      this.selectTowerType('flame');
      return;
    }

    if (key === 'u' || key === 'r') {
      event.preventDefault();
      if (!canTriggerUpgradeAction(this.paused) || !this.canUpgrade) {
        return;
      }
      EVENT_BUS.emit(EVENTS.REQUEST_UPGRADE);
      return;
    }

    if (key === 'tab') {
      event.preventDefault();
      EVENT_BUS.emit(EVENTS.REQUEST_CYCLE_TOWER, { direction: event.shiftKey ? -1 : 1 });
      return;
    }

    if (key === 'escape' || key === 'esc') {
      EVENT_BUS.emit(EVENTS.HIDE_RADIAL_MENU);
    }
  }

  private handleRadialShortcut(key: string): boolean {
    const payload = this.lastRadialPayload;
    if (!payload) {
      return false;
    }

    if (payload.hasTower) {
      if (key === '1' || key === 'u' || key === 'r') {
        if (payload.canUpgrade) {
          EVENT_BUS.emit(EVENTS.REQUEST_SELECT_EXISTING_TOWER, { gridX: payload.gridX, gridY: payload.gridY });
          EVENT_BUS.emit(EVENTS.REQUEST_UPGRADE);
          EVENT_BUS.emit(EVENTS.HIDE_RADIAL_MENU);
        }
        return true;
      }

      if (key === '2') {
        const next = this.selectedTowerType === 'machineGun' ? 'flame' : 'machineGun';
        this.selectTowerType(next);
        EVENT_BUS.emit(EVENTS.HIDE_RADIAL_MENU);
        return true;
      }

      return false;
    }

    if (key === '1') {
      if (payload.canBuildMachine) {
        EVENT_BUS.emit(EVENTS.REQUEST_BUILD_AT, { gridX: payload.gridX, gridY: payload.gridY, kind: 'machineGun' as TowerKind });
        EVENT_BUS.emit(EVENTS.HIDE_RADIAL_MENU);
      }
      return true;
    }

    if (key === '2') {
      if (payload.canBuildFlame) {
        EVENT_BUS.emit(EVENTS.REQUEST_BUILD_AT, { gridX: payload.gridX, gridY: payload.gridY, kind: 'flame' as TowerKind });
        EVENT_BUS.emit(EVENTS.HIDE_RADIAL_MENU);
      }
      return true;
    }

    return false;
  }

  private createCommandDock(): void {
    const anchor = getCommandDockAnchor(this.scale.width, this.scale.height);
    const totalWidth = HUD_LAYOUT.commandDock.cardWidth * 3 + HUD_LAYOUT.commandDock.gap * 2;
    const slotStride = HUD_LAYOUT.commandDock.cardWidth + HUD_LAYOUT.commandDock.gap;
    const startX = anchor.x - totalWidth / 2;

    this.createCommandButton(
      'selectMachine',
      startX + HUD_LAYOUT.commandDock.cardWidth / 2,
      anchor.y,
      HUD_LAYOUT.commandDock.cardWidth,
      'GATLING',
      '[1]',
      () => this.selectTowerType('machineGun')
    );
    this.createCommandButton(
      'selectFlame',
      startX + slotStride + HUD_LAYOUT.commandDock.cardWidth / 2,
      anchor.y,
      HUD_LAYOUT.commandDock.cardWidth,
      'FLAME',
      '[2]',
      () => this.selectTowerType('flame')
    );
    this.createCommandButton(
      'upgradeTower',
      startX + slotStride * 2 + HUD_LAYOUT.commandDock.cardWidth / 2,
      anchor.y,
      HUD_LAYOUT.commandDock.cardWidth,
      'UPGRADE',
      '[U]',
      () => {
        if (!canTriggerUpgradeAction(this.paused) || !this.canUpgrade) {
          return;
        }
        EVENT_BUS.emit(EVENTS.REQUEST_UPGRADE);
      }
    );

    this.layoutCommandDock(this.scale.width, this.scale.height);
  }

  private layoutCommandDock(screenWidth: number, screenHeight: number): void {
    const anchor = getCommandDockAnchor(screenWidth, screenHeight);
    const totalWidth = HUD_LAYOUT.commandDock.cardWidth * 3 + HUD_LAYOUT.commandDock.gap * 2;
    const slotStride = HUD_LAYOUT.commandDock.cardWidth + HUD_LAYOUT.commandDock.gap;
    const startX = anchor.x - totalWidth / 2;

    this.buttons.get('selectMachine')?.container.setPosition(startX + HUD_LAYOUT.commandDock.cardWidth / 2, anchor.y);
    this.buttons.get('selectFlame')?.container.setPosition(startX + slotStride + HUD_LAYOUT.commandDock.cardWidth / 2, anchor.y);
    this.buttons.get('upgradeTower')?.container.setPosition(startX + slotStride * 2 + HUD_LAYOUT.commandDock.cardWidth / 2, anchor.y);
  }

  private rebuildInputBlockers(): void {
    this.blockers.forEach((blocker) => blocker.destroy());
    this.blockers = [];
    this.createInputBlockers();
  }

  private createInputBlockers(): void {
    const bounds = getHudReservedBounds(this.scale.width, this.scale.height, this.isTouchMode);
    const areas = [bounds.left, bounds.right, bounds.bottom];

    this.blockers = areas.map((area) => {
      const blocker = this.add.rectangle(area.x, area.y, area.width, area.height, 0x000000, 0.001).setOrigin(0).setInteractive();
      blocker.setDepth(VISUAL_LAYERS.ui + 1);
      blocker.on('pointerdown', (_pointer: Phaser.Input.Pointer, _lx: number, _ly: number, event: Phaser.Types.Input.EventData) => {
        event.stopPropagation();
      });
      return blocker;
    });
  }

  private createCommandButton(
    key: string,
    x: number,
    y: number,
    width: number,
    label: string,
    hotkey: string,
    onClick: () => void
  ): void {
    const haloInset = HUD_LAYOUT.commandDock.haloInset;
    const paddingX = HUD_LAYOUT.commandDock.paddingX;
    const paddingY = HUD_LAYOUT.commandDock.paddingY;
    const accentWidth = HUD_LAYOUT.commandDock.accentWidth;
    const contentLeft = -width / 2 + paddingX + accentWidth + HUD_LAYOUT.commandDock.contentInsetX;
    const contentRight = width / 2 - paddingX;
    const contentWidth = width - paddingX * 2 - accentWidth - HUD_LAYOUT.commandDock.contentWidthTrim;
    const titleTop = -HUD_LAYOUT.commandDock.cardHeight / 2 + paddingY + HUD_LAYOUT.commandDock.titleOffsetY;
    const detailTop = titleTop + HUD_LAYOUT.commandDock.detailOffsetY;

    const glow = this.add.rectangle(
      0,
      0,
      width + haloInset * 2,
      HUD_LAYOUT.commandDock.cardHeight + haloInset * 2,
      Number.parseInt(UI_THEME.commandDockGlow.slice(1), 16),
      CONTROL_SURFACE_STYLE.dock.haloAlpha
    );
    glow.setStrokeStyle(
      CONTROL_SURFACE_STYLE.shared.haloStrokeWidth,
      Number.parseInt(UI_THEME.commandDockGlow.slice(1), 16),
      CONTROL_SURFACE_STYLE.dock.haloStrokeAlpha
    );

    const plate = this.add.rectangle(
      0,
      0,
      width,
      HUD_LAYOUT.commandDock.cardHeight,
      Number.parseInt(UI_THEME.commandDockFill.slice(1), 16),
      CONTROL_SURFACE_STYLE.dock.plateAlpha
    );
    plate.setStrokeStyle(
      CONTROL_SURFACE_STYLE.shared.plateStrokeWidth,
      Number.parseInt(UI_THEME.commandDockStroke.slice(1), 16),
      CONTROL_SURFACE_STYLE.dock.plateStrokeAlpha
    );
    plate.setInteractive({ cursor: 'pointer' });

    const accent = this.add.rectangle(
      -width / 2 + paddingX - accentWidth / 2,
      0,
      HUD_LAYOUT.commandDock.accentWidth,
      HUD_LAYOUT.commandDock.cardHeight - paddingY * 2,
      Number.parseInt(COLOR_THEME.primary.ctaOrange.slice(1), 16),
      CONTROL_SURFACE_STYLE.dock.accentAlpha
    );

    const title = this.add.text(
      contentLeft,
      titleTop,
      label,
      this.commandTextStyle('title', COLOR_THEME.text.strong, contentWidth - HUD_LAYOUT.commandDock.titleWrapTrim)
    );
    title.setOrigin(0, 0);

    const detail = this.add.text(contentLeft, detailTop, '', this.commandTextStyle('detail', COLOR_THEME.text.muted, contentWidth));
    detail.setOrigin(0, 0);
    detail.setLineSpacing?.(HUD_TEXT_EFFECTS.controlDetail.lineSpacing);

    const hotkeyText = this.add.text(
      contentRight,
      titleTop + HUD_LAYOUT.commandDock.hotkeyOffsetY,
      hotkey,
      this.commandTextStyle('hotkey', COLOR_THEME.secondary.coinYellow)
    );
    hotkeyText.setOrigin(1, 0);

    const container = this.add.container(x, y, [glow, plate, accent, title, detail, hotkeyText]);
    container.setDepth(VISUAL_LAYERS.ui + 2);

    let pointerDown = false;
    plate.on('pointerover', () => {
      const button = this.buttons.get(key);
      if (!button?.enabled) {
        return;
      }
      this.tweens.add({
        targets: [button.container],
        scaleX: button.baseScale * CONTROL_SURFACE_STYLE.motion.hoverScale,
        scaleY: button.baseScale * CONTROL_SURFACE_STYLE.motion.hoverScale,
        duration: ANIM_TOKENS.Btn_Hover.durationMs,
        ease: ANIM_TOKENS.Btn_Hover.ease
      });
    });
    plate.on('pointerout', () => {
      pointerDown = false;
      const button = this.buttons.get(key);
      this.tweens.add({
        targets: [button?.container].filter(Boolean),
        scaleX: button?.baseScale ?? 1,
        scaleY: button?.baseScale ?? 1,
        duration: ANIM_TOKENS.Btn_Hover.durationMs,
        ease: ANIM_TOKENS.Btn_Hover.ease
      });
    });
    plate.on('pointerdown', () => {
      pointerDown = true;
    });
    plate.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      const moved = Math.hypot(pointer.x - pointer.downX, pointer.y - pointer.downY);
      const canTrigger = pointerDown && moved <= 14;
      pointerDown = false;
      if (canTrigger) {
        onClick();
      }
    });

    this.buttons.set(key, {
      key,
      container,
      glow,
      plate,
      accent,
      title,
      detail,
      hotkey: hotkeyText,
      enabled: true,
      baseScale: 1
    });
  }

  private selectTowerType(kind: TowerKind): void {
    this.selectedTowerType = kind;
    this.refreshTowerTypeHighlight();
    EVENT_BUS.emit(EVENTS.REQUEST_SELECT_TOWER_TYPE, kind);
  }

  private refreshTowerTypeHighlight(): void {
    const gold = this.latestSnapshot?.gold ?? 0;
    this.setCommandButtonStyle(
      'selectMachine',
      this.selectedTowerType === 'machineGun' ? 'selected' : gold < TOWER_DEFINITIONS.machineGun.buildCost ? 'warning' : 'idle',
      true
    );
    this.setCommandButtonStyle(
      'selectFlame',
      this.selectedTowerType === 'flame' ? 'selected' : gold < TOWER_DEFINITIONS.flame.buildCost ? 'warning' : 'idle',
      true
    );
  }

  private setCommandButtonStyle(buttonKey: string, stateKey: keyof typeof CONTROL_TEXT_STATE, enabled: boolean): void {
    const button = this.buttons.get(buttonKey);
    if (!button) {
      return;
    }

    button.enabled = enabled;
    const state = enabled ? CONTROL_TEXT_STATE[stateKey] : CONTROL_TEXT_STATE.disabled;
    const moodTheme = BATTLE_MOOD_THEME[this.battleMood];
    button.baseScale = state.scale;
    const strokeHex =
      !enabled
        ? COLOR_THEME.text.lowContrast
        : stateKey === 'selected'
          ? moodTheme.dockGlow
          : stateKey === 'warning'
            ? moodTheme.dockStroke
            : state.shadowColor;
    const fillHex = !enabled ? UI_THEME.commandDockDisabledFill : stateKey === 'selected' ? moodTheme.dockActiveFill : moodTheme.dockFill;
    const strokeColor = Number.parseInt(strokeHex.slice(1), 16);
    const glowColor = Number.parseInt(moodTheme.dockGlow.slice(1), 16);

    button.title.setColor(state.color);
    button.detail.setColor(enabled ? COLOR_THEME.text.muted : COLOR_THEME.text.lowContrast);
    button.hotkey.setColor(enabled ? (stateKey === 'selected' ? moodTheme.waveColor : COLOR_THEME.secondary.coinYellow) : COLOR_THEME.text.lowContrast);
    button.container.setScale(state.scale);
    button.container.setAlpha(state.alpha);
    button.plate.setFillStyle(
      Number.parseInt(fillHex.slice(1), 16),
      enabled ? CONTROL_SURFACE_STYLE.dock.plateAlpha : CONTROL_SURFACE_STYLE.dock.plateDisabledAlpha
    );
    button.plate.setStrokeStyle(
      CONTROL_SURFACE_STYLE.shared.plateStrokeWidth,
      strokeColor,
      enabled ? CONTROL_SURFACE_STYLE.dock.plateStrokeAlpha : CONTROL_SURFACE_STYLE.dock.plateDisabledStrokeAlpha
    );
    button.glow.setFillStyle(
      glowColor,
      enabled
        ? stateKey === 'selected'
          ? CONTROL_SURFACE_STYLE.dock.selectedGlowAlpha
          : this.battleMood === 'boss'
            ? CONTROL_SURFACE_STYLE.dock.bossGlowAlpha
            : CONTROL_SURFACE_STYLE.dock.idleGlowAlpha
        : CONTROL_SURFACE_STYLE.dock.disabledGlowAlpha
    );
    button.glow.setStrokeStyle(
      CONTROL_SURFACE_STYLE.shared.haloStrokeWidth,
      glowColor,
      enabled
        ? stateKey === 'selected'
          ? CONTROL_SURFACE_STYLE.dock.selectedGlowStrokeAlpha
          : CONTROL_SURFACE_STYLE.dock.idleGlowStrokeAlpha
        : CONTROL_SURFACE_STYLE.dock.disabledGlowStrokeAlpha
    );
    button.accent.setFillStyle(
      strokeColor,
      enabled ? CONTROL_SURFACE_STYLE.dock.accentAlpha : CONTROL_SURFACE_STYLE.dock.accentDisabledAlpha
    );
  }

  private refreshActionButtonLabels(): void {
    const gold = this.latestSnapshot?.gold ?? 0;
    const machineButton = this.buttons.get('selectMachine');
    const flameButton = this.buttons.get('selectFlame');
    const upgradeButton = this.buttons.get('upgradeTower');
    const machineCost = TOWER_DEFINITIONS.machineGun.buildCost;
    const flameCost = TOWER_DEFINITIONS.flame.buildCost;
    const forecastWaveTag = this.waveForecast ? ` // W${this.waveForecast.nextWaveNumber.toString().padStart(2, '0')}` : '';
    const machineTag = gold < machineCost ? ' // LOW GOLD' : this.waveForecast?.isBossWave ? ' // BOSS LINE' : forecastWaveTag;
    const flameTag = gold < flameCost ? ' // LOW GOLD' : this.waveForecast?.isBossWave ? ' // ESCORT BURN' : forecastWaveTag;

    if (machineButton) {
      machineButton.title.setText('GATLING');
      machineButton.detail.setText(`${machineCost}G // KINETIC SUPPRESSION${machineTag}`);
    }

    if (flameButton) {
      flameButton.title.setText('FLAME');
      flameButton.detail.setText(`${flameCost}G // AREA DENIAL${flameTag}`);
    }

    if (upgradeButton) {
      if (!this.towerSelectionInfo.selected) {
        upgradeButton.title.setText('UPGRADE');
        upgradeButton.detail.setText('SELECT TOWER FIRST');
      } else if (this.towerSelectionInfo.nextUpgradeCost == null) {
        upgradeButton.title.setText('MAX LEVEL');
        upgradeButton.detail.setText('AT MAX LEVEL');
      } else {
        upgradeButton.title.setText('UPGRADE');
        upgradeButton.detail.setText(`${this.towerSelectionInfo.nextUpgradeCost}G // TO LV.${(this.towerSelectionInfo.level ?? 1) + 1}`);
      }

      this.setCommandButtonStyle('upgradeTower', this.canUpgrade ? 'warning' : 'disabled', this.canUpgrade && !this.paused);
    }
  }

  private updateTowerFocus(): void {
    if (!this.towerSelectionInfo.selected || !this.towerSelectionInfo.kind || !this.towerSelectionInfo.level) {
      this.hudPanel.setTowerFocus(null);
      return;
    }

    const title = `${this.towerSelectionInfo.kind === 'machineGun' ? 'GATLING' : 'FLAME'} LV.${this.towerSelectionInfo.level}`;
    const stats = `DMG ${this.towerSelectionInfo.damage ?? 0} // RNG ${this.towerSelectionInfo.rangePx ?? 0} // CD ${(this.towerSelectionInfo.cooldownSeconds ?? 0).toFixed(1)}S`;
    const accent = this.towerSelectionInfo.kind === 'machineGun' ? COLOR_THEME.secondary.coinYellow : COLOR_THEME.primary.ctaOrange;
    this.hudPanel.setTowerFocus({ title, stats, accent });
  }

  private handleHudUpdate(snapshot: unknown): void {
    this.latestSnapshot = snapshot as GameStateSnapshot;
    this.selectedTowerType = this.latestSnapshot.selectedTowerType;
    this.paused = this.latestSnapshot.isGameOver || this.latestSnapshot.isVictory;
    this.hudPanel.update(this.latestSnapshot);
    this.refreshTowerTypeHighlight();
    this.refreshActionButtonLabels();
  }

  private handleStatusHint(message: string): void {
    this.hudPanel.setStatusHint(message);
  }

  private handleWaveCanStart(canStart: boolean): void {
    this.waveCanStart = canStart;
    this.hudPanel.setWaveReady(canStart);
    this.refreshActionButtonLabels();
  }

  private handleTowerCanUpgrade(canUpgrade: boolean): void {
    this.canUpgrade = canUpgrade;
    this.refreshActionButtonLabels();
  }

  private handleTowerSelectionInfo(info: unknown): void {
    this.towerSelectionInfo = info as TowerSelectionInfo;
    this.updateTowerFocus();
    this.refreshActionButtonLabels();
  }

  private handleCoinPulse(): void {
    this.hudPanel.pulseGoldFeedback();
  }

  private handleWaveForecastChanged(info: unknown): void {
    this.waveForecast = (info as WaveForecastInfo | null) ?? null;
    this.refreshActionButtonLabels();
  }

  private handleBattleMoodChanged(mood: BattleMood): void {
    this.battleMood = mood;
    this.hudPanel.setBattleMood(mood);
    this.refreshTowerTypeHighlight();
    this.refreshActionButtonLabels();
  }

  private handleShowRadialMenu(payload: RadialMenuPayload): void {
    this.lastRadialPayload = payload;
    const switchTarget = this.selectedTowerType === 'machineGun' ? 'flame' : 'machineGun';
    const options: RadialOption[] = [
      {
        key: 'buildMachine',
        label: 'GATLING',
        detail: `${TOWER_DEFINITIONS.machineGun.buildCost}G // KINETIC SUPPRESSION`,
        hotkey: '[1]',
        enabled: payload.canBuildMachine,
        onSelect: () => {
          EVENT_BUS.emit(EVENTS.REQUEST_BUILD_AT, { gridX: payload.gridX, gridY: payload.gridY, kind: 'machineGun' as TowerKind });
        }
      },
      {
        key: 'buildFlame',
        label: 'FLAME',
        detail: `${TOWER_DEFINITIONS.flame.buildCost}G // AREA DENIAL`,
        hotkey: '[2]',
        enabled: payload.canBuildFlame,
        onSelect: () => {
          EVENT_BUS.emit(EVENTS.REQUEST_BUILD_AT, { gridX: payload.gridX, gridY: payload.gridY, kind: 'flame' as TowerKind });
        }
      },
      {
        key: 'switchDefault',
        label: 'SWITCH',
        detail: `DEFAULT // ${switchTarget === 'machineGun' ? 'GATLING' : 'FLAME'}`,
        hotkey: '[2]',
        enabled: true,
        onSelect: () => {
          this.selectTowerType(switchTarget);
        }
      },
      {
        key: 'upgrade',
        label: 'UPGRADE',
        detail:
          this.towerSelectionInfo.selected && this.towerSelectionInfo.nextUpgradeCost != null
            ? `${this.towerSelectionInfo.nextUpgradeCost}G // BOOST FIREPOWER`
            : 'SELECT TOWER // BOOST',
        hotkey: '[U]',
        enabled: payload.canUpgrade,
        onSelect: () => {
          EVENT_BUS.emit(EVENTS.REQUEST_SELECT_EXISTING_TOWER, { gridX: payload.gridX, gridY: payload.gridY });
          EVENT_BUS.emit(EVENTS.REQUEST_UPGRADE);
        }
      }
    ];

    const filteredOptions = payload.hasTower
      ? options.filter((option) => option.key === 'upgrade' || option.key === 'switchDefault')
      : options.filter((option) => option.key !== 'upgrade');

    this.radialMenu.show(payload.x, payload.y, filteredOptions);
  }

  private handleHideRadialMenu(): void {
    this.lastRadialPayload = null;
    this.radialMenu.hide();
  }

  private commandTextStyle(kind: 'title' | 'detail' | 'hotkey', color: string, wrapWidth?: number): Phaser.Types.GameObjects.Text.TextStyle {
    if (kind === 'title') {
      return {
        fontFamily: UI_THEME.fontHeading,
        fontSize: `${HUD_TYPOGRAPHY.commandTitle}px`,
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
        fontSize: `${HUD_TYPOGRAPHY.commandDetail}px`,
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
}










