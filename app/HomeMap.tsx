import type { CoastalDistrict } from '../lib/coast';
import type { Lang } from './copy';
import styles from './HomeMap.module.css';

export default function HomeMap({ district, lang, warning }: { district: CoastalDistrict; lang: Lang; warning: boolean }) {
  const [latitude, longitude] = district.coordinates;
  const span = district.regionId === 'lakshadweep' ? 5.5
    : district.regionId === 'andaman-and-nicobar-islands' ? 9 : 39;
  const radius = span / 2;

  return (
    <div className={styles.map} lang={lang} aria-hidden="true">
      <svg className={styles.canvas} viewBox={`${longitude - radius} ${-latitude - radius} ${span} ${span}`}>
        <image href="/coastal-map.svg" x="15" y="-58" width="135" height="90" />
      </svg>
      <span className={styles.marker} data-warning={warning}>
        {warning && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M4 5h3v3h3V5h4v3h3V5h3v15h-6v-5h-4v5H4z" />
        </svg>}
      </span>
    </div>
  );
}
