import 'server-only';
import { randomBytes } from 'node:crypto';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { AppError, mapDbError } from '@/lib/errors';
import { requireStaff, type StaffRole } from './auth';
import { getSupabaseAdmin } from './db';
import { getFullEnv } from './env';

export interface TeamMemberRow {
  userId: string;
  name: string;
  role: StaffRole;
  active: boolean;
  createdAt: string;
}

export interface AuditEntryRow {
  id: number;
  action: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export async function getTeamAndAudit(cafeSlug: string): Promise<{
  staff: TeamMemberRow[];
  audit: AuditEntryRow[];
}> {
  const ctx = await requireStaff(cafeSlug, 'owner');
  const admin = getSupabaseAdmin();

  const [{ data: members, error: mErr }, { data: logs, error: lErr }] = await Promise.all([
    admin
      .from('staff')
      .select('user_id, name, role, active, created_at')
      .eq('cafe_id', ctx.cafeId)
      .order('created_at', { ascending: true }),
    admin
      .from('audit_log')
      .select('id, action, details, created_at')
      .eq('cafe_id', ctx.cafeId)
      .order('created_at', { ascending: false })
      .limit(60),
  ]);

  if (mErr || lErr) throw new AppError('UNKNOWN', undefined, 500);

  return {
    staff: (members ?? []).map((m) => ({
      userId: m.user_id,
      name: m.name,
      role: m.role as StaffRole,
      active: m.active,
      createdAt: m.created_at,
    })),
    audit: (logs ?? []).map((a) => ({
      id: a.id,
      action: a.action,
      details: (a.details as Record<string, unknown>) ?? {},
      createdAt: a.created_at,
    })),
  };
}

const inviteSchema = z.object({
  email: z.string().trim().email(),
  name: z.string().trim().min(1).max(60),
  role: z.enum(['kitchen', 'manager', 'owner']),
});

export async function inviteStaffMember(
  cafeSlug: string,
  input: unknown
): Promise<void> {
  const ctx = await requireStaff(cafeSlug, 'owner');
  const parsed = inviteSchema.safeParse(input);
  if (!parsed.success) throw new AppError('BAD_INPUT', undefined, 400);

  const env = getFullEnv();
  const admin = getSupabaseAdmin();
  const { data: invited, error: invErr } =
    await admin.auth.admin.inviteUserByEmail(parsed.data.email, {
      redirectTo: `${env.NEXT_PUBLIC_SITE_URL}/staff/login`,
    });

  if (invErr || !invited.user) {
    throw new AppError('UNKNOWN', 'Invite failed', 500);
  }

  const { error } = await admin.from('staff').upsert(
    {
      user_id: invited.user.id,
      cafe_id: ctx.cafeId,
      name: parsed.data.name,
      role: parsed.data.role,
      active: true,
    },
    { onConflict: 'user_id,cafe_id' }
  );
  if (error) throw mapDbError(error);

  await admin.from('audit_log').insert({
    cafe_id: ctx.cafeId,
    user_id: ctx.userId,
    action: 'staff_invite',
    details: { target_user: invited.user.id, role: parsed.data.role },
  });
}

const updateMemberSchema = z.object({
  targetUserId: z.string().uuid(),
  role: z.enum(['kitchen', 'manager', 'owner']),
  active: z.boolean(),
});

export async function updateStaffMember(
  cafeSlug: string,
  input: unknown
): Promise<void> {
  const ctx = await requireStaff(cafeSlug, 'owner');
  const parsed = updateMemberSchema.safeParse(input);
  if (!parsed.success) throw new AppError('BAD_INPUT', undefined, 400);

  const admin = getSupabaseAdmin();
  const { error } = await admin.rpc('manage_staff_member', {
    p_actor: ctx.userId,
    p_cafe: ctx.cafeId,
    p_target_user: parsed.data.targetUserId,
    p_role: parsed.data.role,
    p_active: parsed.data.active,
  });
  if (error) throw mapDbError(error);
}

export interface CafeSettingsData {
  slug: string;
  name: string;
  tagline: string;
  address: string;
  phone: string;
  instagramUrl: string;
  mapLat: number | null;
  mapLng: number | null;
  specialBannerEnabled: boolean;
  specialBannerText: string;
  opens: string;
  closes: string;
  closedWeekday: number | null;
  tableCount: number;
  takingOrders: boolean;
  deliveryOn: boolean;
  deliveryFeePaise: number;
  minDeliveryPaise: number;
  upiId: string;
  fssai: string;
  tableSecret: string;
}

export async function getCafeSettings(cafeSlug: string): Promise<CafeSettingsData> {
  const ctx = await requireStaff(cafeSlug, 'owner');
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from('cafes')
    .select(
      'slug, name, tagline, address, phone, instagram_url, map_lat, map_lng, special_banner_enabled, special_banner_text, opens, closes, closed_weekday, table_count, taking_orders, delivery_on, delivery_fee, min_delivery, upi_id, fssai, table_secret'
    )
    .eq('id', ctx.cafeId)
    .single();
  if (error || !data) throw new AppError('NOT_FOUND', undefined, 404);

  return {
    slug: data.slug,
    name: data.name,
    tagline: data.tagline ?? '',
    address: data.address ?? '',
    phone: data.phone ?? '',
    instagramUrl: data.instagram_url ?? '',
    mapLat: typeof data.map_lat === 'number' ? data.map_lat : null,
    mapLng: typeof data.map_lng === 'number' ? data.map_lng : null,
    specialBannerEnabled: Boolean(data.special_banner_enabled),
    specialBannerText: data.special_banner_text ?? '',
    opens: data.opens,
    closes: data.closes,
    closedWeekday: data.closed_weekday ?? null,
    tableCount: data.table_count,
    takingOrders: data.taking_orders,
    deliveryOn: data.delivery_on,
    deliveryFeePaise: data.delivery_fee,
    minDeliveryPaise: data.min_delivery,
    upiId: data.upi_id ?? '',
    fssai: data.fssai ?? '',
    tableSecret: data.table_secret,
  };
}

const safeHttpsUrlSchema = z
  .string()
  .trim()
  .max(200)
  .refine((val) => {
    if (!val) return true;
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Must be an https:// URL');

const settingsSchema = z.object({
  tagline: z.string().trim().max(120).optional(),
  address: z.string().trim().max(240).optional(),
  phone: z.string().trim().max(30).optional(),
  instagramUrl: safeHttpsUrlSchema.optional(),
  mapLat: z.number().min(-90).max(90).nullable().optional(),
  mapLng: z.number().min(-180).max(180).nullable().optional(),
  specialBannerEnabled: z.boolean().optional(),
  specialBannerText: z.string().trim().max(140).optional(),
  opens: z.string().regex(/^[0-2][0-9]:[0-5][0-9](:[0-5][0-9])?$/),
  closes: z.string().regex(/^[0-2][0-9]:[0-5][0-9](:[0-5][0-9])?$/),
  closedWeekday: z.number().int().min(0).max(6).nullable(),
  tableCount: z.number().int().min(0).max(200),
  takingOrders: z.boolean(),
  deliveryOn: z.boolean(),
  deliveryFeePaise: z.number().int().min(0).max(100_000),
  minDeliveryPaise: z.number().int().min(0).max(1_000_000),
  upiId: z.string().trim().max(80),
  fssai: z.string().trim().max(30),
});

export async function updateCafeSettings(
  cafeSlug: string,
  input: unknown
): Promise<void> {
  const ctx = await requireStaff(cafeSlug, 'owner');
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) throw new AppError('BAD_INPUT', undefined, 400);

  const d = parsed.data;
  const admin = getSupabaseAdmin();
  const patch: Record<string, unknown> = {
    opens: d.opens,
    closes: d.closes,
    closed_weekday: d.closedWeekday,
    table_count: d.tableCount,
    taking_orders: d.takingOrders,
    delivery_on: d.deliveryOn,
    delivery_fee: d.deliveryFeePaise,
    min_delivery: d.minDeliveryPaise,
    upi_id: d.upiId,
    fssai: d.fssai,
  };
  if (d.tagline !== undefined) patch.tagline = d.tagline;
  if (d.address !== undefined) patch.address = d.address;
  if (d.phone !== undefined) patch.phone = d.phone;
  if (d.instagramUrl !== undefined) patch.instagram_url = d.instagramUrl;
  if (d.mapLat !== undefined) patch.map_lat = d.mapLat;
  if (d.mapLng !== undefined) patch.map_lng = d.mapLng;
  if (d.specialBannerEnabled !== undefined) {
    patch.special_banner_enabled = d.specialBannerEnabled;
  }
  if (d.specialBannerText !== undefined) {
    patch.special_banner_text = d.specialBannerText;
  }

  const { error } = await admin
    .from('cafes')
    .update(patch)
    .eq('id', ctx.cafeId);
  if (error) throw mapDbError(error);

  await admin.from('audit_log').insert({
    cafe_id: ctx.cafeId,
    user_id: ctx.userId,
    action: 'settings_update',
    details: {
      taking_orders: d.takingOrders,
      delivery_on: d.deliveryOn,
      closed_weekday: d.closedWeekday,
      special_banner_enabled: d.specialBannerEnabled,
    },
  });
  revalidateTag(`menu:${cafeSlug}`, 'max');
}

export async function rotateTableSecret(cafeSlug: string): Promise<string> {
  const ctx = await requireStaff(cafeSlug, 'owner');
  const nextSecret = randomBytes(16).toString('hex');
  const admin = getSupabaseAdmin();
  const { error } = await admin
    .from('cafes')
    .update({ table_secret: nextSecret })
    .eq('id', ctx.cafeId);
  if (error) throw mapDbError(error);

  await admin.from('audit_log').insert({
    cafe_id: ctx.cafeId,
    user_id: ctx.userId,
    action: 'table_secret_rotate',
    details: {},
  });
  revalidateTag(`menu:${cafeSlug}`, 'max');
  return nextSecret;
}
