'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_DISTRICT_ID, getCoastalDistrict, getCoastalRegion, type CoastalDistrict } from '../lib/coast';
import GlassNav, { type Tab } from './GlassNav';
import HomeMap from './HomeMap';
import WeatherSummary from './WeatherSummary';
import { homeCopy } from './homeCopy';
import './home.css';
import CoastMap from './CoastMap';
import { copy, isLang, locales, type Lang } from './copy';
import LocationPicker, { placeName } from './LocationPicker';

const SACHET = 'https://sachet.ndma.gov.in/CapFeed';
const LANG_KEY = 'vayualert-language-v1';
const DISTRICT_KEY = 'vayualert-district-v1';
const POLL_MS = 180_000;
const MAX_FRESH_MS = 6 * 60_000;
const defaultDistrict = getCoastalDistrict(DEFAULT_DISTRICT_ID)!;
const allLanguages = Object.keys(locales).filter(isLang);

type WarningText = { title: string; expiresAt: string; areas: string[]; language?: string };
type Warning = WarningText & { id: string; issuer: string; issuedAt: string; url: string; translations?: WarningText[] };
type Snapshot = { checkedAt: string; alerts: Warning[] };
type Feed = { district: string; snapshot: Snapshot | null; failed: boolean; busy: boolean };
type FeedMode = 'checking' | 'active' | 'empty' | 'stale' | 'unavailable';

function initialFeed(district: string): Feed {
  return { district, snapshot: null, failed: false, busy: true };
}

function validDate(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

function validWarningText(value: unknown): value is WarningText {
  if (!value || typeof value !== 'object') return false;
  const a = value as Partial<WarningText>;
  return typeof a.title === 'string' && validDate(a.expiresAt) && Array.isArray(a.areas) &&
    a.areas.every(area => typeof area === 'string') &&
    (a.language === undefined || typeof a.language === 'string');
}

function validWarning(value: unknown): value is Warning {
  if (!validWarningText(value)) return false;
  const a = value as Partial<Warning>;
  return typeof a.id === 'string' && typeof a.issuer === 'string' && validDate(a.issuedAt) && typeof a.url === 'string' &&
    (a.translations === undefined || (Array.isArray(a.translations) && a.translations.every(validWarningText)));
}

function primaryLanguage(language?: string) {
  return language?.toLowerCase().split(/[-_]/)[0];
}

function decodeFeed(value: unknown, district: string): Snapshot | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as { district?: string; state?: string; checkedAt?: unknown; alerts?: unknown };
  if (v.district !== district || v.state !== 'ok' || !validDate(v.checkedAt) || !Array.isArray(v.alerts) || !v.alerts.every(validWarning)) {
    return null;
  }
  return { checkedAt: v.checkedAt, alerts: v.alerts };
}

