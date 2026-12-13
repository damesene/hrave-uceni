import { describe, expect, it } from 'vitest';
import { SUBJECTS } from '#lib/curriculum/games.js';
import { medalReaction } from '#lib/data/scoring.js';
import { ITEMS, WEAR_SLOTS } from '#lib/nest/catalogue.js';
import {
  BASE_POSE,
  MARKER_SLOTS,
  OWL_REACTIONS,
  OWL_SUBJECTS,
  owlOutfit,
  SLOTS,
  WING_ANGLES,
} from './owl.js';

describe('owl guide', () => {
  it('has props for every subject, in known slots', () => {
    expect(Object.keys(OWL_SUBJECTS).sort()).toEqual(SUBJECTS.map((s) => s.id).sort());
    for (const subject of SUBJECTS) {
      const outfit = OWL_SUBJECTS[subject.id];
      expect(outfit.props.length, subject.id).toBeGreaterThan(0);
      for (const { slot } of outfit.props) expect(Object.keys(SLOTS)).toContain(slot);
      // One prop per slot: two would sit on top of each other.
      const slots = outfit.props.map((p) => p.slot);
      expect(new Set(slots).size, subject.id).toBe(slots.length);
    }
  });

  it('marks every subject in a slot no shop item takes', () => {
    // Math waits for the owner's choice among the drafted markers (2026-12-13);
    // the test fails once it has one, so this list is emptied then.
    const pending: string[] = ['math'];
    for (const subject of SUBJECTS) {
      const slots = OWL_SUBJECTS[subject.id].props.map((p) => p.slot);
      expect(
        slots.some((slot) => MARKER_SLOTS.includes(slot)),
        subject.id,
      ).toBe(!pending.includes(subject.id));
    }
    for (const slot of MARKER_SLOTS) expect(WEAR_SLOTS as readonly string[]).not.toContain(slot);
    for (const item of ITEMS)
      if ('slot' in item)
        expect(MARKER_SLOTS as readonly string[], item.id).not.toContain(item.slot);
  });

  it('reacts to every medal with its own face', () => {
    expect(Object.keys(OWL_REACTIONS).sort()).toEqual(['bronze', 'gold', 'silver']);
    const gold = owlOutfit({ reaction: medalReaction('🥇') }).pose;
    expect(gold.eyes).toBe('smile');
    expect(gold.mouth).toBe('open');
    expect(gold.wings).toEqual(['up', 'up']);
    expect(gold.animations).toContain('wave');
    expect(owlOutfit({ reaction: medalReaction('🥈') }).pose.wings).toEqual(['out', 'out']);
    expect(owlOutfit({ reaction: medalReaction('🥉') }).pose.eyes).toBe('half');
    // Only gold waves; everyone blinks or bobs.
    expect(owlOutfit({ reaction: 'silver' }).pose.animations).not.toContain('wave');
  });

  it('a reaction wins over a subject; neither is the plain owl', () => {
    expect(owlOutfit({ subject: 'math', reaction: 'gold' })).toEqual(
      owlOutfit({ reaction: 'gold' }),
    );
    expect(owlOutfit({})).toEqual({ pose: BASE_POSE, props: [] });
  });

  it('lets worn things take their slot, the outfit keeps the others', () => {
    const Hat = OWL_SUBJECTS.math.props[0].prop;
    const outfit = owlOutfit({ subject: 'world', worn: [{ slot: 'head', prop: Hat }] });
    expect(outfit.props.filter((p) => p.slot === 'head')).toEqual([{ slot: 'head', prop: Hat }]);
    expect(outfit.props.map((p) => p.slot).sort()).toEqual(['beside', 'ground', 'head']);
    expect(owlOutfit({ worn: [] })).toEqual(owlOutfit({}));
  });

  it('has the nest slots: glasses in front, a scarf under the head, a cape behind', () => {
    expect(SLOTS.eyes.layer).toBe('front');
    expect(SLOTS.neck.layer).toBe('hand');
    expect(SLOTS.back.layer).toBe('behind');
  });

  it('turns every wing position it uses', () => {
    const outfits = [...Object.values(OWL_SUBJECTS), ...Object.values(OWL_REACTIONS)];
    for (const outfit of outfits)
      for (const wing of outfit.pose.wings ?? []) expect(WING_ANGLES[wing]).toBeTypeOf('number');
  });
});
