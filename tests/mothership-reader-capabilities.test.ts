import { describe, expect, it, vi } from 'vitest';
import { readerCapabilities, stageLocalReaderReview } from '@/lib/mothership/readerCapabilities';
import type { ReviewRequest } from '@/lib/mothership/readerCapabilities';
import { runGypsyHermeticReader } from '@/lib/mothership/reflectionAdapters';
import { getHermeticProfile } from '@/lib/hermetic';

const fixture = () => runGypsyHermeticReader('gd', Object.keys(getHermeticProfile('gd').sign_to_major_key)[0]);
describe('GAIA G03 local review boundary (not a PhiTrust grant)', () => {
  it('advertises all five readers without granting remote authority', () => {
    const caps = readerCapabilities();
    expect(caps).toHaveLength(5);
    expect(caps.every(x => x.external_authority === 'NONE' && x.status === 'advertised-not-authorized')).toBe(true);
  });
  it('requires explicit approval, exact scope, and consumes once', async () => {
    const source = await fixture();
    const staged = await stageLocalReaderReview(source);
    expect(staged.request.resource_sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(() => staged.approve(staged.request, false)).toThrow('GAIA_REVIEW_CONFIRMATION_REQUIRED');
    for (const change of [{recipient:'remote'}, {action:'store'}, {reader_id:'gypsy.astro'}, {resource_sha256:'wrong'}]) {
      expect(() => staged.approve({...staged.request,...change} as ReviewRequest, true)).toThrow('GAIA_REVIEW_SCOPE_MISMATCH');
    }
    const result = staged.approve(staged.request,true);
    expect(JSON.parse(result.preview)).toEqual(source);
    expect(result.receipt.external_authority).toBe('NONE');
    expect(() => staged.approve(staged.request,true)).toThrow('GAIA_REVIEW_UNAVAILABLE');
  });
  it('snapshots the exact resource, unaffected by caller mutations', async () => {
    const source = await fixture();
    const staged = await stageLocalReaderReview(source);
    source.claim_boundary = 'changed after staging';
    expect(JSON.parse(staged.approve(staged.request,true).preview).claim_boundary).not.toBe(source.claim_boundary);
    expect((await stageLocalReaderReview(source)).request.resource_sha256).not.toBe(staged.request.resource_sha256);
  });
  it('revokes and expires without releasing payloads', async () => {
    const source = await fixture();
    const revoked = await stageLocalReaderReview(source);
    revoked.revoke();
    expect(() => revoked.approve(revoked.request,true)).toThrow('GAIA_REVIEW_UNAVAILABLE');
    const timed = await stageLocalReaderReview(source);
    const clock = vi.spyOn(Date,'now').mockReturnValue(timed.expires_at);
    try { expect(() => timed.approve(timed.request,true)).toThrow('GAIA_REVIEW_EXPIRED'); }
    finally { clock.mockRestore(); }
  });
  it('rejects unknown readers and oversize payloads', async () => {
    const source = await fixture();
    await expect(stageLocalReaderReview({...source,reader:{...source.reader,id:'unknown'}})).rejects.toThrow('GAIA_INVALID_REVIEW_ENVELOPE');
    await expect(stageLocalReaderReview({...source,claim_boundary:'x'.repeat(70000)})).rejects.toThrow('GAIA_REVIEW_TOO_LARGE');
  });
});
