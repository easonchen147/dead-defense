import { describe, expect, it } from 'vitest';
import { EVENTS } from '@/game/core/events';

describe('event bus constants', () => {
  it('includes key UI and interaction events', () => {
    expect(EVENTS.REQUEST_BUILD_AT).toBe('tower:buildAt');
    expect(EVENTS.REQUEST_SELECT_EXISTING_TOWER).toBe('tower:selectExisting');
    expect(EVENTS.REQUEST_CYCLE_TOWER).toBe('tower:cycleSelection');
    expect(EVENTS.SHIFT_BUILD_MODE_CHANGED).toBe('build:shiftModeChanged');
    expect(EVENTS.SHOW_RADIAL_MENU).toBe('ui:showRadial');
    expect(EVENTS.HIDE_RADIAL_MENU).toBe('ui:hideRadial');
    expect(EVENTS.TOWER_SELECTION_INFO).toBe('tower:selectionInfo');
  });

  it('includes battle mood and wave forecast events for inter-wave choreography', () => {
    expect(EVENTS.BATTLE_MOOD_CHANGED).toBe('battle:moodChanged');
    expect(EVENTS.WAVE_FORECAST_CHANGED).toBe('wave:forecastChanged');
  });
});
