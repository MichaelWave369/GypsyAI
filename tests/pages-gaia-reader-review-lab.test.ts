import { describe, expect, it } from 'vitest';
import { prepareHermeticReview, readerLabSigns } from '../site/src/gaiaReaderLab';

describe('GAIA browser reader review integration', () => {
  it('uses actual registry data for both profiles and exact local review', async () => {
    for (const p of ['gd','thoth'] as const) {
      const sign = readerLabSigns(p)[0];
      const staged = await prepareHermeticReview(p,sign);
      const approved = staged.approve(staged.request,true);
      const data = JSON.parse(approved.preview);
      expect(data.reader.id).toBe('gypsy.hermetic');
      expect(data.observations[0].value).toMatchObject({profile:p,sign});
      expect(data.interpretations[0].claim_class).toBe('symbolic_interpretation');
      expect(approved.receipt.external_authority).toBe('NONE');
      expect(() => staged.approve(staged.request,true)).toThrow('GAIA_REVIEW_UNAVAILABLE');
    }
  });
  it('revoking a staged reading prevents preview', async () => {
    const staged = await prepareHermeticReview('gd',readerLabSigns('gd')[0]);
    staged.revoke();
    expect(() => staged.approve(staged.request,true)).toThrow('GAIA_REVIEW_UNAVAILABLE');
  });
});
