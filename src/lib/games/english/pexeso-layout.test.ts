import { describe, expect, it } from 'vitest';
import { pexesoLayout } from './pexeso-layout.js';

describe('pexesoLayout', () => {
  it('keeps four columns of 6 pairs on a laptop', () => {
    expect(pexesoLayout(12, 660, 650, 10).columns).toBe(4);
  });

  it('uses three columns on a phone held upright, so the cards are bigger', () => {
    expect(pexesoLayout(12, 350, 690, 6).columns).toBe(3);
  });

  it('spreads 12 pairs wide on a phone on its side, so every row fits', () => {
    const { columns, cardWidth } = pexesoLayout(24, 660, 210, 6);
    expect(columns).toBeGreaterThanOrEqual(6);
    const rows = Math.ceil(24 / columns);
    // The rows of 3:4 cards fit the height.
    expect((rows * (cardWidth * 4)) / 3 + (rows - 1) * 6).toBeLessThanOrEqual(210);
  });

  it('never makes cards wider than the width allows', () => {
    for (const cards of [4, 8, 12, 16, 20, 24]) {
      const { columns, cardWidth } = pexesoLayout(cards, 500, 900, 10);
      expect(columns * cardWidth + (columns - 1) * 10).toBeLessThanOrEqual(500);
    }
  });
});
