/**
 * Compatibility reconstruction for the missing awakening-audio module.
 * Audio-only observer: never mutates fighter state or gameplay.
 */
import type { ArcadeSound } from './sound';
import { getEnhancedSfxEnabled } from './combatCues';

type SoundOutput = Pick<ArcadeSound, 'cue'>;
type FighterSample = {
  char: { id: string };
  transTime: number;
  ko?: boolean;
  side?: number;
};

/** Play the existing transformation cue; does not create another audio engine. */
export function playAwakeningAudio(
  sound: SoundOutput,
  id: string,
  side: number = 0,
  volume: number = 0.66,
): void {
  if (!getEnhancedSfxEnabled()) return;
  sound.cue('awakening', id, side, Math.max(0, Math.min(1, volume)));
}

/** Observe transformation transitions once per fighter and battle. */
export function createAwakeningAudio(sound: SoundOutput) {
  let battle: unknown;
  const previous = new Map<number, { id: string; active: boolean }>();
  return (
    fighters: readonly FighterSample[],
    active = true,
    battleId?: unknown,
  ): void => {
    if (battleId !== battle) { previous.clear(); battle = battleId; }
    fighters.forEach((f, index) => {
      const old = previous.get(index);
      const transformed = f.transTime > 0;
      if (active && old?.id === f.char.id && !old.active && transformed && !f.ko) {
        playAwakeningAudio(sound, f.char.id, f.side ?? index);
      }
      previous.set(index, { id: f.char.id, active: transformed });
    });
  };
}

export default createAwakeningAudio;
