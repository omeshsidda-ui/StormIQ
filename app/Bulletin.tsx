'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_DISTRICT_ID, getCoastalDistrict, getCoastalRegion, type CoastalDistrict } from '../lib/coast';
import GlassNav, { type Tab } from './GlassNav';
import HomeMap from './HomeMap';
import WeatherSummary from './WeatherSummary';
import { homeCopy } from './homeCopy';
import './home.css';
import AlertBulletin from './AlertBulletin';
import { useSiren } from './useSiren';
import { sirenLabels } from './sirenCopy';
import { copy, isLang, locales, type Lang } from './copy';
import LocationPicker, { placeName } from './LocationPicker';

const paths: Record<Tab, string> = { home: '/', alerts: '/alerts', location: '/location', settings: '/settings' };
const LANG_KEY = 'stormiq-language-v1';
const DISTRICT_KEY = 'stormiq-district-v1';
const LEGACY_LANG_KEY = 'vayualert-language-v1';
const LEGACY_DISTRICT_KEY = 'vayualert-district-v1';
const POLL_MS = 60_000;
const MAX_FRESH_MS = 6 * 60_000;
const defaultDistrict = getCoastalDistrict(DEFAULT_DISTRICT_ID)!;
const allLanguages = Object.keys(locales).filter(isLang);

type WarningText = { title: string; expiresAt: string; areas: string[]; language?: string };
export type Warning = WarningText & { id: string; issuer: string; issuedAt: string; url: string; translations?: WarningText[] };
type Snapshot = { checkedAt: string; alerts: Warning[] };
type Feed = { district: string; snapshot: Snapshot | null; failed: boolean; busy: boolean };
export type FeedMode = 'checking' | 'active' | 'empty' | 'stale' | 'unavailable';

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

export default function Bulletin() {
  const [lang, setLang] = useState<Lang>('en');
  const [district, setDistrict] = useState<CoastalDistrict>(defaultDistrict);
  const pathname = usePathname();
  const router = useRouter();
  const tab = (Object.keys(paths) as Tab[]).find(key => paths[key] === pathname) ?? 'home';
  const [ready, setReady] = useState(false);
  const [exerciseOpen, setDrill] = useState(false);
  const drill = tab === 'alerts' && exerciseOpen;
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
      const currentLanguage = localStorage.getItem(LANG_KEY);
      const currentDistrict = localStorage.getItem(DISTRICT_KEY);
      const savedLanguage = currentLanguage ?? localStorage.getItem(LEGACY_LANG_KEY);
      const savedDistrict = getCoastalDistrict(currentDistrict ?? localStorage.getItem(LEGACY_DISTRICT_KEY) ?? '');
      if (isLang(savedLanguage)) setLang(savedLanguage);
      if (savedDistrict) {
        setDistrict(savedDistrict);
        setFeed(initialFeed(savedDistrict.id));
      }
      if (currentLanguage === null && isLang(savedLanguage)) localStorage.setItem(LANG_KEY, savedLanguage);
      if (currentDistrict === null && savedDistrict) localStorage.setItem(DISTRICT_KEY, savedDistrict.id);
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
    function checkOnReturn() {
      if (document.visibilityState === 'visible' && !controller.current) void refresh();
    }
    document.addEventListener('visibilitychange', checkOnReturn);
    return () => {
      document.removeEventListener('visibilitychange', checkOnReturn);
      window.clearInterval(timer);
      cancelRefresh();
    };
  }, [cancelRefresh, refresh, drill, ready]);

  const cancelSpeech = useCallback(() => {
    utteranceRef.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    setSpeech('quiet');
  }, []);

  useEffect(() => {
    if (tab !== 'alerts' && exerciseOpen) {
      cancelSpeech();
      setDrill(false);
    }
  }, [tab, exerciseOpen, cancelSpeech]);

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

  const freshWarning = !drill && state === 'active';
  const siren = useSiren(freshWarning ? alerts.map(alert => JSON.stringify([alert.issuer, alert.id, alert.issuedAt])) : [], district.id);
  const sound = sirenLabels(lang);

  function navigate(next: Tab) {
    if (next !== tab) router.push(paths[next]);
  }

  const nav = <>
    {siren.sounding && (tab === 'alerts' || tab === 'location') &&
      <button className="floating-silence" type="button" onClick={siren.silence}>{sound.silence}</button>}
    <GlassNav active={tab} onChange={navigate} lang={lang} />
  </>;
  const soundControls = <div className="siren-controls">
    <button type="button" onClick={() => void siren.toggle()}>{siren.enabled ? sound.disableSiren : sound.enableSiren}</button>
    {siren.sounding && <button type="button" onClick={siren.silence}>{sound.silence}</button>}
    {siren.unavailable && <span role="status">{sound.sirenUnavailable}</span>}
  </div>;

  if (tab === 'location') return <>
    <LocationPicker district={district} lang={lang} onSelect={next => {
      selectDistrict(next);
      router.replace(paths.home);
    }} />
    {nav}
  </>;

  if (tab === 'alerts') return <>
    <AlertBulletin lang={lang} districtName={districtName} regionName={regionName} isVisakhapatnam={isVisakhapatnam}
      drill={drill} state={state} liveHeading={liveHeading} expiredSinceCheck={expiredSinceCheck}
      checkedAt={snapshot?.checkedAt} alerts={alerts} busy={busy} speech={speech} heading={heading}
      refresh={() => void refresh()} changeMode={changeMode} readDrill={readDrill} onLocation={() => navigate('location')} />
    {nav}
  </>;

  return <>
    <main className="weather-home" data-tab={tab}>
      <HomeMap district={district} lang={lang} warning={freshWarning} />
      <div className="sky-wash" aria-hidden="true" />
      <section className="home-readout" aria-labelledby="home-place">
        <h1 id="home-place">{districtName}</h1>
        <div className="home-alert-status" data-state={state}>
          <div role={freshWarning ? 'alert' : 'status'}>
            <h2>{liveHeading}</h2>
            {freshWarning && <p lang={primaryLanguage(alerts[0].language)}>{alerts[0].title}</p>}
          </div>
          <button type="button" onClick={() => navigate('alerts')}>{sound.viewAlerts} ›</button>
        </div>
        {soundControls}
        {ready && <WeatherSummary key={district.id} districtId={district.id} lang={lang} />}
      </section>
      {tab === 'settings' && <section className="home-settings" aria-labelledby="home-settings-title">
        <h2 id="home-settings-title">{homeCopy[lang].settings}</h2>
        <label>{t.languages}
          <select value={lang} onChange={event => { if (isLang(event.target.value)) selectLanguage(event.target.value); }}>
            {languages.map(language => <option key={language} value={language} lang={language}>{locales[language].name}</option>)}
          </select>
        </label>
      </section>}
    </main>
    {nav}
  </>;
}
