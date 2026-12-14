// Clinic data model + seed data for Family Doctor Alerts.
//
// The 8 clinics below are the SAMPLE clinics from the approved Jane-style
// prototype (family-doctor-alerts-jane-style-prototype). They are NOT real
// listings. Everywhere they are shown the UI labels them as sample data.
// Real clinics are added via the Supabase `clinics` table (see
// supabase/seed.sql and README "Adding the first real clinics").
//
// Status model (patient-facing) — status ONLY, never a numeric spots count:
//   accepting — clinic is accepting new patients
//   waitlist  — waitlist open (the clinic reviews requests)
//   paused    — intake paused
//   unknown   — listing not claimed / status not confirmed (free, unverified)
// The clinic-decides model: the clinic reviews every request against its own
// scope and capacity and invites, waitlists, or declines. Nothing here
// promises a seat, and no count of "spots" is shown anywhere.

export type ClinicStatus = 'accepting' | 'waitlist' | 'paused' | 'unknown';
export type ClinicTier = 'verified' | 'free';

export interface Clinic {
  id: string;
  name: string;
  area: string; // neighbourhood / city
  addressLine: string; // street-level hint, e.g. "Lakeshore Blvd W"
  latitude: number | null; // clinic location; null until geocoded
  longitude: number | null;
  status: ClinicStatus;
  tier: ClinicTier;
  languages: string[];
  note: string;
  isSample: boolean;
}

/** A clinic with its distance from the patient's search point computed.
 *  distanceKm is null when the clinic has no coordinates yet. */
export interface ClinicWithDistance extends Clinic {
  distanceKm: number | null;
}

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

/** Distances are measured from here until the patient enters a postal code.
 *  Union Station, downtown Toronto. The UI labels it as downtown Toronto so
 *  the number is never presented as distance from the patient. */
export const DEFAULT_SEARCH_POINT: GeoPoint = {
  latitude: 43.6453,
  longitude: -79.3806,
};

/** Straight-line distance in kilometres. Labelled approximate in the UI;
 *  road distance will differ. */
export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLng = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function withDistances(
  clinics: Clinic[],
  point: GeoPoint,
): ClinicWithDistance[] {
  return clinics.map((clinic) => ({
    ...clinic,
    distanceKm:
      clinic.latitude !== null && clinic.longitude !== null
        ? haversineKm(point, {
            latitude: clinic.latitude,
            longitude: clinic.longitude,
          })
        : null,
  }));
}

/** Badge text shown on a clinic card. Never claims "accepting" unless the
 *  clinic's status is accepting. */
export function badgeText(clinic: Clinic): string {
  if (clinic.tier !== 'verified') return 'Unverified listing';
  switch (clinic.status) {
    case 'accepting':
      return 'Verified Accepting Clinic';
    case 'waitlist':
      return 'Verified · Waitlist';
    case 'paused':
      return 'Verified · Paused';
    default:
      return 'Verified';
  }
}

/** Patient-facing status line for a clinic card. */
export function statusLabel(clinic: Clinic): string {
  switch (clinic.status) {
    case 'accepting':
      return 'Accepting new patients';
    case 'waitlist':
      return 'Waitlist open';
    case 'paused':
      return 'Intake paused';
    default:
      return 'Status not confirmed';
  }
}

/** Accepting first, then waitlist, then unconfirmed, then paused; distance
 *  breaks ties inside each group. Matches the prototype's ordering. */
const STATUS_ORDER: Record<ClinicStatus, number> = {
  accepting: 0,
  waitlist: 1,
  unknown: 2,
  paused: 3,
};

