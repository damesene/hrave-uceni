// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { gradeSettingsDef, SubjectSettings } from './settings.svelte.js';
import { createStorage } from './storage.js';

// A mocked grade 2 with limits and defaults that differ from the registry.
vi.mock('#lib/curriculum/grades.js', () => ({
  GRADES: [
    {
      id: '1',
      name: '1',
      subjects: [{ subject: 'math', games: [{ id: 'pyramids' }], content: {} }],
    },
    {
      id: '2',
      name: '2',
      subjects: [
        {
          subject: 'math',
          games: [{ id: 'pyramids' }],
          content: {},
          settings: {
            'pyramid-max': { min: 20, max: 100, default: 100 },
            'train-min': { min: 10, default: 12 },
          },
        },
      ],
    },
  ],
}));

const settingsOf = (grade: '1' | '2', seed: Record<string, string> = {}) => {
  const storage = createStorage(() => undefined);
  for (const [k, v] of Object.entries(seed)) storage.set(k, v);
  return { storage, settings: new SubjectSettings(gradeSettingsDef(grade, 'math'), storage) };
};

describe('grade overrides (D2)', () => {
  it('apply the grade limits and default, other grades keep the registry', () => {
    expect(settingsOf('2').settings.get('pyramid-max')).toBe(100);
    expect(settingsOf('2').settings.def('pyramid-max')).toMatchObject({ min: 20, max: 100 });
    expect(settingsOf('1').settings.get('pyramid-max')).toBe(20);
    expect(settingsOf('1').settings.def('pyramid-max')).toMatchObject({ min: 10, max: 100 });
  });

  it('clamp stored and written values to the grade limits', () => {
    const { settings, storage } = settingsOf('2', { 'hrave-uceni:grade-2:math:pyramid-max': '10' });
    expect(settings.get('pyramid-max')).toBe(20);
    settings.set('pyramid-max', 15);
    expect(storage.get('hrave-uceni:grade-2:math:pyramid-max')).toBe('20');
  });

  it('use the grade keys', () => {
    expect(gradeSettingsDef('2', 'math').keyPrefix).toBe('grade-2:math');
    expect(gradeSettingsDef('1', 'english').keyPrefix).toBe('grade-1:en');
  });
});

describe('grade overrides in setting groups', () => {
  it('normalize train min <= max with the grade limits', () => {
    const { settings } = settingsOf('2', { 'hrave-uceni:grade-2:math:train-max': '5' });
    // max 5 is below the grade's lowest min (10): reading lifts both to a valid pair.
    expect(settings.get('train-min')).toBe(10);
    expect(settings.get('train-max')).toBe(10);
    settings.set('train-max', 6);
    expect(settings.get('train-min')).toBe(10);
    expect(settings.get('train-max')).toBe(10);
  });
});
