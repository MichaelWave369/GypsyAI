
import { describe, expect, it, vi } from 'vitest';
import { askLocalModel } from '../site/src/logic';
import { budgetSettings, INFERENCE_BUDGETS, outcomeFromError } from '../site/src/inferenceBudget';
const turns = [{role:'user' as const,content:'A bounded public reference.'}];
const reply = {done:true,message:{role:'assistant',content:'Grounded reply.'}};
function stub(data: unknown) {
  return vi.fn(async (_url: string, _init: RequestInit) => ({ok:true,json:async()=>data}));
}
describe('bounded Ollama transport', () => {
  it('uses explicit finite budgets and loopback privacy constraints', async () => {
    for (const id of ['standard','extended','deep'] as const) {
      const fake=stub(reply);
      expect(await askLocalModel('http://127.0.0.1:11434','luna',turns,'',{budget:id},fake as unknown as typeof fetch)).toBe('Grounded reply.');
      expect(fake).toHaveBeenCalledTimes(1);
      const [url,init]=fake.mock.calls[0];
      expect(url).toBe('http://127.0.0.1:11434/api/chat');
      expect(JSON.parse(init.body as string).options.num_predict).toBe(INFERENCE_BUDGETS[id].tokens);
      expect(init.redirect).toBe('error'); expect(init.credentials).toBe('omit');
      expect(init.signal).toBeDefined();
    }
    expect(budgetSettings('deep').timeoutMs).toBe(360000);
    expect(()=>budgetSettings('unbounded' as never)).toThrow();
  });
  it('rejects partial or empty output, token cap and remote origins without fallback', async () => {
    for(const data of [{done:false,message:reply.message},{done:true,message:{role:'assistant',content:''}},{done:true,done_reason:'length',message:reply.message}]) {
      const fake=stub(data);
      await expect(askLocalModel('http://localhost:11434','x',turns,'',{},fake as unknown as typeof fetch)).rejects.toThrow();
      expect(fake).toHaveBeenCalledTimes(1);
    }
    const fake=stub(reply);
    await expect(askLocalModel('https://example.com','x',turns,'',{},fake as unknown as typeof fetch)).rejects.toThrow();
    expect(fake).not.toHaveBeenCalled();
  });
  it('does not make a call if cancelled; classifies outcomes without retry', async () => {
    const controller=new AbortController(); controller.abort();
    const fake=stub(reply);
    await expect(askLocalModel('http://localhost:11434','x',turns,'',{signal:controller.signal},fake as unknown as typeof fetch)).rejects.toThrow();
    expect(fake).not.toHaveBeenCalled();
    expect(outcomeFromError(new DOMException('timeout','TimeoutError'))).toBe('timeout');
    expect(outcomeFromError(new DOMException('cancel','AbortError'))).toBe('cancelled');
    const error=new Error(); error.name='InferenceLimitError'; expect(outcomeFromError(error)).toBe('limit');
  });
});
