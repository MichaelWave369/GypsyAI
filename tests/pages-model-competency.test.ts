
import { describe, expect, it } from 'vitest';
import { summarizeCompetency } from '../site/src/modelCompetency';
import type { ModelObservation } from '../site/src/modelObservatory';
const base: ModelObservation = { model:'luna', provider:'ollama', council:'disabled', route:'astrology_focused',
  benchmark:true, elapsedMs:1000, outcome:'reply', checked:4, flags:0, scopeFlags:0, sourceStatus:'no_flags', budget:'standard', catalogSession:1 };
describe('A01 competency registry', () => {
  it('requires three clean, nontrivial observations before a narrow candidate label', () => {
    expect(summarizeCompetency([base,base])[0].status).toBe('insufficient evidence');
    expect(summarizeCompetency([base,base,{...base,checked:0}])[0].status).toBe('insufficient evidence');
    expect(summarizeCompetency([base,base,{...base,elapsedMs:5000}])[0]).toMatchObject({status:'A01 reflection candidate',medianReplyMs:1000});
  });
  it('does not ignore contradictory claims, timeouts, or output limits', () => {
    for (const row of [{...base,flags:1},{...base,outcome:'timeout' as const},{...base,outcome:'limit' as const}]) {
      expect(summarizeCompetency([base,base,base,row])[0].status).toBe('review needed');
    }
  });
  it('separates model, provider, council, budget and catalog session; excludes other turns', () => {
    const rows = summarizeCompetency([base,{...base,model:'granite'},{...base,provider:'phiserve'},{...base,council:'swarm_synthesis'},
      {...base,budget:'extended'},{...base,catalogSession:2},{...base,benchmark:false},{...base,route:'tarot_focused'}]);
    expect(rows).toHaveLength(6);
    expect(rows.every(r=>r.attempts===1)).toBe(true);
  });
  it('retains cancellations but never counts them as successful runs', () => {
    const row=summarizeCompetency([base,base,{...base,outcome:'cancelled'}])[0];
    expect(row).toMatchObject({attempts:3,replies:2,cancelled:1,status:'insufficient evidence'});
  });
});
