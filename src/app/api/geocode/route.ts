// Postal-code geocoding for distance search.
//
// The patient enters a postal code; the browser sends only the first three
// characters (the forward sortation area, e.g. "M6J") here, never the full
// code. We resolve that area to a point via OpenStreetMap Nominatim and the
// browser computes straight-line distances to each clinic from there.
//
// Nominatim's usage policy: identify the app, at most 1 request/second, and
// cache results. The in-memory cache below means each FSA is looked up at
// most once per server instance. If traffic outgrows that, move to a paid
// geocoder or a bundled FSA-centroid dataset (see LAUNCH_CHECKLIST).
//
// Failure is honest: an unknown area returns 404 and the UI keeps measuring
// from downtown Toronto and says so. Nothing is faked.

import { NextRequest, NextResponse } from 'next/server';

const FSA_PATTERN = /^[A-Za-z]\d[A-Za-z]$/;

interface GeoResult {
  latitude: number;
  longitude: number;
}

const cache = new Map<string, GeoResult | null>();

export async function GET(request: NextRequest) {
  const fsa = (request.nextUrl.searchParams.get('fsa') ?? '')
    .trim()
    .toUpperCase();
  if (!FSA_PATTERN.test(fsa)) {
    return NextResponse.json({ error: 'invalid_fsa' }, { status: 400 });
  }

  if (cache.has(fsa)) {
    const hit = cache.get(fsa);
    if (!hit) {
      return NextResponse.json({ error: 'not_found', fsa }, { status: 404 });
    }
    return NextResponse.json({ fsa, ...hit });
  }

  try {
    const url =
      'https://nominatim.openstreetmap.org/search' +
      `?postalcode=${encodeURIComponent(fsa)}&countrycodes=ca&format=jsonv2&limit=1`;
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'FamilyDoctorAlerts/1.0 (https://familydoctoralerts.ca)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      console.error('[geocode] Nominatim HTTP', res.status, 'for', fsa);
      return NextResponse.json({ error: 'lookup_failed', fsa }, { status: 502 });
    }
    const data = (await res.json()) as Array<{ lat: string; lon: string }>;
    if (!Array.isArray(data) || data.length === 0) {
      cache.set(fsa, null);
      return NextResponse.json({ error: 'not_found', fsa }, { status: 404 });
    }
    const result: GeoResult = {
      latitude: Number(data[0].lat),
      longitude: Number(data[0].lon),
    };
    if (!Number.isFinite(result.latitude) || !Number.isFinite(result.longitude)) {
      return NextResponse.json({ error: 'lookup_failed', fsa }, { status: 502 });
    }
    cache.set(fsa, result);
    return NextResponse.json({ fsa, ...result });
  } catch (err) {
    console.error('[geocode] lookup failed for', fsa, err);
    return NextResponse.json({ error: 'lookup_failed', fsa }, { status: 502 });
  }
}
