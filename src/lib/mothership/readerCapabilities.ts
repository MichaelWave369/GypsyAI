import { MOTHERSHIP_READER_SCHEMA } from './contract';
import type { MothershipReaderEnvelope } from './contract';

const READERS = ['gypsy.astro', 'gypsy.tarot', 'gypsy.hermetic', 'gypsy.genekeys', 'gypsy.lineage'] as const;
export type GaiaReaderId = typeof READERS[number];
const LOCAL_RECIPIENT = 'gaia.local.review';
const MAX_REVIEW_MS = 5 * 60 * 1000;
const MAX_BYTES = 64 * 1024;
const schema = 'gaia.reader-review.v0.1' as const;

export function readerCapabilities() {
  return READERS.map(reader_id => ({
    reader_id, reader_schema: MOTHERSHIP_READER_SCHEMA,
    action: 'inspect-local' as const, recipient: LOCAL_RECIPIENT,
    status: 'advertised-not-authorized' as const,
    external_authority: 'NONE' as const,
  }));
}

export type ReviewRequest = {
  reader_id: GaiaReaderId;
  action: 'inspect-local';
  recipient: 'gaia.local.review';
  resource_sha256: string;
};
export type LocalReviewReceipt = {
  schema: typeof schema;
  reader_id: GaiaReaderId;
  action: 'inspect-local';
  recipient: 'gaia.local.review';
  resource_sha256: string;
  external_authority: 'NONE';
  status: 'local-preview-released';
};

function knownReader(id: unknown): id is GaiaReaderId {
  return READERS.some(reader => reader === id);
}

async function digest(text: string) {
  const bytes = new TextEncoder().encode(text);
  if (bytes.byteLength > MAX_BYTES) throw new Error('GAIA_REVIEW_TOO_LARGE');
  const hash = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * One ephemeral review of an exact serialized reader envelope. This is a
 * same-process UI boundary, not authentication, a broker grant, trusted time,
 * a signature, or proof of envelope provenance. The caller can already see
 * the source material and is responsible for keeping the preview local.
 */
export async function stageLocalReaderReview(envelope: MothershipReaderEnvelope) {
  if (!envelope || envelope.schema !== MOTHERSHIP_READER_SCHEMA || !knownReader(envelope.reader?.id) ||
      !Array.isArray(envelope.observations) || !Array.isArray(envelope.interpretations) ||
      !Array.isArray(envelope.provenance) || !Array.isArray(envelope.warnings) ||
      typeof envelope.claim_boundary !== 'string') {
    throw new Error('GAIA_INVALID_REVIEW_ENVELOPE');
  }
  // Keep only the JSON snapshot, never an alias to caller-owned mutable data.
  let snapshot = JSON.stringify(envelope);
  const reader_id = envelope.reader.id as GaiaReaderId;
  // Recheck the serialized identity; non-JSON object hooks are not supported.
  const parsed = JSON.parse(snapshot) as MothershipReaderEnvelope;
  if (parsed.schema !== MOTHERSHIP_READER_SCHEMA || parsed.reader?.id !== reader_id) {
    throw new Error('GAIA_REVIEW_IDENTITY_CHANGED');
  }
  const resource_sha256 = await digest(snapshot);
  const issued = Date.now();
  const expires = issued + MAX_REVIEW_MS;
  let status: 'staged' | 'revoked' | 'consumed' = 'staged';
  const clear = () => { snapshot = ''; };
  const request: ReviewRequest = { reader_id, action: 'inspect-local', recipient: LOCAL_RECIPIENT, resource_sha256 };

  return {
    request: Object.freeze({...request}),
    expires_at: expires,
    external_authority: 'NONE' as const,
    revoke() {
      if (status === 'staged') { status = 'revoked'; clear(); }
    },
    // The explicit boolean is local caller attestation, not authenticated consent.
    approve(candidate: ReviewRequest, confirmed: boolean): { preview: string; receipt: LocalReviewReceipt } {
      if (status !== 'staged') throw new Error('GAIA_REVIEW_UNAVAILABLE');
      const now = Date.now();
      if (now < issued || now >= expires) { status = 'revoked'; clear(); throw new Error('GAIA_REVIEW_EXPIRED'); }
      if (confirmed !== true) throw new Error('GAIA_REVIEW_CONFIRMATION_REQUIRED');
      if (!candidate || candidate.reader_id !== request.reader_id ||
          candidate.action !== request.action || candidate.recipient !== request.recipient ||
          candidate.resource_sha256 !== request.resource_sha256) throw new Error('GAIA_REVIEW_SCOPE_MISMATCH');
      const preview = snapshot;
      status = 'consumed'; clear();
      return { preview, receipt: { schema, ...request, external_authority: 'NONE', status: 'local-preview-released' } };
    },
  };
}
