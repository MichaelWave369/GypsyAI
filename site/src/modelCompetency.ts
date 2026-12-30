
import type { ModelObservation } from './modelObservatory';

export type CompetencyRow = {
  model: string; provider: ModelObservation['provider']; council: string; budget: string; catalogSession: number;
  attempts: number; replies: number; timeouts: number; limits: number; errors: number; cancelled: number;
  reviewReplies: number; lowCoverageReplies: number; medianReplyMs: number | null;
  status: 'insufficient evidence' | 'review needed' | 'A01 reflection candidate';
};

/** A descriptive local A01 evidence registry, not a ranking or capability certification. */
export function summarizeCompetency(rows: readonly ModelObservation[]): CompetencyRow[] {
  const groups = new Map<string, ModelObservation[]>();
  for (const row of rows) {
    if (!row.benchmark || row.route !== 'astrology_focused') continue;
    const key = JSON.stringify([row.provider, row.model, row.council, row.budget ?? 'legacy', row.catalogSession ?? 0]);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return Array.from(groups.values(), (group): CompetencyRow => {
    const first = group[0];
    const replies = group.filter(r => r.outcome === 'reply');
    const reviewReplies = replies.filter(r => r.flags > 0 || r.scopeFlags > 0 || r.sourceStatus === 'review').length;
    const lowCoverageReplies = replies.filter(r => r.checked < 3 || r.sourceStatus !== 'no_flags').length;
    const timeouts = group.filter(r => r.outcome === 'timeout').length;
    const limits = group.filter(r => r.outcome === 'limit').length;
    const errors = group.filter(r => r.outcome === 'error').length;
    const cancelled = group.filter(r => r.outcome === 'cancelled').length;
    const times = replies.map(r => r.elapsedMs).sort((a,b) => a-b);
    const middle = Math.floor(times.length / 2);
    const medianReplyMs = times.length ? (times.length % 2 ? times[middle] : (times[middle - 1] + times[middle]) / 2) : null;
    const status = reviewReplies || timeouts || limits || errors ? 'review needed'
      : replies.length >= 3 && !lowCoverageReplies ? 'A01 reflection candidate' : 'insufficient evidence';
    return { model:first.model, provider:first.provider, council:first.council, budget:first.budget ?? 'legacy',
      catalogSession:first.catalogSession ?? 0, attempts:group.length, replies:replies.length, timeouts, limits, errors, cancelled,
      reviewReplies, lowCoverageReplies, medianReplyMs, status };
  });
}
