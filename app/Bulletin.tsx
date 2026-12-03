'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import CoastMap from './CoastMap';
import { copy, type Lang } from './copy';

const SACHET = 'https://sachet.ndma.gov.in/';
const LANG_KEY = 'vayualert-language-v1';
const POLL_MS = 180_000;
const MAX_FRESH_MS = 6 * 60_000;

type Warning = {
  id: string; title: string; issuer: string; issuedAt: string; expiresAt: string;
  areas: string[]; url: string; language?: string;
};
type Snapshot = { checkedAt: string; alerts: Warning[] };
type Feed = { state: 'ok' | 'unavailable'; snapshot: Snapshot | null };
type FeedMode = 'checking' | 'active' | 'empty' | 'stale' | 'unavailable';

function validDate(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

function validWarning(value: unknown): value is Warning {
  if (!value || typeof value !== 'object') return false;
  const a = value as Partial<Warning>;
  return typeof a.id === 'string' && typeof a.title === 'string' && typeof a.issuer === 'string' &&
    validDate(a.issuedAt) && validDate(a.expiresAt) && Array.isArray(a.areas) &&
    a.areas.every(area => typeof area === 'string') && typeof a.url === 'string' &&
    (a.language === undefined || typeof a.language === 'string');
}

function decodeFeed(value: unknown): Feed {
  if (!value || typeof value !== 'object') return { state: 'unavailable', snapshot: null };
  const v = value as { state?: string; checkedAt?: unknown; alerts?: unknown };
  const complete = v.state === 'ok' && validDate(v.checkedAt) && Array.isArray(v.alerts) && v.alerts.every(validWarning);
  return {
    state: complete ? 'ok' : 'unavailable',
    snapshot: complete ? { checkedAt: v.checkedAt as string, alerts: v.alerts as Warning[] } : null,
  };
}

function timestamp(iso: string, lang: Lang) {
  return new Intl.DateTimeFormat(lang === 'te' ? 'te-IN' : 'en-IN', {
    day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata',
  }).format(new Date(iso)) + ' IST';
}

function noticeUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      (url.hostname.endsWith('.gov.in') || url.hostname.endsWith('.nic.in')) ? url.href : SACHET;
  } catch { return SACHET; }
}

