import type { CoastalDistrict } from '../lib/coast';
import type { Lang } from './copy';
import styles from './HomeMap.module.css';

export default function HomeMap({ district, lang }: { district: CoastalDistrict; lang: Lang }) {
  const [latitude, longitude] = district.coordinates;
  const span = district.regionId === 'lakshadweep' ? 5.5
    : district.regionId === 'andaman-and-nicobar-islands' ? 9 : 39;
  const radius = span / 2;

  return (
    <div className={styles.map} lang={lang} aria-hidden="true">
      <svg className={styles.canvas} viewBox={`${longitude - radius} ${-latitude - radius} ${span} ${span}`}>
        <image href="/coastal-map.svg" x="15" y="-58" width="135" height="90" />
      </svg>
      <span className={styles.marker} />
    </div>
  );
}
