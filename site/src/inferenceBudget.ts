
/** Browser client-side bounds; cancellation/timeout cannot guarantee daemon-side unload. */
export const INFERENCE_BUDGETS = {
  standard: { label:'Standard', timeoutMs:120000, tokens:768 },
  extended: { label:'Extended', timeoutMs:240000, tokens:1536 },
  deep: { label:'Deep reflection', timeoutMs:360000, tokens:3072 },
} as const;
export type InferenceBudgetId = keyof typeof INFERENCE_BUDGETS;
export type InferenceControl = { budget?: InferenceBudgetId; signal?: AbortSignal };
export function budgetSettings(id: InferenceBudgetId = 'standard') {
  if (!Object.prototype.hasOwnProperty.call(INFERENCE_BUDGETS,id)) throw new Error('Unknown inference budget.');
  return INFERENCE_BUDGETS[id];
}
export function requestSignal(timeoutMs: number, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(timeoutMs);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}
export function outcomeFromError(error: unknown): 'timeout' | 'limit' | 'cancelled' | 'error' {
  if (error instanceof Error) {
    if (error.name === 'TimeoutError') return 'timeout';
    if (error.name === 'AbortError') return 'cancelled';
    if (error.name === 'InferenceLimitError') return 'limit';
  }
  return 'error';
}
export function inferenceLimitError() {
  const error = new Error('Local model hit the configured output limit. No complete reading was accepted. Choose a larger budget manually if appropriate.');
  error.name = 'InferenceLimitError';
  return error;
}
