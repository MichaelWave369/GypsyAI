import { getHermeticProfile } from '@/lib/hermetic';
import type { HermeticProfile } from '@/lib/hermetic';

type RecordRow = { key: string; value: unknown };
const sections = ['sephiroth','paths','suit_elements','number_to_sephirah','decans','sign_to_major_key'] as const;
type Section = typeof sections[number];
function rows(profile: HermeticProfile, section: Section): RecordRow[] {
  switch(section) {
    case 'sephiroth': return profile.sephiroth.map(v => ({key:String(v.number),value:v}));
    case 'paths': return profile.paths.map(v => ({key:v.hebrew_letter,value:v}));
    case 'decans': return profile.decans.map(v => ({key:v.sign + ' / ' + v.degree_range,value:v}));
    default: return Object.entries(profile[section]).map(([key,value]) => ({key,value}));
  }
}
function canonical(v: unknown): string {
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (v !== null && typeof v === 'object') {
    const o = v as Record<string,unknown>;
    return '{' + Object.keys(o).sort().map(k => JSON.stringify(k) + ':' + canonical(o[k])).join(',') + '}';
  }
  return JSON.stringify(v);
}
function index(values: RecordRow[]) {
  const result = new Map<string,unknown>();
  for (const row of values) {
    if (result.has(row.key)) throw Error('GAIA_REGISTRY_DUPLICATE_KEY');
    result.set(row.key,row.value);
  }
  return result;
}

/** Compare stored fields only, ignoring JSON object key order. No historical independence claim. */
export function compareHermeticRegistryStructures(left: HermeticProfile, right: HermeticProfile) {
  return sections.map(section => {
    const a = index(rows(left,section)), b = index(rows(right,section));
    const keys = Array.from(new Set([...a.keys(), ...b.keys()])).sort();
    return {
      section,
      entries: keys.map(key => ({
        key,
        left: a.get(key),
        right: b.get(key),
        status: !a.has(key) ? 'right-only' as const : !b.has(key) ? 'left-only' as const :
          canonical(a.get(key)) === canonical(b.get(key)) ? 'matching' as const : 'different' as const,
      })),
    };
  });
}

export function compareGaiaHermeticRegistries() {
  const left = getHermeticProfile('gd'), right = getHermeticProfile('thoth');
  return {
    sources: [
      {profile:left.profile,description:left.description,locator:'src/lib/hermetic/correspondences.gd.json'},
      {profile:right.profile,description:right.description,locator:'src/lib/hermetic/correspondences.thoth.json'},
    ],
    sections: compareHermeticRegistryStructures(left,right),
    claim_boundary:'Stored content comparison only. Matching records are not independent evidence, historical consensus, meaning equivalence or physical causation.',
  };
}