export function sortClinics(clinics: ClinicWithDistance[]): ClinicWithDistance[] {
  return [...clinics].sort(
    (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
      (a.distanceKm ?? Number.POSITIVE_INFINITY) -
        (b.distanceKm ?? Number.POSITIVE_INFINITY) ||
      a.name.localeCompare(b.name),
  );
}

export function filterClinics(
  clinics: ClinicWithDistance[],
  opts: { status?: 'all' | 'accepting' | 'waitlist'; maxDistanceKm?: number; language?: string },
): ClinicWithDistance[] {
  let out = clinics;
  if (opts.status && opts.status !== 'all') {
    out = out.filter((c) => c.status === opts.status);
  }
  const maxDistanceKm = opts.maxDistanceKm;
  if (maxDistanceKm !== undefined && maxDistanceKm < 100000) {
    // A clinic with no coordinates cannot honestly be called "within X km",
    // so it only appears under "Any distance". Real listings must carry
    // coordinates before launch (see LAUNCH_CHECKLIST).
    out = out.filter(
      (c) => c.distanceKm !== null && c.distanceKm <= maxDistanceKm,
    );
  }
  const language = opts.language;
  if (language && language !== 'any') {
    out = out.filter((c) => c.languages.includes(language));
  }
  return sortClinics(out);
}

export function allLanguages(clinics: Clinic[]): string[] {
  const set = new Set<string>();
  clinics.forEach((c) => c.languages.forEach((l) => set.add(l)));
  return [...set].sort();
}

/** The 8 sample clinics from the approved prototype. Sample only. */
export const SAMPLE_CLINICS: Clinic[] = [
  {
    id: 'sample-lakeshore',
    name: 'Lakeshore Family Health',
    area: 'Etobicoke',
    addressLine: 'Lakeshore Blvd W',
    latitude: 43.598,
    longitude: -79.555,
    status: 'accepting',
    tier: 'verified',
    languages: ['English', 'Hindi', 'Punjabi'],
    note: 'Accepting families and individuals. Same-week meet-and-greets.',
    isSample: true,
  },
  {
    id: 'sample-queen-west',
    name: 'Queen West Medical',
    area: 'Toronto',
    addressLine: 'Queen St W',
    latitude: 43.647,
    longitude: -79.405,
    status: 'accepting',
    tier: 'verified',
    languages: ['English', 'Portuguese', 'Spanish'],
    note: 'Downtown clinic with evening hours twice a week.',
    isSample: true,
  },
  {
    id: 'sample-liberty-village',
    name: 'Liberty Village Health',
    area: 'Toronto',
    addressLine: 'Liberty Village',
    latitude: 43.637,
    longitude: -79.423,
    status: 'paused',
    tier: 'verified',
    languages: ['English', 'French'],
    note: 'Intake paused while two new physicians settle in. Alerts stay on.',
    isSample: true,
  },
  {
    id: 'sample-north-york',
    name: 'North York Family Practice',
    area: 'North York',
    addressLine: 'Yonge & Sheppard',
    latitude: 43.761,
    longitude: -79.411,
    status: 'accepting',
    tier: 'verified',
    languages: ['English', 'Mandarin'],
    note: 'Accepting new patients, with Mandarin-speaking staff on site.',
    isSample: true,
  },
  {
    id: 'sample-danforth',
    name: 'Danforth Village Clinic',
    area: 'East York',
    addressLine: 'Danforth Ave',
    latitude: 43.685,
    longitude: -79.337,
    status: 'waitlist',
    tier: 'verified',
    languages: ['English', 'Greek'],
    note: 'Waitlist open, average wait about 4–6 weeks.',
    isSample: true,
  },
  {
    id: 'sample-mississauga',
    name: 'Mississauga Central Family Doctors',
    area: 'Mississauga',
    addressLine: 'Hurontario St',
    latitude: 43.593,
    longitude: -79.644,
    status: 'unknown',
    tier: 'free',
    languages: ['English', 'Urdu', 'Arabic'],
    note: 'Listing not yet claimed by the clinic, status not confirmed.',
    isSample: true,
  },
  {
    id: 'sample-scarborough',
    name: 'Scarborough Family Care',
    area: 'Scarborough',
    addressLine: 'Kennedy Rd',
    latitude: 43.773,
    longitude: -79.262,
    status: 'waitlist',
    tier: 'verified',
    languages: ['English', 'Tamil', 'Urdu'],
    note: 'Waitlist open for families in Scarborough and East York.',
    isSample: true,
  },
  {
    id: 'sample-brampton',
    name: 'Brampton Family Health Team',
    area: 'Brampton',
    addressLine: 'Queen St E',
    latitude: 43.686,
    longitude: -79.76,
    status: 'accepting',
    tier: 'verified',
    languages: ['English', 'Punjabi', 'Hindi'],
    note: 'Team-based practice with nurse practitioners and dietitian on site.',
    isSample: true,
  },
];
