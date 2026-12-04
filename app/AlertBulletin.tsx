import type { RefObject } from 'react';
import type { FeedMode, Warning } from './Bulletin';
import CoastMap from './CoastMap';
import { copy, locales, type Lang } from './copy';
import { homeCopy } from './homeCopy';
import './alert-bulletin.css';

const SACHET = 'https://sachet.ndma.gov.in/CapFeed';
const primaryLanguage = (language?: string) => language?.toLowerCase().split(/[-_]/)[0];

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

function Fossil({ name }: { name: 'beacon' | 'flag' | 'alert' | 'speaker' | 'arrow' | 'back' | 'external' }) {
  const common = { 'aria-hidden': true as const, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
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

interface Props {
  lang: Lang;
  districtName: string;
  regionName: string;
  isVisakhapatnam: boolean;
  drill: boolean;
  state: FeedMode;
  liveHeading: string;
  expiredSinceCheck: boolean;
  checkedAt?: string;
  alerts: Warning[];
  busy: boolean;
  speech: 'quiet' | 'reading' | 'unavailable';
  heading: RefObject<HTMLHeadingElement | null>;
  refresh: () => void;
  changeMode: (next: boolean) => void;
  readDrill: () => void;
  onLocation: () => void;
}

export default function AlertBulletin({
  lang, districtName, regionName, isVisakhapatnam, drill, state, liveHeading, expiredSinceCheck,
  checkedAt, alerts, busy, speech, heading, refresh, changeMode, readDrill, onLocation,
}: Props) {
  const t = copy[lang];
  return <div className="alert-page" data-mode={drill ? 'drill' : 'live'}>
    <main aria-labelledby="page-title" className="bulletin-main">
      {!drill && <p className="alert-section-label">{homeCopy[lang].alerts}</p>}
      {drill && <p className="exercise-stamp"><Fossil name="alert" /><strong>{t.exercise}</strong>{lang !== 'en' && <span lang="en">EXERCISE</span>}</p>}
      <div className="bulletin-title">
        <h1 id="page-title" ref={heading} tabIndex={-1}>{drill ? t.drillTitle : districtName}</h1>
        <div className="location-line" role="group" aria-label={t.location}>
          <p>{drill ? `${districtName} · ${regionName}` : `${regionName} · ${t.district}`}</p>
          <button className="alert-location-link" type="button" onClick={onLocation}>{t.changeLocation}<Fossil name="arrow" /></button>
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
              {checkedAt ? <>{t.lastCheck}: <time dateTime={checkedAt}>{timestamp(checkedAt, lang)}</time></> : t.noCheck}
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
    <footer className="bulletin-footer">
      <div><span className="footer-mark"><Fossil name="beacon" /></span><div><span className="source-label">{t.sourceHeading}</span><a href={SACHET} target="_blank" rel="noreferrer">{t.sourceLink} <Fossil name="external" /></a></div></div>
      <p>{t.prototype}</p>
    </footer>
    </main>
  </div>;
}
