import Phaser from 'phaser';
import { LEVELS, applyDifficultyToWaves, type GameDifficulty, type LevelConfig, type WaveEnemyConfig } from '@/game/config/levels';
import {
  COLOR_THEME,
  COMBAT_FEEDBACK_STYLE,
  ENEMY_CONTACT_STYLE,
  ENEMY_VISUAL_FX,
  HUD_FEEDBACK,
  HUD_LAYOUT,
  MAP_GUIDANCE_STYLE,
  OVERLAY_FEEDBACK,
  OVERLAY_LAYOUT,
  OVERLAY_SURFACE_STYLE,
  OVERLAY_TEXT_EFFECTS,
  OVERLAY_TYPOGRAPHY,
  UI_THEME,
  VISUAL_LAYERS,
  WASTELAND_DECOR,
  getEnemyBodyColorByRatio,
  getGoldHudAnchor,
  getHealthColorByRatio,
  type BattleMood
} from '@/game/config/visualTheme';
import { TOWER_DEFINITIONS, getTowerStats, type TowerKind } from '@/game/config/towers';
import { FX_TUNING } from '@/game/config/fxTuning';
import { GameState } from '@/game/core/GameState';
import { EVENT_BUS, EVENTS } from '@/game/core/EventBus';
import { resolveEnemyLaneSpacing } from '@/game/core/enemyTraffic';
import {
  canTriggerUpgradeAction,
  getEffectiveDelta,
  isInHudReservedArea,
  prefersReducedMotion,
  resolveBuildPreviewVisualState
} from '@/game/core/interactionUtils';
import { Enemy } from '@/game/entities/Enemy';
import { Tower } from '@/game/entities/Tower';
import { BuildSystem, type BuildFailureReason } from '@/game/systems/BuildSystem';
import { WaveSystem } from '@/game/systems/WaveSystem';
import { SpawnSystem } from '@/game/systems/SpawnSystem';
import { CombatSystem } from '@/game/systems/CombatSystem';
import { ProgressionSystem } from '@/game/systems/ProgressionSystem';
import { EffectManager } from '@/game/systems/EffectManager';
import { FloatingText } from '@/game/ui/FloatingText';

interface TowerVisual {
  container: Phaser.GameObjects.Container;
  aura: Phaser.GameObjects.Arc;
  overdriveRing: Phaser.GameObjects.Arc;
  shadow: Phaser.GameObjects.Ellipse;
  base: Phaser.GameObjects.Rectangle;
  cap: Phaser.GameObjects.Ellipse;
  barrel: Phaser.GameObjects.Rectangle;
  secondaryBarrel: Phaser.GameObjects.Rectangle;
  muzzle: Phaser.GameObjects.Arc;
  core: Phaser.GameObjects.Arc;
  reactorRing: Phaser.GameObjects.Arc;
  stabilizerLeft: Phaser.GameObjects.Rectangle;
  stabilizerRight: Phaser.GameObjects.Rectangle;
  levelText: Phaser.GameObjects.Text;
  idleTween?: Phaser.Tweens.Tween;
}

interface EnemyVisual {
  container: Phaser.GameObjects.Container;
  shadow: Phaser.GameObjects.Ellipse;
  rearTentacleLeft: Phaser.GameObjects.Line;
  rearTentacleRight: Phaser.GameObjects.Line;
  tail: Phaser.GameObjects.Line;
  armLeft: Phaser.GameObjects.Rectangle;
  armRight: Phaser.GameObjects.Rectangle;
  legLeft: Phaser.GameObjects.Rectangle;
  legRight: Phaser.GameObjects.Rectangle;
  body: Phaser.GameObjects.Arc;
  coreGlow: Phaser.GameObjects.Arc;
  spine: Phaser.GameObjects.Triangle;
  ribLeft: Phaser.GameObjects.Triangle;
  ribRight: Phaser.GameObjects.Triangle;
  head: Phaser.GameObjects.Arc;
  jaw: Phaser.GameObjects.Triangle;
  eyeLeft: Phaser.GameObjects.Arc;
  eyeRight: Phaser.GameObjects.Arc;
  healthBg: Phaser.GameObjects.Rectangle;
  healthFill: Phaser.GameObjects.Rectangle;
  debuffRing: Phaser.GameObjects.Arc;
  debuffLabel: Phaser.GameObjects.Text;
  idleTween?: Phaser.Tweens.Tween;
}

interface BuildRequestPayload {
  gridX: number;
  gridY: number;
  kind: TowerKind;
}

interface SelectTowerPayload {
  gridX: number;
  gridY: number;
}

interface CycleTowerPayload {
  direction?: number;
}

interface TouchGestureState {
  pointerId: number;
  startX: number;
  startY: number;
  gridX: number;
  gridY: number;
  longPressTriggered: boolean;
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

interface ActiveOverlayState {
  mode: 'tutorial' | 'defeat' | 'next-level' | 'campaign-complete';
  title: string;
  body: string;
  actionText: string;
}

export class GameScene extends Phaser.Scene {
  private currentLevelConfig!: LevelConfig;
  private gameState!: GameState;

  private buildSystem!: BuildSystem;
  private waveSystem!: WaveSystem;
  private spawnSystem!: SpawnSystem;
  private combatSystem!: CombatSystem;
  private progressionSystem!: ProgressionSystem;
  private effectManager!: EffectManager;

  private towers: Tower[] = [];
  private enemies: Enemy[] = [];
  private towerVisuals = new Map<string, TowerVisual>();
  private enemyVisuals = new Map<string, EnemyVisual>();

  private boardGraphics!: Phaser.GameObjects.Graphics;
  private floatingText!: FloatingText;
  private previewCellRect!: Phaser.GameObjects.Rectangle;
  private previewGhost!: Phaser.GameObjects.Container;
  private previewGhostShadow!: Phaser.GameObjects.Ellipse;
  private previewGhostRange!: Phaser.GameObjects.Arc;
  private previewGhostBase!: Phaser.GameObjects.Rectangle;
  private previewGhostCap!: Phaser.GameObjects.Ellipse;
  private previewGhostBarrel!: Phaser.GameObjects.Rectangle;
  private previewGhostCore!: Phaser.GameObjects.Arc;
  private selectedTowerRing!: Phaser.GameObjects.Arc;
  private selectedRingTween: Phaser.Tweens.Tween | null = null;
  private atmosphereVignette!: Phaser.GameObjects.Rectangle;
  private entryMarker: Phaser.GameObjects.Container | null = null;
  private exitMarker: Phaser.GameObjects.Container | null = null;
  private introOverlayContainer: Phaser.GameObjects.Container | null = null;
  private overlayActionText: Phaser.GameObjects.Text | null = null;
  private overlayState: ActiveOverlayState | null = null;
  private selectedDifficulty: GameDifficulty = 'easy';

  private longPressTimer: Phaser.Time.TimerEvent | null = null;
  private touchGesture: TouchGestureState | null = null;
  private reducedMotion = false;
  private isTouchMode = false;

  private isPaused = false;
  private speedMultiplier = 1;
  private lastHudSignature = '';
  private lastCanStartWave: boolean | null = null;
  private lastCanUpgrade: boolean | null = null;
  private lastSelectionSignature = '';
  private lastWaveForecastSignature = '';
  private currentWaveForecast: WaveForecastInfo | null = null;
  private awardedWaveClearBonusWaveCount = 0;
  private autoWaveStartTimer: Phaser.Time.TimerEvent | null = null;
  private autoWaveCountdownTimers: Phaser.Time.TimerEvent[] = [];
  private introCompleted = false;
  private introRunning = false;
  private overlayMode: 'tutorial' | 'defeat' | 'next-level' | 'campaign-complete' | null = null;
  private pendingNextLevelIndex: number | null = null;
  private pendingNextLevelInitialGold: number | null = null;
  private hasShownFailureBanner = false;
  private hasShownVictoryBanner = false;
  private enemyDebuffUntil = new Map<string, number>();
  private battlefieldResidues: Phaser.GameObjects.Container[] = [];
  private battleMood: BattleMood = 'deploy';

  constructor() {
    super('GameScene');
  }

  public getSnapshotForUi() {
    return this.gameState.snapshot();
  }

  public canUpgradeSelectedForUi(): boolean {
    return this.canUpgradeSelectedTower();
  }

  public getBattleMoodForUi(): BattleMood {
    return this.battleMood;
  }

  public getWaveForecastForUi(): WaveForecastInfo | null {
    return this.currentWaveForecast ? { ...this.currentWaveForecast } : null;
  }

  private setBattleMood(mood: BattleMood): void {
    if (this.battleMood === mood) {
      return;
    }

    this.battleMood = mood;
    EVENT_BUS.emit(EVENTS.BATTLE_MOOD_CHANGED, mood);
  }

  private resetRuntimeState(): void {
    this.cancelTouchGesture();
    this.cancelAutoWaveStart();
    this.clearOverlay();
    this.entryMarker = null;
    this.exitMarker = null;
    this.longPressTimer = null;
    this.touchGesture = null;
    this.isPaused = false;
    this.speedMultiplier = 1;
    this.lastHudSignature = '';
    this.lastCanStartWave = null;
    this.lastCanUpgrade = null;
    this.lastSelectionSignature = '';
    this.lastWaveForecastSignature = '';
    this.currentWaveForecast = null;
    this.awardedWaveClearBonusWaveCount = 0;
    this.autoWaveStartTimer = null;
    this.autoWaveCountdownTimers = [];
    this.introCompleted = false;
    this.introRunning = false;
    this.overlayMode = null;
    this.overlayState = null;
    this.pendingNextLevelIndex = null;
    this.pendingNextLevelInitialGold = null;
    this.hasShownFailureBanner = false;
    this.hasShownVictoryBanner = false;
    this.enemyDebuffUntil.clear();
    this.battlefieldResidues = [];
    this.battleMood = 'deploy';
  }

