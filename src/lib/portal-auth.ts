// Server-side clinic-portal authentication, shared by the portal API routes.
//
// The caller sends their Supabase Auth access token as
// `Authorization: Bearer <token>`. We verify the token and that the user is
// linked to the clinic in `clinic_admins`. RLS is not the access check here;
// this is. Returns either the verified user id or an error code the route
// turns into a response.

import type { SupabaseClient } from '@supabase/supabase-js';

export type PortalAuthResult =
  | { ok: true; userId: string }
  | { ok: false; error: 'unauthorized' | 'forbidden'; status: 401 | 403 };

export async function verifyClinicAdmin(
  admin: SupabaseClient,
  req: Request,
  clinicId: string,
): Promise<PortalAuthResult> {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return { ok: false, error: 'unauthorized', status: 401 };

  const { data: userData, error: userError } = await admin.auth.getUser(token);
  if (userError || !userData.user) {
    console.error('[portal] getUser failed:', userError?.message ?? 'no user returned');
    return { ok: false, error: 'unauthorized', status: 401 };
  }

  const { data: link, error: linkError } = await admin
    .from('clinic_admins')
    .select('clinic_id')
    .eq('user_id', userData.user.id)
    .eq('clinic_id', clinicId)
    .maybeSingle();
  if (linkError || !link) {
    console.error('[portal] link check failed:', linkError?.message ?? 'no link row');
    return { ok: false, error: 'forbidden', status: 403 };
  }

  return { ok: true, userId: userData.user.id };
}
