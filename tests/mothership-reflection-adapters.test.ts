import { describe, expect, it } from 'vitest';
import { drawCards } from '@/lib/tarot/engine';
import { getHermeticProfile } from '@/lib/hermetic';
import { runGypsyTarotReader, runGypsyHermeticReader, runGypsyGeneKeysReader, runGypsyLineageReader } from '@/lib/mothership/reflectionAdapters';
import type { AncestryData } from '@/lib/ancestry/types';

const cards = drawCards('three-card', 'gaia-g02-test').map(({card, position, orientation}) => ({cardId: card.id, position, orientation}));

describe('GAIA G02 source-bounded readers', () => {
  it('keeps confirmed cards and stable receipts without redrawing', async () => {
    const a = await runGypsyTarotReader('three-card', cards);
    const b = await runGypsyTarotReader('three-card', cards);
    expect(a.receipt_hash).toBe(b.receipt_hash);
    expect(a.observations.map(o => o.value)).toMatchObject(cards.map(c => ({card_id:c.cardId, position:c.position, orientation:c.orientation})));
    expect(a.interpretations.every(i => i.claim_class === 'symbolic_interpretation')).toBe(true);
  });
  it('rejects fabricated IDs, duplicates, wrong positions and invalid orientation', async () => {
    await expect(runGypsyTarotReader('three-card', [{...cards[0],cardId:'fake'}, ...cards.slice(1)])).rejects.toThrow('GAIA_UNKNOWN_CARD');
    await expect(runGypsyTarotReader('three-card', [cards[0], {...cards[1],cardId:cards[0].cardId},cards[2]])).rejects.toThrow('GAIA_INVALID_DRAW');
    await expect(runGypsyTarotReader('three-card', [...cards].reverse())).rejects.toThrow('GAIA_INVALID_DRAW');
    await expect(runGypsyTarotReader('single', cards)).rejects.toThrow('GAIA_INVALID_SPREAD');
  });
  it('retains registry provenance for each Hermetic tradition and rejects unknown signs', async () => {
    for (const profile of ['gd','thoth'] as const) {
      const sign = Object.keys(getHermeticProfile(profile).sign_to_major_key)[0];
      const e = await runGypsyHermeticReader(profile, sign);
      expect(e.observations[0].value).toMatchObject({profile, sign});
      expect(e.provenance[0].locator).toContain(profile);
      expect(e.interpretations[0].claim_class).toBe('symbolic_interpretation');
    }
    await expect(runGypsyHermeticReader('gd', '__proto__')).rejects.toThrow('GAIA_INVALID_SIGN');
  });
  it('keeps approximate Gene Keys mappings modeled and birth timestamp private', async () => {
    const date = new Date('2000-01-02T03:04:05.000Z');
    const e = await runGypsyGeneKeysReader(date);
    expect(e.observations[0].claim_class).toBe('modeled_theoretical');
    expect(e.observations[0].value).toHaveLength(4);
    expect(JSON.stringify(e)).not.toContain(date.toISOString());
    await expect(runGypsyGeneKeysReader(new Date(NaN))).rejects.toThrow('GAIA_INVALID_DATE');
  });
  it('requires explicit lineage approval and never includes raw identifiers', async () => {
    const data: AncestryData = {people: {privateId: {id:'privateId', names:['PRIVATE NAME'], birth:{type:'BIRT',date:'PRIVATE DATE',place:'PRIVATE PLACE'}, events:[], notes:['PRIVATE NOTE'], famc:[], fams:[], sources:[]}}, families:{}, warnings:['PRIVATE WARNING']};
    await expect(runGypsyLineageReader(data)).rejects.toThrow('GAIA_LINEAGE_APPROVAL_REQUIRED');
    const e = await runGypsyLineageReader(data, true);
    expect(e.observations[0].value).toEqual({people:1,families:0});
    expect(JSON.stringify(e)).not.toMatch(/PRIVATE|privateId/);
    expect(e.interpretations).toEqual([]);
  });
});
