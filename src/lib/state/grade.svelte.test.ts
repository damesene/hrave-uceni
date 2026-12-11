// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GRADE_KEY, storedGrade } from './grade.svelte.js';

describe('storedGrade', () => {
  beforeEach(() => {
    storedGrade.reset();
  });

  it('is null before the first choice', async () => {
    localStorage.clear();
    vi.resetModules();
    const fresh = await import('./grade.svelte.js');
    expect(fresh.storedGrade.value).toBeNull();
  });

  it('reads a stored grade back', async () => {
    for (const raw of ['1', '2']) {
      localStorage.setItem(GRADE_KEY, raw);
      vi.resetModules();
      const fresh = await import('./grade.svelte.js');
      expect(fresh.storedGrade.value).toBe(raw);
    }
  });

  it('keeps a chosen grade', () => {
    storedGrade.value = '2';
    expect(localStorage.getItem(GRADE_KEY)).toBe('2');
    expect(storedGrade.value).toBe('2');
  });

  it('reads a grade that no longer exists, or garbage, as null', async () => {
    for (const raw of ['9', '', '01', 'abc']) {
      localStorage.setItem(GRADE_KEY, raw);
      vi.resetModules();
      const fresh = await import('./grade.svelte.js');
      expect(fresh.storedGrade.value, raw).toBeNull();
    }
  });

  it('is cleared by reset', () => {
    storedGrade.value = '1';
    storedGrade.reset();
    expect(storedGrade.value).toBeNull();
    expect(localStorage.getItem(GRADE_KEY)).toBeNull();
  });
});
