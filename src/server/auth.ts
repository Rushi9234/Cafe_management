import 'server-only';
import { AppError } from '@/lib/errors';
import { getSupabaseAdmin, getSupabaseServerAuth } from './db';

export type StaffRole = 'kitchen' | 'manager' | 'owner';

const ROLE_RANK: Record<StaffRole, number> = {
  kitchen: 1,
  manager: 2,
  owner: 3,
};

export function hasRequiredRole(actual: StaffRole, minRole: StaffRole): boolean {
  return ROLE_RANK[actual] >= ROLE_RANK[minRole];
}

export interface StaffContext {
  userId: string;
  email: string;
  cafeId: string;
  cafeSlug: string;
  cafeName: string;
  staffName: string;
  role: StaffRole;
}

/**
 * Enforces staff authentication, active membership in the requested cafe,
 * optional owner 2FA (AAL2 when TOTP is enrolled), and minimum role.
 * Staff of another cafe receive NOT_FOUND (never leaking existence).
 */
export async function requireStaff(
  cafeSlug: string,
  minRole: StaffRole
): Promise<StaffContext> {
  const supabaseAuth = await getSupabaseServerAuth();
  const {
    data: { user },
    error: userError,
  } = await supabaseAuth.auth.getUser();

  if (userError || !user) {
    throw new AppError('UNAUTHORIZED', undefined, 401);
  }

  const admin = getSupabaseAdmin();
  const { data: cafe, error: cafeErr } = await admin
    .from('cafes')
    .select('id, slug, name')
    .eq('slug', cafeSlug)
    .maybeSingle();

  if (cafeErr || !cafe) {
    throw new AppError('NOT_FOUND', undefined, 404);
  }

  const { data: staff, error: staffErr } = await admin
    .from('staff')
    .select('name, role, active')
    .eq('user_id', user.id)
    .eq('cafe_id', cafe.id)
    .eq('active', true)
    .maybeSingle();

  if (staffErr || !staff) {
    throw new AppError('NOT_FOUND', undefined, 404);
  }

  const role = staff.role as StaffRole;
  if (!hasRequiredRole(role, minRole)) {
    throw new AppError('NOT_ALLOWED', undefined, 403);
  }

  if (role === 'owner') {
    const { data: aal } =
      await supabaseAuth.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
      throw new AppError('UNAUTHORIZED', 'MFA_REQUIRED', 401);
    }
  }

  return {
    userId: user.id,
    email: user.email ?? '',
    cafeId: cafe.id,
    cafeSlug: cafe.slug,
    cafeName: cafe.name,
    staffName: staff.name,
    role,
  };
}

export async function getStaffCafesForCurrentUser(): Promise<
  Array<{ slug: string; name: string; role: StaffRole }>
> {
  const supabaseAuth = await getSupabaseServerAuth();
  const {
    data: { user },
  } = await supabaseAuth.auth.getUser();
  if (!user) return [];

  const admin = getSupabaseAdmin();
  const { data } = await admin
    .from('staff')
    .select('role, active, cafes(slug, name)')
    .eq('user_id', user.id)
    .eq('active', true);

  if (!data) return [];

  const list: Array<{ slug: string; name: string; role: StaffRole }> = [];
  for (const row of data) {
    const cafe = row.cafes as unknown as { slug: string; name: string } | null;
    if (cafe) {
      list.push({
        slug: cafe.slug,
        name: cafe.name,
        role: row.role as StaffRole,
      });
    }
  }
  return list;
}
