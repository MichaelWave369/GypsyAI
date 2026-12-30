
import { gaiaHomeRoomProposal } from './homeRoomManifest';

export function HomeReadinessPanel({onNavigate,onExport}:{
  onNavigate:(id:'readings'|'oracle'|'lab'|'settings')=>void;
  onExport:(filename:string,manifest:unknown)=>void;
}) {
  const manifest=gaiaHomeRoomProposal();
  return <>
    <div className="section-header"><span className="eyebrow">ΦHOME369 · PROPOSED ROOM</span><h2>Sanctuary of Reflection</h2>
      <p>GAIA’s local symbolic readers, model experimentation and consent boundaries, prepared for a future Infinite Home room binding.</p></div>
    <div className="two-columns">
      <section className="panel"><h3>Room handoff</h3><p>Unbound · owner review required. No room number assigned. No external authority.</p>
        <div className="data-list"><div className="data-row"><strong>Service identity</strong><span>{manifest.service_id}</span></div>
          {manifest.dependencies.map(dep=><div className="data-row" key={dep.id}><strong>{dep.id}</strong><span>{dep.state}</span></div>)}</div>
        <p className="muted">The canonical room registry and service broker have not been verified. Export this candidate for reconciliation, not installation or automatic registration.</p>
        <button className="primary" onClick={()=>onExport('gaia-infinite-home-room-proposal-v0.1.json',manifest)}>Export room proposal JSON</button>
        <details className="gaia-context-preview"><summary>Inspect exact proposal</summary><pre>{JSON.stringify(manifest,null,2)}</pre></details>
      </section>
      <section className="panel"><h3>Local services</h3>
        <p>These open the existing GAIA interfaces. Nothing here calls a runtime or transfers a reading.</p>
        <div className="actions"><button className="secondary" onClick={()=>onNavigate('readings')}>Reading Room</button>
          <button className="secondary" onClick={()=>onNavigate('oracle')}>Oracle / Model Observatory / Council</button>
          <button className="secondary" onClick={()=>onNavigate('lab')}>Local Lab</button>
          <button className="secondary" onClick={()=>onNavigate('settings')}>Sovereignty</button></div>
        <h3>Reader advertisements</h3>{manifest.readers.map(reader=><div className="data-row" key={reader.reader_id}><strong>{reader.reader_id}</strong><span>{reader.status}</span></div>)}
        <p className="muted">These are advertisements from the existing reader capability catalog, not authorization tokens or external API grants.</p>
      </section>
    </div>
  </>;
}