function timestamp(iso: string, lang: Lang) {
  return new Intl.DateTimeFormat([locales[lang].locale, 'en-IN'], {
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
    <h3 lang={primaryLanguage(alert.language)}>{alert.title}</h3>
    <dl>
      <div><dt>{t.issuer}</dt><dd>{alert.issuer}</dd></div>
      <div><dt>{t.area}</dt><dd lang={primaryLanguage(alert.language)}>{alert.areas.join(' · ')}</dd></div>
      <div><dt>{t.issue}</dt><dd><time dateTime={alert.issuedAt}>{timestamp(alert.issuedAt, lang)}</time></dd></div>
      <div><dt>{t.expires}</dt><dd><time dateTime={alert.expiresAt}>{timestamp(alert.expiresAt, lang)}</time></dd></div>
    </dl>
    <a href={noticeUrl(alert.url)} target="_blank" rel="noreferrer">{t.notice} <Fossil name="external" /></a>
  </article>;
}

export default function Bulletin() {
  const [lang, setLang] = useState<Lang>('en');
  const [district, setDistrict] = useState<CoastalDistrict>(defaultDistrict);
  const [tab, setTab] = useState<Tab>('home');
  const [ready, setReady] = useState(false);
  const [drill, setDrill] = useState(false);
  const [feed, setFeed] = useState<Feed>(() => initialFeed(defaultDistrict.id));
  const [clock, setClock] = useState(0);
  const [speech, setSpeech] = useState<'quiet' | 'reading' | 'unavailable'>('quiet');
  const controller = useRef<AbortController | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const t = copy[lang];
  const isVisakhapatnam = district.id === DEFAULT_DISTRICT_ID;
  const districtName = placeName(district, lang);
  const regionName = placeName(getCoastalRegion(district.regionId)!, lang);
  const languages = [...new Set([...district.languages.filter(isLang), ...allLanguages])];

  useEffect(() => {
    try {
      const savedLanguage = localStorage.getItem(LANG_KEY);
      if (isLang(savedLanguage)) setLang(savedLanguage);
      const savedDistrict = getCoastalDistrict(localStorage.getItem(DISTRICT_KEY) ?? '');
      if (savedDistrict) {
        setDistrict(savedDistrict);
        setFeed(initialFeed(savedDistrict.id));
      }
    } catch { /* Preferences are optional when storage is unavailable. */ }
    setReady(true);
  }, []);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const cancelRefresh = useCallback(() => {
    const pending = controller.current;
    controller.current = null;
    pending?.abort();
  }, []);

  const refresh = useCallback(async () => {
    cancelRefresh();
    const c = new AbortController();
    controller.current = c;
    const districtId = district.id;
    setFeed(prior => prior.district === districtId ? { ...prior, busy: true } : initialFeed(districtId));
    const timeout = window.setTimeout(() => c.abort(), 20_000);
    let result: Snapshot | null = null;
    try {
      const response = await fetch(`/api/alerts?${new URLSearchParams({ district: districtId })}`, { signal: c.signal, cache: 'no-store' });
      if (response.ok) result = decodeFeed(await response.json(), districtId);
    } catch {
      // Preserve the selected district's last successful check on network or response failure.
    } finally {
      window.clearTimeout(timeout);
      if (controller.current === c) {
        controller.current = null;
        const current = c.signal.aborted ? null : result;
        setFeed(prior => {
          if (prior.district !== districtId) return prior;
          const newer = current && (!prior.snapshot || Date.parse(current.checkedAt) >= Date.parse(prior.snapshot.checkedAt));
          return { ...prior, snapshot: newer ? current : prior.snapshot, failed: !current, busy: false };
        });
        setClock(Date.now());
      }
    }
  }, [cancelRefresh, district.id]);

  useEffect(() => {
    const validity = window.setInterval(() => setClock(Date.now()), 15_000);
    return () => {
      window.clearInterval(validity);
      if ('speechSynthesis' in window && utteranceRef.current) {
        utteranceRef.current = null;
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (!ready || drill) return;
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, POLL_MS);
    return () => {
      window.clearInterval(timer);
      cancelRefresh();
    };
  }, [cancelRefresh, refresh, drill, ready]);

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

  function selectDistrict(next: CoastalDistrict) {
    if (district.id === next.id) return;
    cancelRefresh();
    cancelSpeech();
    setFeed(initialFeed(next.id));
    setDistrict(next);
    try { localStorage.setItem(DISTRICT_KEY, next.id); } catch { /* Optional preference only. */ }
  }

  function changeMode(next: boolean) {
    cancelRefresh();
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
    const locale = locales[lang].locale;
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

  const { snapshot, busy, failed } = feed.district === district.id ? feed : initialFeed(district.id);
  const now = clock || (snapshot ? Date.parse(snapshot.checkedAt) : 0);
  const alerts = snapshot?.alerts.flatMap(alert => {
    if (Date.parse(alert.issuedAt) > now) return [];
    const activeTexts = [alert, ...(alert.translations ?? [])].filter(text => Date.parse(text.expiresAt) > now);
    const text = activeTexts.find(candidate => primaryLanguage(candidate.language) === lang) ?? activeTexts[0];
    return text ? [{ ...alert, ...text }] : [];
  }) ?? [];
  const age = snapshot ? now - Date.parse(snapshot.checkedAt) : 0;
  const isStale = !!snapshot && (failed || age > MAX_FRESH_MS || age < -120_000);
  const state: FeedMode = isStale ? 'stale' : snapshot ? (alerts.length ? 'active' : 'empty') : failed ? 'unavailable' : 'checking';
  const expiredSinceCheck = state === 'empty' && !!snapshot?.alerts.some(a =>
    Date.parse(a.issuedAt) <= now && [a, ...(a.translations ?? [])].every(text => Date.parse(text.expiresAt) <= now));
  const liveHeading = state === 'active' ? t.activeFor(districtName) : state === 'empty' ? t.empty : state === 'stale' ? t.stale : state === 'unavailable' ? t.unavailable : t.firstCheck;

  function navigate(next: Tab) {
    if (drill) {
      cancelSpeech();
      setDrill(false);
    }
    setTab(next);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  const nav = <GlassNav active={tab} onChange={navigate} lang={lang} />;
  if (tab !== 'alerts') return <>
    <main className="weather-home">
      <HomeMap district={district} lang={lang} />
      <div className="sky-wash" aria-hidden="true" />
      <section className="home-readout" aria-labelledby="home-place">
        <h1 id="home-place">{districtName}</h1>
        <WeatherSummary key={district.id} districtId={district.id} lang={lang} />
        {(state === 'active' || state === 'stale' && alerts.length > 0) &&
          <button className="weather-alert-link" onClick={() => navigate('alerts')}>{liveHeading} ›</button>}
      </section>
      {tab === 'settings' && <section className="home-settings" aria-labelledby="home-settings-title">
        <h2 id="home-settings-title">{homeCopy[lang].settings}</h2>
        <label>{t.languages}
          <select value={lang} onChange={event => { if (isLang(event.target.value)) selectLanguage(event.target.value); }}>
            {languages.map(language => <option key={language} value={language} lang={language}>{locales[language].name}</option>)}
          </select>
        </label>
      </section>}
      {tab === 'location' && <LocationPicker initiallyOpen district={district} lang={lang} onSelect={selectDistrict} onDismiss={() => setTab('home')} />}
    </main>
    {nav}
  </>;

  return <><div className="bulletin-shell" data-mode={drill ? 'drill' : 'live'}>
    <header className="masthead">
      <div className="wordmark"><Fossil name="wave" /><span>VayuAlert</span></div>
      <label className="language">
        <span className="sr-only">{t.languages}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="8.5" /><ellipse cx="12" cy="12" rx="4" ry="8.5" /><path d="M4 12h16" /></svg>
        <select lang={lang} value={lang} onChange={event => { if (isLang(event.target.value)) selectLanguage(event.target.value); }}>
          {languages.map(language => <option key={language} value={language} lang={language}>{locales[language].name}</option>)}
        </select>
      </label>
    </header>

    <main aria-labelledby="page-title" className="bulletin-main">
      {drill && <p className="exercise-stamp"><Fossil name="alert" /><strong>{t.exercise}</strong>{lang !== 'en' && <span lang="en">EXERCISE</span>}</p>}
      <div className="bulletin-title">
        <h1 id="page-title" ref={heading} tabIndex={-1}>{drill ? t.drillTitle : districtName}</h1>
        <div className="location-line" role="group" aria-label={t.location}>
          <p>{drill ? `${districtName} · ${regionName}` : `${regionName} · ${t.district}`}</p>
          <LocationPicker district={district} lang={lang} onSelect={selectDistrict} />
        </div>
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
          {!drill && alerts.length > 0 && <div className="notices">{alerts.map(alert => <Notice key={`${alert.issuer}:${alert.id}:${alert.issuedAt}`} alert={alert} lang={lang} />)}</div>}
          {!drill && state === 'stale' && !alerts.length && <p className="stale-empty">{t.staleEmpty}</p>}
        </section>

        <section className="map-column" aria-label={drill ? t.drillTitle : isVisakhapatnam ? t.mapTitle : t.mapGenericTitle}>
          <CoastMap lang={lang} drill={drill} visakhapatnam={isVisakhapatnam} />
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
  </div>{nav}</>;
}
