import { finalizeReaderEnvelope, MOTHERSHIP_READER_SCHEMA } from './contract';
import type { MothershipReaderEnvelope } from './contract';
import { getSpreadPositions } from '@/lib/tarot/engine';
import deck from '@/lib/tarot/deck.json';
import { buildGeneKeysProfile } from '@/lib/genekeys';
import { getHermeticProfile } from '@/lib/hermetic';
import type { HermeticProfileName } from '@/lib/hermetic';
import type { AncestryData } from '@/lib/ancestry/types';
import type { TarotCard, TarotSpreadType } from '@/types';

type ConfirmedCard = { cardId: string; position: string; orientation: 'upright' | 'reversed' };
const boundary = 'Symbolic reflection only; no prediction, diagnosis, physical measurement, or OBLP canon.';
function envelope(id: string, name: string, implementation: string, kind: string, payload: unknown): MothershipReaderEnvelope {
  return {
    schema: MOTHERSHIP_READER_SCHEMA,
    reader: { id, name, version: '0.1.0', implementation },
    input: { kind, payload }, observations: [], interpretations: [], provenance: [],
    warnings: [], claim_boundary: boundary,
  };
}

/** Import a caller-confirmed result, never draw or redraw cards. Confirmation is operator attestation. */
export async function runGypsyTarotReader(spread: TarotSpreadType, cards: readonly ConfirmedCard[]) {
  const positions = getSpreadPositions(spread);
  if (!Array.isArray(positions) || !Array.isArray(cards) || cards.length !== positions.length) {
    throw new Error('GAIA_INVALID_SPREAD');
  }
  const seen = new Set<string>();
  const catalog = deck as TarotCard[];
  const result = cards.map((entry, i) => {
    if (!entry || entry.position !== positions[i] || seen.has(entry.cardId) ||
      !['upright', 'reversed'].includes(entry.orientation)) throw new Error('GAIA_INVALID_DRAW');
    const card = catalog.find((item) => item.id === entry.cardId);
    if (!card) throw new Error('GAIA_UNKNOWN_CARD');
    seen.add(entry.cardId);
    return { card, position: entry.position, orientation: entry.orientation };
  });
  const e = envelope('gypsy.tarot', 'GAIA Tarot Reader', 'src/lib/tarot/deck.json',
    'operator_confirmed_draw', { spread, cards: result.map(({card, position, orientation}) => ({card_id: card.id, position, orientation})) });
  e.observations = result.map(({card, position, orientation}, i) => ({
    id: 'tarot.card.' + i, claim_class: 'source_observation', label: 'Operator-reported card and catalog identity',
    value: { card_id: card.id, name: card.name, position, orientation }, source: 'Operator-confirmed input + GAIA deck',
  }));
  e.interpretations = result.map(({card, orientation}, i) => ({
    id: 'tarot.meaning.' + i, framework: 'GAIA editorial tarot', claim_class: 'symbolic_interpretation',
    summary: orientation === 'upright' ? card.short_upright_meaning : card.short_reversed_meaning,
    based_on: ['tarot.card.' + i],
  }));
  e.provenance = [{ id: 'deck', kind: 'dataset', label: 'GAIA tarot deck', locator: 'src/lib/tarot/deck.json' },
    { id: 'draw', kind: 'operator', label: 'Caller-confirmed card identities; no independent draw attestation' }];
  return finalizeReaderEnvelope(e);
}

/** Registry lookup only; source-specific traditions remain separate. */
export async function runGypsyHermeticReader(profile: HermeticProfileName, sign: string) {
  if (profile !== 'gd' && profile !== 'thoth') throw new Error('GAIA_INVALID_PROFILE');
  const catalog = getHermeticProfile(profile);
  if (!Object.prototype.hasOwnProperty.call(catalog.sign_to_major_key, sign)) throw new Error('GAIA_INVALID_SIGN');
  const key = catalog.sign_to_major_key[sign];
  const locator = 'src/lib/hermetic/correspondences.' + profile + '.json';
  const e = envelope('gypsy.hermetic', 'GAIA Hermetic Reader', locator, 'registry_lookup', { profile, sign });
  e.observations = [{ id: 'hermetic.registry', claim_class: 'source_observation', label: 'Stored correspondence',
    value: { profile, sign, tarot_key: key }, source: locator }];
  e.interpretations = [{ id: 'hermetic.mapping', framework: catalog.profile, claim_class: 'symbolic_interpretation',
    summary: sign + ' corresponds to ' + key + ' within this registry.', based_on: ['hermetic.registry'] }];
  e.provenance = [{ id: 'registry', kind: 'dataset', label: catalog.profile, locator }];
  e.warnings = [{ code: 'REGISTRY_NOT_EXTERNAL_VERIFICATION', severity: 'caution', message: 'Recorded correspondence is not proof of historical consensus or a physical relationship.' }];
  return finalizeReaderEnvelope(e);
}

/** Compute locally from a Date; omit the birth timestamp from the returned envelope. */
export async function runGypsyGeneKeysReader(date: Date) {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) throw new Error('GAIA_INVALID_DATE');
  const profile = buildGeneKeysProfile(date);
  const mappings = Object.entries(profile.activationSequence).map(([sphere, entry]) => ({sphere, key: entry.key, line: entry.line}));
  const e = envelope('gypsy.genekeys', 'GAIA Gene Keys Reader', 'src/lib/genekeys/index.ts',
    'local_timestamp_not_exported', {});
  e.observations = [{ id: 'genekeys.activation', claim_class: 'modeled_theoretical', label: 'Approximate symbolic activation mappings',
    value: mappings, source: 'GAIA approximate activation-sequence engine' }];
  e.provenance = [{ id: 'engine', kind: 'code', label: 'GAIA Gene Keys engine', locator: 'src/lib/genekeys/index.ts' },
    { id: 'mandala', kind: 'dataset', label: 'Local mandala mapping', locator: 'src/lib/genekeys/mandala.json' }];
  e.warnings = [{ code: 'APPROXIMATE_MAPPING', severity: 'caution', message: 'Not an official profile, genetic measurement, diagnosis or validated prediction. Derived mappings may still be sensitive.' }];
  return finalizeReaderEnvelope(e);
}

/** Aggregate counts only. No raw lineage, names, dates, locations or arbitrary metadata are retained. */
export async function runGypsyLineageReader(data: AncestryData, approved = false) {
  if (approved !== true) throw new Error('GAIA_LINEAGE_APPROVAL_REQUIRED');
  if (!data || !data.people || !data.families || typeof data.people !== 'object' ||
      typeof data.families !== 'object' || Array.isArray(data.people) || Array.isArray(data.families)) {
    throw new Error('GAIA_INVALID_LINEAGE');
  }
  const counts = { people: Object.keys(data.people).length, families: Object.keys(data.families).length };
  const e = envelope('gypsy.lineage', 'GAIA Lineage Aggregate Reader', 'src/lib/mothership/reflectionAdapters.ts',
    'approved_local_aggregate', {});
  e.observations = [{ id: 'lineage.counts', claim_class: 'source_observation', label: 'Counts of imported records',
    value: counts, source: 'Operator-supplied local GEDCOM-derived records' }];
  e.provenance = [{ id: 'local', kind: 'operator', label: 'Operator-approved counts; records not independently verified' }];
  e.warnings = [{ code: 'COUNTS_ONLY', severity: 'caution', message: 'Counts may still be identifying in context; do not infer identities, cultures, relationships or traits.' }];
  return finalizeReaderEnvelope(e);
}
