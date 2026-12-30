
import { readerCapabilities } from '@/lib/mothership/readerCapabilities';

/** GAIA-owned advertisement, not canonical Infinite Home registration or a trust grant. */
export function gaiaHomeRoomProposal() {
  return {
    schema: 'gaia.infinite-home.room-proposal.v0.1',
    service_id: 'gaia.reflection',
    display_name: 'GAIA · Sanctuary of Reflection',
    repository: 'MichaelWave369/GypsyAI',
    room_id: null,
    room_binding: 'unbound-owner-review-required',
    canonical_registry_verified: false,
    external_authority: 'NONE',
    runtime: 'browser-local',
    routes: { sanctuary:'#homebridge', reading_room:'#readings', oracle:'#oracle', local_lab:'#lab', sovereignty:'#settings' },
    readers: readerCapabilities(),
    offerings: [
      { id:'gaia.reading.local', mode:'explicit-local-UI', data:'user-reviewed reading packet' },
      { id:'gaia.observatory.a01', mode:'explicit-local-UI', data:'synthetic public reference and ephemeral outcome metadata' },
      { id:'gaia.council.a01', mode:'explicit-local-UI', data:'synthetic public reference; up to three sequential selected Ollama requests' }
    ],
    dependencies: [
      { id:'infinite-home.room-registry', state:'not-connected' },
      { id:'phi-trust-universal', state:'not-connected' },
      { id:'tmc-memory', state:'not-connected' },
      { id:'phistream', state:'research-only-not-connected-to-oracle' }
    ],
    constraints: [
      'No room identifier may be assumed or reserved by this proposal.',
      'No external broker or model execution authority granted.',
      'No automatic inference, network handoff, memory export, or ancestry transfer.',
      'SourceLock is a partial textual review heuristic; symbolic readings are not scientific predictions.',
      'Owner must reconcile an actual room assignment and service contract before binding.'
    ]
  } as const;
}
