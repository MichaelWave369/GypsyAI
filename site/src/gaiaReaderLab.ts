import { getHermeticProfile } from '@/lib/hermetic';
import type { HermeticProfileName } from '@/lib/hermetic';
import { runGypsyHermeticReader } from '@/lib/mothership/reflectionAdapters';
import { stageLocalReaderReview } from '@/lib/mothership/readerCapabilities';

export function readerLabSigns(profile: HermeticProfileName) {
  if (profile !== 'gd' && profile !== 'thoth') throw new Error('GAIA_INVALID_PROFILE');
  return Object.keys(getHermeticProfile(profile).sign_to_major_key);
}

/** Public registry data only: no birth fields, ancestry, prompt or actual user reading. */
export async function prepareHermeticReview(profile: HermeticProfileName, sign: string) {
  const envelope = await runGypsyHermeticReader(profile, sign);
  return stageLocalReaderReview(envelope);
}
