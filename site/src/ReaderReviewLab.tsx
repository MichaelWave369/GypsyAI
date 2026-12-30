import { useEffect, useRef, useState } from 'react';
import { readerCapabilities } from '@/lib/mothership/readerCapabilities';
import type { LocalReviewReceipt } from '@/lib/mothership/readerCapabilities';
import type { HermeticProfileName } from '@/lib/hermetic';
import { prepareHermeticReview, readerLabSigns } from './gaiaReaderLab';
import { RegistryComparisonPanel } from './RegistryComparisonPanel';

type Review = Awaited<ReturnType<typeof prepareHermeticReview>>;
export function ReaderReviewLab() {
  const [profile, setProfile] = useState<HermeticProfileName>('gd');
  const [sign, setSign] = useState(readerLabSigns('gd')[0]);
  const [request, setRequest] = useState<Review['request'] | null>(null);
  const [result, setResult] = useState<{preview: string; receipt: LocalReviewReceipt} | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const active = useRef<Review | null>(null);
  const generation = useRef(0);

  function clear() {
    generation.current++;
    active.current?.revoke();
    active.current = null;
    setRequest(null); setResult(null); setError(''); setBusy(false);
  }
  useEffect(() => () => { generation.current++; active.current?.revoke(); active.current = null; }, []);
  async function prepare() {
    clear();
    const attempt = generation.current;
    setBusy(true);
    try {
      const staged = await prepareHermeticReview(profile, sign);
      if (attempt !== generation.current) { staged.revoke(); return; }
      active.current = staged;
      setRequest(staged.request);
    } catch (e) {
      if (attempt === generation.current) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (attempt === generation.current) setBusy(false);
    }
  }
  function inspect() {
    const staged = active.current;
    if (!staged || !request) return;
    try {
      setResult(staged.approve(request, true));
      active.current = null; setRequest(null);
    } catch (e) {
      clear(); setError(e instanceof Error ? e.message : String(e));
    }
  }

  return <div className="panel">
    <h3>Reader Review Lab</h3>
    <p className="muted">Explore a public Hermetic correspondence using the same source-labeled reader envelope and single-use local review used by GAIA's experimental integration layer. No personal reading, model, upload or external permission is involved.</p>
    <details>
      <summary>Five advertised reader capabilities</summary>
      <ul>{readerCapabilities().map(c => <li key={c.reader_id}><code>{c.reader_id}</code> — external authority: {c.external_authority}</li>)}</ul>
      <p className="muted">Discovery is not authorization. The other reader adapters are not exposed through this demonstration.</p>
    </details>
    <RegistryComparisonPanel />
    <div className="gaia-reading-fields">
      <label>Registry<select value={profile} onChange={e => {
        clear(); const selected = e.target.value as HermeticProfileName; setProfile(selected); setSign(readerLabSigns(selected)[0]);
      }}><option value="gd">Golden Dawn</option><option value="thoth">Thoth</option></select></label>
      <label>Sign<select value={sign} onChange={e => { clear(); setSign(e.target.value); }}>
        {readerLabSigns(profile).map(s => <option key={s} value={s}>{s}</option>)}
      </select></label>
    </div>
    <div className="actions">
      <button className="primary" type="button" disabled={busy} onClick={() => { void prepare(); }}>{busy ? 'Preparing…' : 'Stage public registry lookup'}</button>
      {(request || result || busy) && <button className="secondary" type="button" onClick={clear}>Clear review</button>}
    </div>
    {error && <p role="alert" className="error">{error}</p>}
    {request && <div aria-live="polite">
      <p><strong>Local inspection only</strong> · {request.reader_id}</p>
      <p>Recipient: {request.recipient} · action: {request.action}</p>
      <p style={{overflowWrap:'anywhere'}}>Snapshot SHA-256: <code>{request.resource_sha256}</code></p>
      <p className="muted">Approve one local preview within five minutes. This does not authorize export, memory or any service.</p>
      <button className="primary" type="button" onClick={inspect}>Approve and inspect exact packet</button>
    </div>}
    {result && <div aria-live="polite">
      <p><strong>Local review completed.</strong> External authority: {result.receipt.external_authority}.</p>
      <pre style={{whiteSpace:'pre-wrap', overflowWrap:'anywhere'}}>{result.preview}</pre>
      <p className="muted">The original exact snapshot is held only in this component's state until cleared or the room is left. The displayed text is the exact serialized snapshot used for the digest.</p>
    </div>}
  </div>;
}
