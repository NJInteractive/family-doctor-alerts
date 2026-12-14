// Postal-code area lookup for distance search.
//
// The patient enters a postal code; the browser sends only the first three
// characters (the forward sortation area, e.g. "M8V") here, never the full
// code. The area resolves to a point from a bundled dataset of Canadian FSA
// centroids (src/lib/fsa-centroids.json, derived from GeoNames postal code
// data, CC BY 4.0 — see the privacy page credit). No third-party service is
// called and the postal code never leaves our server.
//
// Why bundled: OpenStreetMap Nominatim does not resolve Canadian FSA codes
// (verified Dec 14, 2026 — empty results), and free geocoder tiers throttle
// shared hosting IPs. The dataset is 41 KB and covers all 1,651 FSAs.
//
// Failure is honest: an unknown area returns 404 and the UI keeps measuring
// from downtown Toronto and says so. Nothing is faked.

import { NextRequest, NextResponse } from 'next/server';
import centroids from '@/lib/fsa-centroids.json';

const FSA_PATTERN = /^[A-Za-z]\d[A-Za-z]$/;
const CENTROIDS = centroids as unknown as Record<string, [number, number]>;

export async function GET(request: NextRequest) {
  const fsa = (request.nextUrl.searchParams.get('fsa') ?? '')
    .trim()
    .toUpperCase();
  if (!FSA_PATTERN.test(fsa)) {
    return NextResponse.json({ error: 'invalid_fsa' }, { status: 400 });
  }
  const point = CENTROIDS[fsa];
  if (!point) {
    return NextResponse.json({ error: 'not_found', fsa }, { status: 404 });
  }
  return NextResponse.json({ fsa, latitude: point[0], longitude: point[1] });
}
