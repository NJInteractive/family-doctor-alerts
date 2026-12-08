'use client';

import { useMemo, useState } from 'react';
import { allLanguages, filterClinics, type Clinic } from '@/lib/clinics';
import ClinicCard from './ClinicCard';

/**
 * Search + clinic list (client-side filtering over the listings the server
 * provides). Search by postal code (first 3 characters, the forward sortation
 * area — we never ask for a full address) and by language, plus distance and
 * status filters. Accepting-first ordering is applied by filterClinics.
 *
 * Distance is sample data in the prototype: the seed clinics carry a fixed
 * distance from the default search point. Real distance lookup (geocoding the
 * patient's postal code against clinic addresses) is a launch task — see
 * README "Before launch".
 */
export default function ClinicSearch({ clinics }: { clinics: Clinic[] }) {
  const [postalCode, setPostalCode] = useState('');
  const [language, setLanguage] = useState('any');
  const [maxDistance, setMaxDistance] = useState(25);
  const [statusFilter, setStatusFilter] = useState<'all' | 'accepting' | 'waitlist'>('all');

  const languages = useMemo(() => allLanguages(clinics), [clinics]);

  const results = useMemo(
    () =>
      filterClinics(clinics, {
        status: statusFilter,
        maxDistanceKm: maxDistance,
        language,
      }),
    [clinics, statusFilter, maxDistance, language],
  );

  return (
    <>
      <div className="search-card" role="search">
        <div>
          <label htmlFor="postal-code">Postal code</label>
          <input
            id="postal-code"
            type="text"
            placeholder="e.g. M6J 2X4"
            value={postalCode}
            onChange={(e) => setPostalCode(e.target.value.toUpperCase())}
            maxLength={7}
            autoComplete="postal-code"
          />
        </div>
        <div>
          <label htmlFor="language">Language</label>
          <select
            id="language"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option value="any">Any language</option>
            {languages.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="distance">Distance</label>
          <select
            id="distance"
            value={String(maxDistance)}
            onChange={(e) => setMaxDistance(Number(e.target.value))}
          >
            <option value="5">Within 5 km</option>
            <option value="10">Within 10 km</option>
            <option value="25">Within 25 km</option>
            <option value="50">Within 50 km</option>
            <option value="100000">Any distance</option>
          </select>
        </div>
      </div>

      <div className="filter-row" role="group" aria-label="Filter clinics by status">
        <button
          type="button"
          className="chip"
          aria-pressed={statusFilter === 'all'}
          onClick={() => setStatusFilter('all')}
        >
          All clinics
        </button>
        <button
          type="button"
          className="chip"
          aria-pressed={statusFilter === 'accepting'}
          onClick={() => setStatusFilter('accepting')}
        >
          Accepting
        </button>
        <button
          type="button"
          className="chip"
          aria-pressed={statusFilter === 'waitlist'}
          onClick={() => setStatusFilter('waitlist')}
        >
          Waitlist
        </button>
      </div>

      <p className="result-count">
        {results.length} clinic{results.length === 1 ? '' : 's'} within{' '}
        {maxDistance >= 100000 ? 'any distance' : `${maxDistance} km`}
        {postalCode ? ` of ${postalCode.trim()}` : ''}
      </p>

      <p className="sample-note">
        Sample clinics and distances for design comparison only — not real
        listings. Real clinic data replaces these rows in the database before
        launch.
      </p>

      <div className="clinic-list">
        {results.length === 0 && (
          <p>
            No clinics match that search yet. Try a wider distance, or sign up
            for an alert below and we&apos;ll email you when a clinic in your
            area starts accepting.
          </p>
        )}
        {results.map((clinic) => (
          <ClinicCard key={clinic.id} clinic={clinic} />
        ))}
      </div>
    </>
  );
}
