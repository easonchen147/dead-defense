import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ACCESSIBILITY_RULES,
  BATTLE_MOOD_THEME,
  COLOR_THEME,
  CONTROL_SURFACE_STYLE,
  CONTROL_TEXT_STATE,
  ENEMY_CONTACT_STYLE,
  ENEMY_VISUAL_FX,
  HUD_FEEDBACK,
  HUD_LAYOUT,
  HUD_TEXT_EFFECTS,
  HUD_TYPOGRAPHY,
  LAYOUT_RHYTHM,
  OVERLAY_FEEDBACK,
  OVERLAY_LAYOUT,
  OVERLAY_SURFACE_STYLE,
  OVERLAY_TEXT_EFFECTS,
  OVERLAY_TYPOGRAPHY,
  MAP_GUIDANCE_STYLE,
  UI_THEME,
  VISUAL_LAYERS,
  WASTELAND_DECOR,
  getEnemyBodyColorByRatio,
  getGoldHudAnchor,
  getHealthColorByRatio,
  getKillsHudAnchor
} from '@/game/config/visualTheme';
import * as visualTheme from '@/game/config/visualTheme';

describe('visual theme readability', () => {
  it('health color threshold should map to green-orange-red', () => {
    expect(getHealthColorByRatio(0.8)).toBe('#2ECC71');
    expect(getHealthColorByRatio(0.3)).toBe('#F39C12');
    expect(getHealthColorByRatio(0.1)).toBe('#E74C3C');
  });

  it('accessibility lower bounds should stay compliant', () => {
    expect(ACCESSIBILITY_RULES.minimumHudFontSize).toBeGreaterThanOrEqual(32);
    expect(ACCESSIBILITY_RULES.minimumHintFontSize).toBeGreaterThanOrEqual(24);
    expect(ACCESSIBILITY_RULES.minimumTouchTargetPx).toBeGreaterThanOrEqual(44);
    expect(ACCESSIBILITY_RULES.minimumTouchGapPx).toBeGreaterThanOrEqual(8);
    expect(ACCESSIBILITY_RULES.minimumContrastRatio).toBeGreaterThanOrEqual(4.5);
  });

  it('visual layers should be ordered from board to modal ui', () => {
    expect(VISUAL_LAYERS.background).toBeLessThan(VISUAL_LAYERS.path);
    expect(VISUAL_LAYERS.path).toBeLessThan(VISUAL_LAYERS.towers);
    expect(VISUAL_LAYERS.towers).toBeLessThan(VISUAL_LAYERS.enemies);
    expect(VISUAL_LAYERS.enemies).toBeLessThan(VISUAL_LAYERS.uiBase);
    expect(VISUAL_LAYERS.uiBase).toBeLessThan(VISUAL_LAYERS.ui);
    expect(VISUAL_LAYERS.ui).toBeLessThan(VISUAL_LAYERS.uiOverlay);
    expect(VISUAL_LAYERS.uiOverlay).toBeLessThan(VISUAL_LAYERS.uiModal);
  });

  it('core colors and typography tokens should be defined', () => {
    expect(COLOR_THEME.primary.actionBlue).toMatch(/^#[0-9A-F]{6}$/i);
    expect(COLOR_THEME.primary.ctaOrange).toMatch(/^#[0-9A-F]{6}$/i);
    expect(COLOR_THEME.semantic.danger).toMatch(/^#[0-9A-F]{6}$/i);
    expect(UI_THEME.buttonRadius).toBeGreaterThan(0);
    expect(UI_THEME.disabledAlpha).toBeLessThan(1);
    expect(UI_THEME.fontHeading).toContain('Arial Black');
    expect(UI_THEME.fontBody).toContain('Trebuchet MS');
  });

  it('enemy body color should darken with lower hp', () => {
    expect(getEnemyBodyColorByRatio(1)).toBe('#d6a095');
    expect(getEnemyBodyColorByRatio(0)).toBe('#5f080c');
  });

  it('locks the wasteland palette and right-side score stack layout', () => {
    expect(COLOR_THEME.background.field).toBe('#5D5048');
    expect(COLOR_THEME.background.soilRoad).toBe('#8C2F28');
    expect(HUD_LAYOUT.lifeBar.width).toBeGreaterThan(220);

    const killsAnchor = getKillsHudAnchor(1280);
    const goldAnchor = getGoldHudAnchor(1280);

    expect(goldAnchor.x).toBe(killsAnchor.x);
    expect(goldAnchor.y).toBeGreaterThan(killsAnchor.y);
  });

  it('keeps the shell offline-friendly without Google Fonts imports', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html).not.toContain('fonts.googleapis.com');
  });

  it('locks HUD feedback tokens for damage flash and gold hit confirmation', () => {
    expect(HUD_FEEDBACK.lifeDamageFlash.durationMs).toBeGreaterThanOrEqual(120);
    expect(HUD_FEEDBACK.lifeDamageFlash.offsetPx).toBeGreaterThan(0);
    expect(HUD_FEEDBACK.lifeDamageFlash.tint).toBe(COLOR_THEME.semantic.critical);
    expect(HUD_FEEDBACK.goldImpact.ringCount).toBeGreaterThanOrEqual(2);
    expect(HUD_FEEDBACK.goldImpact.sparkCount).toBeGreaterThanOrEqual(3);
  });

  it('locks wasteland control text states for idle selected and disabled buttons', () => {
    expect(CONTROL_TEXT_STATE.idle.color).toBe(COLOR_THEME.text.muted);
    expect(CONTROL_TEXT_STATE.selected.color).toBe(COLOR_THEME.secondary.coinYellow);
    expect(CONTROL_TEXT_STATE.selected.scale).toBeGreaterThan(1);
    expect(CONTROL_TEXT_STATE.disabled.alpha).toBeLessThan(CONTROL_TEXT_STATE.idle.alpha);
  });

  it('locks wasteland terrain and enemy-fx intensity for the horror pass', () => {
    expect(WASTELAND_DECOR.craterCount).toBeGreaterThanOrEqual(5);
    expect(WASTELAND_DECOR.crackCount).toBeGreaterThanOrEqual(4);
    expect(WASTELAND_DECOR.routeHeatAlpha).toBeGreaterThan(0.05);
    expect(ENEMY_VISUAL_FX.limbSwingDeg).toBeGreaterThanOrEqual(12);
    expect(ENEMY_VISUAL_FX.hitSpikeCount).toBeGreaterThanOrEqual(4);
    expect(ENEMY_VISUAL_FX.deathShardCount).toBeGreaterThanOrEqual(6);
  });

  it('defines command dock and tactical HUD layout tokens for the next UI pass', () => {
    expect(HUD_LAYOUT.commandDock.cardWidth).toBeGreaterThanOrEqual(170);
    expect(HUD_LAYOUT.commandDock.cardHeight).toBeGreaterThanOrEqual(72);
    expect(HUD_LAYOUT.commandDock.gap).toBeGreaterThanOrEqual(16);
    expect(HUD_LAYOUT.towerFocus.width).toBeGreaterThanOrEqual(280);
    expect(HUD_LAYOUT.statusLine.y).toBeGreaterThan(HUD_LAYOUT.wave.y);
    expect(UI_THEME.commandDockStroke).toMatch(/^#[0-9A-F]{6}$/i);
    expect(UI_THEME.commandDockGlow).toMatch(/^#[0-9A-F]{6}$/i);
  });

  it('defines a shared spacing rhythm for dock radial menu and build preview alignment', () => {
    expect(LAYOUT_RHYTHM.baseUnit).toBe(8);
    expect(LAYOUT_RHYTHM.panelGap).toBe(16);
    expect(LAYOUT_RHYTHM.panelPadding).toBe(16);
    expect(LAYOUT_RHYTHM.haloInset).toBe(8);
    expect(HUD_LAYOUT.commandDock.gap).toBe(LAYOUT_RHYTHM.panelGap + LAYOUT_RHYTHM.haloInset);
    expect(HUD_LAYOUT.commandDock.upgradeWidth).toBe(HUD_LAYOUT.commandDock.cardWidth);
    expect(HUD_LAYOUT.commandDock.cardWidth * 3 + HUD_LAYOUT.commandDock.gap * 2).toBeGreaterThan(HUD_LAYOUT.commandDock.cardWidth * 2);
    expect(HUD_LAYOUT.commandDock.paddingX).toBe(LAYOUT_RHYTHM.panelPadding);
    expect(HUD_LAYOUT.commandDock.cardWidth + HUD_LAYOUT.commandDock.gap).toBeGreaterThanOrEqual(
      ((HUD_LAYOUT.commandDock.cardWidth + HUD_LAYOUT.commandDock.haloInset * 2) * CONTROL_TEXT_STATE.selected.scale +
        (HUD_LAYOUT.commandDock.cardWidth + HUD_LAYOUT.commandDock.haloInset * 2) * CONTROL_TEXT_STATE.idle.scale) /
        2
    );
    expect(HUD_LAYOUT.radialMenu.cardWidth).toBeGreaterThanOrEqual(160);
    expect(HUD_LAYOUT.radialMenu.cardInsetX).toBe(LAYOUT_RHYTHM.panelPadding);
    expect(HUD_LAYOUT.buildPreview.cellInsetPx).toBe(LAYOUT_RHYTHM.haloInset);
  });

  it('defines a shared HUD typography and spacing system for the top overlay', () => {
    expect(HUD_TYPOGRAPHY.wave).toBeGreaterThan(HUD_TYPOGRAPHY.mission);
    expect(HUD_TYPOGRAPHY.score).toBe(HUD_TYPOGRAPHY.value);
    expect(HUD_LAYOUT.lifeBar.fillInset).toBe(LAYOUT_RHYTHM.accentWidth);
    expect(HUD_LAYOUT.lifeBar.valueGap).toBe(LAYOUT_RHYTHM.panelGap);
    expect(HUD_LAYOUT.centerStack.waveY).toBeGreaterThan(HUD_LAYOUT.centerStack.missionY);
    expect(HUD_LAYOUT.centerStack.statusY).toBeGreaterThan(HUD_LAYOUT.centerStack.waveY);
    expect(HUD_LAYOUT.towerFocus.paddingX).toBe(LAYOUT_RHYTHM.panelPadding);
    expect(HUD_LAYOUT.towerFocus.paddingY).toBe(LAYOUT_RHYTHM.panelPadding);
    expect(HUD_LAYOUT.towerFocus.accentWidth).toBe(LAYOUT_RHYTHM.accentWidth);
    expect(HUD_LAYOUT.towerFocus.contentInsetX).toBe(LAYOUT_RHYTHM.accentWidth * 2);
    expect(HUD_LAYOUT.towerFocus.titleOffsetY).toBeLessThanOrEqual(0);
    expect(HUD_LAYOUT.rightStack.gap).toBe(LAYOUT_RHYTHM.panelGap * 2);
    expect(HUD_LAYOUT.lifeBar.valueOffsetY).toBeLessThan(0);
  });

  it('defines shared HUD text-effect tokens for label value battle and tower readouts', () => {
    expect(HUD_TEXT_EFFECTS.label.strokeThickness).toBeLessThan(HUD_TEXT_EFFECTS.battle.strokeThickness);
    expect(HUD_TEXT_EFFECTS.value.blur).toBeLessThanOrEqual(HUD_TEXT_EFFECTS.battle.blur);
    expect(HUD_TEXT_EFFECTS.towerStats.lineSpacing).toBeGreaterThanOrEqual(2);
    expect(HUD_TEXT_EFFECTS.towerStats.shadowColor).toBe(UI_THEME.toastStroke);
    expect(HUD_TEXT_EFFECTS.battle.strokeThickness).toBe(HUD_TEXT_EFFECTS.value.strokeThickness);
    expect(HUD_TEXT_EFFECTS.controlDetail.lineSpacing).toBeGreaterThanOrEqual(2);
    expect(HUD_TEXT_EFFECTS.hotkey.strokeThickness).toBeGreaterThanOrEqual(2);
    expect(HUD_TEXT_EFFECTS.radialTag.blur).toBeLessThanOrEqual(HUD_TEXT_EFFECTS.controlTitle.blur);
  });

  it('defines shared command-dock and radial-menu text rhythm tokens', () => {
    expect(HUD_TYPOGRAPHY.commandTitle).toBe(HUD_TYPOGRAPHY.mission);
    expect(HUD_TYPOGRAPHY.commandDetail).toBe(HUD_TYPOGRAPHY.radialDetail);
    expect(HUD_TYPOGRAPHY.commandHotkey).toBe(HUD_TYPOGRAPHY.radialTag);
    expect(HUD_LAYOUT.commandDock.contentInsetX).toBe(LAYOUT_RHYTHM.accentWidth * 2);
    expect(HUD_LAYOUT.commandDock.contentWidthTrim).toBe(LAYOUT_RHYTHM.panelPadding - LAYOUT_RHYTHM.haloInset + LAYOUT_RHYTHM.accentWidth);
    expect(HUD_LAYOUT.radialMenu.contentInsetX).toBe(LAYOUT_RHYTHM.accentWidth * 2);
    expect(HUD_LAYOUT.radialMenu.contentWidthTrim).toBe(LAYOUT_RHYTHM.panelPadding - LAYOUT_RHYTHM.haloInset + LAYOUT_RHYTHM.accentWidth);
    expect(HUD_LAYOUT.radialMenu.labelOffsetY).toBeGreaterThan(HUD_LAYOUT.radialMenu.hotkeyOffsetY);
    expect(HUD_LAYOUT.radialMenu.detailOffsetY).toBeGreaterThan(HUD_LAYOUT.radialMenu.labelOffsetY);
  });

  it('defines shared control-surface tokens for dock and radial cards', () => {
    expect(CONTROL_SURFACE_STYLE.shared.haloStrokeWidth).toBeGreaterThanOrEqual(2);
    expect(CONTROL_SURFACE_STYLE.shared.plateStrokeWidth).toBeGreaterThanOrEqual(3);
    expect(CONTROL_SURFACE_STYLE.dock.plateAlpha).toBeGreaterThan(CONTROL_SURFACE_STYLE.dock.plateDisabledAlpha);
    expect(CONTROL_SURFACE_STYLE.dock.selectedGlowAlpha).toBeGreaterThan(CONTROL_SURFACE_STYLE.dock.idleGlowAlpha);
    expect(CONTROL_SURFACE_STYLE.radial.optionPlateEnabledAlpha).toBeGreaterThan(CONTROL_SURFACE_STYLE.radial.optionPlateDisabledAlpha);
    expect(CONTROL_SURFACE_STYLE.radial.optionHaloEnabledAlpha).toBeGreaterThan(CONTROL_SURFACE_STYLE.radial.optionHaloDisabledAlpha);
    expect(CONTROL_SURFACE_STYLE.motion.hoverScale).toBeGreaterThan(1);
    expect(CONTROL_SURFACE_STYLE.motion.pressScale).toBeLessThan(1);
  });

    it('defines distinct HUD feedback tokens for life score stack and battle readout motion', () => {
    expect(HUD_FEEDBACK.lifeBar.frameThickness).toBeGreaterThanOrEqual(2);
    expect(HUD_FEEDBACK.lifeBar.fillAlpha).toBeGreaterThan(0.9);
    expect(HUD_FEEDBACK.scorePulse.scale).toBeGreaterThan(1);
    expect(HUD_FEEDBACK.scorePulse.durationMs).toBeGreaterThanOrEqual(100);
    expect(HUD_FEEDBACK.statusPulse.waveScale).toBeGreaterThan(HUD_FEEDBACK.statusPulse.missionScale);
    expect(HUD_FEEDBACK.statusPulse.statusScale).toBeGreaterThanOrEqual(HUD_FEEDBACK.statusPulse.waveScale);
    expect(HUD_FEEDBACK.statusColorTransition.durationMs).toBeGreaterThanOrEqual(160);
    expect(HUD_FEEDBACK.statusColorTransition.waveAlpha).toBeGreaterThanOrEqual(HUD_FEEDBACK.statusColorTransition.missionAlpha);
    expect(HUD_FEEDBACK.statusColorTransition.statusAlpha).toBeGreaterThanOrEqual(HUD_FEEDBACK.statusColorTransition.waveAlpha);
    expect(HUD_FEEDBACK.scoreDrift.risePx).toBeGreaterThan(0);
    expect(HUD_FEEDBACK.scoreDrift.echoScale).toBeGreaterThan(1);
    expect(HUD_FEEDBACK.scoreDrift.echoAlpha).toBeLessThan(1);
    expect(HUD_FEEDBACK.towerFocus.introScale).toBeLessThan(1);
    expect(HUD_FEEDBACK.towerFocus.durationMs).toBeGreaterThanOrEqual(140);
    expect(HUD_FEEDBACK.towerFocus.titleAlpha).toBeGreaterThan(HUD_FEEDBACK.towerFocus.frameAlpha);
  });

  it('defines battle mood tokens for the battlefield state machine', () => {
    expect(BATTLE_MOOD_THEME.deploy.statusLabel).toBe('AWAITING DEPLOYMENT');
    expect(BATTLE_MOOD_THEME.boss.statusLabel).toBe('BOSS CONTACT');
    expect(BATTLE_MOOD_THEME.victory.statusLabel).toBe('OUTPOST SECURED');
    expect(BATTLE_MOOD_THEME.boss.waveColor).toBe(COLOR_THEME.semantic.danger);
    expect(BATTLE_MOOD_THEME.clear.dockStroke).toMatch(/^#[0-9A-F]{6}$/i);
  });

  it('defines shared overlay tokens for tutorial prompts and mission toast', () => {
    expect(OVERLAY_TYPOGRAPHY.title).toBeGreaterThan(OVERLAY_TYPOGRAPHY.body);
    expect(OVERLAY_TYPOGRAPHY.body).toBeGreaterThan(OVERLAY_TYPOGRAPHY.stats);
    expect(OVERLAY_LAYOUT.overlay.bottomRailY).toBeGreaterThan(OVERLAY_LAYOUT.overlay.topRailY);
    expect(OVERLAY_LAYOUT.overlay.bodyWrapWidth).toBeGreaterThanOrEqual(720);
    expect('panelOffsetY' in OVERLAY_LAYOUT.briefing).toBe(true);
    expect('panelX' in (OVERLAY_LAYOUT.briefing as Record<string, unknown>)).toBe(false);
    expect('panelY' in (OVERLAY_LAYOUT.briefing as Record<string, unknown>)).toBe(false);
    expect(OVERLAY_LAYOUT.briefing.panelWidth).toBeLessThan(OVERLAY_LAYOUT.overlay.bodyWrapWidth);
    expect(OVERLAY_LAYOUT.briefing.summaryWrapWidth).toBeLessThan(OVERLAY_LAYOUT.briefing.panelWidth);
    expect(OVERLAY_LAYOUT.briefing.cardWidth * 2 + OVERLAY_LAYOUT.briefing.cardGapX).toBeLessThan(
      OVERLAY_LAYOUT.briefing.panelWidth - OVERLAY_LAYOUT.briefing.panelPadding * 2 + OVERLAY_LAYOUT.briefing.cardGapX
    );
    expect(OVERLAY_LAYOUT.briefing.difficultyWidth).toBeLessThan(OVERLAY_LAYOUT.briefing.panelWidth);
    expect(OVERLAY_LAYOUT.briefing.actionWidth).toBeLessThan(OVERLAY_LAYOUT.briefing.panelWidth);
    expect(OVERLAY_LAYOUT.briefing.actionOffsetY).toBeGreaterThan(OVERLAY_LAYOUT.briefing.difficultyOffsetY);
    expect(OVERLAY_LAYOUT.briefing.difficultyHintOffsetY - OVERLAY_LAYOUT.briefing.difficultyChipOffsetY).toBeGreaterThanOrEqual(
      OVERLAY_LAYOUT.briefing.difficultyChipHeight / 2 + 14
    );
    expect(Math.abs(OVERLAY_LAYOUT.briefing.difficultyTitleOffsetY)).toBeGreaterThanOrEqual(
      OVERLAY_LAYOUT.briefing.difficultyChipHeight / 2 + 10
    );
    expect(OVERLAY_LAYOUT.briefing.actionOffsetY - OVERLAY_LAYOUT.briefing.difficultyOffsetY).toBeGreaterThanOrEqual(
      OVERLAY_LAYOUT.briefing.difficultyHeight / 2 + OVERLAY_LAYOUT.briefing.actionHeight / 2 + 14
    );
    expect(OVERLAY_LAYOUT.briefing.difficultyChipHeight).toBeGreaterThanOrEqual(ACCESSIBILITY_RULES.minimumTouchTargetPx);
    expect(OVERLAY_LAYOUT.briefing.actionHeight).toBeGreaterThanOrEqual(ACCESSIBILITY_RULES.minimumTouchTargetPx);
    expect(OVERLAY_SURFACE_STYLE.overlay.backdropAlpha).toBeGreaterThan(OVERLAY_SURFACE_STYLE.overlay.glowAlpha);
    expect(OVERLAY_SURFACE_STYLE.overlay.backdropAlpha).toBeGreaterThan(OVERLAY_SURFACE_STYLE.briefing.backdropAlpha);
    expect(OVERLAY_SURFACE_STYLE.briefing.panelAlpha).toBeGreaterThan(OVERLAY_SURFACE_STYLE.briefing.cardAlpha);
    expect(OVERLAY_SURFACE_STYLE.toast.topRailAlpha).toBeGreaterThan(OVERLAY_SURFACE_STYLE.toast.bottomRailAlpha);
    expect(OVERLAY_TEXT_EFFECTS.overlayBody.lineSpacing).toBeGreaterThanOrEqual(10);
    expect(OVERLAY_FEEDBACK.actionPulse.dimAlpha).toBeLessThan(1);
    expect(OVERLAY_FEEDBACK.toastExit.risePx).toBeGreaterThanOrEqual(4);
  });

  it('defines shared map guidance tokens for edge markers and build preview feedback', () => {
    expect(MAP_GUIDANCE_STYLE.edgeMarker.bandCount).toBeGreaterThanOrEqual(3);
    expect(MAP_GUIDANCE_STYLE.edgeMarker.bandOffsetStartRatio).toBeLessThanOrEqual(0.02);
    expect(MAP_GUIDANCE_STYLE.edgeMarker.socketStrokeAlpha).toBeGreaterThan(MAP_GUIDANCE_STYLE.edgeMarker.socketAlpha);
    expect(MAP_GUIDANCE_STYLE.edgeMarker.labelFontSize).toBeGreaterThanOrEqual(12);
    expect(MAP_GUIDANCE_STYLE.buildPreview.tileValidAlpha).toBeGreaterThan(MAP_GUIDANCE_STYLE.buildPreview.tileInvalidAlpha);
    expect(MAP_GUIDANCE_STYLE.buildPreview.ghostValidAlpha).toBeGreaterThan(MAP_GUIDANCE_STYLE.buildPreview.ghostInvalidAlpha);
    expect(MAP_GUIDANCE_STYLE.buildPreview.coreValidAlpha).toBeGreaterThan(MAP_GUIDANCE_STYLE.buildPreview.capValidAlpha);
    expect(MAP_GUIDANCE_STYLE.buildPreview.machineBarrelAngle).toBe(0);
    expect(MAP_GUIDANCE_STYLE.buildPreview.flameBarrelAngle).toBeLessThan(0);
  });

  it('defines shared enemy contact tokens for spawn pulses and death bursts', () => {
    expect(ENEMY_CONTACT_STYLE.spawnPulse.bossRadius).toBeGreaterThan(ENEMY_CONTACT_STYLE.spawnPulse.normalRadius);
    expect(ENEMY_CONTACT_STYLE.spawnPulse.bossExpandRadius).toBeGreaterThan(ENEMY_CONTACT_STYLE.spawnPulse.expandRadius);
    expect(ENEMY_CONTACT_STYLE.deathBurst.shardBossHeight).toBeGreaterThan(ENEMY_CONTACT_STYLE.deathBurst.shardHeight);
    expect(ENEMY_CONTACT_STYLE.deathBurst.mistBossDurationMs).toBeGreaterThan(ENEMY_CONTACT_STYLE.deathBurst.mistDurationMs);
    expect(ENEMY_CONTACT_STYLE.deathBurst.shardBossDurationMs).toBeGreaterThan(ENEMY_CONTACT_STYLE.deathBurst.shardDurationMs);
    expect(ENEMY_CONTACT_STYLE.deathBurst.shardAlpha).toBeLessThanOrEqual(1);
  });

  it('defines shared combat feedback tokens for tower muzzle flash and machine hit accents', () => {
    const combatFeedbackStyle = (visualTheme as Record<string, any>).COMBAT_FEEDBACK_STYLE;

    expect(combatFeedbackStyle).toBeDefined();
    expect(combatFeedbackStyle?.muzzleFlash.radius).toBeGreaterThanOrEqual(6);
    expect(combatFeedbackStyle?.muzzleFlash.scale).toBeGreaterThan(1);
    expect(combatFeedbackStyle?.machineHit.ringBossRadius).toBeGreaterThan(combatFeedbackStyle?.machineHit.ringRadius);
    expect(combatFeedbackStyle?.machineHit.flashBossWidth).toBeGreaterThan(combatFeedbackStyle?.machineHit.flashWidth);
    expect(combatFeedbackStyle?.machineHit.sparkBossHeight).toBeGreaterThan(combatFeedbackStyle?.machineHit.sparkHeight);
    expect(combatFeedbackStyle?.machineHit.sparkDurationStepMs).toBeGreaterThanOrEqual(10);
  });

});
