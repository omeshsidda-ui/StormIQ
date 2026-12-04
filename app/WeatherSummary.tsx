'use client';

import { useEffect, useState } from 'react';
import { OPEN_METEO, weatherCondition, type DistrictWeather } from '../lib/weather';
import { locales, type Lang } from './copy';
import { homeCopy } from './homeCopy';
import styles from './WeatherSummary.module.css';

const REFRESH_INTERVAL = 5 * 60_000;

function readForecast(data: unknown, district: string): DistrictWeather | null {
  if (!data || typeof data !== 'object') return null;
  const forecast = data as Partial<DistrictWeather & { state: string }>;
  if (forecast.state !== 'ok' || forecast.district !== district ||
    !Number.isFinite(forecast.temperature) || !Number.isFinite(forecast.high) ||
    !Number.isFinite(forecast.low) || !Number.isInteger(forecast.code) ||
    typeof forecast.modelTime !== 'string' || !Number.isFinite(Date.parse(forecast.modelTime))) return null;
  return forecast as DistrictWeather;
}

export default function WeatherSummary({ districtId, lang }: { districtId: string; lang: Lang }) {
  const [result, setResult] = useState<{ districtId: string; forecast: DistrictWeather | null }>();
  const t = homeCopy[lang];

  useEffect(() => {
    const controller = new AbortController();

    async function refresh() {
      let forecast = null;
      try {
        const response = await fetch('/api/weather?' + new URLSearchParams({ district: districtId }), {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (response.ok) forecast = readForecast(await response.json(), districtId);
      } catch {
        // The card renders the unavailable state below.
      }
      if (!controller.signal.aborted) setResult({ districtId, forecast });
    }

    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, REFRESH_INTERVAL);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [districtId]);

  const current = result?.districtId === districtId ? result : undefined;
  const forecast = current?.forecast;
  if (!forecast) {
    return <p className={styles.status} role="status">{current ? t.weatherUnavailable : t.weatherLoading}</p>;
  }

  const locale = [locales[lang].locale, 'en-IN'];
  const temperature = new Intl.NumberFormat(locale, {
    style: 'unit', unit: 'celsius', unitDisplay: 'narrow', maximumFractionDigits: 0,
  });
  const displayedTemperature = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const spokenTemperature = new Intl.NumberFormat(locale, {
    style: 'unit', unit: 'celsius', unitDisplay: 'long', maximumFractionDigits: 0,
  });
  const modelTime = new Intl.DateTimeFormat(locale, {
    hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata',
  }).format(new Date(forecast.modelTime));

  return <div className={styles.weather}>
    <div className={styles.temperature}>
      <span aria-hidden="true">{displayedTemperature.format(forecast.temperature)}°</span>
      <span className="sr-only">{spokenTemperature.format(forecast.temperature)}</span>
    </div>
    <p className={styles.condition}>{t.weatherCondition[weatherCondition(forecast.code)]}</p>
    <dl className={styles.range}>
      <div><dt>{t.weatherTodayHigh}</dt><dd>{temperature.format(forecast.high)}</dd></div>
      <div><dt>{t.weatherTodayLow}</dt><dd>{temperature.format(forecast.low)}</dd></div>
    </dl>
    <div className={styles.details}>
      <span>{t.weatherAsOf} <time dateTime={forecast.modelTime}>{modelTime} IST</time></span>
      <span>{t.weatherSource} <a href={OPEN_METEO} target="_blank" rel="noreferrer">Open-Meteo</a></span>
    </div>
  </div>;
}
