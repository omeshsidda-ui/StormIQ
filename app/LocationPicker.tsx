import { useEffect, useRef, useState } from 'react';
import { COASTAL_REGIONS, type CoastalDistrict } from '../lib/coast';
import { copy, type Lang } from './copy';

export function placeName(place: { name: string; localName: string; languages: readonly string[] }, lang: Lang) {
  return place.languages[0] === lang ? place.localName : place.name;
}

function searchText(value: string) {
  return value.normalize('NFKD').toLowerCase()
    .replace(/(\p{Script=Latin})\p{Mark}+/gu, '$1')
    .replace(/[\p{Punctuation}\p{Symbol}]+/gu, ' ')
    .trim();
}

export default function LocationPicker({ district, lang, onSelect, initiallyOpen = false, onDismiss }: {
  initiallyOpen?: boolean;
  onDismiss?: () => void;
  district: CoastalDistrict;
  lang: Lang;
  onSelect: (district: CoastalDistrict) => void;
}) {
  const t = copy[lang];
  const dialog = useRef<HTMLDialogElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(initiallyOpen);
  useEffect(() => {
    if (initiallyOpen) {
      dialog.current?.showModal();
      searchInput.current?.focus();
    }
  }, [initiallyOpen]);
  const [query, setQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState('');
  const terms = searchText(query).split(/\s+/u);
  const results = open ? COASTAL_REGIONS.filter(region => !regionFilter || region.id === regionFilter)
    .map(region => ({
      region,
      districts: region.districts.filter(place => {
        const searchable = searchText([
          place.name, place.localName, ...place.aliases, ...place.searchAliases, region.name, region.localName, ...region.aliases,
        ].join(' '));
        return terms.every(term => searchable.includes(term));
      }),
    })).filter(group => group.districts.length) : [];

  function openPicker() {
    setQuery('');
    setRegionFilter('');
    setOpen(true);
    dialog.current?.showModal();
    searchInput.current?.focus();
  }

  return <>
    {!initiallyOpen && <button className="location-trigger" type="button" aria-haspopup="dialog" onClick={openPicker}>
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2.3" />
      </svg>
      {t.changeLocation}
    </button>}
    <dialog ref={dialog} className="location-dialog" aria-labelledby="location-title" onClose={() => { setOpen(false); onDismiss?.(); }}>
      <div className="location-dialog-header">
        <h2 id="location-title">{t.changeLocation}</h2>
        <button className="close-picker" type="button" aria-label={t.close} onClick={() => dialog.current?.close()}>
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button>
      </div>
      <div className="location-filters">
        <label><span>{t.searchLocations}</span><input ref={searchInput} type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <label><span>{t.stateTerritory}</span><select value={regionFilter} onChange={event => setRegionFilter(event.target.value)}>
          <option value="">{t.allRegions}</option>
          {COASTAL_REGIONS.map(region => <option key={region.id} value={region.id}>{placeName(region, lang)}</option>)}
        </select></label>
      </div>
      {open && <div className="location-results" key={`${regionFilter}:${query}`}>
        {results.map(({ region, districts }) => <section key={region.id} aria-labelledby={`region-${region.id}`}>
          <h3 id={`region-${region.id}`}>{placeName(region, lang)}</h3>
          <ul>
            {districts.map(place => <li key={place.id}>
              <button type="button" aria-current={district.id === place.id ? 'true' : undefined} onClick={() => {
                onSelect(place);
                dialog.current?.close();
              }}>
                <span>{placeName(place, lang)}</span>
                {district.id === place.id && <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4 10-10" /></svg>}
              </button>
            </li>)}
          </ul>
        </section>)}
      </div>}
      <p className="location-no-results" role="status" hidden={!open || results.length > 0}>{open && !results.length ? t.noLocations : ''}</p>
    </dialog>
  </>;
}
