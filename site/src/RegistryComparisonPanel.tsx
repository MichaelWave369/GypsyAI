import { compareGaiaHermeticRegistries } from './registryComparison';
export function RegistryComparisonPanel() {
  const comparison = compareGaiaHermeticRegistries();
  const all = comparison.sections.flatMap(s => s.entries);
  const matched = all.filter(e => e.status === 'matching').length;
  return <details>
    <summary>Compare both Hermetic registries</summary>
    <p><strong>{matched} of {all.length} keyed records match exactly</strong> (JSON object key order ignored).</p>
    <p className="muted">{comparison.claim_boundary}</p>
    <ul>{comparison.sources.map(s => <li key={s.locator}><strong>{s.profile}</strong>: {s.description} <code style={{overflowWrap:'anywhere'}}>{s.locator}</code></li>)}</ul>
    {comparison.sections.map(s => <details key={s.section}>
      <summary>{s.section.replace(/_/g,' ')}: {s.entries.filter(e=>e.status === 'matching').length}/{s.entries.length} match</summary>
      <ul>{s.entries.map(e => <li key={e.key}>
        <strong>{e.key}</strong> — {e.status}
        <details><summary>Inspect source values</summary>
          <p>Golden Dawn-inspired</p><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{e.left === undefined ? 'Not recorded' : JSON.stringify(e.left,null,2)}</pre>
          <p>Thoth-inspired</p><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{e.right === undefined ? 'Not recorded' : JSON.stringify(e.right,null,2)}</pre>
        </details>
      </li>)}</ul>
    </details>)}
    <p className="muted">This compares the two local project registries, not independently researched historical traditions. Metadata descriptions are shown separately and not counted.</p>
  </details>;
}
