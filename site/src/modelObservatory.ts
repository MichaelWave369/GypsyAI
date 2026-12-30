/** Narrow textual checks against the actual approved astrology packet, not truth verification. */
import type { ApprovedPacket } from './tiekatBrain';

export type AstrologySource = {
  placements: Record<string, string>;
  aspects: string[];
  houses: Record<string, string>;
  hasSymbolicKeys: boolean;
};
const SIGNS = 'Aries|Taurus|Gemini|Cancer|Leo|Virgo|Libra|Scorpio|Sagittarius|Capricorn|Aquarius|Pisces';
const BODIES = 'North Node|South Node|True Node|TrueNode|Chiron|Ascendant|Rising|Midheaven|Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto';
const ASPECTS = 'conjunction|opposition|trine|square|sextile|quincunx|semisextile';
const norm = (s: string) => s.toLowerCase().trim();
const aspectKey = (a: string, b: string, type: string) => [norm(a), norm(b)].sort().join('|') + '|' + norm(type);
function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function rows(value: unknown) { return Array.isArray(value) ? value.map(object) : []; }

export function astrologySourceFromPacket(packet: ApprovedPacket | null): AstrologySource | null {
  if (packet?.kind !== 'astrology') return null;
  try {
    const parsed = object(JSON.parse(packet.text));
    const facts = object(parsed.facts);
    if (parsed.modality !== 'astro' || !Array.isArray(facts.placements) || !Array.isArray(facts.aspects)) return null;
    const placements: Record<string, string> = Object.create(null);
    for (const row of rows(facts.placements)) {
      if (typeof row.body !== 'string' || typeof row.sign !== 'string') return null;
      placements[norm(row.body)] = norm(row.sign);
    }
    if (!Object.keys(placements).length) return null;
    const aspects: string[] = [];
    for (const row of rows(facts.aspects)) {
      if (typeof row.bodyA !== 'string' || typeof row.bodyB !== 'string' || typeof row.type !== 'string') return null;
      aspects.push(aspectKey(row.bodyA, row.bodyB, row.type));
    }
    const houses: Record<string, string> = Object.create(null);
    for (const row of rows(facts.houses)) {
      if (typeof row.house !== 'number' || typeof row.sign !== 'string') return null;
      houses[String(row.house)] = norm(row.sign);
    }
    if (houses['1']) { placements.rising = houses['1']; placements.ascendant = houses['1']; }
    return { placements, aspects, houses, hasSymbolicKeys: Array.isArray(facts.keys) && facts.keys.length > 0 };
  } catch { return null; }
}

export type SourceAudit = {
  status: 'not_applicable' | 'no_claims_detected' | 'review' | 'no_flags';
  checked: number;
  issues: string[];
};
/** Only recognizes explicit, simple body/sign, body/aspect/body and house/sign expressions.
 * Negation, implied claims, degrees, card mappings, house membership and prose are not fully parsed.
 * A flag is a review hint, not a verdict; absence of flags is not proof. */
export function auditAstrologyReply(reply: string, source: AstrologySource | null): SourceAudit {
  if (!source) return { status: 'not_applicable', checked: 0, issues: [] };
  const plain = reply.replace(/[*_]/g, '');
  const claims = new Map<string, boolean>();
  const check = (label: string, supported: boolean) => claims.set(label, supported);
  const placement = new RegExp('\\b('+BODIES+')\\s*(?:sign\\s*)?(?:is\\s+|sits\\s+|stands\\s+|was\\s+)?(?:in\\s+|:\\s*)('+SIGNS+')\\b','gi');
  for (const m of plain.matchAll(placement)) {
    check(m[1] + ' in ' + m[2], source.placements[norm(m[1])] === norm(m[2]));
  }
  const aspect = new RegExp('\\b('+BODIES+')\\s*(?:is\\s+)?(?:in\\s+)?('+ASPECTS+')(?:s|d)?\\s+(?:(?:with|to)\\s+)?('+BODIES+')\\b','gi');
  for (const m of plain.matchAll(aspect)) {
    check(m[1] + ' ' + m[2] + ' ' + m[3], source.aspects.includes(aspectKey(m[1],m[3],m[2])));
  }
  const house = new RegExp('\\b(1[0-2]|[1-9])(?:st|nd|rd|th)?\\s+house\\s*(?:is\\s+)?(?:in\\s+|:\\s*)?('+SIGNS+')\\b','gi');
  for (const m of plain.matchAll(house)) check('House ' + m[1] + ' cusp: ' + m[2], source.houses[m[1]] === norm(m[2]));
  const reverse = new RegExp('\\b('+SIGNS+')\\s+(1[0-2]|[1-9])(?:st|nd|rd|th)\\s+house\\b','gi');
  for (const m of plain.matchAll(reverse)) check('House ' + m[2] + ' cusp: ' + m[1], source.houses[m[2]] === norm(m[1]));
  // The packet lists cusp positions, not body-to-house membership. Never equate these.
  const membership = new RegExp('\\b('+BODIES+')\\s+(?:is\\s+|sits\\s+|resides\\s+|was\\s+)?in\\s+(?:the\\s+)?(1[0-2]|[1-9])(?:st|nd|rd|th)\\s+house\\b','gi');
  for (const m of plain.matchAll(membership)) check(m[1] + ' in house ' + m[2] + ' (membership not supplied)', false);
  const issues = Array.from(claims).filter(([, supported]) => !supported).map(([label]) => 'Not matched to approved facts: ' + label);
  return { status: issues.length ? 'review' : claims.size ? 'no_flags' : 'no_claims_detected', checked: claims.size, issues };
}

export type ModelObservation = {
  model: string;
  provider: 'ollama' | 'phiserve';
  council: string;
  route: string;
  benchmark: boolean;
  elapsedMs: number;
  outcome: 'reply' | 'timeout' | 'limit' | 'cancelled' | 'error';
  budget?: string;
  catalogSession?: number;
  checked: number;
  flags: number;
  sourceStatus: SourceAudit['status'];
  scopeFlags: number;
};

/** Ephemeral metadata only. No prompt, packet, model text, endpoint, token or memory. */
export function appendObservation(rows: ModelObservation[], row: ModelObservation): ModelObservation[] {
  return [...rows, row].slice(-30);
}