  public create(): void {
    this.resetRuntimeState();
    this.currentLevelConfig = LEVELS[0];
    this.gameState = new GameState(this.currentLevelConfig.initialLife, this.currentLevelConfig.initialGold);
    this.setupSystemsForLevel(this.currentLevelConfig);
    this.reducedMotion = prefersReducedMotion();
    this.isTouchMode = this.sys.game.device.input.touch;

    this.boardGraphics = this.add.graphics();
    this.floatingText = new FloatingText(this);
    this.createBuildPreview();
    this.createSelectedTowerRing();
    this.drawBoard();
    this.createAtmosphereOverlay();
    this.bindInput();
    this.bindUiEvents();
    this.emitWaveForecast();
    this.broadcastHud();
    this.startOpeningSequence();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize, this);
      this.unbindInputAndEvents();
      this.cancelTouchGesture();
      this.cancelAutoWaveStart();
      this.clearBattlefieldResidues();
      this.introOverlayContainer?.destroy(true);
      this.introOverlayContainer = null;
      this.selectedRingTween?.stop();
      this.selectedRingTween = null;
    });
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    if (gameSize.width <= 0 || gameSize.height <= 0) {
      return;
    }

    this.drawBoard();
    this.updateAtmosphereOverlay();

    if (this.overlayState) {
      const { mode, title, body, actionText } = this.overlayState;
      this.showOverlay(mode, title, body, actionText);
    }

    this.broadcastHud();
  }

  public override update(_time: number, delta: number): void {
    if (this.gameState.isGameStopped()) {
      this.cancelAutoWaveStart();
      this.updateSelectedTowerRing();
      this.showEndStateBannerIfNeeded();
      this.broadcastHud();
      return;
    }

    if (this.isPaused) {
      this.cancelAutoWaveStart();
      this.updateSelectedTowerRing();
      this.broadcastHud();
      return;
    }

    const effectiveDelta = getEffectiveDelta(delta, false, this.speedMultiplier);
    if (effectiveDelta <= 0) {
      this.updateSelectedTowerRing();
      this.broadcastHud();
      return;
    }

    const deltaSeconds = effectiveDelta / 1000;

    this.spawnSystem.update(deltaSeconds, (isBoss, hp, speed, reward) => {
      const enemy = new Enemy({
        maxHp: hp,
        speedPxPerSecond: speed,
        rewardGold: reward,
        path: this.currentLevelConfig.pathPoints,
        isBoss
      });
      this.enemies.push(enemy);
      this.createEnemyVisual(enemy);
      this.effectManager.push({
        type: 'enemy-spawn',
        payload: { x: enemy.x, y: enemy.y, isBoss }
      });
    });

    const activeEnemies = this.enemies.filter((enemy) => !enemy.isDead && !enemy.reachedEnd);
    for (const enemy of activeEnemies) {
      enemy.update(deltaSeconds);
      if (enemy.reachedEnd && !enemy.isDead) {
        this.progressionSystem.handleEnemyReachedEnd(enemy, this.gameState, this.effectManager);
      }
    }
    resolveEnemyLaneSpacing(activeEnemies);

    if (this.gameState.snapshot().isGameOver) {
      this.cancelAutoWaveStart();
      this.processEffects();
      this.cleanupEntities();
      this.refreshVisuals();
      this.showEndStateBannerIfNeeded();
      this.broadcastHud();
      return;
    }

    this.combatSystem.update(deltaSeconds, this.towers, this.enemies, this.effectManager, (enemy) => {
      this.progressionSystem.handleEnemyKilled(enemy, this.gameState, this.effectManager);
    });

    this.processEffects();
    this.cleanupEntities();
    this.refreshVisuals();

    const levelResult = this.progressionSystem.resolveLevelProgress(
      this.gameState,
      this.waveSystem.isAllWavesStarted(),
      this.spawnSystem.isSpawning(),
      this.enemies.filter((enemy) => !enemy.isDead && !enemy.reachedEnd).length,
      LEVELS
    );

    if (
      levelResult.advancedToNextLevel &&
      levelResult.nextLevelIndex !== undefined &&
      levelResult.nextLevelInitialGold !== undefined
    ) {
      if (this.pendingNextLevelIndex === null) {
        this.pendingNextLevelIndex = levelResult.nextLevelIndex;
        this.pendingNextLevelInitialGold = levelResult.nextLevelInitialGold;
        this.isPaused = true;
        this.cancelAutoWaveStart();
        EVENT_BUS.emit(EVENTS.HIDE_RADIAL_MENU);
        this.showOverlay(
          'next-level',
          'SECTOR SECURED',
          `Sector ${levelResult.nextLevelIndex + 1} uplink acquired.\nPress Enter to redeploy into the next kill-zone.`,
          'PRESS ENTER TO REDEPLOY'
        );
      }
      this.broadcastHud();
      return;
    }

    if (levelResult.reachedVictory) {
      this.cancelAutoWaveStart();
      this.showEndStateBannerIfNeeded();
      this.broadcastHud();
      return;
    }

    this.scheduleAutoWaveStart();
    this.broadcastHud();
  }

  private readonly onPointerDown = (pointer: Phaser.Input.Pointer): void => {
    if (this.overlayMode) {
      this.hideBuildPreview();
      return;
    }

    const bounds = this.gridBounds();
    if (!this.isInsideGrid(pointer.x, pointer.y, bounds.width, bounds.height) || this.isInHudOverlay(pointer.x, pointer.y)) {
      return;
    }

    const { gridX, gridY } = this.buildSystem.screenToGrid(pointer.x, pointer.y);
    const existingTower = this.findTowerAt(gridX, gridY);
    const buildState = this.buildSystem.canBuild(gridX, gridY);

    if (!this.isTouchPointer(pointer) && pointer.rightButtonDown()) {
      if (existingTower || buildState.reason !== 'PATH_BLOCKED') {
        this.openRadialMenuForCell(gridX, gridY);
      }
      return;
    }

    EVENT_BUS.emit(EVENTS.HIDE_RADIAL_MENU);
    if (this.isTouchPointer(pointer)) {
      this.beginTouchGesture(pointer, gridX, gridY);
      return;
    }

    if (existingTower) {
      this.buildSystem.selectTower(existingTower.id);
      return;
    }

    if (buildState.reason === 'PATH_BLOCKED') {
      this.handleBlockedBuildInteraction(buildState.reason);
      return;
    }

    if (this.isPaused) {
      this.showCenterToast('SYSTEM LOCKED', 620, '#FFD3C2');
      return;
    }

    const built = this.tryBuildTowerAt(gridX, gridY, true, false);
    if (built) {
      this.refreshBuildPreview(pointer.x, pointer.y);
    }
  };

  private readonly onPointerMove = (pointer: Phaser.Input.Pointer): void => {
    this.refreshBuildPreview(pointer.x, pointer.y);

    if (this.touchGesture && pointer.id === this.touchGesture.pointerId && !this.touchGesture.longPressTriggered) {
      const moved = Math.hypot(pointer.x - this.touchGesture.startX, pointer.y - this.touchGesture.startY);
      if (moved > 14) {
        this.cancelTouchGesture();
      }
    }
  };

  private readonly onPointerUp = (pointer: Phaser.Input.Pointer): void => {
    if (!this.isTouchPointer(pointer)) {
      return;
    }

    if (!this.touchGesture || pointer.id !== this.touchGesture.pointerId) {
      return;
    }

    const gesture = this.touchGesture;
    const moved = Math.hypot(pointer.x - gesture.startX, pointer.y - gesture.startY);
    this.cancelTouchGesture();

    if (gesture.longPressTriggered || moved > 14 || this.overlayMode) {
      return;
    }

    const existingTower = this.findTowerAt(gesture.gridX, gesture.gridY);
    if (existingTower) {
      this.buildSystem.selectTower(existingTower.id);
      return;
    }

    const buildState = this.buildSystem.canBuild(gesture.gridX, gesture.gridY);
    if (buildState.reason === 'PATH_BLOCKED') {
      this.handleBlockedBuildInteraction(buildState.reason);
      return;
    }

    if (this.isPaused) {
      this.showCenterToast('SYSTEM LOCKED', 620, '#FFD3C2');
      return;
    }

    const built = this.tryBuildTowerAt(gesture.gridX, gesture.gridY, true, false);
    if (built) {
      this.refreshBuildPreview(pointer.x, pointer.y);
    }
  };

  private readonly onSelectTowerType = (towerType: TowerKind): void => {
    this.gameState.setSelectedTowerType(towerType);
  };

  private readonly onUpgradeRequest = (): void => {
    EVENT_BUS.emit(EVENTS.HIDE_RADIAL_MENU);
    if (!canTriggerUpgradeAction(this.isPaused) || this.overlayMode) {
      this.showCenterToast('SYSTEM LOCKED', 620, '#FFD3C2');
      return;
    }

    const upgradeResult = this.buildSystem.upgradeSelectedTower(this.towers, this.gameState);
    if (!upgradeResult.ok) {
      const message = this.getBuildFailureMessage(upgradeResult.reason);
      if (message) {
        this.showCenterToast(message, 620, '#FFD3C2');
      }
      this.effectManager.push({ type: 'button-error' });
      return;
    }

    const upgradedTower = this.buildSystem.getSelectedTower(this.towers);
    if (upgradedTower) {
      this.effectManager.push({ type: 'tower-upgrade', payload: { x: upgradedTower.x, y: upgradedTower.y, towerId: upgradedTower.id } });
    }
    this.showCenterToast('UPGRADE ONLINE', 760, '#FFD7B8');
  };

  private readonly onBuildAtRequest = (payload: BuildRequestPayload): void => {
    EVENT_BUS.emit(EVENTS.HIDE_RADIAL_MENU);
    if (!payload || typeof payload.gridX !== 'number' || typeof payload.gridY !== 'number' || !payload.kind) {
      return;
    }

    if (this.isPaused || this.overlayMode) {
      this.showCenterToast('SYSTEM LOCKED', 620, '#FFD3C2');
      return;
    }

    if (this.buildSystem.canBuild(payload.gridX, payload.gridY).reason === 'PATH_BLOCKED') {
      this.handleBlockedBuildInteraction('PATH_BLOCKED');
      return;
    }

    this.gameState.setSelectedTowerType(payload.kind);
    this.tryBuildTowerAt(payload.gridX, payload.gridY, true, false, payload.kind);
  };

  private readonly onSelectExistingTowerRequest = (payload: SelectTowerPayload): void => {
    if (!payload || typeof payload.gridX !== 'number' || typeof payload.gridY !== 'number') {
      return;
    }

    const target = this.findTowerAt(payload.gridX, payload.gridY);
    if (!target) {
      return;
    }
    this.buildSystem.selectTower(target.id);
  };

  private readonly onCycleTowerRequest = (payload?: CycleTowerPayload): void => {
    if (this.towers.length === 0) {
      return;
    }

    const direction = payload?.direction === -1 ? -1 : 1;
    const selectedTower = this.buildSystem.getSelectedTower(this.towers);
    const currentIndex = selectedTower ? this.towers.findIndex((tower) => tower.id === selectedTower.id) : -1;
    const nextIndex = currentIndex < 0 ? 0 : (currentIndex + direction + this.towers.length) % this.towers.length;
    const nextTower = this.towers[nextIndex];

    if (!nextTower) {
      return;
    }

    this.buildSystem.selectTower(nextTower.id);
  };

  private readonly onStartWaveRequest = (): void => {
    EVENT_BUS.emit(EVENTS.HIDE_RADIAL_MENU);
    this.cancelAutoWaveStart();
    EVENT_BUS.emit(EVENTS.STATUS_HINT, '');
    const canStartWave = this.waveSystem.canStartNextWave(
      this.spawnSystem.isSpawning(),
      this.enemies.filter((enemy) => !enemy.isDead && !enemy.reachedEnd).length
    );
    if (!canStartWave || this.isPaused || this.overlayMode) {
      return;
    }

    const result = this.waveSystem.startNextWave(
      this.spawnSystem.isSpawning(),
      this.enemies.filter((enemy) => !enemy.isDead && !enemy.reachedEnd).length
    );

    if (!result.ok || !result.wave || !result.waveNumber) {
      if (result.reason === 'INVALID_WAVE_CONFIG') {
        this.showCenterToast('WAVE CONFIG ERROR', 720, '#FFD3C2');
      }
      this.effectManager.push({ type: 'button-error' });
      return;
    }

    try {
      this.spawnSystem.startWave(result.wave);
    } catch {
      this.showCenterToast('WAVE CONFIG ERROR', 720, '#FFD3C2');
      this.effectManager.push({ type: 'button-error' });
      return;
    }

    this.gameState.setCurrentWave(result.waveNumber);
    this.setBattleMood(result.wave.isBossWave ? 'boss' : 'contact');
    if (result.wave.isBossWave) {
      this.effectManager.push({ type: 'boss-warning' });
      this.showCenterToast('BOSS INBOUND', 1100, '#FFC1C1');
    } else {
      this.showCenterToast(`WAVE ${result.waveNumber}`, 760, '#D8FFE5');
    }

    this.emitWaveForecast();
  };

  private readonly onConfirmKey = (): void => {
    if (this.overlayMode === 'tutorial') {
      this.clearOverlay();
      this.beginMissionFlow();
      return;
    }

    if (this.overlayMode === 'next-level') {
      this.advanceToPendingLevel();
      return;
    }

    if (this.overlayMode === 'campaign-complete') {
      this.restartCampaign();
    }
  };

  private readonly onRestartKey = (): void => {
    if (this.overlayMode === 'defeat') {
      this.restartCampaign();
    }
  };

  private readonly onDifficultyLeftKey = (): void => {
    this.shiftDifficultySelection(-1);
  };

  private readonly onDifficultyRightKey = (): void => {
    this.shiftDifficultySelection(1);
  };

  private bindInput(): void {
    this.input.on('pointerdown', this.onPointerDown);
    this.input.on('pointermove', this.onPointerMove);
    this.input.on('pointerup', this.onPointerUp);
    this.input.keyboard?.on('keydown-ENTER', this.onConfirmKey);
    this.input.keyboard?.on('keydown-R', this.onRestartKey);
    this.input.keyboard?.on('keydown-LEFT', this.onDifficultyLeftKey);
    this.input.keyboard?.on('keydown-RIGHT', this.onDifficultyRightKey);
    this.input.keyboard?.on('keydown-A', this.onDifficultyLeftKey);
    this.input.keyboard?.on('keydown-D', this.onDifficultyRightKey);
  }

  private bindUiEvents(): void {
    EVENT_BUS.on(EVENTS.REQUEST_SELECT_TOWER_TYPE, this.onSelectTowerType);
    EVENT_BUS.on(EVENTS.REQUEST_UPGRADE, this.onUpgradeRequest);
    EVENT_BUS.on(EVENTS.REQUEST_BUILD_AT, this.onBuildAtRequest);
    EVENT_BUS.on(EVENTS.REQUEST_SELECT_EXISTING_TOWER, this.onSelectExistingTowerRequest);
    EVENT_BUS.on(EVENTS.REQUEST_CYCLE_TOWER, this.onCycleTowerRequest);
  }

  private unbindInputAndEvents(): void {
    this.input.off('pointerdown', this.onPointerDown);
    this.input.off('pointermove', this.onPointerMove);
    this.input.off('pointerup', this.onPointerUp);
    this.input.keyboard?.off('keydown-ENTER', this.onConfirmKey);
    this.input.keyboard?.off('keydown-R', this.onRestartKey);
    this.input.keyboard?.off('keydown-LEFT', this.onDifficultyLeftKey);
    this.input.keyboard?.off('keydown-RIGHT', this.onDifficultyRightKey);
    this.input.keyboard?.off('keydown-A', this.onDifficultyLeftKey);
    this.input.keyboard?.off('keydown-D', this.onDifficultyRightKey);
    EVENT_BUS.off(EVENTS.REQUEST_SELECT_TOWER_TYPE, this.onSelectTowerType);
    EVENT_BUS.off(EVENTS.REQUEST_UPGRADE, this.onUpgradeRequest);
    EVENT_BUS.off(EVENTS.REQUEST_BUILD_AT, this.onBuildAtRequest);
    EVENT_BUS.off(EVENTS.REQUEST_SELECT_EXISTING_TOWER, this.onSelectExistingTowerRequest);
    EVENT_BUS.off(EVENTS.REQUEST_CYCLE_TOWER, this.onCycleTowerRequest);
  }

  private beginTouchGesture(pointer: Phaser.Input.Pointer, gridX: number, gridY: number): void {
    this.cancelTouchGesture();
    this.touchGesture = {
      pointerId: pointer.id,
      startX: pointer.x,
      startY: pointer.y,
      gridX,
      gridY,
      longPressTriggered: false
    };

    this.longPressTimer = this.time.delayedCall(360, () => {
      if (!this.touchGesture) {
        return;
      }

      this.touchGesture.longPressTriggered = true;
      this.openRadialMenuForCell(this.touchGesture.gridX, this.touchGesture.gridY);
    });
  }

  private cancelTouchGesture(): void {
    if (this.longPressTimer) {
      this.longPressTimer.remove(false);
      this.longPressTimer = null;
    }
    this.touchGesture = null;
  }

  private openRadialMenuForCell(gridX: number, gridY: number): void {
    if (this.overlayMode) {
      return;
    }

    const currentCellTower = this.findTowerAt(gridX, gridY);
    const buildResult = this.buildSystem.canBuild(gridX, gridY);
    if (!currentCellTower && buildResult.reason === 'PATH_BLOCKED') {
      return;
    }

    const center = this.buildSystem.gridToScreenCenter(gridX, gridY);
    EVENT_BUS.emit(EVENTS.SHOW_RADIAL_MENU, {
      x: center.x,
      y: center.y,
      gridX,
      gridY,
      hasTower: Boolean(currentCellTower),
      towerKind: currentCellTower?.kind,
      towerLevel: currentCellTower?.level,
      canBuildMachine: this.canBuildTowerAtKind('machineGun', gridX, gridY),
      canBuildFlame: this.canBuildTowerAtKind('flame', gridX, gridY),
      canUpgrade: this.canUpgradeTowerAt(gridX, gridY)
    });
  }

  private setupSystemsForLevel(levelConfig: LevelConfig): void {
    const pathCellSet = new Set(levelConfig.pathCells.map(([x, y]) => `${x},${y}`));
    this.buildSystem = new BuildSystem(levelConfig.grid.cols, levelConfig.grid.rows, levelConfig.grid.cellSize, pathCellSet);
    this.waveSystem = new WaveSystem(applyDifficultyToWaves(levelConfig.waves, this.selectedDifficulty));
    this.spawnSystem = new SpawnSystem();
    this.combatSystem = new CombatSystem();
    this.effectManager = new EffectManager();
    this.progressionSystem = new ProgressionSystem();
  }

  private loadLevel(levelIndex: number): void {
    this.currentLevelConfig = LEVELS[levelIndex];
    this.setupSystemsForLevel(this.currentLevelConfig);
    this.towers = [];
    this.enemies = [];
    this.enemyDebuffUntil.clear();
    this.clearBattlefieldResidues();
    this.cancelTouchGesture();
    this.cancelAutoWaveStart();
    this.currentWaveForecast = null;
    this.lastWaveForecastSignature = '';
    this.awardedWaveClearBonusWaveCount = 0;
    this.entryMarker?.destroy(true);
    this.exitMarker?.destroy(true);
    this.entryMarker = null;
    this.exitMarker = null;

    this.towerVisuals.forEach((view) => {
      view.idleTween?.stop();
      view.container.destroy(true);
    });
    this.enemyVisuals.forEach((view) => {
      view.idleTween?.stop();
      view.container.destroy(true);
    });

    this.towerVisuals.clear();
    this.enemyVisuals.clear();
    this.updatePreviewSizeForLevel();
    this.drawBoard();
    this.updateAtmosphereOverlay();
    this.hideBuildPreview();
    this.selectedTowerRing.setVisible(false);
    this.emitWaveForecast();
  }

  private createBuildPreview(): void {
    const metrics = this.getBuildPreviewMetrics();
    const previewColor = Number.parseInt(COLOR_THEME.buildPreview.valid.slice(1), 16);
    this.previewCellRect = this.add.rectangle(
      0,
      0,
      metrics.previewCellSize,
      metrics.previewCellSize,
      previewColor,
      MAP_GUIDANCE_STYLE.buildPreview.tileValidAlpha
    );
    this.previewCellRect.setDepth(VISUAL_LAYERS.path + 1);
    this.previewCellRect.setVisible(false);

    this.previewGhostRange = this.add.circle(0, 0, this.currentLevelConfig.grid.cellSize * 0.66, 0xffffff, 0);
    this.previewGhostRange.setVisible(false);

    this.previewGhostShadow = this.add.ellipse(
      0,
      HUD_LAYOUT.buildPreview.ghostShadowOffsetY,
      metrics.ghostShadowWidth,
      HUD_LAYOUT.buildPreview.ghostShadowHeight,
      0x000000,
      MAP_GUIDANCE_STYLE.buildPreview.shadowAlpha
    );
    this.previewGhostBase = this.add.rectangle(
      0,
      0,
      metrics.baseWidth,
      metrics.baseHeight,
      previewColor,
      MAP_GUIDANCE_STYLE.buildPreview.baseValidAlpha
    );
    this.previewGhostCap = this.add.ellipse(
      -2,
      metrics.machineCapY,
      metrics.machineCapWidth,
      metrics.machineCapHeight,
      this.lightenColor(previewColor, MAP_GUIDANCE_STYLE.buildPreview.capLighten),
      MAP_GUIDANCE_STYLE.buildPreview.capValidAlpha
    );
    this.previewGhostBarrel = this.add.rectangle(
      metrics.barrelOffsetX,
      metrics.machineCapY,
      metrics.machineBarrelWidth,
      metrics.machineBarrelHeight,
      this.lightenColor(previewColor, MAP_GUIDANCE_STYLE.buildPreview.barrelLighten),
      MAP_GUIDANCE_STYLE.buildPreview.barrelValidAlpha
    );
    this.previewGhostCore = this.add.circle(
      -2,
      metrics.machineCapY,
      metrics.coreRadius,
      this.lightenColor(previewColor, MAP_GUIDANCE_STYLE.buildPreview.coreLighten),
      MAP_GUIDANCE_STYLE.buildPreview.coreValidAlpha
    );

    this.previewGhost = this.add.container(0, 0, [
      this.previewGhostShadow,
      this.previewGhostBase,
      this.previewGhostCap,
      this.previewGhostBarrel,
      this.previewGhostCore
    ]);
    this.previewGhost.setDepth(VISUAL_LAYERS.towers + 3);
    this.previewGhost.setVisible(false);
  }

  private createSelectedTowerRing(): void {
    this.selectedTowerRing = this.add.circle(0, 0, 36, Number.parseInt(COLOR_THEME.buildPreview.valid.slice(1), 16), 0.1);
    this.selectedTowerRing.setStrokeStyle(3, Number.parseInt(UI_THEME.selectedGlow.slice(1), 16), 0.96);
    this.selectedTowerRing.setDepth(VISUAL_LAYERS.towers + 2);
    this.selectedTowerRing.setVisible(false);
    this.emitWaveForecast();

    if (!this.reducedMotion) {
      this.selectedRingTween = this.tweens.add({
        targets: this.selectedTowerRing,
        scaleX: 1.08,
        scaleY: 1.08,
        alpha: 0.55,
        duration: 540,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
      this.selectedRingTween.pause();
    }
  }

  private createAtmosphereOverlay(): void {
    this.atmosphereVignette = this.add.rectangle(
      this.scale.width / 2,
      this.scale.height / 2,
      this.scale.width,
      this.scale.height,
      Number.parseInt(COLOR_THEME.background.boardTint.slice(1), 16),
      0.05
    );
    this.atmosphereVignette.setDepth(VISUAL_LAYERS.path + 2);
  }

  private updateAtmosphereOverlay(): void {
    if (!this.atmosphereVignette) {
      return;
    }

    this.atmosphereVignette.setPosition(this.scale.width / 2, this.scale.height / 2);
    this.atmosphereVignette.setSize(this.scale.width, this.scale.height);
  }

  private getBuildPreviewMetrics(cellSize = this.currentLevelConfig.grid.cellSize) {
    const previewCellSize = cellSize - HUD_LAYOUT.buildPreview.cellInsetPx * 2;
    const baseWidth = Math.max(36, cellSize * HUD_LAYOUT.buildPreview.ghostBaseWidthRatio);
    const baseHeight = Math.max(28, cellSize * HUD_LAYOUT.buildPreview.ghostBaseHeightRatio);

    return {
      previewCellSize,
      ghostShadowWidth: Math.max(HUD_LAYOUT.buildPreview.minGhostShadowWidth, cellSize * HUD_LAYOUT.buildPreview.ghostShadowWidthRatio),
      baseWidth,
      baseHeight,
      machineCapWidth: Math.max(26, baseWidth * 0.72),
      machineCapHeight: Math.max(16, baseHeight * 0.58),
      flameCapWidth: Math.max(30, baseWidth * 0.84),
      flameCapHeight: Math.max(18, baseHeight * 0.66),
      machineBarrelWidth: Math.max(18, baseWidth * 0.5),
      machineBarrelHeight: Math.max(7, baseHeight * 0.25),
      flameBarrelWidth: Math.max(16, baseWidth * 0.44),
      flameBarrelHeight: Math.max(10, baseHeight * 0.36),
      coreRadius: Math.max(5, cellSize * HUD_LAYOUT.buildPreview.ghostCoreRadiusRatio),
      machineCapY: -Math.max(8, baseHeight * 0.28),
      flameCapY: -Math.max(6, baseHeight * 0.22),
      barrelOffsetX: Math.max(12, baseWidth * 0.38)
    };
  }

  private updatePreviewSizeForLevel(): void {
    const cellSize = this.currentLevelConfig.grid.cellSize;
    const metrics = this.getBuildPreviewMetrics(cellSize);

    this.previewCellRect.setSize(cellSize - HUD_LAYOUT.buildPreview.cellInsetPx * 2, cellSize - HUD_LAYOUT.buildPreview.cellInsetPx * 2);
    this.previewGhostRange.setRadius(cellSize * 0.66);
    this.previewGhostShadow.setPosition(0, HUD_LAYOUT.buildPreview.ghostShadowOffsetY);
    this.previewGhostShadow.setSize(metrics.ghostShadowWidth, HUD_LAYOUT.buildPreview.ghostShadowHeight);
    this.previewGhostBase.setSize(metrics.baseWidth, metrics.baseHeight);
    this.previewGhostCap.setSize(metrics.machineCapWidth, metrics.machineCapHeight);
    this.previewGhostCap.setPosition(-2, metrics.machineCapY);
    this.previewGhostBarrel.setSize(metrics.machineBarrelWidth, metrics.machineBarrelHeight);
    this.previewGhostBarrel.setPosition(metrics.barrelOffsetX, metrics.machineCapY);
    this.previewGhostCore.setRadius(metrics.coreRadius);
    this.previewGhostCore.setPosition(-2, metrics.machineCapY);
  }

  private refreshBuildPreview(pointerX: number, pointerY: number): void {
    const bounds = this.gridBounds();
    if (
      this.isPaused ||
      this.overlayMode ||
      !this.isInsideGrid(pointerX, pointerY, bounds.width, bounds.height) ||
      this.isInHudOverlay(pointerX, pointerY)
    ) {
      this.hideBuildPreview();
      return;
    }

    const { gridX, gridY } = this.buildSystem.screenToGrid(pointerX, pointerY);
    const existingTower = this.findTowerAt(gridX, gridY);
    const buildResult = this.buildSystem.canBuild(gridX, gridY);
    const selectedType = this.gameState.getSelectedTowerType();
    const selectedDef = TOWER_DEFINITIONS[selectedType];
    const hasGold = this.gameState.snapshot().gold >= selectedDef.buildCost;
    const previewState = resolveBuildPreviewVisualState(Boolean(existingTower), buildResult.reason, hasGold);

    if (previewState === 'hidden') {
      this.hideBuildPreview();
      return;
    }

    const center = this.buildSystem.gridToScreenCenter(gridX, gridY);
    const canBuild = previewState === 'valid';
    const accentColor = Number.parseInt(
      (selectedType === 'machineGun' ? COLOR_THEME.buildPreview.valid : COLOR_THEME.secondary.coinYellow).slice(1),
      16
    );
    const stateColor = canBuild
      ? accentColor
      : previewState === 'blocked'
        ? Number.parseInt(COLOR_THEME.buildPreview.blocked.slice(1), 16)
        : hasGold
        ? Number.parseInt(COLOR_THEME.buildPreview.blocked.slice(1), 16)
        : Number.parseInt(COLOR_THEME.buildPreview.invalid.slice(1), 16);

    this.previewCellRect.setPosition(center.x, center.y);
    this.previewCellRect.setVisible(true);
    this.previewCellRect.setFillStyle(
      stateColor,
      canBuild ? MAP_GUIDANCE_STYLE.buildPreview.tileValidAlpha : MAP_GUIDANCE_STYLE.buildPreview.tileInvalidAlpha
    );

    this.previewGhost.setPosition(center.x, center.y);
    this.previewGhost.setVisible(true);
    this.previewGhost.setAlpha(
      canBuild ? MAP_GUIDANCE_STYLE.buildPreview.ghostValidAlpha : MAP_GUIDANCE_STYLE.buildPreview.ghostInvalidAlpha
    );
    this.previewGhostBase.setFillStyle(
      stateColor,
      canBuild ? MAP_GUIDANCE_STYLE.buildPreview.baseValidAlpha : MAP_GUIDANCE_STYLE.buildPreview.baseInvalidAlpha
    );
    this.previewGhostCap.setFillStyle(
      this.lightenColor(stateColor, MAP_GUIDANCE_STYLE.buildPreview.capLighten),
      canBuild ? MAP_GUIDANCE_STYLE.buildPreview.capValidAlpha : MAP_GUIDANCE_STYLE.buildPreview.capInvalidAlpha
    );
    this.previewGhostBarrel.setFillStyle(
      this.lightenColor(stateColor, MAP_GUIDANCE_STYLE.buildPreview.barrelLighten),
      canBuild ? MAP_GUIDANCE_STYLE.buildPreview.barrelValidAlpha : MAP_GUIDANCE_STYLE.buildPreview.barrelInvalidAlpha
    );
    this.previewGhostCore.setFillStyle(
      this.lightenColor(stateColor, MAP_GUIDANCE_STYLE.buildPreview.coreLighten),
      canBuild ? MAP_GUIDANCE_STYLE.buildPreview.coreValidAlpha : MAP_GUIDANCE_STYLE.buildPreview.coreInvalidAlpha
    );

    const previewMetrics = this.getBuildPreviewMetrics(this.currentLevelConfig.grid.cellSize);

    if (selectedType === 'machineGun') {
      this.previewGhostCap.setSize(previewMetrics.machineCapWidth, previewMetrics.machineCapHeight);
      this.previewGhostCap.setPosition(-2, previewMetrics.machineCapY);
      this.previewGhostBarrel.setPosition(previewMetrics.barrelOffsetX, previewMetrics.machineCapY);
      this.previewGhostBarrel.setSize(previewMetrics.machineBarrelWidth, previewMetrics.machineBarrelHeight);
      this.previewGhostCore.setPosition(-2, previewMetrics.machineCapY);
      this.previewGhostBarrel.setAngle(MAP_GUIDANCE_STYLE.buildPreview.machineBarrelAngle);
    } else {
      this.previewGhostCap.setSize(previewMetrics.flameCapWidth, previewMetrics.flameCapHeight);
      this.previewGhostCap.setPosition(-2, previewMetrics.flameCapY);
      this.previewGhostBarrel.setPosition(
        previewMetrics.barrelOffsetX - MAP_GUIDANCE_STYLE.buildPreview.flameBarrelInsetX,
        previewMetrics.flameCapY
      );
      this.previewGhostBarrel.setSize(previewMetrics.flameBarrelWidth, previewMetrics.flameBarrelHeight);
      this.previewGhostCore.setPosition(-2, previewMetrics.flameCapY);
      this.previewGhostBarrel.setAngle(MAP_GUIDANCE_STYLE.buildPreview.flameBarrelAngle);
    }
  }

  private hideBuildPreview(): void {
    this.previewCellRect.setVisible(false);
    this.previewGhost.setVisible(false);
  }

  private handleBlockedBuildInteraction(reason?: BuildFailureReason): void {
    const message = this.getBuildFailureMessage(reason);
    if (!message) {
      return;
    }

    this.showCenterToast(message, 560, '#FFD3C2');
    this.effectManager.push({ type: 'button-error' });
  }

  private cancelAutoWaveStart(): void {
    if (this.autoWaveStartTimer) {
      this.autoWaveStartTimer.remove(false);
      this.autoWaveStartTimer = null;
    }

    if (this.autoWaveCountdownTimers.length > 0) {
      for (const timer of this.autoWaveCountdownTimers) {
        timer.remove(false);
      }
      this.autoWaveCountdownTimers = [];
    }

    EVENT_BUS.emit(EVENTS.STATUS_HINT, '');
  }

  private startAutoWaveCountdown(label: string, color = '#FFD6B8', seconds = 3): void {
    this.cancelAutoWaveStart();
    this.setBattleMood(label === 'BOSS WAVE IN' ? 'boss' : 'standby');
    const safeSeconds = Math.max(1, seconds);

    for (let remaining = safeSeconds; remaining >= 1; remaining -= 1) {
      const timer = this.time.delayedCall((safeSeconds - remaining) * 1000, () => {
        EVENT_BUS.emit(EVENTS.STATUS_HINT, `${label} // ${remaining.toString().padStart(2, '0')}`);
        this.showCenterToast(`${remaining}`, 620, color);
      });
      this.autoWaveCountdownTimers.push(timer);
    }

    this.autoWaveStartTimer = this.time.delayedCall(safeSeconds * 1000, () => {
      this.autoWaveStartTimer = null;
      this.autoWaveCountdownTimers = [];
      EVENT_BUS.emit(EVENTS.STATUS_HINT, '');
      this.onStartWaveRequest();
    });
  }

  private scheduleAutoWaveStart(): void {
    if (this.gameState.isGameStopped() || this.isPaused || !this.introCompleted || this.overlayMode) {
      this.cancelAutoWaveStart();
      return;
    }

    const canStartWave = this.waveSystem.canStartNextWave(
      this.spawnSystem.isSpawning(),
      this.enemies.filter((enemy) => !enemy.isDead && !enemy.reachedEnd).length
    );

    if (!canStartWave) {
      this.cancelAutoWaveStart();
      return;
    }

    const nextWave = this.waveSystem.peekNextWave();
    if (!nextWave) {
      this.clearWaveForecast();
      this.cancelAutoWaveStart();
      return;
    }

    this.awardWaveClearBonusIfNeeded(nextWave);
    this.emitWaveForecast();

    if (this.autoWaveStartTimer || this.autoWaveCountdownTimers.length > 0) {
      return;
    }

    this.startAutoWaveCountdown(nextWave.isBossWave ? 'BOSS WAVE IN' : 'NEXT WAVE IN', nextWave.isBossWave ? '#FF8E72' : '#FFD8B0', nextWave.isBossWave ? 5 : 3);
  }

  private emitWaveForecast(): void {
    const nextWave = this.waveSystem.peekNextWave();
    if (!nextWave) {
      this.clearWaveForecast();
      return;
    }

    const enemyCount = nextWave.count + (nextWave.isBossWave ? 1 + (nextWave.bossCompanionCount ?? 0) : 0);
    const rewardGold = nextWave.isBossWave ? (nextWave.bossRewardGold ?? nextWave.rewardGold) : nextWave.rewardGold;
    const salvageBonus = this.progressionSystem.getWaveClearBonus(nextWave);
    const forecast: WaveForecastInfo = {
      nextWaveNumber: this.waveSystem.getStartedWaveCount() + 1,
      isBossWave: nextWave.isBossWave,
      enemyCount,
      salvageBonus,
      rewardGold,
      statusLabel: nextWave.isBossWave ? 'BOSS WAVE IN' : 'NEXT WAVE IN'
    };
    const signature = [
      forecast.nextWaveNumber,
      forecast.isBossWave ? 1 : 0,
      forecast.enemyCount,
      forecast.salvageBonus,
      forecast.rewardGold,
      forecast.statusLabel
    ].join('|');

    this.currentWaveForecast = forecast;
    if (signature === this.lastWaveForecastSignature) {
      return;
    }

    this.lastWaveForecastSignature = signature;
    EVENT_BUS.emit(EVENTS.WAVE_FORECAST_CHANGED, forecast);
  }

  private clearWaveForecast(): void {
    this.currentWaveForecast = null;
    if (this.lastWaveForecastSignature === 'none') {
      return;
    }

    this.lastWaveForecastSignature = 'none';
    EVENT_BUS.emit(EVENTS.WAVE_FORECAST_CHANGED, null);
  }

  private awardWaveClearBonusIfNeeded(nextWave: WaveEnemyConfig): void {
    const startedWaveCount = this.waveSystem.getStartedWaveCount();
    if (startedWaveCount <= 0 || this.awardedWaveClearBonusWaveCount === startedWaveCount) {
      return;
    }

    const salvageBonus = this.progressionSystem.getWaveClearBonus(nextWave);
    this.awardedWaveClearBonusWaveCount = startedWaveCount;
    if (salvageBonus <= 0) {
      return;
    }

    this.gameState.addGold(salvageBonus);
    this.playGoldFlyEffect(this.scale.width / 2, this.scale.height * 0.68, salvageBonus);
    this.showCenterToast(`SALVAGE +${salvageBonus}`, 760, '#FFD36E');
  }

  private updateSelectedTowerRing(): void {
    const selectedTower = this.buildSystem.getSelectedTower(this.towers);
    if (!selectedTower) {
      this.selectedTowerRing.setVisible(false);
      this.selectedRingTween?.pause();
      return;
    }

    this.selectedTowerRing.setPosition(selectedTower.x, selectedTower.y);
    this.selectedTowerRing.setVisible(true);
    this.selectedRingTween?.resume();
  }

  private drawBoard(): void {
    const { cols, rows, cellSize } = this.currentLevelConfig.grid;
    const width = cols * cellSize;
    const height = rows * cellSize;
    const fieldColor = Number.parseInt(COLOR_THEME.background.field.slice(1), 16);
    const fieldShade = Number.parseInt(COLOR_THEME.background.fieldDark.slice(1), 16);
    const roadUnderlay = Number.parseInt(COLOR_THEME.background.roadGlow.slice(1), 16);
    const roadColor = Number.parseInt(COLOR_THEME.background.soilRoad.slice(1), 16);
    const roadHighlight = Number.parseInt(COLOR_THEME.primary.ctaOrange.slice(1), 16);

    this.boardGraphics.clear();
    this.boardGraphics.fillStyle(fieldColor, 1);
    this.boardGraphics.fillRect(0, 0, this.scale.width, this.scale.height);

    this.boardGraphics.fillStyle(fieldShade, 0.28);
    this.boardGraphics.fillEllipse(width * 0.2, height * 0.2, 360, 210);
    this.boardGraphics.fillEllipse(width * 0.76, height * 0.32, 420, 260);
    this.boardGraphics.fillEllipse(width * 0.52, height * 0.86, 620, 180);
    this.boardGraphics.fillEllipse(width * 0.48, height * 0.08, width * 1.2, 120);

    const craterLayouts = [
      { x: width * 0.14, y: height * 0.2, w: 160, h: 74 },
      { x: width * 0.34, y: height * 0.54, w: 210, h: 96 },
      { x: width * 0.64, y: height * 0.16, w: 240, h: 92 },
      { x: width * 0.8, y: height * 0.58, w: 180, h: 84 },
      { x: width * 0.48, y: height * 0.74, w: 280, h: 108 },
      { x: width * 0.88, y: height * 0.88, w: 160, h: 74 }
    ].slice(0, WASTELAND_DECOR.craterCount);
    for (const crater of craterLayouts) {
      this.boardGraphics.fillStyle(fieldShade, WASTELAND_DECOR.stainAlpha + 0.06);
      this.boardGraphics.fillEllipse(crater.x, crater.y, crater.w, crater.h);
      this.boardGraphics.fillStyle(0x1a100f, WASTELAND_DECOR.stainAlpha + 0.09);
      this.boardGraphics.fillEllipse(crater.x, crater.y + 4, crater.w * 0.78, crater.h * 0.52);
      this.boardGraphics.fillStyle(0x8a7368, 0.05);
      this.boardGraphics.fillEllipse(crater.x - crater.w * 0.08, crater.y - crater.h * 0.12, crater.w * 0.38, crater.h * 0.16);
    }

    this.boardGraphics.lineStyle(2, fieldShade, 0.36);
    const crackPaths = [
      [width * 0.08, height * 0.12, width * 0.18, height * 0.18, width * 0.24, height * 0.13, width * 0.34, height * 0.2],
      [width * 0.58, height * 0.1, width * 0.64, height * 0.18, width * 0.7, height * 0.14, width * 0.78, height * 0.22],
      [width * 0.16, height * 0.68, width * 0.24, height * 0.62, width * 0.3, height * 0.7, width * 0.38, height * 0.65],
      [width * 0.62, height * 0.8, width * 0.7, height * 0.74, width * 0.78, height * 0.84, width * 0.86, height * 0.78],
      [width * 0.42, height * 0.34, width * 0.46, height * 0.42, width * 0.54, height * 0.38, width * 0.62, height * 0.46]
    ].slice(0, WASTELAND_DECOR.crackCount);
    for (const crack of crackPaths) {
      this.boardGraphics.beginPath();
      this.boardGraphics.moveTo(crack[0], crack[1]);
      for (let index = 2; index < crack.length; index += 2) {
        this.boardGraphics.lineTo(crack[index], crack[index + 1]);
      }
      this.boardGraphics.strokePath();
    }

    this.boardGraphics.fillStyle(fieldShade, WASTELAND_DECOR.dustAlpha);
    this.boardGraphics.fillEllipse(width * 0.1, height * 0.1, 320, 90);
    this.boardGraphics.fillEllipse(width * 0.9, height * 0.14, 280, 76);
    this.boardGraphics.fillEllipse(width * 0.72, height * 0.92, 360, 88);

    const outerRoadWidth = cellSize * 0.74;
    this.boardGraphics.fillStyle(roadUnderlay, 0.26);
    for (let index = 0; index < this.currentLevelConfig.pathCells.length - 1; index += 1) {
      const [gridX, gridY] = this.currentLevelConfig.pathCells[index];
      const [nextX, nextY] = this.currentLevelConfig.pathCells[index + 1];
      const from = this.buildSystem.gridToScreenCenter(gridX, gridY);
      const to = this.buildSystem.gridToScreenCenter(nextX, nextY);
      if (gridY === nextY) {
        this.boardGraphics.fillRoundedRect(
          Math.min(from.x, to.x),
          from.y - outerRoadWidth / 2,
          Math.abs(to.x - from.x),
          outerRoadWidth,
          20
        );
      } else {
        this.boardGraphics.fillRoundedRect(
          from.x - outerRoadWidth / 2,
          Math.min(from.y, to.y),
          outerRoadWidth,
          Math.abs(to.y - from.y),
          20
        );
      }
    }

    this.boardGraphics.fillStyle(roadColor, 1);
    const roadWidth = cellSize * 0.58;
    for (let index = 0; index < this.currentLevelConfig.pathCells.length; index += 1) {
      const [gridX, gridY] = this.currentLevelConfig.pathCells[index];
      this.boardGraphics.fillRoundedRect(
        gridX * cellSize + cellSize * 0.08,
        gridY * cellSize + cellSize * 0.08,
        cellSize * 0.84,
        cellSize * 0.84,
        20
      );

      if (index >= this.currentLevelConfig.pathCells.length - 1) {
        continue;
      }

      const [nextX, nextY] = this.currentLevelConfig.pathCells[index + 1];
      const from = this.buildSystem.gridToScreenCenter(gridX, gridY);
      const to = this.buildSystem.gridToScreenCenter(nextX, nextY);

      if (gridY === nextY) {
        this.boardGraphics.fillRoundedRect(
          Math.min(from.x, to.x),
          from.y - roadWidth / 2,
          Math.abs(to.x - from.x),
          roadWidth,
          18
        );
      } else {
        this.boardGraphics.fillRoundedRect(
          from.x - roadWidth / 2,
          Math.min(from.y, to.y),
          roadWidth,
          Math.abs(to.y - from.y),
          18
        );
      }
    }

    this.boardGraphics.fillStyle(roadHighlight, WASTELAND_DECOR.routeHeatAlpha);
    const innerRoadWidth = cellSize * 0.18;
    for (let index = 0; index < this.currentLevelConfig.pathCells.length - 1; index += 1) {
      const [gridX, gridY] = this.currentLevelConfig.pathCells[index];
      const [nextX, nextY] = this.currentLevelConfig.pathCells[index + 1];
      const from = this.buildSystem.gridToScreenCenter(gridX, gridY);
      const to = this.buildSystem.gridToScreenCenter(nextX, nextY);
      if (gridY === nextY) {
        this.boardGraphics.fillRoundedRect(
          Math.min(from.x, to.x),
          from.y - innerRoadWidth / 2,
          Math.abs(to.x - from.x),
          innerRoadWidth,
          12
        );
      } else {
        this.boardGraphics.fillRoundedRect(
          from.x - innerRoadWidth / 2,
          Math.min(from.y, to.y),
          innerRoadWidth,
          Math.abs(to.y - from.y),
          12
        );
      }
    }

    this.boardGraphics.fillStyle(roadHighlight, WASTELAND_DECOR.routeEmberAlpha);
    for (let index = 0; index < this.currentLevelConfig.pathCells.length; index += 2) {
      const [gridX, gridY] = this.currentLevelConfig.pathCells[index];
      const center = this.buildSystem.gridToScreenCenter(gridX, gridY);
      this.boardGraphics.fillEllipse(center.x, center.y, cellSize * 0.68, cellSize * 0.22);
    }

    this.drawEntryExitMarkers(cellSize, width, height);
  }

  private drawEntryExitMarkers(cellSize: number, mapWidth: number, mapHeight: number): void {
    this.entryMarker?.destroy(true);
    this.exitMarker?.destroy(true);
    this.entryMarker = null;
    this.exitMarker = null;

    const path = this.currentLevelConfig.pathPoints;
    if (path.length < 2) {
      return;
    }

    const entryPoint = path[0];
    const entryNext = path[1];
    const exitPrev = path[path.length - 2];
    const exitPoint = path[path.length - 1];
    if (!entryPoint || !entryNext || !exitPrev || !exitPoint) {
      return;
    }

    const entrySide = this.resolvePathEdgeSide(entryPoint, entryNext);
    const exitSide = this.resolvePathEdgeSide(exitPrev, exitPoint);
    this.entryMarker = this.createEdgeMarker(entryPoint, entrySide, cellSize, mapWidth, mapHeight, 'entry');
    this.exitMarker = this.createEdgeMarker(exitPoint, exitSide, cellSize, mapWidth, mapHeight, 'exit');
  }

  private resolvePathEdgeSide(
    from: { x: number; y: number },
    to: { x: number; y: number }
  ): 'left' | 'right' | 'top' | 'bottom' {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    if (Math.abs(dx) >= Math.abs(dy)) {
      return dx >= 0 ? 'left' : 'right';
    }
    return dy >= 0 ? 'top' : 'bottom';
  }

  private createEdgeMarker(
    point: { x: number; y: number },
    side: 'left' | 'right' | 'top' | 'bottom',
    cellSize: number,
    mapWidth: number,
    mapHeight: number,
    kind: 'entry' | 'exit'
  ): Phaser.GameObjects.Container {
    const edgeStyle = MAP_GUIDANCE_STYLE.edgeMarker;
    const baseColor = Number.parseInt((kind === 'entry' ? COLOR_THEME.markers.entry : COLOR_THEME.markers.exit).slice(1), 16);
    const coreColor = Number.parseInt((kind === 'entry' ? COLOR_THEME.markers.entryCore : COLOR_THEME.markers.exitCore).slice(1), 16);
    const labelText = kind === 'entry' ? 'ENTRY' : 'CORE';
    const clampedX = Phaser.Math.Clamp(point.x, 0, mapWidth);
    const clampedY = Phaser.Math.Clamp(point.y, 0, mapHeight);
    const items: Phaser.GameObjects.GameObject[] = [];
    const bandLength = cellSize * edgeStyle.bandLengthRatio;
    const bandThickness = cellSize * edgeStyle.bandThicknessRatio;

    for (let index = 0; index < MAP_GUIDANCE_STYLE.edgeMarker.bandCount; index += 1) {
      const alpha = Math.max(edgeStyle.bandMinAlpha, edgeStyle.bandAlphaStart - index * edgeStyle.bandAlphaStep);
      const offset = cellSize * (MAP_GUIDANCE_STYLE.edgeMarker.bandOffsetStartRatio + index * edgeStyle.bandOffsetStepRatio);
      let band: Phaser.GameObjects.Rectangle;

      if (side === 'left') {
        band = this.add.rectangle(clampedX + offset, clampedY, bandLength, bandThickness, baseColor, alpha).setOrigin(0, 0.5);
      } else if (side === 'right') {
        band = this.add.rectangle(clampedX - offset, clampedY, bandLength, bandThickness, baseColor, alpha).setOrigin(1, 0.5);
      } else if (side === 'top') {
        band = this.add.rectangle(clampedX, clampedY + offset, bandThickness, bandLength, baseColor, alpha).setOrigin(0.5, 0);
      } else {
        band = this.add.rectangle(clampedX, clampedY - offset, bandThickness, bandLength, baseColor, alpha).setOrigin(0.5, 1);
      }

      items.push(band);
    }

    const coreOffset = cellSize * MAP_GUIDANCE_STYLE.edgeMarker.coreOffsetRatio;
    const coreX = side === 'left' ? clampedX + coreOffset : side === 'right' ? clampedX - coreOffset : clampedX;
    const coreY = side === 'top' ? clampedY + coreOffset : side === 'bottom' ? clampedY - coreOffset : clampedY;
    const socketSize = cellSize * MAP_GUIDANCE_STYLE.edgeMarker.socketSizeRatio;
    const socket = this.add.ellipse(coreX, coreY, socketSize, socketSize, baseColor, MAP_GUIDANCE_STYLE.edgeMarker.socketAlpha);
    socket.setStrokeStyle(2, coreColor, MAP_GUIDANCE_STYLE.edgeMarker.socketStrokeAlpha);
    items.push(socket);

    if (kind === 'entry') {
      const arrow = this.add.triangle(
        coreX,
        coreY,
        -cellSize * MAP_GUIDANCE_STYLE.edgeMarker.arrowWidthRatio,
        -cellSize * MAP_GUIDANCE_STYLE.edgeMarker.arrowHeightRatio,
        cellSize * MAP_GUIDANCE_STYLE.edgeMarker.arrowWidthRatio,
        0,
        -cellSize * MAP_GUIDANCE_STYLE.edgeMarker.arrowWidthRatio,
        cellSize * MAP_GUIDANCE_STYLE.edgeMarker.arrowHeightRatio,
        coreColor,
        MAP_GUIDANCE_STYLE.edgeMarker.arrowAlpha
      );
      arrow.setStrokeStyle(2, baseColor, MAP_GUIDANCE_STYLE.edgeMarker.arrowStrokeAlpha);
      arrow.setAngle(side === 'left' ? 0 : side === 'right' ? 180 : side === 'top' ? 90 : -90);
      const notchA = this.add.rectangle(
        coreX,
        coreY,
        cellSize * MAP_GUIDANCE_STYLE.edgeMarker.notchOuterWidthRatio,
        cellSize * MAP_GUIDANCE_STYLE.edgeMarker.notchOuterHeightRatio,
        baseColor,
        MAP_GUIDANCE_STYLE.edgeMarker.notchOuterAlpha
      );
      const notchB = this.add.rectangle(
        coreX,
        coreY,
        cellSize * MAP_GUIDANCE_STYLE.edgeMarker.notchOuterWidthRatio,
        cellSize * MAP_GUIDANCE_STYLE.edgeMarker.notchInnerHeightRatio,
        coreColor,
        MAP_GUIDANCE_STYLE.edgeMarker.notchInnerAlpha
      );
      notchA.setAngle(arrow.angle);
      notchB.setAngle(arrow.angle);
      items.push(notchA, notchB, arrow);
    } else {
      const diamondOuter = this.add.rectangle(
        coreX,
        coreY,
        cellSize * MAP_GUIDANCE_STYLE.edgeMarker.diamondOuterSizeRatio,
        cellSize * MAP_GUIDANCE_STYLE.edgeMarker.diamondOuterSizeRatio,
        baseColor,
        MAP_GUIDANCE_STYLE.edgeMarker.diamondOuterAlpha
      );
      diamondOuter.setAngle(45);
      const diamond = this.add.rectangle(
        coreX,
        coreY,
        cellSize * MAP_GUIDANCE_STYLE.edgeMarker.diamondSizeRatio,
        cellSize * MAP_GUIDANCE_STYLE.edgeMarker.diamondSizeRatio,
        coreColor,
        MAP_GUIDANCE_STYLE.edgeMarker.diamondAlpha
      );
      diamond.setAngle(45);
      diamond.setStrokeStyle(2, baseColor, MAP_GUIDANCE_STYLE.edgeMarker.diamondStrokeAlpha);
      const axisA = this.add.rectangle(
        coreX,
        coreY,
        cellSize * MAP_GUIDANCE_STYLE.edgeMarker.axisThinRatio,
        cellSize * MAP_GUIDANCE_STYLE.edgeMarker.axisLongRatio,
        baseColor,
        MAP_GUIDANCE_STYLE.edgeMarker.axisAlpha
      );
      const axisB = this.add.rectangle(
        coreX,
        coreY,
        cellSize * MAP_GUIDANCE_STYLE.edgeMarker.axisLongRatio,
        cellSize * MAP_GUIDANCE_STYLE.edgeMarker.axisThinRatio,
        baseColor,
        MAP_GUIDANCE_STYLE.edgeMarker.axisAlpha
      );
      items.push(diamondOuter, diamond, axisA, axisB);
    }

    const labelX =
      side === 'left'
        ? clampedX + cellSize * MAP_GUIDANCE_STYLE.edgeMarker.labelOffsetMainRatio
        : side === 'right'
          ? clampedX - cellSize * MAP_GUIDANCE_STYLE.edgeMarker.labelOffsetMainRatio
          : clampedX;
    const labelY =
      side === 'top'
        ? clampedY + cellSize * MAP_GUIDANCE_STYLE.edgeMarker.labelOffsetSideRatio
        : side === 'bottom'
          ? clampedY - cellSize * MAP_GUIDANCE_STYLE.edgeMarker.labelOffsetSideRatio
          : clampedY + cellSize * MAP_GUIDANCE_STYLE.edgeMarker.labelOffsetCenterRatio;
    const label = this.add.text(labelX, labelY, labelText, {
      fontFamily: UI_THEME.fontHeading,
      fontSize: `${MAP_GUIDANCE_STYLE.edgeMarker.labelFontSize}px`,
      color: kind === 'entry' ? COLOR_THEME.markers.entryCore : COLOR_THEME.markers.exitCore,
      stroke: UI_THEME.shadowStrong,
      strokeThickness: MAP_GUIDANCE_STYLE.edgeMarker.labelStrokeThickness,
      shadow: {
        offsetX: 0,
        offsetY: 0,
        color: kind === 'entry' ? COLOR_THEME.markers.entry : COLOR_THEME.markers.exit,
        blur: MAP_GUIDANCE_STYLE.edgeMarker.labelBlur,
        fill: true,
        stroke: false
      }
    });
    label.setOrigin(side === 'right' ? 1 : 0.5, side === 'bottom' ? 1 : 0.5);
    items.push(label);

    const container = this.add.container(0, 0, items);
    container.setDepth(VISUAL_LAYERS.path + 3);
    return container;
  }
  private createTowerVisual(tower: Tower): void {
    const isMachine = tower.kind === 'machineGun';
    const baseColor = isMachine ? 0x334155 : 0x5a2d18;
    const capColor = isMachine ? 0x90b4ce : 0xffa14c;
    const accentColor = isMachine ? 0x7dd3fc : 0xffd38a;
    const upgraded = tower.level >= 2;

    const shadow = this.add.ellipse(4, 18, 56, 16, 0x000000, 0.24);
    const aura = this.add.circle(0, 4, 32, accentColor, upgraded ? 0.16 : 0.08);
    aura.setStrokeStyle(2, accentColor, upgraded ? 0.52 : 0.32);
    const overdriveRing = this.add.arc(-2, 4, isMachine ? 38 : 36, 218, 326, false, accentColor, 0);
    overdriveRing.setStrokeStyle(2, accentColor, upgraded ? 0.74 : 0.2);
    overdriveRing.setVisible(upgraded);

    const basePlate = this.add.rectangle(0, 10, 54, 20, 0x111827, 0.92);
    basePlate.setStrokeStyle(2, 0x020617, 0.86);
    const turretRing = this.add.ellipse(0, 6, 48, 14, 0x0f172a, 0.95);
    turretRing.setStrokeStyle(2, accentColor, upgraded ? 0.52 : 0.34);

    const stabilizerLeft = this.add.rectangle(-18, 6, 9, 22, 0x1f2937, 0.96);
    stabilizerLeft.setStrokeStyle(1, accentColor, 0.5);
    stabilizerLeft.setAngle(-18);
    const stabilizerRight = this.add.rectangle(12, 8, 9, 22, 0x1f2937, 0.96);
    stabilizerRight.setStrokeStyle(1, accentColor, 0.46);
    stabilizerRight.setAngle(18);

    const shoulderLeft = this.add.triangle(-14, -2, -8, 6, 0, -10, 8, 6, 0x475569, 0.88);
    shoulderLeft.setAngle(-12);
    const shoulderRight = this.add.triangle(10, -2, -8, 6, 0, -10, 8, 6, 0x475569, 0.82);
    shoulderRight.setAngle(12);

    const turretDeck = this.add.rectangle(-2, 0, 44, 28, baseColor, 0.96);
    turretDeck.setStrokeStyle(3, 0x020617, 0.9);
    const base = turretDeck;

    const turretShield = this.add.ellipse(-2, -12, 32, 20, capColor, isMachine ? 0.72 : 0.84);
    turretShield.setStrokeStyle(2, 0xffffff, 0.38);
    const cap = turretShield;

    const core = this.add.circle(-2, -12, 6, isMachine ? 0xe0f2fe : 0xfff0c2, 0.96);
    core.setStrokeStyle(2, 0x111827, 0.62);

    const reactorRing = this.add.circle(-2, -12, 10, accentColor, 0);
    reactorRing.setStrokeStyle(2, accentColor, upgraded ? 0.76 : 0.5);
    reactorRing.setVisible(upgraded);

    const cannonHousing = this.add.rectangle(14, -8, isMachine ? 20 : 18, isMachine ? 14 : 16, 0x1f2937, 1);
    cannonHousing.setStrokeStyle(2, 0x020617, 0.92);
    const barrelBrace = this.add.rectangle(20, -2, 14, 6, 0x475569, 0.92);
    barrelBrace.setStrokeStyle(1, 0x020617, 0.72);

    const barrel = this.add.rectangle(31, -8, isMachine ? 28 : 24, isMachine ? 8 : 10, 0x0f172a, 1);
    barrel.setStrokeStyle(2, accentColor, 0.42);
    barrel.setAngle(isMachine ? -1 : -4);

    const secondaryBarrel = this.add.rectangle(26, 0, isMachine ? 22 : 18, isMachine ? 5 : 6, 0x475569, 0.95);
    secondaryBarrel.setStrokeStyle(1, 0x020617, 0.82);
    secondaryBarrel.setAngle(isMachine ? 0 : -8);
    secondaryBarrel.setVisible(upgraded);

    const ventLeft = this.add.rectangle(-11, 7, 8, 10, accentColor, upgraded ? 0.84 : 0.46);
    ventLeft.setStrokeStyle(1, 0x020617, 0.72);
    const ventRight = this.add.rectangle(3, 7, 8, 10, accentColor, upgraded ? 0.84 : 0.46);
    ventRight.setStrokeStyle(1, 0x020617, 0.72);

    const muzzle = this.add.circle(43, -8, isMachine ? 4 : 5, isMachine ? 0xe0f2fe : 0xfff0cf, 0.96);
    muzzle.setStrokeStyle(2, 0xffffff, 0.5);

    const levelText = this.add.text(-16, -30, `LV.${tower.level}`, {
      fontFamily: UI_THEME.fontBody,
      fontSize: '15px',
      color: '#F8FAFC',
      stroke: '#020617',
      strokeThickness: 3
    });
    levelText.setOrigin(0.5, 0.5);

    const container = this.add.container(tower.x, tower.y, [
      shadow,
      aura,
      overdriveRing,
      basePlate,
      turretRing,
      stabilizerLeft,
      stabilizerRight,
      shoulderLeft,
      shoulderRight,
      base,
      cap,
      ventLeft,
      ventRight,
      core,
      reactorRing,
      cannonHousing,
      barrelBrace,
      barrel,
      secondaryBarrel,
      muzzle,
      levelText
    ]);
    container.setDepth(VISUAL_LAYERS.towers);

    this.towerVisuals.set(tower.id, {
      container,
      aura,
      overdriveRing,
      shadow,
      base,
      cap,
      barrel,
      secondaryBarrel,
      muzzle,
      core,
      reactorRing,
      stabilizerLeft,
      stabilizerRight,
      levelText
    });
  }

  private createEnemyVisual(enemy: Enemy): void {
    const radius = enemy.isBoss ? 24 : 16;
    const bodyColor = Number.parseInt(getEnemyBodyColorByRatio(enemy.healthRatio()).slice(1), 16);
    const headColor = this.lightenColor(bodyColor, 18);
    const limbColor = enemy.isBoss ? 0x2d0a08 : 0x341015;
    const shellEdge = enemy.isBoss ? 0x51140f : 0x4d0f14;
    const shadow = this.add.ellipse(0, radius + 10, radius * 2.3, 12, 0x000000, 0.26);

    const antennaLeft = this.add.line(-radius * 0.08, -radius * 1.02, 0, 0, -radius * 0.9, -radius * 1.38, limbColor, 0.92);
    antennaLeft.setLineWidth(3, 3);
    const rearTentacleLeft = antennaLeft;
    const antennaRight = this.add.line(radius * 0.08, -radius * 1.02, 0, 0, radius * 0.9, -radius * 1.38, limbColor, 0.92);
    antennaRight.setLineWidth(3, 3);
    const rearTentacleRight = antennaRight;

    const tailFan = this.add.line(0, radius * 0.74, 0, 0, 0, radius * 1.24, limbColor, 0.86);
    tailFan.setLineWidth(4, 4);
    const tail = tailFan;

    const clawLeft = this.add.rectangle(-radius * 1.02, -radius * 0.12, 6, radius * 1.08, limbColor, 0.96);
    clawLeft.setAngle(-68);
    const armLeft = clawLeft;
    const clawRight = this.add.rectangle(radius * 1.02, -radius * 0.12, 6, radius * 1.08, limbColor, 0.96);
    clawRight.setAngle(68);
    const armRight = clawRight;

    const pincerLeft = this.add.triangle(-radius * 1.26, -radius * 0.54, -4, 4, 0, -8, 4, 4, limbColor, 0.94);
    pincerLeft.setAngle(-28);
    const pincerRight = this.add.triangle(radius * 1.26, -radius * 0.54, -4, 4, 0, -8, 4, 4, limbColor, 0.94);
    pincerRight.setAngle(28);

    const legLeft = this.add.rectangle(-radius * 0.62, radius * 0.88, 4, radius * 0.96, limbColor, 0.94);
    legLeft.setAngle(34);
    const legRight = this.add.rectangle(radius * 0.62, radius * 0.88, 4, radius * 0.96, limbColor, 0.94);
    legRight.setAngle(-34);

    const shellPlate = this.add.circle(0, 4, radius, bodyColor, 1);
    shellPlate.setScale(enemy.isBoss ? 1.3 : 1.22, enemy.isBoss ? 1.02 : 0.9);
    shellPlate.setStrokeStyle(3, shellEdge, 0.74);
    const body = shellPlate;

    const coreGlow = this.add.circle(0, 6, radius * 0.44, 0xf46b4c, enemy.isBoss ? 0.28 : 0.18);
    coreGlow.setScale(1.12, 0.72);
    const spine = this.add.triangle(0, -radius * 0.24, -radius * 0.26, radius * 0.36, 0, -radius * 0.88, radius * 0.26, radius * 0.36, 0x74302a, 0.46);
    const ribLeft = this.add.triangle(-radius * 0.5, 6, -2, -8, -14, 4, 4, 10, 0x2d070a, 0.58);
    ribLeft.setAngle(-18);
    const ribRight = this.add.triangle(radius * 0.5, 6, -2, -8, -14, 4, 4, 10, 0x2d070a, 0.58);
    ribRight.setAngle(198);

    const head = this.add.circle(0, -radius * 0.82, Math.max(9, radius * 0.56), headColor, 1);
    head.setScale(0.96, 0.78);
    head.setStrokeStyle(2, shellEdge, 0.55);
    const jaw = this.add.triangle(0, -radius * 0.56, -radius * 0.26, -2, 0, radius * 0.26, radius * 0.26, -2, 0x2d070a, 0.84);

    const eyeOffsetX = Math.max(4, radius * 0.18);
    const eyeOffsetY = -radius * 1.02;
    const eyeLeft = this.add.circle(-eyeOffsetX, eyeOffsetY, 2.6, 0xfff2d8, 1);
    const eyeRight = this.add.circle(eyeOffsetX, eyeOffsetY, 2.6, 0xfff2d8, 1);

    const healthBg = this.add.rectangle(0, -radius - 12, radius * 2 + 4, 6, 0x000000, 0.55);
    healthBg.setOrigin(0.5);
    const healthFill = this.add.rectangle(-radius, -radius - 12, radius * 2, 6, 0x2ecc71, 1);
    healthFill.setOrigin(0, 0.5);

    const debuffRing = this.add.circle(0, 0, radius + 10, 0xff8a3d, 0.07);
    debuffRing.setStrokeStyle(2, 0xffd5a8, 0.72);
    debuffRing.setVisible(false);
    const debuffLabel = this.add.text(0, -radius - 24, 'BURN', {
      fontFamily: UI_THEME.fontBody,
      fontSize: '12px',
      color: '#FFDDB3',
      stroke: '#2D1300',
      strokeThickness: 2
    });
    debuffLabel.setOrigin(0.5);
    debuffLabel.setVisible(false);

    const container = this.add.container(enemy.x, enemy.y, [
      shadow,
      rearTentacleLeft,
      rearTentacleRight,
      tail,
      armLeft,
      armRight,
      pincerLeft,
      pincerRight,
      legLeft,
      legRight,
      debuffRing,
      body,
      coreGlow,
      spine,
      ribLeft,
      ribRight,
      jaw,
      head,
      eyeLeft,
      eyeRight,
      healthBg,
      healthFill,
      debuffLabel
    ]);
    container.setDepth(VISUAL_LAYERS.enemies);

    this.enemyVisuals.set(enemy.id, {
      container,
      shadow,
      rearTentacleLeft,
      rearTentacleRight,
      tail,
      armLeft,
      armRight,
      legLeft,
      legRight,
      body,
      coreGlow,
      spine,
      ribLeft,
      ribRight,
      head,
      jaw,
      eyeLeft,
      eyeRight,
      healthBg,
      healthFill,
      debuffRing,
      debuffLabel
    });
  }

  private refreshVisuals(): void {
    const now = this.time.now;
    for (const tower of this.towers) {
      const view = this.towerVisuals.get(tower.id);
      if (!view) {
        continue;
      }
      view.levelText.setText(`LV.${tower.level}`);
      const upgraded = tower.level >= 2;
      const overdrivePulse = 0.94 + Math.abs(Math.sin(now / 220 + tower.x / 120)) * 0.2;
      view.aura.setScale(upgraded ? overdrivePulse * 1.08 : 1);
      view.aura.setAlpha(upgraded ? 0.2 + Math.abs(Math.sin(now / 180 + tower.y / 140)) * 0.12 : 0.12);
      view.overdriveRing.setVisible(upgraded);
      view.secondaryBarrel.setVisible(upgraded);
      view.reactorRing.setVisible(upgraded);
      view.stabilizerLeft.setVisible(upgraded);
      view.stabilizerRight.setVisible(upgraded);
      view.shadow.setScale(upgraded ? 1.06 : 1, upgraded ? 1.04 : 1);
      view.barrel.setY(upgraded ? -10 : -8);
      view.secondaryBarrel.setAlpha(upgraded ? 0.94 : 0);
      view.overdriveRing.setAlpha(upgraded ? 0.48 + Math.abs(Math.sin(now / 160 + tower.x / 100)) * 0.22 : 0);
      view.overdriveRing.setScale(upgraded ? overdrivePulse : 1);
      view.overdriveRing.setAngle((now / 6) % 360);
      view.reactorRing.setAlpha(upgraded ? 0.82 : 0);
      view.reactorRing.setAngle((now / (upgraded ? 6 : 10)) % 360);
      view.core.setScale(upgraded ? 1.12 : 1);
      view.core.setAlpha(upgraded ? 1 : 0.95);
      view.stabilizerLeft.setAlpha(upgraded ? 0.92 : 0);
      view.stabilizerRight.setAlpha(upgraded ? 0.92 : 0);
    }

    for (const enemy of this.enemies) {
      const view = this.enemyVisuals.get(enemy.id);
      if (!view) {
        continue;
      }
      view.container.setPosition(enemy.x, enemy.y);
      const radius = enemy.isBoss ? 24 : 16;
      view.healthBg.setPosition(0, -radius - 12);
      view.healthFill.setPosition(-radius, -radius - 12);
      view.healthFill.width = Math.max(0, radius * 2 * enemy.healthRatio());
      const healthColor = Number.parseInt(getHealthColorByRatio(enemy.healthRatio()).slice(1), 16);
      const bodyColor = Number.parseInt(getEnemyBodyColorByRatio(enemy.healthRatio()).slice(1), 16);
      view.healthFill.setFillStyle(healthColor, 1);
      view.body.setFillStyle(bodyColor, 1);
      view.head.setFillStyle(this.lightenColor(bodyColor, 18), 1);

      const stridePhase = enemy.pathProgress / 18 + (enemy.isBoss ? 0.6 : 0);
      const swing = Math.sin(stridePhase);
      const tentacleSwing = Math.cos(stridePhase * 0.85);
      const torsoBob = swing * ENEMY_VISUAL_FX.torsoBobPx;
      view.shadow.setScale(1 + Math.abs(swing) * 0.08, 1 - Math.abs(swing) * 0.05);
      view.body.setY(4 + torsoBob);
      view.coreGlow.setY(6 + torsoBob * 0.7);
      view.coreGlow.setAlpha((enemy.isBoss ? 0.28 : 0.18) + Math.abs(swing) * 0.06);
      view.spine.setY(-radius * 0.24 + torsoBob * 0.4);
      view.ribLeft.setY(6 + torsoBob * 0.35);
      view.ribRight.setY(6 + torsoBob * 0.35);
      view.head.setPosition(0, -radius * 0.82 + torsoBob * 0.18);
      view.jaw.setPosition(0, -radius * 0.56 + torsoBob * 0.2);
      view.eyeLeft.setPosition(-Math.max(4, radius * 0.18), -radius * 1.02 + torsoBob * 0.08);
      view.eyeRight.setPosition(Math.max(4, radius * 0.18), -radius * 1.02 + torsoBob * 0.08);
      view.eyeLeft.setAlpha(0.84 + Math.abs(Math.sin(now / 140 + stridePhase)) * ENEMY_VISUAL_FX.eyePulseAlpha);
      view.eyeRight.setAlpha(0.84 + Math.abs(Math.sin(now / 140 + stridePhase + 0.5)) * ENEMY_VISUAL_FX.eyePulseAlpha);
      view.rearTentacleLeft.setAngle(-28 + tentacleSwing * ENEMY_VISUAL_FX.tentacleSwingDeg);
      view.rearTentacleRight.setAngle(28 - tentacleSwing * ENEMY_VISUAL_FX.tentacleSwingDeg);
      view.tail.setAngle(Math.sin(stridePhase * 0.92) * (ENEMY_VISUAL_FX.tentacleSwingDeg - 5));
      view.armLeft.setAngle(-68 - swing * (ENEMY_VISUAL_FX.limbSwingDeg + 4));
      view.armRight.setAngle(68 + swing * (ENEMY_VISUAL_FX.limbSwingDeg + 4));
      view.legLeft.setAngle(34 + swing * (ENEMY_VISUAL_FX.limbSwingDeg - 1));
      view.legRight.setAngle(-34 - swing * (ENEMY_VISUAL_FX.limbSwingDeg - 1));

      const debuffUntil = this.enemyDebuffUntil.get(enemy.id) ?? 0;
      const burning = debuffUntil > now;
      view.debuffRing.setVisible(burning);
      view.debuffLabel.setVisible(burning);
      if (burning) {
        const pulse = 1 + Math.sin(now / 90) * 0.08;
        view.debuffRing.setScale(pulse);
        view.debuffRing.setAlpha(0.18 + Math.sin(now / 120) * 0.04);
        view.debuffLabel.setScale(1 + Math.sin(now / 120) * 0.04);
        view.body.setStrokeStyle(3, 0xff8a3d, 0.95);
        view.coreGlow.setFillStyle(0xff8a3d, 0.24 + Math.abs(Math.sin(now / 120)) * 0.1);
        view.eyeLeft.setFillStyle(0xffd8a8, 1);
        view.eyeRight.setFillStyle(0xffd8a8, 1);
      } else {
        view.body.setStrokeStyle(3, 0x4d0f14, 0.7);
        view.coreGlow.setFillStyle(0xf46b4c, enemy.isBoss ? 0.26 : 0.18);
        view.eyeLeft.setFillStyle(0xfff2d8, 1);
        view.eyeRight.setFillStyle(0xfff2d8, 1);
        if (debuffUntil > 0) {
          this.enemyDebuffUntil.delete(enemy.id);
        }
      }
    }

    this.updateSelectedTowerRing();
  }

  private cleanupEntities(): void {
    this.enemies = this.enemies.filter((enemy) => {
      if (!enemy.isDead) {
        return true;
      }

      const view = this.enemyVisuals.get(enemy.id);
      if (view) {
        view.idleTween?.stop();
        view.container.destroy(true);
        this.enemyVisuals.delete(enemy.id);
      }
      this.enemyDebuffUntil.delete(enemy.id);
      return false;
    });
  }

  private processEffects(): void {
    const events = this.effectManager.drain();
    for (const event of events) {
      switch (event.type) {
        case 'tower-build':
          if (typeof event.payload?.x === 'number' && typeof event.payload?.y === 'number') {
            const pulse = this.add.circle(event.payload.x, event.payload.y, 12, 0xffffff, 0.34);
            const pulseSoft = this.add.circle(event.payload.x, event.payload.y, 18, Number.parseInt(COLOR_THEME.buildPreview.valid.slice(1), 16), 0.24);
            pulse.setDepth(VISUAL_LAYERS.floatingText);
            pulseSoft.setDepth(VISUAL_LAYERS.floatingText - 1);
            this.tweens.add({
              targets: pulse,
              radius: 42,
              alpha: 0,
              duration: 260,
              ease: 'Quad.easeOut',
              onComplete: () => pulse.destroy()
            });
            this.tweens.add({
              targets: pulseSoft,
              radius: 54,
              alpha: 0,
              duration: 300,
              ease: 'Quad.easeOut',
              onComplete: () => pulseSoft.destroy()
            });
          }
          if (!this.reducedMotion) {
            this.cameras.main.shake(100, FX_TUNING.camera.buildShake);
          }
          break;
        case 'tower-upgrade':
          if (typeof event.payload?.x === 'number' && typeof event.payload?.y === 'number') {
            const ring = this.add.circle(event.payload.x, event.payload.y, 22, 0xffffff, 0);
            ring.setStrokeStyle(3, Number.parseInt(COLOR_THEME.secondary.coinYellow.slice(1), 16), 0.82);
            ring.setDepth(VISUAL_LAYERS.floatingText + 1);
            const shock = this.add.circle(event.payload.x, event.payload.y, 14, Number.parseInt(COLOR_THEME.primary.ctaOrange.slice(1), 16), 0.24);
            shock.setDepth(VISUAL_LAYERS.floatingText);
            this.tweens.add({
              targets: ring,
              radius: 62,
              alpha: 0,
              duration: 320,
              ease: 'Quad.easeOut',
              onComplete: () => ring.destroy()
            });
            this.tweens.add({
              targets: shock,
              radius: 48,
              alpha: 0,
              duration: 280,
              ease: 'Quad.easeOut',
              onComplete: () => shock.destroy()
            });

            for (let index = 0; index < 6; index += 1) {
              const angle = Phaser.Math.DegToRad(index * 60);
              const shard = this.add.rectangle(event.payload.x, event.payload.y, 4, 18, Number.parseInt(COLOR_THEME.secondary.coinYellow.slice(1), 16), 0.9);
              shard.setRotation(angle);
              shard.setDepth(VISUAL_LAYERS.floatingText + 2);
              this.tweens.add({
                targets: shard,
                x: event.payload.x + Math.cos(angle) * 34,
                y: event.payload.y + Math.sin(angle) * 34,
                alpha: 0,
                scaleY: 0.3,
                duration: 220,
                ease: 'Quad.easeOut',
                onComplete: () => shard.destroy()
              });
            }
          }
          if (!this.reducedMotion) {
            this.cameras.main.shake(120, FX_TUNING.camera.buildShake * 1.3);
          }
          break;
        case 'tower-shoot':
          if (typeof event.payload?.towerId === 'string') {
            const payload = event.payload as {
              towerId: string;
              towerKind?: TowerKind;
              targetId?: string;
              targetIds?: string[];
            };
            this.playTowerShootFeedback(payload.towerId);
            this.playProjectileEffects(payload.towerId, payload.towerKind, payload.targetIds ?? []);
          }
          break;
        case 'enemy-hit':
          if (event.payload?.enemyId && typeof event.payload.enemyId === 'string') {
            const enemy = this.enemies.find((item) => item.id === event.payload?.enemyId);
            if (enemy) {
              const damageValue = Number(event.payload?.damage ?? 0);
              const damage = Number.isFinite(damageValue) && damageValue > 0 ? Math.floor(damageValue) : 0;
              const isFlameHit = event.payload?.towerKind === 'flame';
              this.floatingText.show(enemy.x, enemy.y - 20, damage > 0 ? `-${damage}` : '-', isFlameHit ? '#FF7F7F' : '#FFFFFF');
              this.playEnemyHitFeedback(enemy, isFlameHit);
            }
          }
          break;
        case 'coin-fly':
          if (event.payload?.reward && typeof event.payload.reward === 'number') {
            const startX = typeof event.payload?.x === 'number' ? event.payload.x : this.scale.width * 0.55;
            const startY = typeof event.payload?.y === 'number' ? event.payload.y : this.scale.height * 0.22;
            this.playGoldFlyEffect(startX, startY, event.payload.reward);
          } else {
            EVENT_BUS.emit(EVENTS.HUD_COIN_PULSE);
          }
          break;
        case 'enemy-pop':
          if (typeof event.payload?.x === 'number' && typeof event.payload?.y === 'number') {
            const isBoss = event.payload?.isBoss === true;
            for (let i = 0; i < ENEMY_VISUAL_FX.deathMistCount + (isBoss ? 2 : 0); i += 1) {
              const mist = this.add.circle(event.payload.x, event.payload.y, isBoss ? ENEMY_CONTACT_STYLE.deathBurst.mistBossRadius : ENEMY_CONTACT_STYLE.deathBurst.mistRadius, 0x2b090b, ENEMY_CONTACT_STYLE.deathBurst.mistAlpha);
              mist.setDepth(VISUAL_LAYERS.floatingText - 1);
              this.tweens.add({
                targets: mist,
                x: event.payload.x + Phaser.Math.Between(-ENEMY_CONTACT_STYLE.deathBurst.mistOffsetX, ENEMY_CONTACT_STYLE.deathBurst.mistOffsetX),
                y: event.payload.y + Phaser.Math.Between(-ENEMY_CONTACT_STYLE.deathBurst.mistOffsetYUp, ENEMY_CONTACT_STYLE.deathBurst.mistOffsetYDown),
                scaleX: ENEMY_CONTACT_STYLE.deathBurst.mistScaleX,
                scaleY: ENEMY_CONTACT_STYLE.deathBurst.mistScaleY,
                alpha: 0,
                duration: isBoss ? ENEMY_CONTACT_STYLE.deathBurst.mistBossDurationMs : ENEMY_CONTACT_STYLE.deathBurst.mistDurationMs,
                ease: 'Sine.easeOut',
                onComplete: () => mist.destroy()
              });
            }
            for (let i = 0; i < ENEMY_VISUAL_FX.deathShardCount + (isBoss ? 2 : 0); i += 1) {
              const spark = this.add.rectangle(event.payload.x, event.payload.y, isBoss ? ENEMY_CONTACT_STYLE.deathBurst.shardBossWidth : ENEMY_CONTACT_STYLE.deathBurst.shardWidth, isBoss ? ENEMY_CONTACT_STYLE.deathBurst.shardBossHeight : ENEMY_CONTACT_STYLE.deathBurst.shardHeight, i % 2 === 0 ? 0xffa7a7 : 0x4d0f14, ENEMY_CONTACT_STYLE.deathBurst.shardAlpha);
              spark.setRotation(Phaser.Math.FloatBetween(-1.2, 1.2));
              spark.setDepth(VISUAL_LAYERS.floatingText);
              const offsetX = Phaser.Math.Between(-ENEMY_CONTACT_STYLE.deathBurst.shardOffsetX, ENEMY_CONTACT_STYLE.deathBurst.shardOffsetX);
              const offsetY = Phaser.Math.Between(-ENEMY_CONTACT_STYLE.deathBurst.shardOffsetYUp, ENEMY_CONTACT_STYLE.deathBurst.shardOffsetYDown);
              this.tweens.add({
                targets: spark,
                x: event.payload.x + offsetX,
                y: event.payload.y + offsetY,
                scaleX: ENEMY_CONTACT_STYLE.deathBurst.shardScaleX,
                scaleY: 0.2,
                alpha: 0,
                duration: isBoss ? ENEMY_CONTACT_STYLE.deathBurst.shardBossDurationMs : ENEMY_CONTACT_STYLE.deathBurst.shardDurationMs,
                ease: 'Sine.easeOut',
                onComplete: () => spark.destroy()
              });
            }
            const burning =
              typeof event.payload?.enemyId === 'string' && (this.enemyDebuffUntil.get(event.payload.enemyId) ?? 0) > this.time.now;
            this.spawnEnemyRemains(event.payload.x, event.payload.y, isBoss, burning);
            if (!this.reducedMotion && isBoss) {
              this.cameras.main.shake(120, FX_TUNING.camera.bossShake);
            }
          }
          break;
        case 'enemy-spawn':
          if (typeof event.payload?.x === 'number' && typeof event.payload?.y === 'number') {
            const spawnPulse = this.add.circle(
              event.payload.x,
              event.payload.y,
              event.payload?.isBoss === true ? ENEMY_CONTACT_STYLE.spawnPulse.bossRadius : ENEMY_CONTACT_STYLE.spawnPulse.normalRadius,
              Number.parseInt(COLOR_THEME.markers.entry.slice(1), 16),
              ENEMY_CONTACT_STYLE.spawnPulse.fillAlpha
            );
            spawnPulse.setStrokeStyle(2, Number.parseInt(COLOR_THEME.markers.entryCore.slice(1), 16), ENEMY_CONTACT_STYLE.spawnPulse.strokeAlpha);
            spawnPulse.setDepth(VISUAL_LAYERS.projectiles);
            this.tweens.add({
              targets: spawnPulse,
              radius: event.payload?.isBoss === true ? ENEMY_CONTACT_STYLE.spawnPulse.bossExpandRadius : ENEMY_CONTACT_STYLE.spawnPulse.expandRadius,
              alpha: 0,
              duration: ENEMY_CONTACT_STYLE.spawnPulse.durationMs,
              ease: 'Quad.easeOut',
              onComplete: () => spawnPulse.destroy()
            });
          }
          break;
        case 'base-hit':
          if (!this.reducedMotion) {
            this.cameras.main.shake(200, FX_TUNING.camera.baseHitShake);
          }
          break;
        case 'boss-warning':
          if (!this.reducedMotion) {
            this.cameras.main.flash(300, 255, 80, 80);
          }
          break;
        case 'button-error':
          if (!this.reducedMotion) {
            this.cameras.main.shake(60, 0.0015);
          }
          break;
        default:
          break;
      }
    }
  }

  private playTowerShootFeedback(towerId: string): void {
    const towerView = this.towerVisuals.get(towerId);
    if (!towerView) {
      return;
    }
    const tower = this.towers.find((item) => item.id === towerId);
    const upgradedShot = (tower?.level ?? 0) >= 2;
    const shotAccent =
      tower?.kind === 'flame'
        ? Number.parseInt(COLOR_THEME.projectiles.flame.slice(1), 16)
        : Number.parseInt(COLOR_THEME.projectiles.machineTrail.slice(1), 16);

    const recoilTargets = [towerView.barrel, towerView.muzzle, towerView.secondaryBarrel].filter((target) => target.visible);
    this.tweens.add({
      targets: recoilTargets,
      x: upgradedShot ? '-=4' : '-=3',
      duration: upgradedShot ? 54 : 70,
      yoyo: true,
      ease: 'Quad.easeOut'
    });
    this.tweens.add({
      targets: towerView.container,
      scaleX: upgradedShot ? 1.06 : 1.04,
      scaleY: upgradedShot ? 0.94 : 0.96,
      duration: upgradedShot ? 72 : 90,
      yoyo: true,
      ease: 'Sine.easeOut'
    });

    if (towerView.reactorRing.visible) {
      this.tweens.add({
        targets: towerView.reactorRing,
        scaleX: 1.18,
        scaleY: 1.18,
        alpha: 0.18,
        duration: 110,
        yoyo: true,
        ease: 'Quad.easeOut'
      });
    }

    if (upgradedShot) {
      const overdrivePulse = this.add.circle(
        towerView.container.x - 2,
        towerView.container.y + 4,
        tower?.kind === 'flame' ? 40 : 36,
        shotAccent,
        0.08
      );
      overdrivePulse.setStrokeStyle(3, shotAccent, 0.78);
      overdrivePulse.setDepth(VISUAL_LAYERS.projectiles);
      this.tweens.add({
        targets: overdrivePulse,
        scaleX: 1.18,
        scaleY: 1.18,
        alpha: 0,
        duration: 120,
        ease: 'Quad.easeOut',
        onComplete: () => overdrivePulse.destroy()
      });
    }

    const flash = this.add.circle(
      towerView.container.x + COMBAT_FEEDBACK_STYLE.muzzleFlash.offsetX,
      towerView.container.y + COMBAT_FEEDBACK_STYLE.muzzleFlash.offsetY,
      upgradedShot ? COMBAT_FEEDBACK_STYLE.muzzleFlash.radius + 2 : COMBAT_FEEDBACK_STYLE.muzzleFlash.radius,
      0xfff2c9,
      COMBAT_FEEDBACK_STYLE.muzzleFlash.alpha
    );
    flash.setDepth(VISUAL_LAYERS.projectiles + 1);
    this.tweens.add({
      targets: flash,
      scaleX: upgradedShot ? COMBAT_FEEDBACK_STYLE.muzzleFlash.scale + 0.16 : COMBAT_FEEDBACK_STYLE.muzzleFlash.scale,
      scaleY: upgradedShot ? COMBAT_FEEDBACK_STYLE.muzzleFlash.scale + 0.16 : COMBAT_FEEDBACK_STYLE.muzzleFlash.scale,
      alpha: 0,
      duration: upgradedShot ? Math.max(70, COMBAT_FEEDBACK_STYLE.muzzleFlash.durationMs - 18) : COMBAT_FEEDBACK_STYLE.muzzleFlash.durationMs,
      ease: 'Quad.easeOut',
      onComplete: () => flash.destroy()
    });
  }

  private playProjectileEffects(towerId: string, towerKind: TowerKind | undefined, targetIds: string[]): void {
    const towerView = this.towerVisuals.get(towerId);
    if (!towerView) {
      return;
    }
    const tower = this.towers.find((item) => item.id === towerId);
    const upgradedShot = (tower?.level ?? 0) >= 2;
    const originX = towerView.container.x + 26;
    const originY = towerView.container.y - 7;
    const targetViews = targetIds
      .map((targetId) => this.enemyVisuals.get(targetId))
      .filter((view): view is EnemyVisual => Boolean(view));

    if (targetViews.length === 0) {
      return;
    }

    if (towerKind === 'flame') {
      for (const targetView of targetViews) {
        const ribbonCount = FX_TUNING.projectiles.flame.ribbonCount + (upgradedShot ? 2 : 0);
        for (let ribbonIndex = 0; ribbonIndex < ribbonCount; ribbonIndex += 1) {
          const width = Math.max(1.6, 5 - ribbonIndex * 1.2);
          const targetOffsetX = ribbonIndex === 0 ? 0 : Phaser.Math.Between(-10, 10);
          const targetOffsetY = ribbonIndex === 0 ? 0 : Phaser.Math.Between(-10, 10);
          const flameBeam = this.add.line(
            0,
            0,
            originX,
            originY,
            targetView.container.x + targetOffsetX,
            targetView.container.y + targetOffsetY,
            Number.parseInt(COLOR_THEME.projectiles.flame.slice(1), 16),
            Math.max(0.28, 0.92 - ribbonIndex * 0.18)
          );
          flameBeam.setLineWidth(width, 1.2);
          flameBeam.setDepth(VISUAL_LAYERS.projectiles);
          this.tweens.add({
            targets: flameBeam,
            alpha: 0,
            duration: (upgradedShot ? FX_TUNING.projectiles.flame.beamDurationMs + 28 : FX_TUNING.projectiles.flame.beamDurationMs) + ribbonIndex * 18,
            ease: 'Sine.easeOut',
            onComplete: () => flameBeam.destroy()
          });
        }

        const emberCount = FX_TUNING.projectiles.flame.emberCount + (upgradedShot ? 3 : 0);
        for (let i = 0; i < emberCount; i += 1) {
          const ember = this.add.circle(originX, originY, Phaser.Math.Between(2, 4), Number.parseInt(COLOR_THEME.projectiles.impact.slice(1), 16), 0.9);
          ember.setDepth(VISUAL_LAYERS.projectiles);
          const tx = Phaser.Math.Linear(originX, targetView.container.x, Phaser.Math.FloatBetween(0.35, 1));
          const ty = Phaser.Math.Linear(originY, targetView.container.y, Phaser.Math.FloatBetween(0.35, 1));
          this.tweens.add({
            targets: ember,
            x: tx + Phaser.Math.Between(-8, 8),
            y: ty + Phaser.Math.Between(-8, 8),
            alpha: 0,
            duration: Phaser.Math.Between(
              FX_TUNING.projectiles.flame.emberMinDurationMs,
              FX_TUNING.projectiles.flame.emberMaxDurationMs
            ),
            ease: 'Sine.easeOut',
            onComplete: () => ember.destroy()
          });
        }

        this.spawnScorchResidue(targetView.container.x, targetView.container.y + 6);
      }
      return;
    }

    const primaryTarget = targetViews[0];
    const projectile = this.add.circle(originX, originY, 4, Number.parseInt(COLOR_THEME.projectiles.machine.slice(1), 16), 0.96);
    projectile.setDepth(VISUAL_LAYERS.projectiles + 1);
    projectile.setStrokeStyle(1, 0xffffff, 0.88);

    const angle = Phaser.Math.Angle.Between(originX, originY, primaryTarget.container.x, primaryTarget.container.y);
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    const echoTrailCount = FX_TUNING.projectiles.machine.echoTrailCount + (upgradedShot ? 2 : 0);
    for (let index = 0; index < echoTrailCount; index += 1) {
      const tracer = this.add.rectangle(
        originX - dirX * index * 9,
        originY - dirY * index * 9,
        16 - index * 3,
        3,
        Number.parseInt(COLOR_THEME.projectiles.machineTrail.slice(1), 16),
        0.7 - index * 0.18
      );
      tracer.setRotation(angle);
      tracer.setDepth(VISUAL_LAYERS.projectiles);
      this.tweens.add({
        targets: tracer,
        alpha: 0,
        scaleX: 0.5,
        duration: 90 + index * 24,
        ease: 'Quad.easeOut',
        onComplete: () => tracer.destroy()
      });
    }

    if (upgradedShot) {
      const secondaryTracer = this.add.line(
        0,
        0,
        originX - 4,
        originY + 8,
        primaryTarget.container.x,
        primaryTarget.container.y + 3,
        Number.parseInt(COLOR_THEME.projectiles.machineTrail.slice(1), 16),
        0.82
      );
      secondaryTracer.setLineWidth(3, 1.4);
      secondaryTracer.setDepth(VISUAL_LAYERS.projectiles);
      this.tweens.add({
        targets: secondaryTracer,
        alpha: 0,
        duration: 110,
        ease: 'Quad.easeOut',
        onComplete: () => secondaryTracer.destroy()
      });
    }

    let tick = 0;
    const duration = Phaser.Math.Clamp(
      Math.hypot(primaryTarget.container.x - originX, primaryTarget.container.y - originY) * FX_TUNING.projectiles.machine.speedFactor * (upgradedShot ? 0.82 : 1),
      FX_TUNING.projectiles.machine.minFlightMs,
      FX_TUNING.projectiles.machine.maxFlightMs
    );

    this.tweens.add({
      targets: projectile,
      x: primaryTarget.container.x,
      y: primaryTarget.container.y,
      duration,
      ease: 'Linear',
      onUpdate: () => {
        tick += 1;
        if (tick % FX_TUNING.projectiles.machine.trailTickStride !== 0) {
          return;
        }
        const trail = this.add.circle(projectile.x, projectile.y, 2.6, Number.parseInt(COLOR_THEME.projectiles.machineTrail.slice(1), 16), 0.56);
        trail.setDepth(VISUAL_LAYERS.projectiles);
        this.tweens.add({
          targets: trail,
          alpha: 0,
          scaleX: 0.5,
          scaleY: 0.5,
          duration: FX_TUNING.projectiles.machine.trailDurationMs,
          ease: 'Quad.easeOut',
          onComplete: () => trail.destroy()
        });
      },
      onComplete: () => {
        projectile.destroy();
        const impact = this.add.circle(primaryTarget.container.x, primaryTarget.container.y, 10, Number.parseInt(COLOR_THEME.projectiles.impact.slice(1), 16), 0.36);
        impact.setDepth(VISUAL_LAYERS.projectiles + 1);
        this.tweens.add({
          targets: impact,
          radius: 24,
          alpha: 0,
          duration: 120,
          ease: 'Quad.easeOut',
          onComplete: () => impact.destroy()
        });

        for (let index = 0; index < FX_TUNING.projectiles.machine.impactEchoCount; index += 1) {
          const echo = this.add.circle(
            primaryTarget.container.x,
            primaryTarget.container.y,
            8 + index * 4,
            Number.parseInt(COLOR_THEME.projectiles.impact.slice(1), 16),
            0
          );
          echo.setStrokeStyle(2, Number.parseInt(COLOR_THEME.projectiles.machineTrail.slice(1), 16), 0.72 - index * 0.18);
          echo.setDepth(VISUAL_LAYERS.projectiles + 1);
          this.tweens.add({
            targets: echo,
            radius: 22 + index * 10,
            alpha: 0,
            duration: 90 + index * 38,
            ease: 'Quad.easeOut',
            onComplete: () => echo.destroy()
          });
        }

        for (let index = 0; index < FX_TUNING.projectiles.machine.impactShardCount; index += 1) {
          const shardAngle = Phaser.Math.DegToRad(index * (360 / FX_TUNING.projectiles.machine.impactShardCount));
          const shard = this.add.rectangle(primaryTarget.container.x, primaryTarget.container.y, 3, 12, Number.parseInt(COLOR_THEME.projectiles.impact.slice(1), 16), 0.86);
          shard.setRotation(shardAngle);
          shard.setDepth(VISUAL_LAYERS.projectiles + 1);
          this.tweens.add({
            targets: shard,
            x: primaryTarget.container.x + Math.cos(shardAngle) * 18,
            y: primaryTarget.container.y + Math.sin(shardAngle) * 18,
            alpha: 0,
            scaleY: 0.3,
            duration: 110,
            ease: 'Quad.easeOut',
            onComplete: () => shard.destroy()
          });
        }
      }
    });
  }

  private playEnemyHitFeedback(enemy: Enemy, isFlameHit: boolean): void {
    const enemyView = this.enemyVisuals.get(enemy.id);
    if (!enemyView) {
      return;
    }

    this.tweens.add({
      targets: [enemyView.body, enemyView.head],
      scaleX: 1.13,
      scaleY: 0.88,
      duration: 80,
      yoyo: true,
      ease: 'Quad.easeOut'
    });

    this.tweens.add({
      targets: enemyView.coreGlow,
      alpha: isFlameHit ? 0.42 : 0.32,
      scaleX: 1.18,
      scaleY: 1.18,
      duration: 90,
      yoyo: true,
      ease: 'Quad.easeOut'
    });

    const hitColor = isFlameHit ? 0xff9a55 : Number.parseInt(COLOR_THEME.projectiles.machine.slice(1), 16);
    const hitEdge = isFlameHit ? 0xffc08c : Number.parseInt(COLOR_THEME.projectiles.machineTrail.slice(1), 16);
    const hitRing = this.add.circle(
      enemy.x,
      enemy.y,
      enemy.isBoss ? COMBAT_FEEDBACK_STYLE.machineHit.ringBossRadius : COMBAT_FEEDBACK_STYLE.machineHit.ringRadius,
      hitColor,
      COMBAT_FEEDBACK_STYLE.machineHit.ringAlpha
    );
    hitRing.setStrokeStyle(2, hitEdge, COMBAT_FEEDBACK_STYLE.machineHit.ringStrokeAlpha);
    hitRing.setDepth(VISUAL_LAYERS.floatingText);
    this.tweens.add({
      targets: hitRing,
      radius: enemy.isBoss ? COMBAT_FEEDBACK_STYLE.machineHit.ringBossExpandRadius : COMBAT_FEEDBACK_STYLE.machineHit.ringExpandRadius,
      alpha: 0,
      duration: FX_TUNING.combat.hitRingDurationMs,
      ease: 'Quad.easeOut',
      onComplete: () => hitRing.destroy()
    });

    for (let index = 0; index < ENEMY_VISUAL_FX.hitSpikeCount; index += 1) {
      const angle = Phaser.Math.DegToRad(index * (360 / ENEMY_VISUAL_FX.hitSpikeCount));
      const spike = this.add.rectangle(enemy.x, enemy.y, 3, enemy.isBoss ? 20 : 14, hitEdge, 0.94);
      spike.setRotation(angle);
      spike.setDepth(VISUAL_LAYERS.floatingText + 1);
      this.tweens.add({
        targets: spike,
        x: enemy.x + Math.cos(angle) * (enemy.isBoss ? 24 : 16),
        y: enemy.y + Math.sin(angle) * (enemy.isBoss ? 24 : 16),
        alpha: 0,
        scaleY: 0.3,
        duration: 130,
        ease: 'Quad.easeOut',
        onComplete: () => spike.destroy()
      });
    }

    if (!isFlameHit) {
      const impactFlash = this.add.ellipse(
        enemy.x,
        enemy.y,
        enemy.isBoss ? COMBAT_FEEDBACK_STYLE.machineHit.flashBossWidth : COMBAT_FEEDBACK_STYLE.machineHit.flashWidth,
        enemy.isBoss ? COMBAT_FEEDBACK_STYLE.machineHit.flashBossHeight : COMBAT_FEEDBACK_STYLE.machineHit.flashHeight,
        Number.parseInt(COLOR_THEME.projectiles.impact.slice(1), 16),
        COMBAT_FEEDBACK_STYLE.machineHit.flashAlpha
      );
      impactFlash.setDepth(VISUAL_LAYERS.floatingText);
      this.tweens.add({
        targets: impactFlash,
        scaleX: COMBAT_FEEDBACK_STYLE.machineHit.flashScaleX,
        scaleY: COMBAT_FEEDBACK_STYLE.machineHit.flashScaleY,
        alpha: 0,
        duration: COMBAT_FEEDBACK_STYLE.machineHit.flashDurationMs,
        ease: 'Quad.easeOut',
        onComplete: () => impactFlash.destroy()
      });

      for (let index = 0; index < FX_TUNING.combat.machineHitSparkCount; index += 1) {
        const sparkAngle = Phaser.Math.FloatBetween(-0.8, 0.8);
        const spark = this.add.rectangle(
          enemy.x + COMBAT_FEEDBACK_STYLE.machineHit.sparkStartOffsetX,
          enemy.y + Phaser.Math.Between(-COMBAT_FEEDBACK_STYLE.machineHit.sparkStartOffsetY, COMBAT_FEEDBACK_STYLE.machineHit.sparkStartOffsetY),
          COMBAT_FEEDBACK_STYLE.machineHit.sparkWidth,
          enemy.isBoss ? COMBAT_FEEDBACK_STYLE.machineHit.sparkBossHeight : COMBAT_FEEDBACK_STYLE.machineHit.sparkHeight,
          Number.parseInt(COLOR_THEME.projectiles.machineTrail.slice(1), 16),
          COMBAT_FEEDBACK_STYLE.machineHit.sparkAlpha
        );
        spark.setRotation(sparkAngle);
        spark.setDepth(VISUAL_LAYERS.floatingText + 1);
        this.tweens.add({
          targets: spark,
          x: enemy.x + Phaser.Math.Between(
            COMBAT_FEEDBACK_STYLE.machineHit.sparkTravelMinX,
            enemy.isBoss ? COMBAT_FEEDBACK_STYLE.machineHit.sparkBossTravelMaxX : COMBAT_FEEDBACK_STYLE.machineHit.sparkTravelMaxX
          ),
          y: enemy.y + Phaser.Math.Between(-COMBAT_FEEDBACK_STYLE.machineHit.sparkTravelY, COMBAT_FEEDBACK_STYLE.machineHit.sparkTravelY),
          alpha: 0,
          scaleY: COMBAT_FEEDBACK_STYLE.machineHit.sparkScaleY,
          duration: COMBAT_FEEDBACK_STYLE.machineHit.sparkDurationMs + index * COMBAT_FEEDBACK_STYLE.machineHit.sparkDurationStepMs,
          ease: 'Quad.easeOut',
          onComplete: () => spark.destroy()
        });
      }
    } else {
      this.enemyDebuffUntil.set(enemy.id, this.time.now + FX_TUNING.combat.burnDebuffMs);
      for (let i = 0; i < FX_TUNING.combat.burnEmberCount; i += 1) {
        const ember = this.add.circle(enemy.x, enemy.y, Phaser.Math.Between(2, 3), 0xffcb8c, 0.9);
        ember.setDepth(VISUAL_LAYERS.floatingText);
        this.tweens.add({
          targets: ember,
          x: enemy.x + Phaser.Math.Between(-14, 14),
          y: enemy.y + Phaser.Math.Between(-24, -4),
          alpha: 0,
          duration: Phaser.Math.Between(170, 260),
          ease: 'Sine.easeOut',
          onComplete: () => ember.destroy()
        });
      }

      for (let i = 0; i < 3; i += 1) {
        const smoke = this.add.ellipse(enemy.x, enemy.y - 4, 12, 8, 0x2e0f0f, 0.28);
        smoke.setDepth(VISUAL_LAYERS.floatingText - 1);
        this.tweens.add({
          targets: smoke,
          x: enemy.x + Phaser.Math.Between(-12, 12),
          y: enemy.y + Phaser.Math.Between(-28, -12),
          scaleX: 1.3,
          scaleY: 1.4,
          alpha: 0,
          duration: 320,
          delay: i * 28,
          ease: 'Sine.easeOut',
          onComplete: () => smoke.destroy()
        });
      }
    }
  }

  private clearBattlefieldResidues(): void {
    const residues = this.battlefieldResidues.splice(0);
    for (const residue of residues) {
      if (residue.active) {
        residue.destroy(true);
      }
    }
  }

  private registerBattlefieldResidue(container: Phaser.GameObjects.Container, lifetimeMs: number): void {
    if (this.battlefieldResidues.length >= FX_TUNING.combat.maxBattlefieldResidues) {
      const oldestResidue = this.battlefieldResidues.shift();
      if (oldestResidue?.active) {
        oldestResidue.destroy(true);
      }
    }

    this.battlefieldResidues.push(container);
    container.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.battlefieldResidues = this.battlefieldResidues.filter((residue) => residue !== container);
    });

    this.time.delayedCall(lifetimeMs, () => {
      if (!container.active) {
        return;
      }

      this.tweens.add({
        targets: container,
        alpha: 0,
        scaleX: 0.86,
        scaleY: 0.86,
        duration: 180,
        ease: 'Quad.easeOut',
        onComplete: () => container.destroy(true)
      });
    });
  }

  private spawnScorchResidue(x: number, y: number): void {
    const residue = this.add.container(x, y);
    residue.setDepth(VISUAL_LAYERS.towers - 1);

    const scorch = this.add.ellipse(0, 0, 30, 12, 0x180707, 0.34);
    scorch.setRotation(Phaser.Math.FloatBetween(-0.35, 0.35));
    const emberGlow = this.add.ellipse(0, -1, 16, 6, 0xff7a45, 0.12);
    emberGlow.setRotation(Phaser.Math.FloatBetween(-0.25, 0.25));
    residue.add([scorch, emberGlow]);

    for (let index = 0; index < FX_TUNING.combat.burnResidueCount; index += 1) {
      const ember = this.add.circle(Phaser.Math.Between(-10, 10), Phaser.Math.Between(-3, 3), Phaser.Math.Between(1, 2), 0xffa45e, 0.22);
      residue.add(ember);
    }

    this.registerBattlefieldResidue(residue, FX_TUNING.projectiles.flame.scorchLifetimeMs);
  }

  private spawnEnemyRemains(x: number, y: number, isBoss: boolean, burning: boolean): void {
    const residue = this.add.container(x, y + (isBoss ? 7 : 5));
    residue.setDepth(VISUAL_LAYERS.towers - 0.5);

    const stainColor = burning ? 0x4f170f : 0x1a0808;
    const stain = this.add.ellipse(0, 0, isBoss ? 48 : 32, isBoss ? 18 : 12, stainColor, burning ? 0.44 : 0.38);
    stain.setRotation(Phaser.Math.FloatBetween(-0.4, 0.4));
    const smear = this.add.ellipse(isBoss ? 8 : 6, 2, isBoss ? 26 : 18, isBoss ? 10 : 7, 0x0b0303, 0.3);
    smear.setRotation(Phaser.Math.FloatBetween(-0.7, 0.7));
    const rib = this.add.rectangle(-2, -2, isBoss ? 12 : 8, 2, burning ? 0xffb074 : 0xc8a39f, burning ? 0.42 : 0.28);
    rib.setRotation(Phaser.Math.FloatBetween(-0.7, 0.7));
    residue.add([stain, smear, rib]);

    if (burning) {
      for (let index = 0; index < FX_TUNING.combat.burnResidueCount; index += 1) {
        const ember = this.add.circle(Phaser.Math.Between(-12, 12), Phaser.Math.Between(-6, 2), Phaser.Math.Between(1, 2), 0xff8b52, 0.32);
        residue.add(ember);
      }
    }

    this.registerBattlefieldResidue(residue, FX_TUNING.combat.remainsLifetimeMs + (isBoss ? 120 : 0));
  }

  private startOpeningSequence(): void {
    if (this.introRunning || this.introCompleted) {
      return;
    }

    this.introRunning = true;
    this.isPaused = true;
    this.cancelAutoWaveStart();
    EVENT_BUS.emit(EVENTS.HIDE_RADIAL_MENU);
    this.renderOpeningOverlay();
  }

  private shiftDifficultySelection(direction: -1 | 1): void {
    if (this.overlayMode !== 'tutorial') {
      return;
    }

    const nextDifficulty: GameDifficulty = direction < 0 ? 'easy' : 'hard';
    this.setDifficultySelection(nextDifficulty);
  }

  private setDifficultySelection(nextDifficulty: GameDifficulty): void {
    if (this.overlayMode !== 'tutorial' || nextDifficulty === this.selectedDifficulty) {
      return;
    }

    this.selectedDifficulty = nextDifficulty;
    this.setupSystemsForLevel(this.currentLevelConfig);
    this.renderOpeningOverlay();
  }

  private renderOpeningOverlay(): void {
    const difficultyHint =
      this.selectedDifficulty === 'easy'
        ? 'Standard route pressure. Default boss escort.'
        : 'Heavier shells. Denser swarms. Reinforced escort.';

    this.showOverlay(
      'tutorial',
      'FIELD MANUAL',
      difficultyHint,
      `DEPLOY // ${this.selectedDifficulty.toUpperCase()}`
    );
  }

  private beginMissionFlow(): void {
    this.isPaused = false;
    this.introCompleted = true;
    this.introRunning = false;
    this.cancelAutoWaveStart();
    this.setBattleMood('standby');
    this.emitWaveForecast();
    this.showCenterToast('MISSION START', 760, '#FFD6B8');
    const kickoffTimer = this.time.delayedCall(760, () => {
      this.startAutoWaveCountdown('FIRST CONTACT IN', '#FFD6B8');
    });
    this.autoWaveCountdownTimers.push(kickoffTimer);
  }

  private advanceToPendingLevel(): void {
    if (this.pendingNextLevelIndex === null || this.pendingNextLevelInitialGold === null) {
      return;
    }

    const nextLevelIndex = this.pendingNextLevelIndex;
    const nextLevelInitialGold = this.pendingNextLevelInitialGold;
    this.pendingNextLevelIndex = null;
    this.pendingNextLevelInitialGold = null;
    this.clearOverlay();

    const advanceResult = this.gameState.advanceToLevel(nextLevelIndex, nextLevelInitialGold);
    if (!advanceResult.advanced) {
      return;
    }

    this.isPaused = false;
    this.loadLevel(nextLevelIndex);
    this.showCenterToast('MISSION START', 760, '#FFD6B8');
    const kickoffTimer = this.time.delayedCall(760, () => {
      this.startAutoWaveCountdown('FIRST CONTACT IN', '#FFD6B8');
    });
    this.autoWaveCountdownTimers.push(kickoffTimer);
  }

  private restartCampaign(): void {
    EVENT_BUS.emit(EVENTS.HIDE_RADIAL_MENU);
    this.scene.restart();
  }

  private overlayTextStyle(
    kind: 'title' | 'body' | 'stats' | 'action',
    color: string,
    wrapWidth?: number
  ): Phaser.Types.GameObjects.Text.TextStyle {
    if (kind === 'title') {
      return {
        fontFamily: UI_THEME.fontHeading,
        fontSize: `${OVERLAY_TYPOGRAPHY.title}px`,
        color,
        stroke: '#020617',
        strokeThickness: OVERLAY_TEXT_EFFECTS.overlayTitle.strokeThickness,
        shadow: {
          offsetX: 0,
          offsetY: 0,
          color,
          blur: OVERLAY_TEXT_EFFECTS.overlayTitle.blur,
          fill: true,
          stroke: false
        }
      };
    }

    if (kind === 'body') {
      return {
        fontFamily: UI_THEME.fontBody,
        fontSize: `${OVERLAY_TYPOGRAPHY.body}px`,
        align: 'center',
        color,
        stroke: '#020617',
        strokeThickness: OVERLAY_TEXT_EFFECTS.overlayBody.strokeThickness,
        ...(wrapWidth ? { wordWrap: { width: wrapWidth } } : {})
      };
    }

    if (kind === 'stats') {
      return {
        fontFamily: UI_THEME.fontMono,
        fontSize: `${OVERLAY_TYPOGRAPHY.stats}px`,
        align: 'center',
        color,
        stroke: '#020617',
        strokeThickness: OVERLAY_TEXT_EFFECTS.overlayStats.strokeThickness,
        shadow: {
          offsetX: 0,
          offsetY: 0,
          color,
          blur: OVERLAY_TEXT_EFFECTS.overlayStats.blur,
          fill: true,
          stroke: false
        }
      };
    }

    return {
      fontFamily: UI_THEME.fontHeading,
      fontSize: `${OVERLAY_TYPOGRAPHY.action}px`,
      color,
      stroke: '#020617',
      strokeThickness: OVERLAY_TEXT_EFFECTS.overlayAction.strokeThickness,
      shadow: {
        offsetX: 0,
        offsetY: 0,
        color,
        blur: OVERLAY_TEXT_EFFECTS.overlayAction.blur,
        fill: true,
        stroke: false
      }
    };
  }

  private tutorialTextStyle(
    kind: 'eyebrow' | 'title' | 'meta' | 'summary' | 'cardTitle' | 'cardBody' | 'chip' | 'hint',
    color: string,
    wrapWidth?: number
  ): Phaser.Types.GameObjects.Text.TextStyle {
    if (kind === 'eyebrow') {
      return {
        fontFamily: UI_THEME.fontMono,
        fontSize: `${OVERLAY_TYPOGRAPHY.briefingEyebrow}px`,
        color
      };
    }

    if (kind === 'title') {
      return {
        fontFamily: UI_THEME.fontHeading,
        fontSize: `${OVERLAY_TYPOGRAPHY.briefingTitle}px`,
        color,
        stroke: UI_THEME.shadowStrong,
        strokeThickness: OVERLAY_TEXT_EFFECTS.briefingTitle.strokeThickness,
        shadow: {
          offsetX: 0,
          offsetY: 0,
          color,
          blur: OVERLAY_TEXT_EFFECTS.briefingTitle.blur,
          fill: true,
          stroke: false
        }
      };
    }

    if (kind === 'meta') {
      return {
        fontFamily: UI_THEME.fontMono,
        fontSize: `${OVERLAY_TYPOGRAPHY.briefingMeta}px`,
        align: 'center',
        color,
        stroke: UI_THEME.shadowStrong,
        strokeThickness: OVERLAY_TEXT_EFFECTS.briefingMeta.strokeThickness,
        ...(wrapWidth ? { wordWrap: { width: wrapWidth } } : {}),
        shadow: {
          offsetX: 0,
          offsetY: 0,
          color,
          blur: OVERLAY_TEXT_EFFECTS.briefingMeta.blur,
          fill: true,
          stroke: false
        }
      };
    }

    if (kind === 'summary') {
      return {
        fontFamily: UI_THEME.fontBody,
        fontSize: `${OVERLAY_TYPOGRAPHY.briefingSummary}px`,
        align: 'center',
        color,
        stroke: UI_THEME.shadowStrong,
        strokeThickness: OVERLAY_TEXT_EFFECTS.briefingSummary.strokeThickness,
        ...(wrapWidth ? { wordWrap: { width: wrapWidth } } : {})
      };
    }

    if (kind === 'cardTitle') {
      return {
        fontFamily: UI_THEME.fontHeading,
        fontSize: `${OVERLAY_TYPOGRAPHY.briefingCardTitle}px`,
        color,
        stroke: UI_THEME.shadowStrong,
        strokeThickness: OVERLAY_TEXT_EFFECTS.briefingCardTitle.strokeThickness,
        shadow: {
          offsetX: 0,
          offsetY: 0,
          color,
          blur: OVERLAY_TEXT_EFFECTS.briefingCardTitle.blur,
          fill: true,
          stroke: false
        }
      };
    }

    if (kind === 'cardBody') {
      return {
        fontFamily: UI_THEME.fontBody,
        fontSize: `${OVERLAY_TYPOGRAPHY.briefingCardBody}px`,
        color,
        stroke: UI_THEME.shadowStrong,
        strokeThickness: OVERLAY_TEXT_EFFECTS.briefingCardBody.strokeThickness,
        ...(wrapWidth ? { wordWrap: { width: wrapWidth } } : {})
      };
    }

    if (kind === 'chip') {
      return {
        fontFamily: UI_THEME.fontHeading,
        fontSize: `${OVERLAY_TYPOGRAPHY.briefingChip}px`,
        color,
        stroke: UI_THEME.shadowStrong,
        strokeThickness: OVERLAY_TEXT_EFFECTS.briefingChip.strokeThickness,
        shadow: {
          offsetX: 0,
          offsetY: 0,
          color,
          blur: OVERLAY_TEXT_EFFECTS.briefingChip.blur,
          fill: true,
          stroke: false
        }
      };
    }

    return {
      fontFamily: UI_THEME.fontMono,
      fontSize: `${OVERLAY_TYPOGRAPHY.briefingHint}px`,
      align: 'center',
      ...(wrapWidth ? { wordWrap: { width: wrapWidth } } : {}),
      color
    };
  }

  private renderTutorialOverlay(title: string, body: string, actionText: string): void {
    const snapshot = this.gameState.snapshot();
    const centerX = this.scale.width / 2;
    const centerY = this.scale.height / 2;
    const briefing = OVERLAY_LAYOUT.briefing;
    const panelY = briefing.panelOffsetY;
    const panelLeft = -briefing.panelWidth / 2;
    const panelTop = panelY - briefing.panelHeight / 2;
    const cardWrapWidth = briefing.cardWidth - briefing.cardInnerOffsetX * 2;
    const backdropColor = Number.parseInt(COLOR_THEME.background.boardTint.slice(1), 16);
    const panelColor = Number.parseInt(COLOR_THEME.background.panelSoft.slice(1), 16);
    const panelEdge = Number.parseInt(UI_THEME.tacticalPanelStroke.slice(1), 16);
    const easyColor = Number.parseInt(COLOR_THEME.secondary.coinYellow.slice(1), 16);
    const hardColor = Number.parseInt(COLOR_THEME.semantic.danger.slice(1), 16);
    const easySelected = this.selectedDifficulty === 'easy';
    const hardSelected = !easySelected;
    const selectedColor = easySelected ? easyColor : hardColor;
    const selectedHex = easySelected ? COLOR_THEME.secondary.coinYellow : COLOR_THEME.semantic.danger;
    const missionMeta = `LIFE ${snapshot.life.toString().padStart(2, '0')} // GOLD ${snapshot.gold} // SELECT THREAT PROFILE`;
    const briefingSummary = 'Build on dirt, keep the lane open, stage the first gunline.';
    const cards = [
      {
        title: 'OPEN GROUND',
        body: 'Build on bare dirt only.',
        color: COLOR_THEME.secondary.skyBlue
      },
      {
        title: 'KEEP ROUTE OPEN',
        body: 'Never choke the enemy lane.',
        color: COLOR_THEME.semantic.danger
      },
      {
        title: 'GATLING [1]',
        body: 'Reliable long-lane pressure.',
        color: COLOR_THEME.secondary.coinYellow
      },
      {
        title: 'FLAME [2]',
        body: 'Burns dense close-range swarms.',
        color: COLOR_THEME.primary.ctaOrange
      }
    ] as const;

    const backdrop = this.add.rectangle(
      0,
      0,
      this.scale.width,
      this.scale.height,
      backdropColor,
      OVERLAY_SURFACE_STYLE.briefing.backdropAlpha
    );

    const panelGlow = this.add.rectangle(
      0,
      panelY + 4,
      briefing.panelWidth + 28,
      briefing.panelHeight + 28,
      selectedColor,
      OVERLAY_SURFACE_STYLE.briefing.panelGlowAlpha
    );

    const panelPlate = this.add.rectangle(
      0,
      panelY,
      briefing.panelWidth,
      briefing.panelHeight,
      panelColor,
      OVERLAY_SURFACE_STYLE.briefing.panelAlpha
    );
    panelPlate.setStrokeStyle(1, panelEdge, OVERLAY_SURFACE_STYLE.briefing.panelStrokeAlpha);

    const headerTrace = this.add.rectangle(
      0,
      panelY + briefing.cardStartOffsetY - briefing.cardHeight / 2 - 18,
      briefing.dividerWidth,
      2,
      selectedColor,
      OVERLAY_SURFACE_STYLE.briefing.panelStrokeAlpha
    );

    const actionTrace = this.add.rectangle(
      0,
      panelY + briefing.actionOffsetY - briefing.actionHeight / 2 - 22,
      briefing.dividerWidth,
      2,
      selectedColor,
      OVERLAY_SURFACE_STYLE.briefing.panelStrokeAlpha * 0.78
    );

    const eyebrowText = this.add.text(
      0,
      panelY + briefing.eyebrowOffsetY,
      'SECTOR BRIEF // LIVE FEED',
      this.tutorialTextStyle('eyebrow', COLOR_THEME.text.muted)
    );
    eyebrowText.setOrigin(0.5);

    const titleText = this.add.text(
      0,
      panelY + briefing.titleOffsetY,
      title,
      this.tutorialTextStyle('title', COLOR_THEME.text.reverse)
    );
    titleText.setOrigin(0.5);

    const metaText = this.add.text(
      0,
      panelY + briefing.metaOffsetY,
      missionMeta,
      this.tutorialTextStyle('meta', selectedHex, briefing.summaryWrapWidth)
    );
    metaText.setOrigin(0.5);

    const summaryText = this.add.text(
      0,
      panelY + briefing.summaryOffsetY,
      briefingSummary,
      this.tutorialTextStyle('summary', COLOR_THEME.text.muted, briefing.summaryWrapWidth)
    );
    summaryText.setOrigin(0.5);
    summaryText.setLineSpacing(OVERLAY_TEXT_EFFECTS.briefingSummary.lineSpacing);

    const leftCardX = -(briefing.cardWidth + briefing.cardGapX) / 2;
    const rightCardX = (briefing.cardWidth + briefing.cardGapX) / 2;
    const topCardY = panelY + briefing.cardStartOffsetY;
    const bottomCardY = topCardY + briefing.cardHeight + briefing.cardGapY;

    const tutorialNodes: Phaser.GameObjects.GameObject[] = [
      backdrop,
      panelGlow,
      panelPlate,
      headerTrace,
      actionTrace,
      eyebrowText,
      titleText,
      metaText,
      summaryText
    ];

    cards.forEach((card, index) => {
      const cardX = index % 2 === 0 ? leftCardX : rightCardX;
      const cardY = index < 2 ? topCardY : bottomCardY;
      const cardColor = Number.parseInt(card.color.slice(1), 16);
      const cardPlate = this.add.rectangle(
        cardX,
        cardY,
        briefing.cardWidth,
        briefing.cardHeight,
        panelColor,
        OVERLAY_SURFACE_STYLE.briefing.cardAlpha
      );
      cardPlate.setStrokeStyle(1, cardColor, OVERLAY_SURFACE_STYLE.briefing.cardStrokeAlpha);

      const cardAccent = this.add.rectangle(
        cardX - briefing.cardWidth / 2 + 8,
        cardY,
        4,
        briefing.cardHeight - 18,
        cardColor,
        OVERLAY_SURFACE_STYLE.briefing.cardAccentAlpha
      );

      const cardTitle = this.add.text(
        cardX - briefing.cardWidth / 2 + briefing.cardInnerOffsetX,
        cardY + briefing.cardTitleOffsetY,
        card.title,
        this.tutorialTextStyle('cardTitle', COLOR_THEME.text.strong)
      );
      cardTitle.setOrigin(0, 0.5);

      const cardBody = this.add.text(
        cardX - briefing.cardWidth / 2 + briefing.cardInnerOffsetX,
        cardY + briefing.cardBodyOffsetY,
        card.body,
        this.tutorialTextStyle('cardBody', COLOR_THEME.text.muted, cardWrapWidth)
      );
      cardBody.setOrigin(0, 0.5);
      cardBody.setLineSpacing(OVERLAY_TEXT_EFFECTS.briefingCardBody.lineSpacing);

      tutorialNodes.push(cardPlate, cardAccent, cardTitle, cardBody);
    });

    const difficultyY = panelY + briefing.difficultyOffsetY;
    const difficultyPlate = this.add.rectangle(
      0,
      difficultyY,
      briefing.difficultyWidth,
      briefing.difficultyHeight,
      panelColor,
      OVERLAY_SURFACE_STYLE.briefing.difficultyAlpha
    );
    difficultyPlate.setStrokeStyle(1, panelEdge, OVERLAY_SURFACE_STYLE.briefing.difficultyStrokeAlpha);

    const difficultyTitle = this.add.text(
      0,
      difficultyY + briefing.difficultyTitleOffsetY,
      'THREAT PROFILE',
      this.tutorialTextStyle('eyebrow', COLOR_THEME.text.muted)
    );
    difficultyTitle.setOrigin(0.5);

    const easyChipX = -(briefing.difficultyChipWidth + briefing.difficultyChipGap) / 2;
    const hardChipX = (briefing.difficultyChipWidth + briefing.difficultyChipGap) / 2;
    const chipY = difficultyY + briefing.difficultyChipOffsetY;

    const easyChip = this.add.rectangle(
      easyChipX,
      chipY,
      briefing.difficultyChipWidth,
      briefing.difficultyChipHeight,
      easyColor,
      easySelected ? OVERLAY_SURFACE_STYLE.briefing.chipActiveAlpha : OVERLAY_SURFACE_STYLE.briefing.chipIdleAlpha
    );
    easyChip.setStrokeStyle(1, easyColor, OVERLAY_SURFACE_STYLE.briefing.chipStrokeAlpha);

    const hardChip = this.add.rectangle(
      hardChipX,
      chipY,
      briefing.difficultyChipWidth,
      briefing.difficultyChipHeight,
      hardColor,
      hardSelected ? OVERLAY_SURFACE_STYLE.briefing.chipActiveAlpha : OVERLAY_SURFACE_STYLE.briefing.chipIdleAlpha
    );
    hardChip.setStrokeStyle(1, hardColor, OVERLAY_SURFACE_STYLE.briefing.chipStrokeAlpha);

    const easyText = this.add.text(
      easyChipX,
      chipY,
      'EASY',
      this.tutorialTextStyle('chip', easySelected ? COLOR_THEME.background.boardTint : COLOR_THEME.text.strong)
    );
    easyText.setOrigin(0.5);

    const hardText = this.add.text(
      hardChipX,
      chipY,
      'HARD',
      this.tutorialTextStyle('chip', hardSelected ? COLOR_THEME.background.boardTint : COLOR_THEME.text.strong)
    );
    hardText.setOrigin(0.5);

    const easyHitArea = this.add.zone(
      easyChipX,
      chipY,
      briefing.difficultyChipWidth + 20,
      briefing.difficultyChipHeight + 10
    );
    easyHitArea.setOrigin(0.5);
    easyHitArea.setInteractive({ useHandCursor: true });
    easyHitArea.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, (_pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
      event.stopPropagation();
      this.setDifficultySelection('easy');
    });

    const hardHitArea = this.add.zone(
      hardChipX,
      chipY,
      briefing.difficultyChipWidth + 20,
      briefing.difficultyChipHeight + 10
    );
    hardHitArea.setOrigin(0.5);
    hardHitArea.setInteractive({ useHandCursor: true });
    hardHitArea.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, (_pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
      event.stopPropagation();
      this.setDifficultySelection('hard');
    });

    const hintText = this.add.text(
      0,
      difficultyY + briefing.difficultyHintOffsetY,
      body,
      this.tutorialTextStyle('hint', COLOR_THEME.text.muted, briefing.difficultyWidth - 52)
    );
    hintText.setOrigin(0.5);
    hintText.setLineSpacing(4);

    const actionY = panelY + briefing.actionOffsetY;
    const actionGlow = this.add.rectangle(
      0,
      actionY,
      briefing.actionWidth + 20,
      briefing.actionHeight + 12,
      selectedColor,
      OVERLAY_SURFACE_STYLE.briefing.panelGlowAlpha
    );

    const actionPlate = this.add.rectangle(
      0,
      actionY,
      briefing.actionWidth,
      briefing.actionHeight,
      selectedColor,
      OVERLAY_SURFACE_STYLE.briefing.actionAlpha
    );
    actionPlate.setStrokeStyle(1, selectedColor, OVERLAY_SURFACE_STYLE.briefing.actionStrokeAlpha);
    actionPlate.setInteractive({ useHandCursor: true });
    actionPlate.on(
      Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN,
      (_pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
        event.stopPropagation();
        this.onConfirmKey();
      }
    );

    this.overlayActionText = this.add.text(0, actionY, actionText, this.overlayTextStyle('action', selectedHex));
    this.overlayActionText.setOrigin(0.5);

    tutorialNodes.push(
      difficultyPlate,
      difficultyTitle,
      easyChip,
      hardChip,
      easyText,
      hardText,
      easyHitArea,
      hardHitArea,
      hintText,
      actionGlow,
      actionPlate,
      this.overlayActionText
    );

    this.introOverlayContainer = this.add.container(centerX, centerY, tutorialNodes);
    this.introOverlayContainer.setDepth(VISUAL_LAYERS.uiModal + 2);

    if (!this.reducedMotion && this.overlayActionText) {
      this.tweens.add({
        targets: this.overlayActionText,
        alpha: OVERLAY_FEEDBACK.actionPulse.dimAlpha,
        duration: OVERLAY_FEEDBACK.actionPulse.durationMs,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    }
  }

  private showOverlay(
    mode: 'tutorial' | 'defeat' | 'next-level' | 'campaign-complete',
    title: string,
    body: string,
    actionText: string
  ): void {
    this.clearOverlay();
    this.overlayMode = mode;
    this.overlayState = { mode, title, body, actionText };
    const overlayMood: BattleMood =
      mode === 'tutorial' ? 'deploy' : mode === 'next-level' ? 'clear' : mode === 'defeat' ? 'defeat' : 'victory';
    this.setBattleMood(overlayMood);
    this.clearWaveForecast();

    if (mode === 'tutorial') {
      this.renderTutorialOverlay(title, body, actionText);
      return;
    }

    const snapshot = this.gameState.snapshot();
    const centerX = this.scale.width / 2;
    const centerY = this.scale.height / 2;
    const showStats = true;
    const accentColor =
      mode === 'defeat'
        ? COLOR_THEME.semantic.danger
        : mode === 'next-level'
          ? COLOR_THEME.secondary.coinYellow
          : COLOR_THEME.secondary.skyBlue;
    const accentNumber = Number.parseInt(accentColor.slice(1), 16);
    const backdropColor = Number.parseInt(COLOR_THEME.background.boardTint.slice(1), 16);

    const backdrop = this.add.rectangle(
      centerX,
      centerY,
      this.scale.width,
      this.scale.height,
      backdropColor,
      OVERLAY_SURFACE_STYLE.overlay.backdropAlpha
    );
    const glow = this.add.rectangle(
      centerX,
      centerY + 4,
      OVERLAY_LAYOUT.overlay.glowWidth,
      OVERLAY_LAYOUT.overlay.glowHeight,
      accentNumber,
      OVERLAY_SURFACE_STYLE.overlay.glowAlpha
    );
    glow.setStrokeStyle(2, accentNumber, OVERLAY_SURFACE_STYLE.overlay.bottomRailAlpha * 0.36);
    const lineTop = this.add.rectangle(
      centerX,
      centerY + OVERLAY_LAYOUT.overlay.topRailY,
      OVERLAY_LAYOUT.overlay.railWidth,
      OVERLAY_LAYOUT.overlay.railThickness,
      accentNumber,
      OVERLAY_SURFACE_STYLE.overlay.topRailAlpha
    );
    const lineBottom = this.add.rectangle(
      centerX,
      centerY + OVERLAY_LAYOUT.overlay.bottomRailY,
      OVERLAY_LAYOUT.overlay.railWidth,
      OVERLAY_LAYOUT.overlay.railThickness,
      accentNumber,
      OVERLAY_SURFACE_STYLE.overlay.bottomRailAlpha
    );

    const titleText = this.add.text(
      centerX,
      centerY + OVERLAY_LAYOUT.overlay.titleY,
      title,
      this.overlayTextStyle('title', COLOR_THEME.text.reverse)
    );
    titleText.setOrigin(0.5);

    const bodyText = this.add.text(
      centerX,
      centerY + OVERLAY_LAYOUT.overlay.bodyY,
      body,
      this.overlayTextStyle('body', COLOR_THEME.text.strong, OVERLAY_LAYOUT.overlay.bodyWrapWidth)
    );
    bodyText.setOrigin(0.5);
    bodyText.setLineSpacing(OVERLAY_TEXT_EFFECTS.overlayBody.lineSpacing);

    const statsText = showStats
      ? this.add.text(
          centerX,
          centerY + OVERLAY_LAYOUT.overlay.statsY,
          `LIFE ${snapshot.life.toString().padStart(2, '0')} // GOLD ${snapshot.gold} // KILLS ${snapshot.totalKills} // WAVE ${snapshot.currentWave.toString().padStart(2, '0')}`,
          this.overlayTextStyle('stats', accentColor)
        )
      : null;
    statsText?.setOrigin(0.5);

    this.overlayActionText = this.add.text(
      centerX,
      centerY + (showStats ? OVERLAY_LAYOUT.overlay.actionYWithStats : OVERLAY_LAYOUT.overlay.actionYWithoutStats),
      actionText,
      this.overlayTextStyle('action', accentColor)
    );
    this.overlayActionText.setOrigin(0.5);

    const overlayNodes: Phaser.GameObjects.GameObject[] = [backdrop, glow, lineTop, lineBottom, titleText, bodyText];
    if (statsText) {
      overlayNodes.push(statsText);
    }
    overlayNodes.push(this.overlayActionText);

    this.introOverlayContainer = this.add.container(0, 0, overlayNodes);
    this.introOverlayContainer.setDepth(VISUAL_LAYERS.uiModal + 2);

    if (!this.reducedMotion && this.overlayActionText) {
      this.tweens.add({
        targets: this.overlayActionText,
        alpha: OVERLAY_FEEDBACK.actionPulse.dimAlpha,
        duration: OVERLAY_FEEDBACK.actionPulse.durationMs,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    }
  }

  private clearOverlay(): void {
    this.introOverlayContainer?.destroy(true);
    this.introOverlayContainer = null;
    this.overlayActionText = null;
    this.overlayMode = null;
    this.overlayState = null;
  }

  private playGoldFlyEffect(startX: number, startY: number, reward: number): void {
    const goldAnchor = getGoldHudAnchor(this.scale.width);
    const targetX = goldAnchor.x - 84;
    const targetY = goldAnchor.y + 10;
    const coinColor = Number.parseInt(COLOR_THEME.secondary.coinYellow.slice(1), 16);
    const trailColor = Number.parseInt(COLOR_THEME.projectiles.impact.slice(1), 16);
    const rewardText = this.add.text(startX, startY - 10, `+${reward}`, {
      fontFamily: UI_THEME.fontHeading,
      fontSize: '22px',
      color: COLOR_THEME.secondary.coinYellow,
      stroke: UI_THEME.shadowStrong,
      strokeThickness: 4,
      shadow: {
        offsetX: 0,
        offsetY: 0,
        color: COLOR_THEME.secondary.coinYellow,
        blur: 12,
        fill: true,
        stroke: false
      }
    });
    rewardText.setOrigin(0.5);
    rewardText.setDepth(VISUAL_LAYERS.uiModal + 2);

    const ember = this.add.circle(startX, startY, 6, coinColor, 0.92);
    ember.setDepth(VISUAL_LAYERS.projectiles + 1);

    const trailEmbers = Array.from({ length: HUD_FEEDBACK.goldImpact.trailCount }, (_, index) => {
      const trail = this.add.circle(startX, startY, 5 - index, trailColor, 0.34 - index * 0.06);
      trail.setDepth(VISUAL_LAYERS.projectiles);
      return trail;
    });

    trailEmbers.forEach((trail, index) => {
      this.tweens.add({
        targets: trail,
        x: targetX - 18 * (index + 1),
        y: targetY + (index % 2 === 0 ? -8 : 10),
        scaleX: 0.4,
        scaleY: 0.4,
        alpha: 0,
        duration: this.reducedMotion ? 180 : 360,
        delay: index * 36,
        ease: 'Cubic.easeIn',
        onComplete: () => trail.destroy()
      });
    });

    this.tweens.add({
      targets: [rewardText, ember],
      x: targetX,
      y: targetY,
      alpha: 0.08,
      scaleX: 0.72,
      scaleY: 0.72,
      duration: this.reducedMotion ? 220 : 460,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        rewardText.destroy();
        ember.destroy();
        EVENT_BUS.emit(EVENTS.HUD_COIN_PULSE);

        const flash = this.add.circle(targetX + 34, targetY - 4, 10, coinColor, 0.26);
        flash.setDepth(VISUAL_LAYERS.ui + 2);
        this.tweens.add({
          targets: flash,
          scaleX: 1.8,
          scaleY: 1.8,
          alpha: 0,
          duration: HUD_FEEDBACK.goldImpact.durationMs,
          ease: 'Quad.easeOut',
          onComplete: () => flash.destroy()
        });

        for (let index = 0; index < HUD_FEEDBACK.goldImpact.ringCount; index += 1) {
          const ring = this.add.circle(targetX + 34, targetY - 4, 10 + index * 4, coinColor, 0);
          ring.setStrokeStyle(2, coinColor, 0.48 - index * 0.12);
          ring.setDepth(VISUAL_LAYERS.ui + 2);
          this.tweens.add({
            targets: ring,
            radius: 24 + index * 10,
            alpha: 0,
            duration: HUD_FEEDBACK.goldImpact.durationMs + index * 60,
            ease: 'Quad.easeOut',
            onComplete: () => ring.destroy()
          });
        }

        for (let index = 0; index < HUD_FEEDBACK.goldImpact.sparkCount; index += 1) {
          const angle = Phaser.Math.DegToRad(-70 + index * (140 / Math.max(HUD_FEEDBACK.goldImpact.sparkCount - 1, 1)));
          const spark = this.add.rectangle(targetX + 34, targetY - 4, 4, 14, coinColor, 0.88);
          spark.setRotation(angle);
          spark.setDepth(VISUAL_LAYERS.ui + 3);
          this.tweens.add({
            targets: spark,
            x: targetX + 34 + Math.cos(angle) * 26,
            y: targetY - 4 + Math.sin(angle) * 22,
            alpha: 0,
            scaleY: 0.3,
            duration: HUD_FEEDBACK.goldImpact.durationMs,
            ease: 'Quad.easeOut',
            onComplete: () => spark.destroy()
          });
        }
      }
    });
  }

  private toastTextStyle(color: string): Phaser.Types.GameObjects.Text.TextStyle {
    return {
      fontFamily: UI_THEME.fontHeading,
      fontSize: `${OVERLAY_TYPOGRAPHY.toast}px`,
      color,
      stroke: '#020617',
      strokeThickness: OVERLAY_TEXT_EFFECTS.toast.strokeThickness,
      shadow: {
        offsetX: 0,
        offsetY: 0,
        color,
        blur: OVERLAY_TEXT_EFFECTS.toast.blur,
        fill: true,
        stroke: false
      }
    };
  }

  private showCenterToast(text: string, durationMs = 1100, color = '#F8FAFC'): void {
    const centerX = this.scale.width / 2;
    const centerY = this.scale.height / 2;
    const colorValue = Number.parseInt(color.slice(1), 16);
    const lineWidth = Math.min(
      OVERLAY_LAYOUT.toast.maxLineWidth,
      Math.max(OVERLAY_LAYOUT.toast.minLineWidth, text.length * OVERLAY_LAYOUT.toast.widthPerChar)
    );

    const lineTop = this.add.rectangle(
      centerX,
      centerY - OVERLAY_LAYOUT.toast.topRailOffsetY,
      lineWidth,
      OVERLAY_LAYOUT.toast.railThickness,
      colorValue,
      OVERLAY_SURFACE_STYLE.toast.topRailAlpha
    );
    const lineBottom = this.add.rectangle(
      centerX,
      centerY + OVERLAY_LAYOUT.toast.bottomRailOffsetY,
      lineWidth,
      OVERLAY_LAYOUT.toast.railThickness,
      colorValue,
      OVERLAY_SURFACE_STYLE.toast.bottomRailAlpha
    );
    lineTop.setDepth(VISUAL_LAYERS.uiModal + 2);
    lineBottom.setDepth(VISUAL_LAYERS.uiModal + 2);

    const label = this.add.text(centerX, centerY, text, this.toastTextStyle(color));
    label.setOrigin(0.5);
    label.setDepth(VISUAL_LAYERS.uiModal + 3);

    if (this.reducedMotion) {
      this.time.delayedCall(durationMs, () => {
        lineTop.destroy();
        lineBottom.destroy();
        label.destroy();
      });
      return;
    }

    this.tweens.add({
      targets: [lineTop, lineBottom, label],
      alpha: 0,
      y: `-=${OVERLAY_FEEDBACK.toastExit.risePx}`,
      delay: Math.max(OVERLAY_FEEDBACK.toastExit.minDelayMs, durationMs - OVERLAY_FEEDBACK.toastExit.reserveMs),
      duration: OVERLAY_FEEDBACK.toastExit.durationMs,
      ease: 'Quad.easeOut',
      onComplete: () => {
        lineTop.destroy();
        lineBottom.destroy();
        label.destroy();
      }
    });
  }

  private showEndStateBannerIfNeeded(): void {
    const snapshot = this.gameState.snapshot();
    if (snapshot.isGameOver && !this.hasShownFailureBanner) {
      this.hasShownFailureBanner = true;
      this.isPaused = true;
      this.cancelAutoWaveStart();
      EVENT_BUS.emit(EVENTS.HIDE_RADIAL_MENU);
      this.showOverlay(
        'defeat',
        'MISSION FAILED',
        'The defense line collapsed.\nSpend earlier, hold the route, and rebuild the wall.',
        'PRESS R TO RESTART'
      );
      return;
    }

    if (snapshot.isVictory && !this.hasShownVictoryBanner) {
      this.hasShownVictoryBanner = true;
      this.isPaused = true;
      this.cancelAutoWaveStart();
      EVENT_BUS.emit(EVENTS.HIDE_RADIAL_MENU);
      this.showOverlay(
        'campaign-complete',
        'FINAL CLEAR',
        'All sectors are secure.\nThe swarm has been pushed beyond the wall.',
        'PRESS ENTER TO RESTART'
      );
    }
  }

  private broadcastHud(): void {
    const snapshot = this.gameState.snapshot();
    const snapshotSignature = [
      snapshot.life,
      snapshot.gold,
      snapshot.currentLevelIndex,
      snapshot.currentWave,
      snapshot.totalKills,
      snapshot.selectedTowerType,
      snapshot.isGameOver ? 1 : 0,
      snapshot.isVictory ? 1 : 0
    ].join('|');
    if (snapshotSignature !== this.lastHudSignature) {
      this.lastHudSignature = snapshotSignature;
      EVENT_BUS.emit(EVENTS.HUD_UPDATE, snapshot);
    }

    const canStartNextWave = this.waveSystem.canStartNextWave(
      this.spawnSystem.isSpawning(),
      this.enemies.filter((enemy) => !enemy.isDead && !enemy.reachedEnd).length
    );
    if (canStartNextWave !== this.lastCanStartWave) {
      this.lastCanStartWave = canStartNextWave;
      EVENT_BUS.emit(EVENTS.WAVE_CAN_START, canStartNextWave);
    }

    const canUpgradeSelected = this.canUpgradeSelectedTower();
    if (canUpgradeSelected !== this.lastCanUpgrade) {
      this.lastCanUpgrade = canUpgradeSelected;
      EVENT_BUS.emit(EVENTS.TOWER_CAN_UPGRADE, canUpgradeSelected);
    }

    const selectionInfo = this.getTowerSelectionInfo();
    const selectionSignature = [
      selectionInfo.selected ? 1 : 0,
      selectionInfo.kind ?? 'none',
      selectionInfo.level ?? 0,
      selectionInfo.damage ?? 0,
      selectionInfo.cooldownSeconds ?? 0,
      selectionInfo.rangePx ?? 0,
      selectionInfo.nextUpgradeCost ?? 'none',
      selectionInfo.canUpgrade ? 1 : 0
    ].join('|');
    if (selectionSignature !== this.lastSelectionSignature) {
      this.lastSelectionSignature = selectionSignature;
      EVENT_BUS.emit(EVENTS.TOWER_SELECTION_INFO, selectionInfo);
    }
  }

  private getTowerSelectionInfo(): TowerSelectionInfo {
    const selectedTower = this.buildSystem.getSelectedTower(this.towers);
    if (!selectedTower) {
      return { selected: false };
    }

    const stats = getTowerStats(selectedTower.kind, selectedTower.level);
    const definition = TOWER_DEFINITIONS[selectedTower.kind];
    const nextUpgradeCost =
      selectedTower.level < definition.maxLevel
        ? (definition.upgradeCosts[selectedTower.level - 1] ?? null)
        : null;

    return {
      selected: true,
      kind: selectedTower.kind,
      level: selectedTower.level,
      damage: stats.damage,
      cooldownSeconds: stats.cooldownSeconds,
      rangePx: stats.rangePx,
      nextUpgradeCost,
      canUpgrade: this.canUpgradeSelectedTower()
    };
  }

  private canUpgradeSelectedTower(): boolean {
    if (this.isPaused) {
      return false;
    }

    const selectedTower = this.buildSystem.getSelectedTower(this.towers);
    if (!selectedTower) {
      return false;
    }

    const definition = TOWER_DEFINITIONS[selectedTower.kind];
    if (selectedTower.level >= definition.maxLevel) {
      return false;
    }

    const upgradeCost = definition.upgradeCosts[selectedTower.level - 1];
    if (upgradeCost === undefined) {
      return false;
    }

    return this.gameState.snapshot().gold >= upgradeCost;
  }

  private canUpgradeTowerAt(gridX: number, gridY: number): boolean {
    if (this.isPaused) {
      return false;
    }
    const tower = this.findTowerAt(gridX, gridY);
    if (!tower) {
      return false;
    }
    const definition = TOWER_DEFINITIONS[tower.kind];
    if (tower.level >= definition.maxLevel) {
      return false;
    }
    const upgradeCost = definition.upgradeCosts[tower.level - 1];
    return typeof upgradeCost === 'number' && this.gameState.snapshot().gold >= upgradeCost;
  }

  private canBuildTowerAtKind(kind: TowerKind, gridX: number, gridY: number): boolean {
    if (this.isPaused) {
      return false;
    }
    const canBuildCell = this.buildSystem.canBuild(gridX, gridY).ok;
    if (!canBuildCell) {
      return false;
    }
    return this.gameState.snapshot().gold >= TOWER_DEFINITIONS[kind].buildCost;
  }

  private tryBuildTowerAt(
    gridX: number,
    gridY: number,
    showFailureHint: boolean,
    showSuccessHint: boolean,
    kind?: TowerKind
  ): boolean {
    const selectedType = kind ?? this.gameState.getSelectedTowerType();
    const result = this.buildSystem.buildTower(selectedType, gridX, gridY, this.gameState);
    if (!result.ok || !result.tower) {
      if (showFailureHint) {
        const message = this.getBuildFailureMessage(result.reason);
        if (message) {
          this.showCenterToast(message, 620, '#FFD3C2');
        }
        this.effectManager.push({ type: 'button-error' });
      }
      return false;
    }

    this.towers.push(result.tower);
    this.createTowerVisual(result.tower);
    this.effectManager.push({ type: 'tower-build', payload: { x: result.tower.x, y: result.tower.y } });

    if (showSuccessHint) {
      this.showCenterToast(`${TOWER_DEFINITIONS[selectedType].label.toUpperCase()} ONLINE`, 620, '#D8FFE5');
    }
    return true;
  }

  private findTowerAt(gridX: number, gridY: number): Tower | null {
    return this.towers.find((tower) => tower.gridX === gridX && tower.gridY === gridY) ?? null;
  }

  private isTouchPointer(pointer: Phaser.Input.Pointer): boolean {
    const candidate = pointer as Phaser.Input.Pointer & { pointerType?: string; wasTouch?: boolean };
    return candidate.pointerType === 'touch' || candidate.wasTouch === true;
  }

  private isInsideGrid(x: number, y: number, width: number, height: number): boolean {
    return x >= 0 && y >= 0 && x < width && y < height;
  }

  private isInHudOverlay(x: number, y: number): boolean {
    return isInHudReservedArea(x, y, this.scale.width, this.scale.height, this.isTouchMode);
  }

  private gridBounds(): { width: number; height: number } {
    return {
      width: this.currentLevelConfig.grid.cols * this.currentLevelConfig.grid.cellSize,
      height: this.currentLevelConfig.grid.rows * this.currentLevelConfig.grid.cellSize
    };
  }

  private lightenColor(color: number, amount: number): number {
    const base = Phaser.Display.Color.IntegerToColor(color);
    const delta = Math.max(0, Math.min(255, amount));
    const red = Math.min(255, base.red + delta);
    const green = Math.min(255, base.green + delta);
    const blue = Math.min(255, base.blue + delta);
    return Phaser.Display.Color.GetColor(red, green, blue);
  }

  private getBuildFailureMessage(reason?: BuildFailureReason): string {
    switch (reason) {
      case 'INSUFFICIENT_GOLD':
        return 'LOW GOLD';
      case 'INVALID_CELL':
        return 'INVALID TILE';
      case 'PATH_BLOCKED':
        return 'BLOCKED PATH';
      case 'OCCUPIED':
        return 'OCCUPIED';
      case 'MAX_LEVEL':
        return 'MAX LEVEL';
      case 'NOT_FOUND':
        return '';
      default:
        return 'ACTION LOCKED';
    }
  }

}
















































