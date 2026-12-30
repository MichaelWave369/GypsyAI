import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { loadAncestry, saveAncestry, clearAncestry } from '@/lib/ancestry/storage';
import {
  SPREADS, createTarotReading, createAstroReading, createGeneKeysReading,
  parseGedcom, extractAncestryPatterns, getAncestryPreview, localOllamaUrl,
  discoverLocalModels, askLocalModel
} from './logic';
import type { TarotSpreadType, AncestryData, ChatTurn } from './logic';
import {
  PHISERVE_LOCAL_URL, phiServeLoopbackOrigin, discoverPhiServeModels, askPhiServeOracle,
  oracleRecipientContext,
} from './phiServeOracle';
import {
  DEFAULT_TIEKAT_CONSENT, normalizeBrainConsent, readBrainMemory, clearBrainMemory,
  addBrainMemory, planLocalBrainTurn, checkLocalBrainReply, permittedPacket
} from './tiekatBrain';
import type {
  TiekatConsentState, TiekatMemoryEntry, TiekatSessionModeKey,
  TiekatCouncilMode, ApprovedPacket, PacketKind, LocalBrainTurn
} from './tiekatBrain';
import { getSessionModeOptions, resolveSessionMode } from '@/lib/tiekat/sessionMode';
import { saveTiekatMemory } from '@/lib/tiekat/memory';
import type { TiekatVerificationResult } from '@/lib/tiekat/schema';
import { LocalLabPanel } from './LocalLabPanel';
import { SovereignBrainPanel } from './SovereignBrainPanel';
import { PilotSessionPanel } from './PilotSessionPanel';
import { ReadingRoomPanel } from './ReadingRoomPanel';
import { RitualDrawPanel } from './RitualDrawPanel';
import { SpreadAtlasPanel } from './SpreadAtlasPanel';
import { SymbolicLibraryPanel } from './SymbolicLibraryPanel';
import { ConcordancePanel } from './ConcordancePanel';
import { CourtRankPanel } from './CourtRankPanel';
import { MinorConcordancePanel } from './MinorConcordancePanel';
import type { AtlasLayout } from './spreadAtlas';
import { READING_MODES, readingInvitation, tarotReflectionCues } from './readingExperience';
import type { ReadingKind } from './readingExperience';
import { appendObservation, auditAstrologyReply } from './modelObservatory';
import type { ModelObservation, SourceAudit } from './modelObservatory';
import { summarizeCompetency } from './modelCompetency';
import { INFERENCE_BUDGETS, outcomeFromError } from './inferenceBudget';
import type { InferenceBudgetId } from './inferenceBudget';
import { createA01Packet } from './referenceA01';
import { runIndependentCouncil, validateCouncilSelection } from './independentCouncil';
import type { CouncilSelection, IndependentCouncilResult } from './independentCouncil';
import { HomeReadinessPanel } from './HomeReadinessPanel';
import './styles.css';

