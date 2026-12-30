import { describe, expect, it } from 'vitest';
import { getHermeticProfile } from '@/lib/hermetic';
import { compareGaiaHermeticRegistries, compareHermeticRegistryStructures } from '../site/src/registryComparison';

describe('G06a local Hermetic registry evidence comparison', () => {
  it('reports the actual shared records without implying independent traditions', () => {
    const result = compareGaiaHermeticRegistries();
    expect(result.sources.map(s=>s.profile)).toEqual(['golden-dawn-inspired','thoth-inspired']);
    const entries = result.sections.flatMap(s=>s.entries);
    expect(result.sections.map(s=>s.entries.length)).toEqual([10,22,4,10,36,12]);
    expect(entries).toHaveLength(94);
    expect(entries.every(e=>e.status==='matching')).toBe(true);
    expect(result.claim_boundary).toContain('not independent evidence');
  });
  it('retains different and one-sided records rather than guessing or collapsing', () => {
    const a = structuredClone(getHermeticProfile('gd')), b = structuredClone(a);
    b.sign_to_major_key.Aries = 'Synthetic changed value';
    delete b.sign_to_major_key.Taurus;
    b.sign_to_major_key.Example = 'Synthetic new value';
    const section = compareHermeticRegistryStructures(a,b).find(s=>s.section==='sign_to_major_key')!;
    expect(section.entries.find(e=>e.key==='Aries')).toMatchObject({status:'different',left:'The Emperor',right:'Synthetic changed value'});
    expect(section.entries.find(e=>e.key==='Taurus')?.status).toBe('left-only');
    expect(section.entries.find(e=>e.key==='Example')?.status).toBe('right-only');
  });
  it('rejects ambiguous duplicate keys', () => {
    const a = structuredClone(getHermeticProfile('gd'));
    a.paths.push(a.paths[0]);
    expect(()=>compareHermeticRegistryStructures(a,getHermeticProfile('thoth'))).toThrow('GAIA_REGISTRY_DUPLICATE_KEY');
  });
});
