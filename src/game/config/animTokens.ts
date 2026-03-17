export interface AnimationToken {
  durationMs: number;
  ease: string;
  notes: string;
}

export const ANIM_TOKENS: Record<string, AnimationToken> = {
  UI_PopIn: { durationMs: 220, ease: 'Back.Out', notes: 'Panel pop in' },
  UI_PopOut: { durationMs: 160, ease: 'Quad.In', notes: 'Panel pop out' },
  Btn_Hover: { durationMs: 170, ease: 'Sine.Out', notes: 'Button hover feedback' },
  Btn_Press: { durationMs: 110, ease: 'Sine.Out', notes: 'Button press feedback' },
  Btn_Error: { durationMs: 240, ease: 'Bounce.Out', notes: 'Button error shake' },
  Tower_Build: { durationMs: 300, ease: 'Back.Out', notes: 'Tower build pulse' },
  Tower_Shoot: { durationMs: 130, ease: 'Sine.Out', notes: 'Tower recoil' },
  Mob_Hit: { durationMs: 90, ease: 'Linear', notes: 'Enemy hit flash' },
  Mob_Walk: { durationMs: 520, ease: 'Sine.InOut', notes: 'Enemy idle walk sway' },
  Mob_Death: { durationMs: 240, ease: 'Quad.Out', notes: 'Enemy death fade' },
  Coin_Fly: { durationMs: 520, ease: 'Cubic.Out', notes: 'Coin fly to HUD' },
  Coin_Add: { durationMs: 180, ease: 'Back.Out', notes: 'Gold count pop' },
  Dmg_Float: { durationMs: 480, ease: 'Sine.Out', notes: 'Damage number float' },
  Base_Hit: { durationMs: 240, ease: 'Sine.InOut', notes: 'Base hit shake' },
  Boss_Warn: { durationMs: 1000, ease: 'Linear', notes: 'Boss warning flash' },
  Radial_Stagger: { durationMs: 220, ease: 'Back.Out', notes: 'Radial option stagger' }
};