const TABS = [
  { id: 'home', name: 'Sanctuary', glyph: '✧' },
  { id: 'readings', name: 'Reading Room', glyph: '✦' },
  { id: 'homebridge', name: 'Home Bridge', glyph: '⌂' },
  { id: 'ritual', name: 'Ritual Draw', glyph: '✺' },
  { id: 'atlas', name: 'Spread Atlas', glyph: '◇' },
  { id: 'library', name: 'Symbolic Library', glyph: '✧' },
  { id: 'concordance', name: 'Concordance', glyph: '⌘' },
  { id: 'courts', name: 'Court Ranks', glyph: '♜' },
  { id: 'pips', name: 'Minor Pips', glyph: '◈' },
  { id: 'oracle', name: 'GAIA Oracle', glyph: '◉' },
  { id: 'pilot', name: 'Ally Sanctuary', glyph: '✺' },
  { id: 'lab', name: 'Local Lab', glyph: '⌁' },
  { id: 'brains', name: 'Brain Bridge', glyph: '◇' },
  { id: 'tarot', name: 'Tarot', glyph: '✦' },
  { id: 'astrology', name: 'Astrology', glyph: '☼' },
  { id: 'genekeys', name: 'Gene Keys', glyph: '◇' },
  { id: 'ancestry', name: 'Ancestry', glyph: '♧' },
  { id: 'settings', name: 'Sovereignty', glyph: '⚙' }
] as const;
type Tab = typeof TABS[number]['id'];
const STORE = 'gypsy-ai-pages-v1';
const CHAT_STORE = 'gypsy-ai-pages-chat-v1';
const BRAIN_STORE = 'gypsy-ai-pages-brain-v1';
function loadBrainPreferences(): {
  consent: TiekatConsentState;
  sessionMode: TiekatSessionModeKey;
  councilMode: TiekatCouncilMode;
} {
  try {
    const raw = JSON.parse(localStorage.getItem(BRAIN_STORE) || '{}');
    const consent = normalizeBrainConsent(raw.consent ?? {});
    const sessionMode = resolveSessionMode(raw.sessionMode, consent);
    const validCouncil: TiekatCouncilMode[] = ['disabled', 'oracle_council', 'deliberation_oracle', 'swarm_synthesis'];
    return { consent, sessionMode, councilMode: validCouncil.includes(raw.councilMode) ? raw.councilMode : 'disabled' };
  } catch {
    return { consent: { ...DEFAULT_TIEKAT_CONSENT }, sessionMode: 'open_reflection', councilMode: 'disabled' };
  }
}
const defaultModelUrl = 'http://127.0.0.1:11434';
function initialTab(): Tab {
  const hash = window.location.hash.slice(1) as Tab;
  return TABS.some((item) => item.id === hash) ? hash : 'home';
}
function loadPreferences(): { base: string; model: string; keepChat: boolean } {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || '{}');
    return { base: typeof saved.base === 'string' ? saved.base : defaultModelUrl,
      model: typeof saved.model === 'string' ? saved.model : '', keepChat: saved.keepChat === true };
  } catch { return { base: defaultModelUrl, model: '', keepChat: false }; }
}
function loadSavedChat(): ChatTurn[] {
  try {
    const saved = JSON.parse(localStorage.getItem(CHAT_STORE) || '[]');
    return Array.isArray(saved) ? saved.filter((x) =>
      (x.role === 'assistant' || x.role === 'user') && typeof x.content === 'string'
    ).slice(-30) : [];
  } catch { return []; }
}
function exportJson(filename: string, obj: unknown) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function Notice({ children }: { children: React.ReactNode }) {
  return <p className="notice">{children}</p>;
}
function SectionHeader({ kicker, title, description }: { kicker: string; title: string; description: string }) {
  return <div className="section-header"><span className="eyebrow">{kicker}</span><h2>{title}</h2><p>{description}</p></div>;
}
function App() {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [prefs] = useState(loadPreferences);
  const [base, setBase] = useState(prefs.base);
  const [provider, setProvider] = useState<'ollama' | 'phiserve'>('ollama');
  const [phiBase, setPhiBase] = useState(PHISERVE_LOCAL_URL);
  const [phiToken, setPhiToken] = useState(''); // Tab memory only; never persist.
  const [phiMemoryApproved, setPhiMemoryApproved] = useState(false); // Separate per-runtime consent.
  const [selected, setSelected] = useState(prefs.model);
  const [keepChat, setKeepChat] = useState(prefs.keepChat);
  const [turns, setTurns] = useState<ChatTurn[]>(prefs.keepChat ? loadSavedChat() : []);
  const [models, setModels] = useState<string[]>([]);
  const [connection, setConnection] = useState<'idle' | 'checking' | 'connected' | 'error'>('idle');
  const [connectionError, setConnectionError] = useState('');
  const [pending, setPending] = useState(false);
  const [budget, setBudget] = useState<InferenceBudgetId>('standard');
  const [activeRequest, setActiveRequest] = useState<AbortController | null>(null);
  const [query, setQuery] = useState('');
  const [replyError, setReplyError] = useState('');
  const [packet, setPacket] = useState<ApprovedPacket | null>(null);
  const [brainPrefs] = useState(loadBrainPreferences);
  const [consent, setConsent] = useState<TiekatConsentState>(brainPrefs.consent);
  const [sessionMode, setSessionMode] = useState<TiekatSessionModeKey>(brainPrefs.sessionMode);
  const [councilMode, setCouncilMode] = useState<TiekatCouncilMode>(brainPrefs.councilMode);
  const [memoryEntries, setMemoryEntries] = useState<TiekatMemoryEntry[]>(() => readBrainMemory(brainPrefs.consent));
  const [memoryNote, setMemoryNote] = useState('');
  const [memoryTags, setMemoryTags] = useState('');
  const [lastBrainTurn, setLastBrainTurn] = useState<LocalBrainTurn | null>(null);
  const [lastVerification, setLastVerification] = useState<TiekatVerificationResult | null>(null);
  const [lastSourceAudit, setLastSourceAudit] = useState<SourceAudit | null>(null);
  const [observations, setObservations] = useState<ModelObservation[]>([]);
  const [catalogSession, setCatalogSession] = useState(0);
  const [benchmarkPacket, setBenchmarkPacket] = useState<string | null>(null);
  const [independentSelection, setIndependentSelection] = useState<CouncilSelection>(['','','']);
  const [independentStage, setIndependentStage] = useState<{packet:ApprovedPacket; catalogSession:number} | null>(null);
  const [independentResult, setIndependentResult] = useState<IndependentCouncilResult | null>(null);
  const [independentProgress, setIndependentProgress] = useState('');
  const [independentError, setIndependentError] = useState('');
  const [spread, setSpread] = useState<TarotSpreadType>('three-card');
  const [question, setQuestion] = useState('');
  const [tarot, setTarot] = useState<ReturnType<typeof createTarotReading> | null>(null);
  // Transient handoff only; custom positions never go to localStorage.
  const [atlasLayout, setAtlasLayout] = useState<AtlasLayout | null>(null);
  const [libraryCardId, setLibraryCardId] = useState<string | null>(null);
  const [chartDate, setChartDate] = useState('');
  const [chartTime, setChartTime] = useState('12:00');
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [zodiac, setZodiac] = useState<'tropical' | 'sidereal'>('tropical');
  const [chart, setChart] = useState<ReturnType<typeof createAstroReading> | null>(null);
  const [geneDate, setGeneDate] = useState('');
  const [geneTime, setGeneTime] = useState('12:00');
  const [gene, setGene] = useState<ReturnType<typeof createGeneKeysReading> | null>(null);
  const [ancestry, setAncestry] = useState<AncestryData | null>(null);
  const [busyAncestry, setBusyAncestry] = useState(false);
  const [status, setStatus] = useState('');

  useEffect(() => {
    const onHash = () => setTab(initialTab());
    window.addEventListener('hashchange', onHash);
    loadAncestry().then(setAncestry).catch(() => setStatus('IndexedDB is unavailable; ancestry will not persist.'));
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  useEffect(() => {
    // Persist only legacy Ollama preferences. Never save PhiServe URL/model/token.
    if (provider === 'ollama') {
      localStorage.setItem(STORE, JSON.stringify({ base, model: selected, keepChat }));
    }
  }, [base, selected, keepChat, provider]);
  useEffect(() => {
    // PhiServe chat stays ephemeral even if legacy Ollama chat persistence was on.
    if (keepChat && provider === 'ollama') localStorage.setItem(CHAT_STORE, JSON.stringify(turns.slice(-30)));
    else localStorage.removeItem(CHAT_STORE);
  }, [turns, keepChat, provider]);
  useEffect(() => {
    localStorage.setItem(BRAIN_STORE, JSON.stringify({ consent, sessionMode, councilMode }));
  }, [consent, sessionMode, councilMode]);
  function resetModelContext() {
    // Revoking consent must drop old chat turns from the next local model call.
    setTurns([]);
    localStorage.removeItem(CHAT_STORE);
    setLastBrainTurn(null);
    setLastVerification(null);
    setLastSourceAudit(null);
  }
  function toggleMemory(enabled: boolean) {
    if (!enabled) {
      setPhiMemoryApproved(false); // Revoked note memory cannot reactivate on PhiServe later.
      clearBrainMemory();
      setMemoryEntries([]);
      resetModelContext();
      setStatus('Saved TIEKAT notes deleted and model chat context reset after memory was disabled.');
    } else setMemoryEntries(readBrainMemory({ ...consent, memoryEnabled: true }));
    setConsent((current) => ({ ...current, memoryEnabled: enabled }));
  }
  function toggleAncestry(enabled: boolean) {
    setConsent((current) => ({ ...current, allowAncestry: enabled }));
    if (!enabled) {
      if (packet?.kind === 'ancestry') setPacket(null);
      if (sessionMode === 'ancestral_listening') setSessionMode('open_reflection');
      resetModelContext();
      setStatus('Ancestry consent disabled; pending ancestry data and previous model chat context cleared.');
    }
  }
  function rememberNote() {
    try {
      const next = addBrainMemory(consent, memoryNote, memoryTags.split(','), memoryEntries);
      setMemoryEntries(next); setMemoryNote(''); setMemoryTags('');
      setStatus('TIEKAT note saved in this browser. The model can use it only while memory remains enabled.');
    } catch (e) { setStatus(e instanceof Error ? e.message : String(e)); }
  }
  function forgetNote(key: string) {
    const next = memoryEntries.filter((x) => x.key !== key);
    setMemoryEntries(next);
    saveTiekatMemory(next, consent.memoryEnabled);
  }
  function go(id: Tab) {
    window.location.hash = id;
    setTab(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function useAtlasLayout(layout: AtlasLayout) {
    setAtlasLayout(layout);
    go('ritual');
  }
  function openLibraryCard(id: string) {
    setLibraryCardId(id);
    go('library');
  }
  function reflect(context: unknown, label: string, kind: ReadingKind, focus = '', scholar = false) {
    if (pending) return;
    const approved = permittedPacket({ kind, label, text: JSON.stringify(context) }, consent);
    if (!approved) {
      setStatus('Consent is off or the complete reading packet is invalid or exceeds 6,000 characters. Nothing was attached.');
      return;
    }
    if (turns.length && !window.confirm('Start a new GAIA reading? This clears your current Oracle conversation and any saved Oracle chat history. You may export it from Sovereignty first.')) return;
    // Start each new reading with clean chat context. Never leak past
    // readings into a different model session implicitly.
    resetModelContext();
    setBenchmarkPacket(null);
    setPacket(approved);
    setSessionMode(READING_MODES[kind] as TiekatSessionModeKey);
    setQuery(readingInvitation(kind, focus, scholar));
    setStatus('Reading packet staged for review. No model was contacted. Check the suggested prompt and press Send in the Local Oracle.');
    go('oracle');
  }
  function stageBenchmark() {
    if (pending || consent.memoryEnabled || consent.allowAncestry) return;
    try {
      // Deliberately fictional reference input, not the owner's chart.
      const approved = createA01Packet();
      if (turns.length && !window.confirm('Stage public benchmark? This clears the current Oracle conversation and any saved Oracle chat history.')) return;
      resetModelContext();
      setPacket(approved);
      setBenchmarkPacket(approved.text);
      setSessionMode('astrology_reflection');
      setQuery(readingInvitation('astrology'));
      setStatus('Synthetic A01 staged. Review the packet, then press Send. No model contacted.');
    } catch (error) { setStatus(error instanceof Error ? error.message : String(error)); }
  }
  function chooseOracleProvider(next: 'ollama' | 'phiserve') {
    if (pending || connection === 'checking' || next === provider) return;
    resetModelContext();
    setPacket(null); // Explicitly restage a reading if the inference recipient changes.
    setProvider(next); setSelected(''); setModels([]); setConnection('idle');
    setConnectionError(''); setReplyError(''); setPhiToken('');
    setPhiMemoryApproved(false);
    setStatus('Inference runtime changed; chat and staged reading data cleared. Reconnect explicitly.');
  }
  function disconnectOracle() {
    if (pending || connection === 'checking') return;
    setConnection('idle'); setConnectionError(''); setModels([]); setSelected('');
    setPhiToken(''); setPhiMemoryApproved(false); setPacket(null); resetModelContext();
  }
  async function connect() {
    setConnection('checking'); setConnectionError(''); setModels([]);
    try {
      const list = provider === 'phiserve'
        ? await discoverPhiServeModels(phiServeLoopbackOrigin(phiBase), phiToken)
        : await discoverLocalModels(localOllamaUrl(base));
      setModels(list); setSelected((old) => list.includes(old) ? old : list[0] || '');
      setConnection('connected');
      setCatalogSession(n => n + 1);
      if (!list.length) setConnectionError(provider === 'phiserve'
        ? 'PhiServe is reachable, but has no registered GGUF models.'
        : 'Ollama is reachable, but no local models were found. Pull a model in Ollama first.');
    } catch (error) {
      setConnection('error');
      setConnectionError(error instanceof TypeError
        ? 'Local browser connection blocked. Check the daemon, exact origin, token and browser local-network permissions.'
        : (error instanceof Error ? error.message : 'Local model connection unavailable.'));
    }
  }
  async function send() {
    const message = query.trim();
    if (!message || !selected || pending || connection !== 'connected') return;
    const benchmark = !!benchmarkPacket && packet?.text === benchmarkPacket && !turns.length && !consent.memoryEnabled && !consent.allowAncestry && message === readingInvitation('astrology');
    const controller = new AbortController();
    const budgetId = provider === 'ollama' ? budget : 'phiserve-fixed';
    setActiveRequest(controller);
    const started = performance.now();
    let attemptedRoute = 'not planned';
    let inferenceStarted = false;
    const next: ChatTurn[] = [...turns, { role: 'user', content: message }];
    setTurns(next); setQuery(''); setReplyError(''); setPending(true);
    setLastBrainTurn(null); setLastVerification(null); setLastSourceAudit(null);
    try {
      const permitted = oracleRecipientContext(provider, consent, memoryEntries, phiMemoryApproved);
      const brainTurn = await planLocalBrainTurn({
        message, sessionMode, councilMode,
        consent: permitted.consent, memoryEntries: permitted.memoryEntries, packet
      });
      // Planning and packet consent are deterministic and unchanged. Only
      // the explicitly selected local model transport differs.
      attemptedRoute = brainTurn.route;
      inferenceStarted = true;
      const answer = provider === 'phiserve'
        ? await askPhiServeOracle(phiBase, phiToken, selected, next, brainTurn.promptFrame, fetch, controller.signal)
        : await askLocalModel(base, selected, next, brainTurn.promptFrame, { budget, signal: controller.signal });
      setLastBrainTurn(brainTurn);
      const scope = checkLocalBrainReply(answer, brainTurn);
      const source = auditAstrologyReply(answer, brainTurn.sourceAudit);
      setLastVerification(scope);
      setLastSourceAudit(source);
      setObservations((rows) => appendObservation(rows, {
        model: selected, provider, council: councilMode, route: brainTurn.route, benchmark, catalogSession, budget: budgetId,
        elapsedMs: Math.round(performance.now() - started), outcome: 'reply', checked: source.checked,
        flags: source.issues.length, sourceStatus: source.status, scopeFlags: scope.issues.length
      }));
      setTurns([...next, { role: 'assistant' as const, content: answer }].slice(-30));
      setPacket(null); // One approved reading packet per successful request.
    } catch (error) {
      setReplyError(error instanceof Error ? error.message : String(error));
      if (inferenceStarted) setObservations((rows) => appendObservation(rows, {
        model: selected, provider, council: councilMode, route: attemptedRoute, benchmark, catalogSession, budget: budgetId,
        elapsedMs: Math.round(performance.now() - started),
        outcome: outcomeFromError(error),
        checked: 0, flags: 0, sourceStatus: 'not_applicable', scopeFlags: 0
      }));
      setTurns(next); // Preserve user input so it can be retried or copied.
    } finally { setPending(false); setActiveRequest(null); }
  }
  function stageIndependentCouncil() {
    if (pending || provider !== 'ollama' || connection !== 'connected' || consent.memoryEnabled || consent.allowAncestry) return;
    try {
      setIndependentStage({packet:createA01Packet(), catalogSession});
      setIndependentResult(null);setIndependentError('');
    } catch(error) {setIndependentError(error instanceof Error ? error.message : String(error));}
  }
  async function executeIndependentCouncil() {
    if (pending || provider !== 'ollama' || connection !== 'connected' || consent.memoryEnabled || consent.allowAncestry ||
      !independentStage || independentStage.catalogSession !== catalogSession || !validateCouncilSelection(independentSelection,models)) return;
    const controller=new AbortController();
    const staged=independentStage;
    setIndependentStage(null); // Single explicit batch; no automatic replay.
    setPending(true);setActiveRequest(controller);setIndependentResult(null);setIndependentError('');setIndependentProgress('Preparing public A01');
    try {
      const result=await runIndependentCouncil({selection:independentSelection,catalog:models,packet:staged.packet,signal:controller.signal,
        transport:(model, messages, frame, signal)=>askLocalModel(base,model,messages,frame,{budget:'standard',signal}),
        onStage:role=>setIndependentProgress(role)});
      setIndependentResult(result);
    } catch(error) {setIndependentError(error instanceof Error ? error.message : String(error));}
    finally {setPending(false);setActiveRequest(null);setIndependentProgress('');}
  }
  function generateTarot() {
    try { setTarot(createTarotReading(spread)); setStatus(''); }
    catch (e) { setStatus(String(e)); }
  }
  function generateChart() {
    try { setChart(createAstroReading(chartDate, chartTime, Number(lat || 'NaN'), Number(lon || 'NaN'), zodiac)); setStatus(''); }
    catch (e) { setStatus(e instanceof Error ? e.message : String(e)); }
  }
  function generateGene() {
    try { setGene(createGeneKeysReading(geneDate, geneTime)); setStatus(''); }
    catch (e) { setStatus(e instanceof Error ? e.message : String(e)); }
  }
  async function importAncestry(file?: File) {
    if (!file) return;
    setStatus(''); setBusyAncestry(true);
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('Maximum GEDCOM file size is 10 MB.');
      const data = parseGedcom(await file.text());
      if (!Object.keys(data.people).length) throw new Error('No people found. Import a valid GEDCOM file.');
      await saveAncestry(data);
      setAncestry(data);
      setStatus('GEDCOM imported into local browser IndexedDB. Nothing was uploaded.');
    } catch (e) { setStatus(e instanceof Error ? e.message : String(e)); }
    finally { setBusyAncestry(false); }
  }
  async function deleteAncestry() {
    if (!window.confirm('Delete GAIA ancestry data saved in this browser?')) return;
    try { await clearAncestry(); setAncestry(null); setStatus('Local ancestry data deleted.'); }
    catch { setStatus('Unable to delete local ancestry data.'); }
  }
  const patterns = ancestry ? extractAncestryPatterns(ancestry) : null;
  const ancestryCount = ancestry ? Object.keys(ancestry.people).length : 0;

  return <div className="app-shell">
    <div className="ambient ambient-one" aria-hidden="true" /><div className="ambient ambient-two" aria-hidden="true" />
    <header className="masthead">
      <div className="logo" aria-hidden="true">✧</div>
      <div className="brand"><span className="eyebrow">ENTER THE FIELD · Φ369 LABS</span><h1>GA<span>IA</span></h1><p>GYPSY ARTIFICIAL INTELLIGENCE ALLY</p></div>
      <div className="header-status"><span className={'dot ' + (connection === 'connected' ? 'active' : '')} />
        {connection === 'connected' ? 'LOCAL MODEL CONNECTED' : 'LOCAL FIRST · NO CLOUD REQUIRED'}</div>
    </header>
    <nav className="nav" aria-label="Main navigation">
      {TABS.map((item) => <button key={item.id} className={'nav-item ' + (tab === item.id ? 'current' : '')}
        onClick={() => go(item.id)} aria-current={tab === item.id ? 'page' : undefined}>
        <span aria-hidden="true">{item.glyph}</span>{item.name}</button>)}
    </nav>
    <main>
      {tab === 'home' && <>
        <section className="hero">
          <div className="hero-copy"><span className="eyebrow">MEET GAIA · YOUR LOCAL-FIRST ALLY</span>
            <h2>Enter the field.<br/><em>Find your meaning.</em></h2>
            <p>GAIA is your Gypsy Artificial Intelligence Ally. Explore tarot, birth-chart astrology, Gene Keys and ancestry through real local tools, then invite a model running on your own computer to reflect with you. Your questions, your readings, your choice.</p>
            <div className="actions"><button className="primary" onClick={() => go('readings')}>Begin a reading <span>↗</span></button><button className="secondary" onClick={() => go('pilot')}>Meet your Ally</button></div>
          </div>
          <div className="orb-wrap" aria-hidden="true"><div className="orb-ring r1"/><div className="orb-ring r2"/><div className="orb-core">✺</div><div className="orb-caption">GAIA · ROOTED IN FREEDOM</div></div>
        </section>
        <div className="three-cards">
          <button className="feature" onClick={() => go('readings')}><span className="feature-symbol">✦</span><strong>Reading Room</strong><p>Choose a tarot, astrology or Gene Keys chamber, or combine all three into one locally computed constellation reading.</p><span className="feature-action">BEGIN READING ↗</span></button>
          <button className="feature" onClick={() => go('ancestry')}><span className="feature-symbol">♧</span><strong>Ancestral field</strong><p>GEDCOM import, private local IndexedDB storage, living-person redaction and pattern summaries.</p><span className="feature-action">OPEN ARCHIVE ↗</span></button>
          <button className="feature" onClick={() => go('settings')}><span className="feature-symbol">◈</span><strong>Local intelligence</strong><p>Connect a model you already run in Ollama. ΦStream remains separate and experimental.</p><span className="feature-action">REVIEW CONTROLS ↗</span></button>
        </div>
        <Notice>The symbolic layers are tools for reflection, not scientific, psychological, medical, legal or financial verdicts. This Pages portal is a staged migration; the legacy Next.js application remains in the repository while features are ported.</Notice>
      </>}
      {tab === 'oracle' && <>
        <SectionHeader kicker="LOCAL INTELLIGENCE" title="The Sovereign Oracle" description="Choose your own local inference runtime explicitly. GAIA's symbolic engine and consent-reviewed reading packets remain unchanged. Nothing is sent until you connect or press Send." />
        <div className="two-columns">
          <div className="panel">
            <h3>01 / Establish the connection</h3>
            <label htmlFor="oracle-provider">Local inference provider</label>
            <select id="oracle-provider" value={provider} disabled={pending || connection === 'checking'}
              onChange={(e) => chooseOracleProvider(e.target.value as 'ollama' | 'phiserve')}>
              <option value="ollama">Ollama (existing default)</option>
              <option value="phiserve">Φ PhiServe (opt-in GGUF)</option>
            </select>
            {provider === 'ollama' ? <>
              <label htmlFor="model-origin">Local Ollama origin</label>
              <input id="model-origin" value={base} disabled={pending || connection === 'checking'}
                onChange={(e) => { setBase(e.target.value); setConnection('idle'); setModels([]); setSelected(''); resetModelContext(); setPacket(null); }}
                placeholder={defaultModelUrl} />
            </> : <>
              <label htmlFor="phiserve-origin">PhiServe loopback origin</label>
              <input id="phiserve-origin" value={phiBase} autoComplete="off" spellCheck={false}
                disabled={pending || connection === 'checking'}
                onChange={(e) => { setPhiBase(e.target.value); setConnection('idle'); setModels([]); setSelected(''); setPhiMemoryApproved(false); resetModelContext(); setPacket(null); }}
                placeholder={PHISERVE_LOCAL_URL} />
              <label htmlFor="phiserve-token">Private local bearer token</label>
              <input id="phiserve-token" type="password" autoComplete="off" spellCheck={false}
                value={phiToken} disabled={pending || connection === 'checking'}
                onChange={(e) => { setPhiToken(e.target.value); setConnection('idle'); setModels([]); setSelected(''); setPhiMemoryApproved(false); resetModelContext(); setPacket(null); }}
                placeholder="Paste token from the local PhiServe token file" />
              <p className="muted">Token stays in this tab's memory only. This GitHub Pages origin is shared by other projects on the same host, so trust its scripts before pasting a token. No LAN or cloud gateway is enabled.</p>
              <label className="switch"><input type="checkbox"
                checked={phiMemoryApproved}
                disabled={pending || !consent.memoryEnabled}
                onChange={(e) => { setPhiMemoryApproved(e.target.checked); resetModelContext(); setPacket(null); }} />
                Separately approve sending my enabled TIEKAT memory notes to local PhiServe on future Send clicks.</label>
              <p className="muted">Off by default, even if GAIA's existing note memory is enabled. Approved reading packets still require their own review and Send. This checkbox resets when you change provider, token or endpoint, or disconnect.</p>
            </>}
            <div className="actions"><button className="primary" disabled={connection === 'checking' || pending} onClick={() => void connect()}>{connection === 'checking' ? 'Checking…' : 'Detect local models'}</button>
              <button className="secondary" disabled={pending || connection === 'checking'} onClick={disconnectOracle}>Disconnect / clear local session</button>
              <span className={'small-status ' + (connection === 'connected' ? 'ok' : '')}>{connection.toUpperCase()}</span></div>
            {connectionError && <p className="error" role="alert">{connectionError}</p>}
            <label htmlFor="model-choice">Model</label><select id="model-choice" value={selected}
              onChange={(e) => { setSelected(e.target.value); resetModelContext(); setPacket(null); }}
              disabled={!models.length || pending}>
              {!models.length && <option value="">Connect {provider === 'phiserve' ? 'PhiServe' : 'Ollama'} first</option>}
              {models.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            {provider === 'ollama' ? <><label htmlFor="oracle-budget">Inference budget</label><select id="oracle-budget" value={budget} disabled={pending} onChange={e => setBudget(e.target.value as InferenceBudgetId)}>{Object.entries(INFERENCE_BUDGETS).map(([id, value]) => <option key={id} value={id}>{value.label} · {value.timeoutMs / 1000}s · {value.tokens} tokens</option>)}</select><p className="muted">Start Standard. If a selected model times out or reaches the output cap, choose a longer budget manually and send again. No automatic retry; client timeout/cancel does not guarantee the daemon stops immediately.</p></> : <p className="muted">PhiServe retains its fixed 120s / 256-token contract.</p>}
            <p className="muted">For a GitHub Pages HTTPS site, browser access to localhost requires an exact trusted origin, appropriate CORS and local-network permissions. No service is exposed to the public internet; phones and Quest cannot reach your PC through their own localhost.</p>
            <div className="thin-rule"/>
            <h3>02 / Approved context</h3>
            {packet ? <><p className="context-name">{packet.label}</p><p className="muted">An explicitly selected reading packet is staged for your next request only. It is sent only to the selected local provider when you press Send. Review the exact attached JSON below, including any historical annotations.</p><details className="gaia-context-preview"><summary>Inspect exact approved context · {packet.text.length} characters</summary><pre>{packet.text}</pre></details><button className="text-button" disabled={pending} onClick={() => { setPacket(null); setBenchmarkPacket(null); }}>Remove attached context</button></> : <p className="muted">No reading or ancestry information attached. Use “Prepare local GAIA interpretation” on a reading to stage its source-grounded packet.</p>}

            <div className="thin-rule"/>
            <h3>03 / TIEKAT Local Brain</h3>
            <label htmlFor="tiekat-mode">Reflection mode</label>
            <select id="tiekat-mode" value={sessionMode} disabled={pending} onChange={(e) => setSessionMode(e.target.value as TiekatSessionModeKey)}>
              {getSessionModeOptions().filter((x) => x.key !== 'ancestral_listening' || consent.allowAncestry).map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
            </select>
            <label htmlFor="tiekat-council">Oracle Council planning</label>
            <select id="tiekat-council" disabled={pending} value={councilMode} onChange={(e) => setCouncilMode(e.target.value as TiekatCouncilMode)}>
              <option value="disabled">Off (one-model chat)</option>
              <option value="oracle_council">Oracle Council</option>
              <option value="deliberation_oracle">Deliberation Oracle</option>
              <option value="swarm_synthesis">Swarm Synthesis</option>
            </select>
            <p className="muted">The council is a deterministic plan from the original TIEKAT engine. The selected local model still generates ONE response. No fictional agent calls or scientific verification.</p>
            <label className="switch"><input type="checkbox" checked={consent.allowAncestry} disabled={pending} onChange={(e) => toggleAncestry(e.target.checked)} />
              Allow explicitly attached, aggregate-only ancestry context</label>
            <p className="muted">Default OFF. Names and living-person data remain blocked. Turning consent off drops ancestry attachments and resets model chat context.</p>
            <label className="switch"><input type="checkbox" checked={consent.memoryEnabled} disabled={pending} onChange={(e) => toggleMemory(e.target.checked)} />
              Enable opt-in local TIEKAT note memory</label>
            <p className="muted">Default OFF. Notes are saved only when you deliberately add them. Matching notes are sent to your selected local model when you chat. Switching OFF deletes saved notes and resets model chat context.</p>
            {consent.memoryEnabled && <>
              <label htmlFor="tiekat-note">Memory note (max 220 characters)</label>
              <textarea id="tiekat-note" rows={2} maxLength={220} value={memoryNote} onChange={(e) => setMemoryNote(e.target.value)} placeholder="A preference or concept you want the oracle to remember" />
              <label htmlFor="tiekat-tags">Recall keywords (comma separated)</label>
              <input id="tiekat-tags" maxLength={240} value={memoryTags} onChange={(e) => setMemoryTags(e.target.value)} placeholder="art, music, research" />
              <button className="secondary" onClick={rememberNote}>Save local memory note</button>
              <div className="memory-list">
                {memoryEntries.length === 0 ? <p className="muted">No saved notes.</p> :
                  memoryEntries.map((item) => <div className="memory-item" key={item.key}>
                    <p>{item.summary}</p><small>Recall: {item.anchors.join(', ')}</small>
                    <button className="text-button" onClick={() => forgetNote(item.key)} aria-label="Forget this memory note">Forget note</button>
                  </div>)}
              </div>
              {memoryEntries.length > 0 && <button className="danger" onClick={() => {
                if (window.confirm('Permanently delete all local TIEKAT notes?')) { clearBrainMemory(); setMemoryEntries([]); }
              }}>Forget all TIEKAT notes</button>}
            </>}
            <div className="thin-rule"/>
            <div className="research-note"><strong>ΦStream research lane</strong><p>Real-weight experiments remain separate from interactive chat. The Local Lab offers read-only research health and model diagnostics, never a pretend provider.</p><button className="secondary" onClick={() => go('lab')}>Open Local Intelligence Lab ↗</button></div>
          </div>
          <div className="panel conversation">
            <div className="conversation-head"><div><span className="eyebrow">DIRECT · LOCAL</span><h3>Conversation</h3></div><span className="conversation-live">{connection === 'connected' ? '● READY' : '○ OFFLINE'}</span></div>
            <div className="message-area" aria-live="polite">
              {!turns.length && <div className="empty-chat"><span>✺</span><h3>An open mind. A grounded reading.</h3><p>Connect your chosen local model, then begin. We separate interpretations from what the underlying reader actually calculated.</p></div>}
              {turns.map((turn, index) => <div key={index} className={'chat-bubble ' + turn.role}><span className="bubble-role">{turn.role === 'user' ? 'YOU' : 'GAIA · LOCAL MODEL'}</span><p>{turn.content}</p></div>)}
              {pending && <p className="muted">GAIA is reflecting through your local model…</p>}
            </div>
            {replyError && <p className="error" role="alert">{replyError}</p>}
            {lastBrainTurn && <details className="brain-details">
              <summary>TIEKAT execution receipt · {lastBrainTurn.mode}</summary>
              <p>Route: {lastBrainTurn.route} ({lastBrainTurn.routingSource}). Selected memory notes: {lastBrainTurn.memoryCount}. Approved reading packet: {lastBrainTurn.packetAttached ? 'attached' : 'none'}.</p>
              <p>Council: {lastBrainTurn.council ? lastBrainTurn.council.roles.join(', ') + ' (modeled planning, not independent inference)' : 'off'}.</p>
              <p>Output heuristic: {lastVerification?.passed ? 'no flags' : (lastVerification?.issues.join(' | ') || 'not checked')}.</p>
              <p className="muted">TIEKAT checks scope keywords and response length; they do not certify factual truth.</p>
              {lastSourceAudit && <div><strong>SourceLock · explicit astrology claim scan</strong>
                <p>{lastSourceAudit.status.replaceAll('_', ' ')} · {lastSourceAudit.checked} distinct recognized claims.</p>
                {lastSourceAudit.issues.length > 0 && <ul>{lastSourceAudit.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>}
                <p className="muted">Partial text matching only. Omissions, implied claims, degrees, symbolic cards and nuanced language are not certified. A zero-flag result is not proof.</p></div>}
            </details>}
            <details className="brain-details" open>
              <summary>Model Observatory · session comparisons ({observations.length})</summary>
              <p className="muted">Compare selected models using the identical synthetic A01 astrology packet and invitation. Select a model, stage A01, review and Send. Repeat after switching models. Turn off note memory and ancestry first. Council setting and provider are recorded; timings include planning and local response. No automatic runs or model ranking.</p>
              <div className="actions"><button className="secondary" disabled={pending || consent.memoryEnabled || consent.allowAncestry} onClick={stageBenchmark}>Stage A01 reference</button>
                <button className="text-button" disabled={pending || !observations.length} onClick={() => setObservations([])}>Clear observations</button></div>
              {observations.length > 0 && <div className="memory-list">{observations.slice().reverse().map((row, index) => <div className="memory-item" key={index}>
                <strong>{row.model} · {row.provider}</strong><p>{row.benchmark ? 'A01 reference' : 'Other turn'} · {row.council} · {row.route} · {row.budget ?? 'legacy'}</p>
                <p>{row.outcome} · {(row.elapsedMs / 1000).toFixed(2)} s{row.outcome === 'reply' ? ' · scope flags ' + row.scopeFlags + ' · source scan: ' + row.sourceStatus.replaceAll('_', ' ') + ' (' + row.flags + ' flags / ' + row.checked + ' recognized claims)' : ''}</p>
              </div>)}</div>}
              <p className="muted">Last 30 outcomes only, in tab memory; no response text, packet, birth details, token or endpoint in these records. Identical inputs do not imply deterministic model output.</p>
            </details>
            <details className="brain-details">
              <summary>Model competency registry · A01 only</summary>
              <p className="muted">Grouped by model tag, provider, planning mode, budget and catalog connection. Three or more replies with at least three recognized claims each and no flags or failed attempts qualify only as an A01 reflection candidate. Not a model ranking, weight identity, or proof of accuracy.</p>
              {summarizeCompetency(observations).length === 0 ? <p className="muted">No comparable A01 outcomes yet.</p> : summarizeCompetency(observations).map(row => <div className="memory-item" key={JSON.stringify([row.model,row.provider,row.council,row.budget,row.catalogSession])}>
                <strong>{row.model} · {row.status}</strong>
                <p>{row.provider} · {row.council} · {row.budget} · connection {row.catalogSession}</p>
                <p>{row.replies}/{row.attempts} replies · {row.timeouts} timeout · {row.limits} limit · {row.errors} error · {row.cancelled} cancelled · {row.reviewReplies} review · {row.lowCoverageReplies} low coverage</p>
                <p>Median reply: {row.medianReplyMs === null ? 'not available' : (row.medianReplyMs / 1000).toFixed(2) + ' s'}</p>
              </div>)}
              <p className="muted">Only the current rolling tab sample is included. Changes to weights behind a model tag or changing device conditions are not detected. No automatic assignment or routing.</p>
            </details>
            <details className="brain-details">
              <summary>Independent Council · A01 pilot</summary>
              <p>Two independent reader requests followed by a third integrator request only if both pass the limited source/scope gate. Distinct model tags, not verified distinct weights. Ollama only; no private chart, memory, ancestry or chat history. Standard budget each (up to 120s and 768 tokens per request); no parallel loads or automatic retry.</p>
              <div className="actions"><button className="secondary" disabled={pending || provider !== 'ollama' || connection !== 'connected' || consent.memoryEnabled || consent.allowAncestry} onClick={stageIndependentCouncil}>Stage public A01 for Council</button></div>
              {independentStage && independentStage.catalogSession === catalogSession && <><details><summary>Inspect exact public source · {independentStage.packet.text.length} characters</summary><pre className="gaia-context-preview">{independentStage.packet.text}</pre></details>
                {(['Reader A','Reader B','Integrator'] as const).map((role,i)=><div key={role}><label htmlFor={'independent-role-'+i}>{role}</label><select id={'independent-role-'+i} value={independentSelection[i]} disabled={pending} onChange={e=>setIndependentSelection(old=>old.map((m,j)=>j===i?e.target.value:m) as CouncilSelection)}>
                  <option value="">Choose a detected tag</option>{models.map(model=><option key={model} value={model}>{model}</option>)}
                </select></div>)}
                <button className="primary" disabled={pending || provider !== 'ollama' || connection !== 'connected' || consent.memoryEnabled || consent.allowAncestry || !validateCouncilSelection(independentSelection,models)} onClick={()=>void executeIndependentCouncil()}>Run up to 3 selected local requests</button>
                <button className="text-button" disabled={pending} onClick={()=>setIndependentStage(null)}>Discard staged Council</button></>}
              {independentProgress && <p aria-live="polite">Active: {independentProgress}</p>}
              {independentError && <p className="error" role="alert">{independentError}</p>}
              {independentResult && <div className="memory-list"><strong>{independentResult.status}</strong><p>{independentResult.reason}</p>
                {independentResult.stages.map(stage=><details className="memory-item" key={stage.role}><summary>{stage.role} · {stage.model} · {stage.outcome} · {(stage.elapsedMs/1000).toFixed(2)}s</summary>
                  <p>Source: {stage.source?.status ?? 'not checked'} · {stage.source?.checked ?? 0} recognized · {stage.source?.issues.length ?? 0} flags. Scope: {stage.scopeFlags ?? 'not checked'}</p>
                  {stage.source?.issues.map(issue=><p key={issue}>{issue}</p>)}{stage.text && <p style={{whiteSpace:'pre-wrap'}}>{stage.text}</p>}</details>)}
                {independentResult.synthesis && <div className="chat-bubble assistant"><strong>GAIA · COUNCIL SYNTHESIS</strong><p>{independentResult.synthesis}</p></div>}
                <button className="text-button" disabled={pending} onClick={()=>setIndependentResult(null)}>Clear Council receipt</button>
              </div>}
              <p className="muted">Candidate text and receipt stay in tab memory, apart from normal chat. Cancel prevents further requests but the local daemon may continue its current computation. Review gates do not certify correctness.</p>
            </details>
            <form className="send-form" onSubmit={(e) => { e.preventDefault(); void send(); }}>
              <label htmlFor="oracle-message">Your message</label>
              <textarea id="oracle-message" rows={3} maxLength={5000} placeholder="What's on your mind?" value={query} onChange={(e) => setQuery(e.target.value)} />
              <button className="primary" type="submit" disabled={pending || !query.trim() || !selected || connection !== 'connected'}>{pending ? 'Thinking…' : 'Send to my local model ↗'}</button>
            </form>
            {activeRequest && <button className="secondary" onClick={() => activeRequest.abort()}>Cancel local request</button>}
            <p className="muted micro">GAIA reflects, she does not predict. Model interpretations can be inaccurate. Verify consequential claims independently.</p>
          </div>
        </div>
      </>}
      {tab === 'homebridge' && <HomeReadinessPanel onNavigate={go} onExport={exportJson} />}
      {tab === 'readings' && <ReadingRoomPanel onNavigate={go} onReflect={reflect} />}
      {tab === 'ritual' && <RitualDrawPanel onReflect={reflect} atlasLayout={atlasLayout} />}
      {tab === 'atlas' && <SpreadAtlasPanel onUseLayout={useAtlasLayout} />}
      {tab === 'library' && <SymbolicLibraryPanel key={libraryCardId || 'default'} initialCardId={libraryCardId} />}
      {tab === 'concordance' && <ConcordancePanel onOpenCard={openLibraryCard} />}
      {tab === 'courts' && <CourtRankPanel onOpenCard={openLibraryCard} />}
      {tab === 'pips' && <MinorConcordancePanel onOpenCard={openLibraryCard} />}
      {tab === 'pilot' && <PilotSessionPanel />}
      {tab === 'lab' && <LocalLabPanel origin={base} modelPreference={selected} />}
      {tab === 'brains' && <SovereignBrainPanel />}
      {tab === 'tarot' && <>
        <SectionHeader kicker="SYMBOLIC STUDIO / I" title="The Tarot Chamber" description="Draw from GAIA's original deck and Hermetic correspondence mappings. Cards are chosen locally, not generated by an LLM." />
        <section className="panel control-panel"><div className="field"><label htmlFor="spread">Spread</label><select id="spread" value={spread} onChange={(e) => setSpread(e.target.value as TarotSpreadType)}>{SPREADS.map((s) => <option key={s.value} value={s.value}>{s.name}</option>)}</select></div>
          <div className="field grow"><label htmlFor="question">Reflection focus (optional)</label><input id="question" placeholder="What am I exploring?" value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={500} /></div>
          <button className="primary" onClick={generateTarot}>Draw Cards ✧</button></section>
        {tarot && <><div className="reading-grid">{tarot.cards.map((draw, index) => <article className="reading-card" key={index}>
          <span className="eyebrow">{draw.position}</span><div className="card-symbol">✦</div><h3>{draw.card.name}</h3><p className="orientation">{draw.orientation}</p>
          <p>{(draw.orientation === 'upright' ? draw.card.upright_keywords : draw.card.reversed_keywords).join(' · ')}</p>
          <p className="gaia-card-meaning">{draw.orientation === 'upright' ? draw.card.short_upright_meaning : draw.card.short_reversed_meaning}</p>
          <button type="button" className="secondary" onClick={() => openLibraryCard(draw.card.id)}>Explore card sources ↗</button>
          <p className="muted">Hermetic: {Object.entries(draw.card.hermetic).filter(([,v]) => typeof v === 'string').map(([k,v]) => k + ': ' + v).join(' · ')}</p><p className="gaia-cue">Reflect: {tarotReflectionCues(tarot.cards)[index].question}</p>
        </article>)}</div><div className="actions"><button className="primary" onClick={() => reflect(tarot.packet, 'Tarot: ' + spread + (question ? ' · ' + question : ''), 'tarot', question)}>Prepare local GAIA interpretation ↗</button><button className="secondary" onClick={() => exportJson('gypsyai-tarot.json', { question, ...tarot })}>Export reading JSON</button></div></>}
      </>}
      {tab === 'astrology' && <>
        <SectionHeader kicker="SYMBOLIC STUDIO / II" title="The Celestial Map" description="Compute positions, aspects, equal houses and mapped Hermetic associations using the existing GAIA astronomy engine." />
        <Notice>Enter the birth time in UTC, not local civil time. Latitude and longitude are required for the Ascendant. The current astronomical engine includes documented approximations; treat outputs accordingly.</Notice>
        <section className="panel control-panel wrap-fields">
          <div className="field"><label htmlFor="birthdate">Date</label><input id="birthdate" type="date" value={chartDate} onChange={(e) => setChartDate(e.target.value)} /></div>
          <div className="field"><label htmlFor="birthtime">Time (UTC)</label><input id="birthtime" type="time" value={chartTime} onChange={(e) => setChartTime(e.target.value)} /></div>
          <div className="field"><label htmlFor="latitude">Latitude</label><input id="latitude" type="number" step="any" min="-90" max="90" placeholder="39.47" value={lat} onChange={(e) => setLat(e.target.value)} /></div>
          <div className="field"><label htmlFor="longitude">Longitude</label><input id="longitude" type="number" step="any" min="-180" max="180" placeholder="-87.40" value={lon} onChange={(e) => setLon(e.target.value)} /></div>
          <div className="field"><label htmlFor="zodiac">Zodiac</label><select id="zodiac" value={zodiac} onChange={(e) => setZodiac(e.target.value as 'tropical' | 'sidereal')}><option value="tropical">Tropical</option><option value="sidereal">Sidereal (approx.)</option></select></div>
          <button className="primary" onClick={generateChart}>Calculate Chart</button>
        </section>
        {chart && <><div className="two-columns">
          <section className="panel"><h3>Planetary placements</h3><div className="data-list">{chart.chart.placements.map((p) => <div key={p.body} className="data-row"><strong>{p.body}</strong><span>{p.sign} {p.degreeInSign.toFixed(2)}°</span></div>)}</div></section>
          <section className="panel"><h3>Angles &amp; aspects</h3><p className="highlight">ASC {chart.chart.ascendantSign.sign} · MC {chart.chart.mcSign.sign}</p><div className="data-list">{chart.chart.aspects.slice(0, 12).map((a, index) => <div key={index} className="data-row"><strong>{a.bodyA} {a.type} {a.bodyB}</strong><span>{a.orb.toFixed(2)}° orb</span></div>)}</div></section></div>
          <div className="actions"><button className="primary" onClick={() => reflect(chart.packet, 'Astrology computation', 'astrology')}>Prepare local GAIA interpretation ↗</button><button className="secondary" onClick={() => exportJson('gypsyai-astrology.json', chart)}>Export chart JSON</button></div></>}
      </>}
      {tab === 'genekeys' && <>
        <SectionHeader kicker="SYMBOLIC STUDIO / III" title="The Gene Keys Atlas" description="Explore activation-sequence associations using GAIA's local symbolic mapping data. These correspondences are interpretive, not genetic testing." />
        <Notice>This app's current Gene Keys implementation includes approximate astronomical mappings and original generic descriptive material, not an official Gene Keys profile.</Notice>
        <section className="panel control-panel"><div className="field"><label htmlFor="gene-date">Date</label><input id="gene-date" type="date" value={geneDate} onChange={(e) => setGeneDate(e.target.value)} /></div>
          <div className="field"><label htmlFor="gene-time">Time (UTC)</label><input id="gene-time" type="time" value={geneTime} onChange={(e) => setGeneTime(e.target.value)} /></div>
          <button className="primary" onClick={generateGene}>Explore Profile</button></section>
        {gene && <><div className="reading-grid four">{gene.spheres.map((s) => <article className="reading-card" key={s.sphere}>
          <span className="eyebrow">{s.sphere.replace(/([A-Z])/g, ' $1').trim()}</span><div className="key-number">{String(s.key).padStart(2, '0')}</div><h3>Key {s.key} · Line {s.line}</h3><p>{s.summary?.short_gift ?? 'Contemplate this key as a symbolic theme.'}</p></article>)}</div>
          <div className="actions"><button className="primary" onClick={() => reflect(gene.packet, 'Gene Keys activation sequence', 'genekeys')}>Prepare local GAIA interpretation ↗</button><button className="secondary" onClick={() => exportJson('gypsyai-genekeys.json', gene.profile)}>Export profile JSON</button></div></>}
      </>}
      {tab === 'ancestry' && <>
        <SectionHeader kicker="PRIVATE ARCHIVE" title="The Ancestral Field" description="Import GEDCOM into your browser's IndexedDB. Living people stay hidden by default, and ancestry is never attached to model prompts automatically." />
        <section className="panel"><h3>Import or manage family records</h3>
          <div className="actions"><label className="file-picker">Choose GEDCOM file<input type="file" accept=".ged,.txt" onChange={(e) => void importAncestry(e.target.files?.[0])} disabled={busyAncestry} /></label>
            {ancestry && <><button className="secondary" onClick={() => exportJson('gypsyai-ancestry.json', ancestry)}>Export local GEDCOM data as JSON</button><button className="danger" onClick={() => void deleteAncestry()}>Delete local ancestry</button></>}</div>
          <p className="muted">Max 10 MB. Import persists only in this browser, on this origin. Previous Vercel-origin browser storage cannot be read by GitHub Pages; use the old application's export first.</p></section>
        {ancestry && patterns && <>
          <div className="metric-row"><div className="metric"><strong>{ancestryCount}</strong><span>People stored locally</span></div><div className="metric"><strong>{Object.keys(ancestry.families).length}</strong><span>Family records</span></div><div className="metric"><strong>{patterns.longevity.count}</strong><span>Recorded lifespans</span></div></div>
          <div className="two-columns">
            <section className="panel"><h3>Local pattern summary</h3><p className="muted">Most common birthplaces</p><div className="data-list">{patterns.topBirthPlaces.map(([place, count]) => <div key={place} className="data-row"><strong>{place}</strong><span>{count}</span></div>)}</div>
              <p className="muted">Age-at-death average (recorded dates only): {patterns.longevity.avg ?? 'not available'}</p>
              <button className="secondary" onClick={() => reflect({ counts: { people: ancestryCount, families: Object.keys(ancestry.families).length }, longevity: patterns.longevity }, 'Ancestry: aggregate counts only', 'ancestry')}>Reflect on anonymized aggregate counts ↗</button>
            </section>
            <section className="panel"><h3>People (living persons redacted)</h3><div className="data-list scroll-list">{getAncestryPreview(ancestry).map((person) => <div className="data-row" key={person.id}><strong>{person.names[0] || 'Unknown'}</strong><span>{person.death?.date || 'private / unknown'}</span></div>)}</div></section>
          </div>
          <Notice>The export JSON includes the entire unredacted family dataset. Store or share that file carefully. Only aggregate counts, not names or locations, can be passed to the model from this preview.</Notice>
        </>}
        {!ancestry && <div className="empty-state">♧<p>No family records imported on this origin.</p></div>}
      </>}
      {tab === 'settings' && <>
        <SectionHeader kicker="USER SOVEREIGNTY" title="Keep the Keys" description="A small, clear control room. Everything here is under your control; no account or model subscription is required." />
        <div className="two-columns">
          <section className="panel"><h3>Model residency</h3><p>Inference runs in an Ollama process on your own device when connected. The Pages build contains no model weights, secret API keys, telemetry endpoint or server runtime.</p>
            <p className="muted">Endpoint: {base} (loopback-only policy). Browser-to-local access depends on HTTPS, CORS, local-network browser permissions, and an explicit Ollama origin allowlist.</p>
            <button className="secondary" onClick={() => go('oracle')}>Configure local model ↗</button><button className="secondary" onClick={() => go('lab')}>Open model diagnostics ↗</button>
            <div className="thin-rule"/><h3>Conversation storage</h3><label className="switch"><input type="checkbox" checked={keepChat} onChange={(e) => setKeepChat(e.target.checked)} /> Remember local chat in this browser</label>
            <p className="muted">Off by default. PhiServe chats always stay ephemeral even if this Ollama-only setting is enabled. Turning this off deletes the locally saved conversation history, but keeps currently visible messages until you clear them.</p>
            <div className="actions"><button className="secondary" onClick={() => exportJson('gypsyai-local-chat.json', turns)}>Export chat JSON</button><button className="danger" onClick={() => { if (window.confirm('Clear the local chat and stored history?')) { setTurns([]); localStorage.removeItem(CHAT_STORE); } }}>Clear chat history</button></div>
          </section>
          <section className="panel"><h3>What's local, what's not</h3>
            <div className="data-list"><div className="data-row"><strong>Tarot / Astronomy / Gene Keys</strong><span>Browser computations</span></div><div className="data-row"><strong>Ancestry GEDCOM</strong><span>IndexedDB only</span></div><div className="data-row"><strong>Model</strong><span>Ollama on localhost</span></div><div className="data-row"><strong>PhiStream</strong><span>Research-only handshake in Local Lab</span></div><div className="data-row"><strong>TIEKAT local brain</strong><span>Modes / consent / council plan / note memory</span></div></div>
            <div className="thin-rule"/><h3>Local brain &amp; consent</h3><p>Memory is {consent.memoryEnabled ? 'ON' : 'OFF'}; ancestry aggregate context is {consent.allowAncestry ? 'ON (explicit attachment only)' : 'OFF'}; names remain OFF. Advanced legacy TIEKAT habitat, rituals and archives still await migration.</p><button className="secondary" onClick={() => go('oracle')}>Manage TIEKAT settings ↗</button><div className="thin-rule"/><h3>License &amp; provenance</h3><p>GAIA project-owned code: MIT. Third-party engines and dataset licenses remain their own. Symbolic interpretation is never presented as a measurement of physical phenomena.</p>
            <a href="https://github.com/MichaelWave369/GAIA" target="_blank" rel="noreferrer" className="text-link">Inspect source and development status ↗</a>
          </section>
        </div>
      </>}
      {status && <p className="status-message" role="status">{status}</p>}
    </main>
    <footer className="footer"><span>GAIA / GYPSY ARTIFICIAL INTELLIGENCE ALLY</span><span>PEOPLE ABOVE PROFIT · LEDGER ABOVE EGO</span><span>v0.3.0 · MIT</span></footer>
  </div>;
}
createRoot(document.getElementById('root')!).render(<App />);
