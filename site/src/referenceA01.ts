
import { createAstroReading } from './logic';
import { DEFAULT_TIEKAT_CONSENT, permittedPacket } from './tiekatBrain';

/** Public fictional input, not an owner's chart. */
export function createA01Packet() {
  const reference = createAstroReading('2000-01-01','12:00',0,0,'tropical').packet;
  const approved = permittedPacket({kind:'astrology',label:'Observatory A01 · synthetic reference',text:JSON.stringify(reference)},DEFAULT_TIEKAT_CONSENT);
  if (!approved) throw new Error('Reference packet exceeds the complete-packet limit.');
  return approved;
}
