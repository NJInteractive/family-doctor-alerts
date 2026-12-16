'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  allLanguages,
  filterClinics,
  withDistances,
  DEFAULT_SEARCH_POINT,
  type Clinic,
  type GeoPoint,
} from '@/lib/clinics';
import ClinicCard from './ClinicCard';

/**
 * Search + clinic list. The patient enters a postal code; only its first
 * three characters (the forward sortation area) leave the browser, resolved
 * to a point by /api/geocode. Distances are straight-line kilometres from
 * that point, labelled approximate. Until a postal code resolves, distances
 * are measured from downtown Toronto and the result line says so.
 * Accepting-first ordering is applied by filterClinics.
 */
export default function ClinicSearch({ clinics }: { clinics: Clinic[] }) {
  const [postalCode, setPostalCode] = useState('');
  const [nameQuery, setNameQuery] = useState('');
  const [page, setPage] = useState(1);
  const listTopRef = useRef<HTMLDivElement>(null);
  const [language, setLanguage] = useState('any');
  const [maxDistance, setMaxDistance] = useState(50);
  const [statusFilter, setStatusFilter] = useState<'all' | 'accepting' | 'waitlist'>('all');
  const [searchPoint, setSearchPoint] = useState<GeoPoint>(DEFAULT_SEARCH_POINT);
  const [pointLabel, setPointLabel] = useState('downtown Toronto');
  const [geocodeNote, setGeocodeNote] = useState<string | null>(null);

  const languages = useMemo(() => allLanguages(clinics), [clinics]);

  useEffect(() => {
    const fsa = postalCode.replace(/\s/g, '').slice(0, 3).toUpperCase();
    if (!/^[A-Z]\d[A-Z]$/.test(fsa)) {
      setSearchPoint(DEFAULT_SEARCH_POINT);
      setPointLabel('downtown Toronto');
      setGeocodeNote(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/geocode?fsa=${encodeURIComponent(fsa)}`);
        if (cancelled) return;
        if (!res.ok) throw new Error('geocode failed');
        const data = (await res.json()) as {
          latitude: number;
          longitude: number;
        };
        setSearchPoint({
          latitude: data.latitude,
          longitude: data.longitude,
        });
        setPointLabel(fsa);
        setGeocodeNote(null);
      } catch {
        if (cancelled) return;
        setSearchPoint(DEFAULT_SEARCH_POINT);
        setPointLabel('downtown Toronto');
        setGeocodeNote(
          `We could not find the ${fsa} area, so distances are measured from downtown Toronto.`,
        );
      }
    }, 500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [postalCode]);

  const hasSearch =
    nameQuery.trim().length > 0 ||
    /^[A-Z]\d[A-Z]$/.test(postalCode.replace(/\s/g, '').slice(0, 3).toUpperCase());

  const results = useMemo(() => {
    if (!hasSearch) return [];
    const q = nameQuery.trim().toLowerCase();
    const pool = q
      ? clinics.filter((c) => c.name.toLowerCase().includes(q))
      : clinics;
    // A name lookup ignores the distance limit: the patient asked for a
    // specific clinic, so show it wherever it is.
    return filterClinics(withDistances(pool, searchPoint), {
      status: statusFilter,
      maxDistanceKm: q ? 100000 : maxDistance,
      language,
    });
  }, [clinics, searchPoint, statusFilter, maxDistance, language, nameQuery, hasSearch]);

  const PAGE_SIZE = 10;
  const pageCount = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageResults = results.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  useEffect(() => {
    setPage(1);
  }, [statusFilter, maxDistance, language, nameQuery, postalCode]);

  function goToPage(next: number) {
    setPage(next);
    listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <>
      <div className="search-card" role="search">
        <div>
          <label htmlFor="clinic-name">Clinic name (optional)</label>
          <input
            id="clinic-name"
            type="search"
            placeholder="e.g. Lakeshore Family Health"
            value={nameQuery}
            onChange={(e) => setNameQuery(e.target.value)}
            autoComplete="off"
          />
        </div>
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

      {hasSearch ? (
        <p className="result-count">
          {results.length} clinic{results.length === 1 ? '' : 's'} within{' '}
          {maxDistance >= 100000 ? 'any distance' : `${maxDistance} km`} of{' '}
          {pointLabel}. Distances are approximate, straight-line.
        </p>
      ) : (
        <p className="result-count">
          Enter your postal code to see clinics near you, or search by clinic
          name.
        </p>
      )}
      {geocodeNote && <p className="sample-note">{geocodeNote}</p>}

      {clinics.some((c) => c.isSample) && (
        <p className="sample-note">
          Sample clinics for design comparison only, not real listings. Real
          clinic data replaces these rows in the database before launch.
        </p>
      )}

      <div className="clinic-list" ref={listTopRef}>
        {hasSearch && results.length === 0 && (
          <p>
            No clinics match that search yet. Try a wider distance, or sign up
            for an alert below and we&apos;ll email you when a clinic in your
            area starts accepting.
          </p>
        )}
        {pageResults.map((clinic) => (
          <ClinicCard key={clinic.id} clinic={clinic} />
        ))}
      </div>

      {pageCount > 1 && (
        <div
          className="filter-row"
          style={{ justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}
        >
          <button
            type="button"
            className="chip"
            disabled={safePage <= 1}
            onClick={() => goToPage(safePage - 1)}
          >
            Previous
          </button>
          <span className="fine-print">
            Page {safePage} of {pageCount}
          </span>
          <button
            type="button"
            className="chip"
            disabled={safePage >= pageCount}
            onClick={() => goToPage(safePage + 1)}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}
