import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FX_TUNING } from '@/game/config/fxTuning';

describe('combat visual tuning', () => {
  it('keeps projectile density and corpse readability tuned for battlefield feedback', () => {
    expect(FX_TUNING.projectiles.machine.echoTrailCount).toBeGreaterThanOrEqual(2);
    expect(FX_TUNING.projectiles.machine.impactShardCount).toBeGreaterThanOrEqual(4);
    expect(FX_TUNING.projectiles.machine.impactEchoCount).toBeGreaterThanOrEqual(2);
    expect(FX_TUNING.projectiles.flame.ribbonCount).toBeGreaterThanOrEqual(2);
    expect(FX_TUNING.projectiles.flame.scorchLifetimeMs).toBeGreaterThanOrEqual(220);
    expect(FX_TUNING.combat.remainsLifetimeMs).toBeGreaterThanOrEqual(700);
    expect(FX_TUNING.combat.burnResidueCount).toBeGreaterThanOrEqual(3);
    expect(FX_TUNING.combat.maxBattlefieldResidues).toBeGreaterThanOrEqual(18);
    expect(FX_TUNING.combat.machineHitSparkCount).toBeGreaterThanOrEqual(4);
  });

  it('wires battlefield residue hooks for scorch marks corpse remains and level cleanup', () => {
    const sceneSource = readFileSync('src/game/scenes/GameScene.ts', 'utf8');

    expect(sceneSource).toContain('private battlefieldResidues: Phaser.GameObjects.Container[] = [];');
    expect(sceneSource).toContain('private clearBattlefieldResidues(): void');
    expect(sceneSource).toContain('private registerBattlefieldResidue(');
    expect(sceneSource).toContain('private spawnScorchResidue(x: number, y: number): void');
    expect(sceneSource).toContain('private spawnEnemyRemains(');
    expect(sceneSource).toMatch(/loadLevel\(levelIndex: number\): void \{[\s\S]*?this\.clearBattlefieldResidues\(\);/);
    expect(sceneSource).toMatch(/towerKind === 'flame'[\s\S]*?this\.spawnScorchResidue\(/);
    expect(sceneSource).toMatch(/case 'enemy-pop':[\s\S]*?this\.spawnEnemyRemains\(/);
  });

  it('caps active residues and adds extra machine-hit layering', () => {
    const sceneSource = readFileSync('src/game/scenes/GameScene.ts', 'utf8');

    expect(sceneSource).toMatch(/this\.battlefieldResidues\.length >= FX_TUNING\.combat\.maxBattlefieldResidues/);
    expect(sceneSource).toMatch(/FX_TUNING\.projectiles\.machine\.impactEchoCount/);
    expect(sceneSource).toMatch(/!isFlameHit[\s\S]*?FX_TUNING\.combat\.machineHitSparkCount/);
  });

  it('wires visible auto-wave countdown hooks for the command UI pass', () => {
    const sceneSource = readFileSync('src/game/scenes/GameScene.ts', 'utf8');
    const uiSceneSource = readFileSync('src/game/scenes/UIScene.ts', 'utf8');

    expect(sceneSource).toContain('private startAutoWaveCountdown(');
    expect(sceneSource).toMatch(/scheduleAutoWaveStart\(\): void \{[\s\S]*?this\.startAutoWaveCountdown\(/);
    expect(sceneSource).toMatch(/beginMissionFlow\(\): void \{[\s\S]*?this\.startAutoWaveCountdown\(/);
    expect(uiSceneSource).toMatch(/EVENT_BUS\.on\(EVENTS\.TOWER_SELECTION_INFO/);
    expect(uiSceneSource).toMatch(/EVENT_BUS\.on\(EVENTS\.WAVE_CAN_START/);
  });

  it('wires battle mood events and upgrade silhouette hooks for the next polish pass', () => {
    const eventsSource = readFileSync('src/game/core/events.ts', 'utf8');
    const sceneSource = readFileSync('src/game/scenes/GameScene.ts', 'utf8');
    const uiSceneSource = readFileSync('src/game/scenes/UIScene.ts', 'utf8');
    const hudSource = readFileSync('src/game/ui/HudPanel.ts', 'utf8');

    expect(eventsSource).toContain("BATTLE_MOOD_CHANGED: 'battle:moodChanged'");
    expect(sceneSource).toContain('private battleMood: BattleMood =');
    expect(sceneSource).toContain('private setBattleMood(mood: BattleMood): void');
    expect(sceneSource).toMatch(/EVENT_BUS\.emit\(EVENTS\.BATTLE_MOOD_CHANGED, mood\)/);
    expect(uiSceneSource).toMatch(/EVENT_BUS\.on\(EVENTS\.BATTLE_MOOD_CHANGED/);
    expect(uiSceneSource).toMatch(/this\.hudPanel\.setBattleMood\(mood\)/);
    expect(hudSource).toContain('public setBattleMood(mood: BattleMood): void');
    expect(sceneSource).toContain('secondaryBarrel');
    expect(sceneSource).toContain('reactorRing');
    expect(sceneSource).toContain('const upgraded = tower.level >= 2;');
    expect(sceneSource).toContain('overdrivePulse');
    expect(sceneSource).toContain('const upgradedShot = (tower?.level ?? 0) >= 2;');
    expect(sceneSource).toContain('secondaryTracer');
  });

  it('wires enemy queue spacing and boss finale staging through scene and spawn systems', () => {
    const sceneSource = readFileSync('src/game/scenes/GameScene.ts', 'utf8');
    const enemySource = readFileSync('src/game/entities/Enemy.ts', 'utf8');
    const spawnSource = readFileSync('src/game/systems/SpawnSystem.ts', 'utf8');
    const trafficSource = readFileSync('src/game/core/enemyTraffic.ts', 'utf8');

    expect(sceneSource).toContain("import { resolveEnemyLaneSpacing } from '@/game/core/enemyTraffic';");
    expect(sceneSource).toContain('resolveEnemyLaneSpacing(activeEnemies);');
    expect(enemySource).toContain('public setPathProgress(nextProgress: number): void {');
    expect(enemySource).toContain('public getCollisionRadius(): number {');
    expect(spawnSource).toContain('private reserveQueue: Array<{ isBoss: boolean; hp: number; speed: number; reward: number }> = [];');
    expect(spawnSource).toContain('this.reserveQueue.push({ isBoss: false, hp: companionHp');
    expect(spawnSource).toContain('this.reserveQueue.push({');
    expect(spawnSource).toContain('isBoss: true,');
    expect(trafficSource).toContain('export function resolveEnemyLaneSpacing(');
  });

  it('wires wave forecast alerts and salvage bonus hooks for the next round', () => {
    const eventsSource = readFileSync('src/game/core/events.ts', 'utf8');
    const waveSource = readFileSync('src/game/systems/WaveSystem.ts', 'utf8');
    const progressionSource = readFileSync('src/game/systems/ProgressionSystem.ts', 'utf8');
    const sceneSource = readFileSync('src/game/scenes/GameScene.ts', 'utf8');
    const uiSceneSource = readFileSync('src/game/scenes/UIScene.ts', 'utf8');

    expect(eventsSource).toContain("WAVE_FORECAST_CHANGED: 'wave:forecastChanged'");
    expect(waveSource).toContain('public peekNextWave(): WaveEnemyConfig | null');
    expect(progressionSource).toContain('public getWaveClearBonus(nextWave: WaveEnemyConfig | null): number');
    expect(sceneSource).toContain('private emitWaveForecast(): void');
    expect(sceneSource).toMatch(/this\.startAutoWaveCountdown\(nextWave\.isBossWave \? 'BOSS WAVE IN' : 'NEXT WAVE IN'/);
    expect(sceneSource).toMatch(/this\.progressionSystem\.getWaveClearBonus\(nextWave\)/);
    expect(sceneSource).toMatch(/EVENT_BUS\.emit\(EVENTS\.WAVE_FORECAST_CHANGED,/);
    expect(uiSceneSource).toMatch(/EVENT_BUS\.on\(EVENTS\.WAVE_FORECAST_CHANGED/);
    expect(uiSceneSource).toContain('private waveForecast: WaveForecastInfo | null = null;');
  });

  it('wires shared HUD typography and spacing tokens through the top panel', () => {
    const themeSource = readFileSync('src/game/config/visualTheme.ts', 'utf8');
    const hudSource = readFileSync('src/game/ui/HudPanel.ts', 'utf8');

    expect(themeSource).toContain('export const HUD_TYPOGRAPHY =');
    expect(themeSource).toContain('centerStack:');
    expect(hudSource).toMatch(/HUD_LAYOUT\.lifeBar\.fillInset/);
    expect(hudSource).toMatch(/HUD_LAYOUT\.lifeBar\.valueGap/);
    expect(hudSource).toMatch(/HUD_LAYOUT\.centerStack\.missionY/);
    expect(hudSource).toMatch(/HUD_LAYOUT\.towerFocus\.paddingX/);
    expect(hudSource).toMatch(/HUD_LAYOUT\.towerFocus\.accentWidth/);
    expect(hudSource).toMatch(/HUD_TYPOGRAPHY\.wave/);
    expect(hudSource).toMatch(/HUD_TYPOGRAPHY\.score/);
    expect(hudSource).not.toContain("this.textStyle(COLOR_THEME.secondary.skyBlue, 28)");
  });

  it('wires layered battle readout motion and shared score stack helpers through the hud panel', () => {
    const themeSource = readFileSync('src/game/config/visualTheme.ts', 'utf8');
    const hudSource = readFileSync('src/game/ui/HudPanel.ts', 'utf8');

    expect(themeSource).toContain('scorePulse:');
    expect(themeSource).toContain('statusPulse:');
    expect(themeSource).toContain('lifeBar:');
    expect(hudSource).toContain('private createScoreReadout(');
    expect(hudSource).toContain('private pulseScoreReadout(');
    expect(hudSource).toContain('private pulseBattleReadout(');
    expect(hudSource).toMatch(/HUD_FEEDBACK.scorePulse.scale/);
    expect(hudSource).toMatch(/HUD_FEEDBACK.statusPulse.waveScale/);
    expect(hudSource).toMatch(/HUD_FEEDBACK.statusPulse.statusScale/);
    expect(hudSource).toMatch(/HUD_FEEDBACK.lifeBar.fillAlpha/);
    expect(hudSource).toMatch(/HUD_FEEDBACK.lifeBar.frameThickness/);
    expect(hudSource).not.toContain('targets: [this.statusText, this.waveText]');
  });

  it('wires HUD color transitions score drift and tower focus reveal through shared feedback tokens', () => {
    const themeSource = readFileSync('src/game/config/visualTheme.ts', 'utf8');
    const hudSource = readFileSync('src/game/ui/HudPanel.ts', 'utf8');

    expect(themeSource).toContain('statusColorTransition:');
    expect(themeSource).toContain('scoreDrift:');
    expect(themeSource).toContain('towerFocus:');
    expect(hudSource).toContain('private transitionBattleText(');
    expect(hudSource).toMatch(/HUD_FEEDBACK\.statusColorTransition\.durationMs/);
    expect(hudSource).toMatch(/HUD_FEEDBACK\.scoreDrift\.risePx/);
    expect(hudSource).toMatch(/HUD_FEEDBACK\.scoreDrift\.echoScale/);
    expect(hudSource).toMatch(/HUD_FEEDBACK\.towerFocus\.durationMs/);
    expect(hudSource).toMatch(/HUD_FEEDBACK\.towerFocus\.introScale/);
  });

  it('wires shared HUD text-effect tokens and layout offsets through the hud panel', () => {
    const themeSource = readFileSync('src/game/config/visualTheme.ts', 'utf8');
    const hudSource = readFileSync('src/game/ui/HudPanel.ts', 'utf8');

    expect(themeSource).toContain('export const HUD_TEXT_EFFECTS =');
    expect(themeSource).toContain('contentInsetX:');
    expect(themeSource).toContain('valueOffsetY:');
    expect(hudSource).toContain('private hudTextStyle(');
    expect(hudSource).toMatch(/HUD_TEXT_EFFECTS\.label\.strokeThickness/);
    expect(hudSource).toMatch(/HUD_TEXT_EFFECTS\.value\.blur/);
    expect(hudSource).toMatch(/HUD_TEXT_EFFECTS\.battle\.strokeThickness/);
    expect(hudSource).toMatch(/HUD_TEXT_EFFECTS\.towerStats\.lineSpacing/);
    expect(hudSource).toMatch(/HUD_LAYOUT\.towerFocus\.contentInsetX/);
    expect(hudSource).toMatch(/HUD_LAYOUT\.lifeBar\.valueOffsetY/);
  });

  it('wires command dock and radial menu typography through shared hud tokens', () => {
    const themeSource = readFileSync('src/game/config/visualTheme.ts', 'utf8');
    const uiSceneSource = readFileSync('src/game/scenes/UIScene.ts', 'utf8');
    const radialSource = readFileSync('src/game/ui/RadialMenu.ts', 'utf8');

    expect(themeSource).toContain('commandTitle:');
    expect(themeSource).toContain('controlTitle:');
    expect(themeSource).toContain('contentInsetX:');
    expect(uiSceneSource).toContain('private commandTextStyle(');
    expect(uiSceneSource).toMatch(/HUD_TEXT_EFFECTS\.controlTitle\.strokeThickness/);
    expect(uiSceneSource).toMatch(/HUD_TYPOGRAPHY\.commandDetail/);
    expect(uiSceneSource).toMatch(/HUD_LAYOUT\.commandDock\.contentInsetX/);
    expect(uiSceneSource).toMatch(/HUD_LAYOUT\.commandDock\.titleOffsetY/);
    expect(radialSource).toContain('private optionTextStyle(');
    expect(radialSource).toMatch(/HUD_TEXT_EFFECTS\.hotkey\.strokeThickness/);
    expect(radialSource).toMatch(/HUD_TEXT_EFFECTS\.controlDetail\.lineSpacing/);
    expect(radialSource).toMatch(/HUD_TYPOGRAPHY\.radialLabel/);
    expect(radialSource).toMatch(/HUD_LAYOUT\.radialMenu\.contentInsetX/);
    expect(radialSource).toMatch(/HUD_LAYOUT\.radialMenu\.labelOffsetY/);
  });

  it('wires shared control-surface tokens through dock and radial cards', () => {
    const themeSource = readFileSync('src/game/config/visualTheme.ts', 'utf8');
    const uiSceneSource = readFileSync('src/game/scenes/UIScene.ts', 'utf8');
    const radialSource = readFileSync('src/game/ui/RadialMenu.ts', 'utf8');

    expect(themeSource).toContain('export const CONTROL_SURFACE_STYLE =');
    expect(themeSource).toContain('selectedGlowAlpha:');
    expect(themeSource).toContain('optionPlateEnabledAlpha:');
    expect(uiSceneSource).toMatch(/CONTROL_SURFACE_STYLE\.dock\.plateAlpha/);
    expect(uiSceneSource).toMatch(/CONTROL_SURFACE_STYLE\.dock\.selectedGlowAlpha/);
    expect(uiSceneSource).toMatch(/CONTROL_SURFACE_STYLE\.shared\.plateStrokeWidth/);
    expect(uiSceneSource).toMatch(/CONTROL_SURFACE_STYLE\.motion\.hoverScale/);
    expect(radialSource).toMatch(/CONTROL_SURFACE_STYLE\.radial\.optionPlateEnabledAlpha/);
    expect(radialSource).toMatch(/CONTROL_SURFACE_STYLE\.radial\.centerHaloAlpha/);
    expect(radialSource).toMatch(/CONTROL_SURFACE_STYLE\.motion\.pressScale/);
  });

  it('wires shared spacing tokens across dock radial cards and build preview sizing', () => {
    const themeSource = readFileSync('src/game/config/visualTheme.ts', 'utf8');
    const sceneSource = readFileSync('src/game/scenes/GameScene.ts', 'utf8');
    const uiSceneSource = readFileSync('src/game/scenes/UIScene.ts', 'utf8');
    const radialSource = readFileSync('src/game/ui/RadialMenu.ts', 'utf8');

    expect(themeSource).toContain('export const LAYOUT_RHYTHM =');
    expect(themeSource).toContain('radialMenu:');
    expect(themeSource).toContain('buildPreview:');
    expect(uiSceneSource).toMatch(/HUD_LAYOUT\.commandDock\.paddingX/);
    expect(uiSceneSource).toMatch(/HUD_LAYOUT\.commandDock\.accentWidth/);
    expect(radialSource).toMatch(/HUD_LAYOUT\.radialMenu\.cardWidth/);
    expect(radialSource).toMatch(/HUD_LAYOUT\.radialMenu\.cardHeight/);
    expect(radialSource).not.toContain('const cardWidth = 138');
    expect(radialSource).not.toContain('const cardHeight = 108');
    expect(sceneSource).toMatch(/HUD_LAYOUT\.buildPreview\.cellInsetPx/);
    expect(sceneSource).toMatch(/cellSize - HUD_LAYOUT\.buildPreview\.cellInsetPx \* 2/);
  });

  it('wires shared overlay tokens through GameScene modal prompts and mission toast', () => {
    const themeSource = readFileSync('src/game/config/visualTheme.ts', 'utf8');
    const sceneSource = readFileSync('src/game/scenes/GameScene.ts', 'utf8');

    expect(themeSource).toContain('export const OVERLAY_TYPOGRAPHY =');
    expect(themeSource).toContain('export const OVERLAY_LAYOUT =');
    expect(themeSource).toContain('export const OVERLAY_SURFACE_STYLE =');
    expect(themeSource).toContain('export const OVERLAY_FEEDBACK =');
    expect(sceneSource).toContain('private overlayTextStyle(');
    expect(sceneSource).toContain('private tutorialTextStyle(');
    expect(sceneSource).toContain('private setDifficultySelection(nextDifficulty: GameDifficulty): void {');
    expect(sceneSource).toContain('private renderTutorialOverlay(');
    expect(sceneSource).toContain('private toastTextStyle(');
    expect(sceneSource).toMatch(/OVERLAY_LAYOUT.overlay.glowWidth/);
    expect(sceneSource).toContain('const briefing = OVERLAY_LAYOUT.briefing;');
    expect(sceneSource).toContain('const panelY = briefing.panelOffsetY;');
    expect(sceneSource).toContain('const panelLeft = -briefing.panelWidth / 2;');
    expect(sceneSource).toContain('this.introOverlayContainer = this.add.container(centerX, centerY, tutorialNodes);');
    expect(sceneSource).toMatch(/OVERLAY_SURFACE_STYLE\.briefing\.panelAlpha/);
    expect(sceneSource).toMatch(/OVERLAY_SURFACE_STYLE.overlay.backdropAlpha/);
    expect(sceneSource).toMatch(/OVERLAY_TEXT_EFFECTS.overlayBody.lineSpacing/);
    expect(sceneSource).toMatch(/OVERLAY_TYPOGRAPHY.action/);
    expect(sceneSource).toMatch(/OVERLAY_FEEDBACK.actionPulse.dimAlpha/);
    expect(sceneSource).toMatch(/OVERLAY_LAYOUT.toast.maxLineWidth/);
    expect(sceneSource).toMatch(/OVERLAY_FEEDBACK.toastExit.risePx/);
    expect(sceneSource).not.toContain('briefing.panelX');
  });

  it('wires shared map guidance tokens through edge markers and build preview states', () => {
    const themeSource = readFileSync('src/game/config/visualTheme.ts', 'utf8');
    const sceneSource = readFileSync('src/game/scenes/GameScene.ts', 'utf8');

    expect(themeSource).toContain('export const MAP_GUIDANCE_STYLE =');
    expect(themeSource).toContain('bandCount:');
    expect(themeSource).toContain('ghostValidAlpha:');
    expect(sceneSource).toMatch(/MAP_GUIDANCE_STYLE.edgeMarker.bandCount/);
    expect(sceneSource).toMatch(/MAP_GUIDANCE_STYLE.edgeMarker.bandOffsetStartRatio/);
    expect(sceneSource).toMatch(/MAP_GUIDANCE_STYLE.edgeMarker.labelFontSize/);
    expect(sceneSource).toMatch(/MAP_GUIDANCE_STYLE.edgeMarker.socketStrokeAlpha/);
    expect(sceneSource).toMatch(/MAP_GUIDANCE_STYLE.buildPreview.tileValidAlpha/);
    expect(sceneSource).toMatch(/MAP_GUIDANCE_STYLE.buildPreview.ghostValidAlpha/);
    expect(sceneSource).toMatch(/MAP_GUIDANCE_STYLE.buildPreview.coreLighten/);
    expect(sceneSource).toMatch(/MAP_GUIDANCE_STYLE.buildPreview.flameBarrelAngle/);
  });

  it('wires shared enemy contact tokens through spawn and pop feedback', () => {
    const themeSource = readFileSync('src/game/config/visualTheme.ts', 'utf8');
    const sceneSource = readFileSync('src/game/scenes/GameScene.ts', 'utf8');

    expect(themeSource).toContain('export const ENEMY_CONTACT_STYLE =');
    expect(themeSource).toContain('spawnPulse:');
    expect(themeSource).toContain('deathBurst:');
    expect(sceneSource).toMatch(/ENEMY_CONTACT_STYLE.spawnPulse.bossRadius/);
    expect(sceneSource).toMatch(/ENEMY_CONTACT_STYLE.spawnPulse.strokeAlpha/);
    expect(sceneSource).toMatch(/ENEMY_CONTACT_STYLE.spawnPulse.expandRadius/);
    expect(sceneSource).toMatch(/duration: ENEMY_CONTACT_STYLE\.spawnPulse\.durationMs/);
    expect(sceneSource).toMatch(/ENEMY_CONTACT_STYLE.deathBurst.mistAlpha/);
    expect(sceneSource).toMatch(/ENEMY_CONTACT_STYLE.deathBurst.mistBossDurationMs/);
    expect(sceneSource).toMatch(/ENEMY_CONTACT_STYLE.deathBurst.shardBossHeight/);
    expect(sceneSource).toMatch(/ENEMY_CONTACT_STYLE.deathBurst.shardScaleX/);

    const hitFeedbackBlock = sceneSource.match(/private playEnemyHitFeedback\(enemy: Enemy, isFlameHit: boolean\): void \{[\s\S]*?\n  \}/)?.[0] ?? '';
    expect(hitFeedbackBlock).not.toMatch(/ENEMY_CONTACT_STYLE\.deathBurst/);
  });


  it('wires shared combat feedback tokens through tower shoot flash and machine hit accents', () => {
    const themeSource = readFileSync('src/game/config/visualTheme.ts', 'utf8');
    const sceneSource = readFileSync('src/game/scenes/GameScene.ts', 'utf8');

    expect(themeSource).toContain('export const COMBAT_FEEDBACK_STYLE =');
    expect(themeSource).toContain('muzzleFlash:');
    expect(themeSource).toContain('machineHit:');
    expect(sceneSource).toMatch(/COMBAT_FEEDBACK_STYLE\.muzzleFlash\.offsetX/);
    expect(sceneSource).toMatch(/COMBAT_FEEDBACK_STYLE\.muzzleFlash\.radius/);
    expect(sceneSource).toMatch(
      /duration: upgradedShot \? Math\.max\(70, COMBAT_FEEDBACK_STYLE\.muzzleFlash\.durationMs - 18\) : COMBAT_FEEDBACK_STYLE\.muzzleFlash\.durationMs/
    );
    expect(sceneSource).toMatch(/COMBAT_FEEDBACK_STYLE\.machineHit\.ringBossRadius/);
    expect(sceneSource).toMatch(/COMBAT_FEEDBACK_STYLE\.machineHit\.ringStrokeAlpha/);
    expect(sceneSource).toMatch(/COMBAT_FEEDBACK_STYLE\.machineHit\.flashBossWidth/);
    expect(sceneSource).toMatch(/duration: COMBAT_FEEDBACK_STYLE\.machineHit\.flashDurationMs/);
    expect(sceneSource).toMatch(/COMBAT_FEEDBACK_STYLE\.machineHit\.sparkBossHeight/);
    expect(sceneSource).toMatch(/COMBAT_FEEDBACK_STYLE\.machineHit\.sparkDurationMs \+ index \* COMBAT_FEEDBACK_STYLE\.machineHit\.sparkDurationStepMs/);
  });

});

