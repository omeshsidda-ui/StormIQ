import { useState } from 'react';
import { COASTAL_REGIONS, getCoastalRegion, type CoastalDistrict } from '../lib/coast';
import { copy, type Lang } from './copy';
import './location.css';

export function placeName(place: { name: string; localName: string; languages: readonly string[] }, lang: Lang) {
  return place.languages[0] === lang ? place.localName : place.name;
}

function searchText(value: string) {
  return value.normalize('NFKD').toLowerCase()
    .replace(/(\p{Script=Latin})\p{Mark}+/gu, '$1')
    .replace(/[\p{Punctuation}\p{Symbol}]+/gu, ' ')
    .trim();
}

const searchRegions = COASTAL_REGIONS.map(region => ({
  region,
  districts: region.districts.map(place => ({
    place,
    searchable: searchText([
      place.name, place.localName, ...place.aliases, ...place.searchAliases,
      region.name, region.localName, ...region.aliases,
    ].join(' ')),
  })),
}));

export default function LocationPicker({ district, lang, onSelect }: {
  district: CoastalDistrict;
  lang: Lang;
  onSelect: (district: CoastalDistrict) => void;
}) {
  const t = copy[lang];
  const [query, setQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState('');
  const terms = searchText(query).split(/\s+/u);
  const selectedRegion = getCoastalRegion(district.regionId);
  const results = searchRegions
    .filter(({ region }) => !regionFilter || region.id === regionFilter)
    .map(({ region, districts }) => ({ region, districts: districts.filter(({ searchable }) => terms.every(term => searchable.includes(term))) }))
    .filter(({ districts }) => districts.length > 0);

  return <main className="location-page" aria-labelledby="location-title">
    <div className="location-content">
      <header className="location-page-header">
        <h1 id="location-title" tabIndex={-1}>{t.changeLocation}</h1>
        <p>{t.location} <strong>{placeName(district, lang)}{selectedRegion && ` · ${placeName(selectedRegion, lang)}`}</strong></p>
      </header>
      <div className="district-filters">
        <label>
          <span>{t.searchLocations}</span>
          <span className="district-search">
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="10.8" cy="10.8" r="6.4" /><path d="m15.4 15.4 4.2 4.2" /></svg>
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} autoComplete="off" />
          </span>
        </label>
        <label>
          <span>{t.stateTerritory}</span>
          <select value={regionFilter} onChange={event => setRegionFilter(event.target.value)}>
            <option value="">{t.allRegions}</option>
            {COASTAL_REGIONS.map(region => <option key={region.id} value={region.id}>{placeName(region, lang)}</option>)}
          </select>
        </label>
      </div>
      <p className="district-empty" role="status">{results.length === 0 ? t.noLocations : ''}</p>
      <div className="district-groups">
        {results.map(({ region, districts }) => <section className="district-group" key={region.id} aria-labelledby={`region-${region.id}`}>
          <h2 id={`region-${region.id}`}>{placeName(region, lang)}</h2>
          <ul>
            {districts.map(({ place }) => <li key={place.id}>
              <button type="button" aria-current={district.id === place.id ? 'true' : undefined} onClick={() => onSelect(place)}>
                <span>{placeName(place, lang)}</span>
                {district.id === place.id
                  ? <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4 10-10" /></svg>
                  : <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6" /></svg>}
              </button>
            </li>)}
          </ul>
        </section>)}
      </div>
    </div>
  </main>;
}
