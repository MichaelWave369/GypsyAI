
import { describe, expect, it } from 'vitest';
import { gaiaHomeRoomProposal } from '../site/src/homeRoomManifest';
import { readerCapabilities } from '@/lib/mothership/readerCapabilities';
describe('GAIA Home room proposal',()=>{
  it('never claims a room, registry, authority or memory bridge that is not bound',()=>{
    const manifest=gaiaHomeRoomProposal();
    expect(manifest).toMatchObject({room_id:null,room_binding:'unbound-owner-review-required',canonical_registry_verified:false,external_authority:'NONE'});
    expect(manifest.dependencies.every(dep=>dep.state.includes('not-connected'))).toBe(true);
    expect(manifest.readers).toEqual(readerCapabilities());
    expect(manifest.readers.every(reader=>reader.external_authority==='NONE')).toBe(true);
  });
  it('advertises existing local routes only, contains no endpoint, credentials or owner reading',()=>{
    const manifest=gaiaHomeRoomProposal(), raw=JSON.stringify(manifest);
    expect(Object.values(manifest.routes).every(route=>route.startsWith('#'))).toBe(true);
    expect(raw).not.toMatch(/127\.0\.0\.1|localhost|bearer|birthDate|resource_sha256/);
    expect(JSON.stringify(gaiaHomeRoomProposal())).toBe(raw);
  });
});
