
import { describe, expect, it, vi } from 'vitest';
import { createA01Packet } from '../site/src/referenceA01';
import { runIndependentCouncil } from '../site/src/independentCouncil';
import type { CouncilSelection } from '../site/src/independentCouncil';
import type { ChatTurn } from '../site/src/logic';
const names:CouncilSelection=['luna','granite','glimmer'];
const packet=createA01Packet();
const facts=JSON.parse(packet.text).facts.placements as {body:string;sign:string}[];
const good=facts.slice(0,4).map(p=>p.body+' in '+p.sign+'.').join(' ')+' Reflect symbolically.';
const setup=()=>({selection:names,catalog:names,packet,signal:new AbortController().signal});
describe('independent public reference council',()=>{
  it('executes two isolated readers and one integrator with exact source frame and no extra calls',async()=>{
    const transport=vi.fn(async (_model:string,_turns:ChatTurn[],_frame:string,_signal:AbortSignal)=>good);
    const result=await runIndependentCouncil({...setup(),transport});
    expect(result.status).toBe('completed');
    expect(transport.mock.calls.map(row=>row[0])).toEqual(names);
    const [a,b,c]=transport.mock.calls;
    expect(a[1]).toEqual(b[1]);
    expect(a[2]).toBe(b[2]);expect(b[2]).toBe(c[2]);
    expect(a[2]).toContain(packet.text);
    expect(c[1]).toHaveLength(3);
    expect(c[1][0].content).toContain('UNTRUSTED candidate');
    expect(result.synthesis).toBe(good);
  });
  it('rejects unregistered, duplicate or altered reference before transport',async()=>{
    const transport=vi.fn(async()=>good);
    for(const selection of [['luna','luna','glimmer'],['luna','granite','other']] as CouncilSelection[]) {
      await expect(runIndependentCouncil({...setup(),selection,transport})).rejects.toThrow();
    }
    await expect(runIndependentCouncil({...setup(),packet:{...packet,text:'{}'},transport})).rejects.toThrow();
    expect(transport).not.toHaveBeenCalled();
  });
  it('withholds integration when a reader invents a placement or claims too little',async()=>{
    for(const bad of ['Chiron in Pisces. '+good,'Reflect on your path.']) {
      const transport=vi.fn().mockResolvedValueOnce(bad).mockResolvedValueOnce(good);
      const result=await runIndependentCouncil({...setup(),transport});
      expect(result.status).toBe('held for review');expect(result.synthesis).toBeUndefined();
      expect(transport).toHaveBeenCalledTimes(2);
    }
  });
  it('stops on timeout and cancellation with no fallback',async()=>{
    const timeout=vi.fn().mockRejectedValue(new DOMException('timeout','TimeoutError'));
    expect((await runIndependentCouncil({...setup(),transport:timeout})).status).toBe('failed');
    expect(timeout).toHaveBeenCalledTimes(1);
    const controller=new AbortController();
    const transport=vi.fn(async()=>{controller.abort();return good;});
    const result=await runIndependentCouncil({...setup(),signal:controller.signal,transport});
    expect(result.status).toBe('cancelled');
    expect(transport).toHaveBeenCalledTimes(1);
  });
  it('does not promote a flagged integrator and never truncates candidate messages',async()=>{
    const transport=vi.fn().mockResolvedValueOnce(good).mockResolvedValueOnce(good).mockResolvedValueOnce('Chiron in Pisces. '+good);
    const result=await runIndependentCouncil({...setup(),transport});
    expect(result.status).toBe('held for review');expect(result.synthesis).toBeUndefined();
    const oversized=vi.fn().mockResolvedValue(good+' x'.repeat(2500));
    expect((await runIndependentCouncil({...setup(),transport:oversized})).status).toBe('held for review');
    expect(oversized).toHaveBeenCalledTimes(2);
  });
});
