import type { Sound } from '$lib/speech/tts';
import data from './sounds.json';

export const soundsList: Sound[] = data as Sound[];
export const sounds: Record<string, Sound> = Object.fromEntries(
  soundsList.map(s => [s.id, s])
);
