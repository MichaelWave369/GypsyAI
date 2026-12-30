import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readerCapabilities } from '@/lib/mothership/readerCapabilities';
import catalog from '../docs/construct/catalog.json';

describe('G05a inert reader training capsules', () => {
  it('covers all advertised readers with source-located programs and no granted authority', () => {
    expect(catalog.external_authority).toBe('NONE');
    expect(catalog.program_format).toBe('phi.program/1');
    expect(catalog.capsules.map(c => c.reader_id).sort()).toEqual(readerCapabilities().map(c => c.reader_id).sort());
    expect(new Set(catalog.capsules.map(c => c.program_id)).size).toBe(5);
    for (const c of catalog.capsules) {
      expect(c.authority).toBe('NONE');
      expect(c.kind).toBe('inert-training-program');
      expect(c.program_path).toBe('docs/construct/' + c.program_id + '.json');
      expect(c.implementation).toMatch(/^src\/lib\/mothership\/(astroAdapter|reflectionAdapters)\.ts$/);
      expect(readFileSync(c.implementation,'utf8')).toContain('function ' + c.entrypoint + '(');
    }
  });
  it('keeps source programs portable, well formed and independent of one another', () => {
    for (const c of catalog.capsules) {
      const raw = readFileSync(c.program_path,'utf8');
      expect(Buffer.byteLength(raw,'utf8')).toBeLessThanOrEqual(131072);
      const p = JSON.parse(raw);
      expect(Object.keys(p).sort()).toEqual(['format','id','title','domain','goal','context','branches','transfer'].sort());
      expect(p.format).toBe('phi.program/1'); expect(p.id).toBe(c.program_id);
      expect(p.branches).toHaveLength(2);
      const steps = [...p.branches,p.transfer];
      expect(new Set(steps.map(b => b.id)).size).toBe(3);
      expect(p.transfer.id).toBe('transfer');
      for (const b of steps) {
        expect(Object.keys(b).sort()).toEqual(['id','parent','title','change','prompt','choices','answer','why','source'].sort());
        expect(b.parent).toBe('root');
        expect(b.choices).toHaveLength(3);
        expect(new Set(b.choices.map((x: string) => x.trim().toLowerCase())).size).toBe(3);
        expect([0,1,2]).toContain(b.answer);
        expect(b.source.length).toBeGreaterThan(0);
      }
      expect(p.branches.map((b: {prompt: string}) => b.prompt)).not.toContain(p.transfer.prompt);
    }
  });
});
