// Supabase access for Family Doctor Alerts.
//
// Two clients:
//   - getSupabase()         — public (anon key) client, safe for browser use.
//   - getSupabaseAdmin()    — service-role client, server-only. Never import
//                             it into a client component.
// Both return null when the environment is not configured, so the site can
// still render (clinic listings fall back to the sample seed data) while
// write features honestly report that they are not connected yet.
// Nothing here creates an account or a project — see README "Supabase setup".

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SAMPLE_CLINICS, type Clinic } from './clinics';

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

let publicClient: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!publicClient) {
    publicClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL as string,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string,
    );
  }
  return publicClient;
}

let adminClient: SupabaseClient | null = null;

/** Server-only. Requires SUPABASE_SERVICE_ROLE_KEY. */
export function getSupabaseAdmin(): SupabaseClient | null {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return null;
  }
  if (!adminClient) {
    adminClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL as string,
      process.env.SUPABASE_SERVICE_ROLE_KEY as string,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );
  }
  return adminClient;
}

/** Row shape of the `clinics` table (see supabase/schema.sql). */
interface ClinicRow {
  id: string;
  name: string;
  area: string;
  address_line: string;
  latitude: number | null;
  longitude: number | null;
  status: Clinic['status'];
  tier: Clinic['tier'];
  languages: string[];
  note: string;
  is_sample: boolean;
}

function rowToClinic(row: ClinicRow): Clinic {
  return {
    id: row.id,
    name: row.name,
    area: row.area,
    addressLine: row.address_line,
    latitude: row.latitude ?? null,
    longitude: row.longitude ?? null,
    status: row.status,
    tier: row.tier,
    languages: row.languages ?? [],
    note: row.note ?? '',
    isSample: row.is_sample,
  };
}

/**
 * Clinic listings. Reads from Supabase when configured; otherwise falls back
 * to the labelled sample seed data so the site still renders in development.
 * Real listings replace the seed rows in the database — never edit the seed
 * array to add a real clinic.
 */
export async function getClinics(): Promise<Clinic[]> {
  const sb = getSupabase();
  if (!sb) return SAMPLE_CLINICS;
  const { data, error } = await sb
    .from('clinics')
    .select('*')
    .eq('is_pending', false)
    .order('name');
  if (error || !data) {
    console.error('[clinics] Supabase read failed, using sample data:', error?.message);
    return SAMPLE_CLINICS;
  }
  if (data.length === 0) return SAMPLE_CLINICS;
  return (data as ClinicRow[]).map(rowToClinic);
}

/** Single clinic by id, with the same fallback behaviour. */
export async function getClinicById(id: string): Promise<Clinic | null> {
  const all = await getClinics();
  return all.find((c) => c.id === id) ?? null;
}
