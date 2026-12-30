
import { describe, expect, it } from 'vitest';
import { appendObservation, astrologySourceFromPacket, auditAstrologyReply } from '../site/src/modelObservatory';
import { createAstroReading } from '../site/src/logic';
import { readingInvitation } from '../site/src/readingExperience';
import { DEFAULT_TIEKAT_CONSENT, permittedPacket, planLocalBrainTurn } from '../site/src/tiekatBrain';

const packet = { kind: 'astrology' as const, label: 'test', text: JSON.stringify({
  modality: 'astro', facts: { placements: [{body:'Sun',sign:'Pisces'}, {body:'Moon',sign:'Virgo'}],
    aspects:[{bodyA:'Sun',bodyB:'Moon',type:'opposition'}], houses:[{house:1,sign:'Virgo'}], keys:['Sun: The Moon'] }
}) };
const source = astrologySourceFromPacket(packet);
describe('GAIA model observatory', () => {
  it('recognizes matched explicit facts, including reverse aspect order', () => {
    const audit = auditAstrologyReply('**Sun in Pisces**. Moon in Virgo. Moon opposition Sun. Virgo 1st house. Rising in Virgo.', source);
    expect(audit).toEqual({ status:'no_flags', checked:5, issues:[] });
  });
  it('flags wrong signs, absent bodies, absent aspects and unsupported membership', () => {
    const audit = auditAstrologyReply('Sun in Taurus. Moon in Scorpio. North Node in Pisces. Sun square Moon. 1st house Leo. Sun in the 12th house.', source);
    expect(audit.status).toBe('review');
    expect(audit.checked).toBe(6);
    expect(audit.issues).toHaveLength(6);
  });
  it('does not certify narrative without recognized claims or absent source', () => {
    expect(auditAstrologyReply('Find balance in your life.', source).status).toBe('no_claims_detected');
    expect(auditAstrologyReply('Sun in Taurus', null).status).toBe('not_applicable');
    expect(astrologySourceFromPacket({ ...packet, text:'{' })).toBeNull();
  });
  it('uses a reproducible complete synthetic reference through real chart generation and planning', async () => {
    const create = () => JSON.stringify(createAstroReading('2000-01-01','12:00',0,0,'tropical').packet);
    const json = create();
    const { chart, packet: compact } = createAstroReading('2000-01-01','12:00',0,0,'tropical');
    const facts = compact.facts as Record<string, unknown[]>;
    expect(facts.placements).toHaveLength(chart.placements.length);
    expect(facts.aspects).toHaveLength(chart.aspects.length);
    expect(facts.houses).toHaveLength(chart.houses.length);
    expect(create()).toBe(json);
    const approved = permittedPacket({ ...packet, text:json }, DEFAULT_TIEKAT_CONSENT);
    expect(approved?.text).toBe(json);
    const turn = await planLocalBrainTurn({ message:readingInvitation('astrology'), consent:DEFAULT_TIEKAT_CONSENT,
      councilMode:'swarm_synthesis', memoryEntries:[], packet:approved });
    expect(turn.route).toBe('astrology_focused');
    expect(turn.promptFrame).toContain(json);
    expect(turn.sourceAudit).not.toBeNull();
  });
  it('bounds ephemeral observation rows without storing source text', () => {
    const row = { model:'local', provider:'ollama' as const, council:'disabled', route:'astrology_focused', benchmark:true,
      elapsedMs:120000, outcome:'timeout' as const, checked:0, flags:0, sourceStatus:'not_applicable' as const, scopeFlags:0 };
    let records: ReturnType<typeof appendObservation> = [];
    for(let i=0;i<35;i++) records = appendObservation(records, {...row, elapsedMs:i});
    expect(records).toHaveLength(30);
    expect(records[0].elapsedMs).toBe(5);
    expect(Object.keys(records[0]).sort()).toEqual(Object.keys(row).sort());
  });
});