function Fossil({ name }: { name: 'wave' | 'beacon' | 'flag' | 'alert' | 'speaker' | 'arrow' | 'back' | 'external' }) {
  const common = { 'aria-hidden': true as const, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  if (name === 'wave') return <svg viewBox="0 0 54 38" aria-hidden="true" fill="currentColor"><path d="M1 13C10 13 14 3 23 3c7 0 11 6 17 6 4 0 8-2 13-4-4 7-10 10-15 10-6 0-10-5-16-5-8 0-12 5-21 3Z"/><path d="M0 23c10 0 14-9 24-9 7 0 10 5 16 5 4 0 9-3 13-5-4 7-9 11-15 11-6 0-10-5-16-5-8 0-13 5-22 3Z"/><path d="M4 32c8-1 12-8 21-8 7 0 10 5 16 5 4 0 7-3 11-4-3 6-8 9-13 9-5 0-10-4-15-4-8 0-12 4-20 2Z"/></svg>;
  return <svg viewBox="0 0 24 24" {...common}>
    {name === 'beacon' && <><path d="M9 8h6l2.2 12H6.8L9 8Zm-.7 0 3.7-4 3.7 4M12 4V2.5M5 20h14M10.8 20v-3h2.4v3"/><path d="M10 11h4m-4.6 3h5.2M3 7l3 1m-3 4 3-1m15-4-3 1m3 4-3-1"/></>}
    {name === 'flag' && <><path d="M6 21V4m0 1h9l-1.8 2.5L15 10H6m-3 11h12m-2.3-3 2.1-2 2 2 3-4 2.2 4"/></>}
    {name === 'alert' && <><path d="M9.9 4.4a2.4 2.4 0 0 1 4.2 0l7.2 12.3a2.4 2.4 0 0 1-2.1 3.6H4.8a2.4 2.4 0 0 1-2.1-3.6Z"/><path d="M12 9v4m0 3.4h.01"/></>}
    {name === 'speaker' && <><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a5 5 0 0 1 0 6m2.7-8.6a8.6 8.6 0 0 1 0 11.2"/></>}
    {name === 'arrow' && <path d="M4 12h15m-5-5 5 5-5 5"/>}
    {name === 'back' && <path d="M20 12H5m5-5-5 5 5 5"/>}
    {name === 'external' && <><path d="M13 5h6v6m0-6-8 8"/><path d="M10 6H6a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-4"/></>}
  </svg>;
}

function Notice({ alert, lang }: { alert: Warning; lang: Lang }) {
  const t = copy[lang];
  return <article className="notice">
    <p className="notice-original">{t.original}</p>
    <h3 lang={alert.language?.toLowerCase().split(/[-_]/)[0]}>{alert.title}</h3>
    <dl>
      <div><dt>{t.issuer}</dt><dd>{alert.issuer}</dd></div>
      <div><dt>{t.area}</dt><dd>{alert.areas.join(' · ')}</dd></div>
      <div><dt>{t.issue}</dt><dd><time dateTime={alert.issuedAt}>{timestamp(alert.issuedAt, lang)}</time></dd></div>
      <div><dt>{t.expires}</dt><dd><time dateTime={alert.expiresAt}>{timestamp(alert.expiresAt, lang)}</time></dd></div>
    </dl>
    <a href={noticeUrl(alert.url)} target="_blank" rel="noreferrer">{t.notice} <Fossil name="external" /></a>
  </article>;
}

export default function Bulletin() {
  const [lang, setLang] = useState<Lang>('en');
  const [drill, setDrill] = useState(false);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(true);
  const [clock, setClock] = useState(0);
  const [speech, setSpeech] = useState<'quiet' | 'reading' | 'unavailable'>('quiet');
  const controller = useRef<AbortController | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const t = copy[lang];

  useEffect(() => {
    try {
      const value = localStorage.getItem(LANG_KEY);
      if (value === 'te' || value === 'en') setLang(value);
    } catch { /* The language buttons remain available. */ }
  }, []);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const refresh = useCallback(async () => {
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    setBusy(true);
    const timeout = window.setTimeout(() => c.abort('timeout'), 12_000);
    try {
      const response = await fetch('/api/alerts', { signal: c.signal, cache: 'no-store' });
      const result = decodeFeed(await response.json());
      if (controller.current !== c) return;
      if (response.ok && result.snapshot) {
        const current = result.snapshot;
        setSnapshot(prior => !prior || Date.parse(current.checkedAt) >= Date.parse(prior.checkedAt) ? current : prior);
      }
      setFailed(!response.ok || result.state !== 'ok');
      setClock(Date.now());
    } catch {
      if (controller.current === c) {
        setFailed(true);
        setClock(Date.now());
      }
    } finally {
      window.clearTimeout(timeout);
      if (controller.current === c) setBusy(false);
    }
  }, []);

  useEffect(() => {
    const validity = window.setInterval(() => setClock(Date.now()), 15_000);
    return () => {
      const pending = controller.current;
      controller.current = null;
      pending?.abort();
      window.clearInterval(validity);
      if ('speechSynthesis' in window && utteranceRef.current) {
        utteranceRef.current = null;
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (drill) return;
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, POLL_MS);
    return () => {
      window.clearInterval(timer);
      const pending = controller.current;
      controller.current = null;
      pending?.abort();
    };
  }, [refresh, drill]);

  const cancelSpeech = useCallback(() => {
    utteranceRef.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    setSpeech('quiet');
  }, []);

  function selectLanguage(next: Lang) {
    if (lang === next) return;
    cancelSpeech();
    setLang(next);
    try { localStorage.setItem(LANG_KEY, next); } catch { /* Optional preference only. */ }
  }

  function changeMode(next: boolean) {
    cancelSpeech();
    setDrill(next);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
  }

  function readDrill() {
    if (!drill) return;
    if (speech === 'reading') { cancelSpeech(); return; }
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
      setSpeech('unavailable'); return;
    }
    const locale = lang === 'te' ? 'te-IN' : 'en-IN';
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find(v => v.lang.toLowerCase() === locale.toLowerCase()) ??
      voices.find(v => v.lang.toLowerCase().split(/[-_]/)[0] === lang);
    if (!voice) { setSpeech('unavailable'); return; }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(t.speech);
      u.lang = voice.lang;
      u.voice = voice;
      u.rate = 0.95;
      utteranceRef.current = u;
      u.onend = () => { if (utteranceRef.current === u) { utteranceRef.current = null; setSpeech('quiet'); } };
      u.onerror = () => { if (utteranceRef.current === u) { utteranceRef.current = null; setSpeech('unavailable'); } };
      setSpeech('reading');
      window.speechSynthesis.speak(u);
    } catch { setSpeech('unavailable'); }
  }

  const now = clock || (snapshot ? Date.parse(snapshot.checkedAt) : 0);
  const alerts = snapshot?.alerts.filter(a => Date.parse(a.expiresAt) > now && Date.parse(a.issuedAt) <= now) ?? [];
  const age = snapshot ? now - Date.parse(snapshot.checkedAt) : 0;
  const isStale = !!snapshot && (failed || age > MAX_FRESH_MS || age < -120_000);
  const state: FeedMode = isStale ? 'stale' : snapshot ? (alerts.length ? 'active' : 'empty') : failed ? 'unavailable' : 'checking';
  const expiredSinceCheck = state === 'empty' && !!snapshot?.alerts.some(a => Date.parse(a.expiresAt) <= now);
  const liveHeading = state === 'active' ? t.active : state === 'empty' ? t.empty : state === 'stale' ? t.stale : state === 'unavailable' ? t.unavailable : t.firstCheck;

  return <div className="bulletin-shell" data-mode={drill ? 'drill' : 'live'}>
    <header className="masthead">
      <div className="wordmark"><Fossil name="wave" /><span>VayuAlert</span></div>
      <nav className="language" aria-label={t.languages}>
        <button type="button" lang="en" aria-pressed={lang === 'en'} onClick={() => selectLanguage('en')}>English</button>
        <button type="button" lang="te" aria-pressed={lang === 'te'} onClick={() => selectLanguage('te')}>తెలుగు</button>
      </nav>
    </header>

    <main aria-labelledby="page-title" className="bulletin-main">
      {drill && <p className="exercise-stamp"><Fossil name="alert" /><strong>{t.exercise}</strong>{lang === 'te' && <span lang="en">EXERCISE</span>}</p>}
      <div className="bulletin-title">
        <h1 id="page-title" ref={heading} tabIndex={-1}>{drill ? t.drillTitle : t.city}</h1>
        {!drill && <p>{t.region}</p>}
      </div>

      <div className="bulletin-grid">
        <section className="lead-column" aria-label={drill ? t.exerciseHeading : t.sourceHeading}>
          <div className="status-card" data-feed-state={drill ? 'exercise' : state}>
            <span className="status-seal"><Fossil name={drill ? 'flag' : 'beacon'} /></span>
            <div className="status-text" aria-live="polite">
              <h2>{drill ? t.exerciseHeading : liveHeading}</h2>
              {drill && <p>{t.exerciseBody}</p>}
              {!drill && state === 'empty' && <p>{expiredSinceCheck ? t.expiredSinceCheck + ' ' + t.emptyText : t.emptyText}</p>}
              {!drill && state === 'unavailable' && <p>{t.unavailableText}</p>}
              {!drill && state === 'stale' && <p>{t.staleText}</p>}
            </div>
          </div>

          {!drill && <div className="observations">
            <p className="observation-time" aria-live="polite">
              {snapshot ? <>{t.lastCheck}: <time dateTime={snapshot.checkedAt}>{timestamp(snapshot.checkedAt, lang)}</time></> : t.noCheck}
            </p>
            <button className="text-action" type="button" onClick={() => void refresh()} disabled={busy}>{busy ? t.checking : t.refresh}</button>
          </div>}
          {!drill && state === 'active' && <span className="sr-only" role="status">{t.shown}: {alerts.length}</span>}
          {!drill && alerts.length > 0 && <div className="notices">{alerts.map(alert => <Notice key={alert.id} alert={alert} lang={lang} />)}</div>}
          {!drill && state === 'stale' && !alerts.length && <p className="stale-empty">{t.staleEmpty}</p>}
        </section>

        <section className="map-column" aria-label={drill ? t.drillTitle : t.region}>
          <CoastMap lang={lang} drill={drill} />
          {drill ? <div className="drill-actions">
            <button className="hero-action rust" type="button" onClick={readDrill}><Fossil name="speaker" />{speech === 'reading' ? t.stop : t.listen}</button>
            {speech !== 'quiet' && <p className="speech-note" role="status">{speech === 'reading' ? t.reading : t.noVoice}</p>}
            <button className="hero-action outline" type="button" onClick={() => changeMode(false)}><Fossil name="back" />{t.back}</button>
          </div> : <button className="hero-action teal" type="button" onClick={() => changeMode(true)}>{t.tryDrill}<Fossil name="arrow" /></button>}
        </section>
      </div>
    </main>

    <footer className="bulletin-footer">
      <div><span className="footer-mark"><Fossil name="beacon" /></span><div><span className="source-label">{t.sourceHeading}</span><a href={SACHET} target="_blank" rel="noreferrer">{t.sourceLink} <Fossil name="external" /></a></div></div>
      <p>{t.prototype}</p>
    </footer>
  </div>;
}
