'use server';

import { AppError } from '@/lib/errors';
import { uploadDishPhoto } from '@/server/photos';
import {
  handOverOrder,
  markOrderPaid,
  moveKitchenOrder,
  saveMenuItem,
  setVariantPrice,
  softDeleteMenuItem,
  toggleItemSoldOut,
  updateBookingStatus,
} from '@/server/staff-ops';

type ActionResult<T = unknown> =
  | {
      ok: true;
      data?: T;
      updatedAt?: string;
      restored?: import('@/server/staff-ops').RestoredDishInfo;
    }
  | { ok: false; code: string; detail?: string };

function fail(err: unknown): ActionResult<never> {
  if (err instanceof AppError) {
    return { ok: false, code: err.code, detail: err.detail };
  }
  return { ok: false, code: 'UNKNOWN' };
}

export async function moveOrderAction(
  cafeSlug: string,
  payload: unknown
): Promise<ActionResult<string>> {
  try {
    const status = await moveKitchenOrder(cafeSlug, payload);
    return { ok: true, data: status };
  } catch (err) {
    return fail(err);
  }
}

export async function handOverOrderAction(
  cafeSlug: string,
  payload: unknown
): Promise<ActionResult<string>> {
  try {
    const status = await handOverOrder(cafeSlug, payload);
    return { ok: true, data: status };
  } catch (err) {
    return fail(err);
  }
}

export async function toggleSoldOutAction(
  cafeSlug: string,
  itemId: string,
  soldOut: boolean
): Promise<ActionResult> {
  try {
    await toggleItemSoldOut(cafeSlug, itemId, soldOut);
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function markPaidAction(
  cafeSlug: string,
  orderId: string
): Promise<ActionResult<string>> {
  try {
    const paidAt = await markOrderPaid(cafeSlug, orderId);
    return { ok: true, data: paidAt };
  } catch (err) {
    return fail(err);
  }
}

export async function setPriceAction(
  cafeSlug: string,
  variantId: string,
  pricePaise: number
): Promise<ActionResult> {
  try {
    await setVariantPrice(cafeSlug, variantId, pricePaise);
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function saveMenuItemAction(
  cafeSlug: string,
  payload: unknown
): Promise<ActionResult<string>> {
  try {
    const id = await saveMenuItem(cafeSlug, payload);
    return { ok: true, data: id };
  } catch (err) {
    return fail(err);
  }
}

export async function softDeleteMenuItemAction(
  cafeSlug: string,
  itemId: string,
  restore = false
): Promise<ActionResult> {
  try {
    const restored = await softDeleteMenuItem(cafeSlug, itemId, restore);
    return restored ? { ok: true, restored } : { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function uploadPhotoAction(
  cafeSlug: string,
  formData: FormData
): Promise<ActionResult<string>> {
  try {
    const file = formData.get('photo');
    if (!(file instanceof File)) {
      return { ok: false, code: 'BAD_INPUT' };
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const url = await uploadDishPhoto(cafeSlug, buffer);
    return { ok: true, data: url };
  } catch (err) {
    return fail(err);
  }
}

export async function setBookingStatusAction(
  cafeSlug: string,
  bookingId: string,
  status: 'confirmed' | 'declined'
): Promise<ActionResult<string>> {
  try {
    const next = await updateBookingStatus(cafeSlug, bookingId, status);
    return { ok: true, data: next };
  } catch (err) {
    return fail(err);
  }
}

export async function inviteStaffAction(
  cafeSlug: string,
  payload: unknown
): Promise<ActionResult> {
  try {
    const { inviteStaffMember } = await import('@/server/owner');
    await inviteStaffMember(cafeSlug, payload);
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function updateStaffMemberAction(
  cafeSlug: string,
  payload: unknown
): Promise<ActionResult> {
  try {
    const { updateStaffMember } = await import('@/server/owner');
    await updateStaffMember(cafeSlug, payload);
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function updateCafeSettingsAction(
  cafeSlug: string,
  payload: unknown
): Promise<ActionResult> {
  try {
    const { updateCafeSettings } = await import('@/server/owner');
    await updateCafeSettings(cafeSlug, payload);
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function rotateTableSecretAction(
  cafeSlug: string
): Promise<ActionResult<string>> {
  try {
    const { rotateTableSecret } = await import('@/server/owner');
    const next = await rotateTableSecret(cafeSlug);
    return { ok: true, data: next };
  } catch (err) {
    return fail(err);
  }
}

export async function askAssistantAction(
  cafeSlug: string,
  question: string,
  lang: 'en' | 'hi' | 'mr'
): Promise<ActionResult<import('@/server/assistant').AssistantAnswer>> {
  try {
    const { askOwnerAssistant } = await import('@/server/assistant');
    const ans = await askOwnerAssistant(cafeSlug, question, lang);
    return { ok: true, data: ans };
  } catch (err) {
    return fail(err);
  }
}

export async function saveDishAction(
  cafeSlug: string,
  payload: Parameters<
    typeof import('@/server/staff-menu').saveDishWithConflictCheck
  >[1]
): Promise<ActionResult<string>> {
  try {
    const { getItemUpdatedAt, saveDishWithConflictCheck } = await import(
      '@/server/staff-menu'
    );
    const id = await saveDishWithConflictCheck(cafeSlug, payload);
    const updatedAt = await getItemUpdatedAt(cafeSlug, id);
    return { ok: true, data: id, updatedAt };
  } catch (err) {
    return fail(err);
  }
}

export async function saveCategoryAction(
  cafeSlug: string,
  payload: { id?: string; name: string; sort?: number }
): Promise<ActionResult<string>> {
  try {
    const { saveCategory } = await import('@/server/staff-menu');
    const id = await saveCategory(cafeSlug, payload);
    return { ok: true, data: id };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteCategoryAction(
  cafeSlug: string,
  categoryId: string
): Promise<ActionResult> {
  try {
    const { deleteCategory } = await import('@/server/staff-menu');
    await deleteCategory(cafeSlug, categoryId);
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function saveVariantAction(
  cafeSlug: string,
  payload: {
    id?: string;
    itemId: string;
    name: string;
    pricePaise: number;
    sort?: number;
  }
): Promise<ActionResult<string>> {
  try {
    const { saveVariant } = await import('@/server/staff-menu');
    const id = await saveVariant(cafeSlug, payload);
    return { ok: true, data: id };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteVariantAction(
  cafeSlug: string,
  itemId: string,
  variantId: string
): Promise<ActionResult> {
  try {
    const { deleteVariant } = await import('@/server/staff-menu');
    await deleteVariant(cafeSlug, itemId, variantId);
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function saveAddonAction(
  cafeSlug: string,
  payload: {
    id?: string;
    itemId: string;
    name: string;
    pricePaise: number;
    sort?: number;
  }
): Promise<ActionResult<string>> {
  try {
    const { saveAddon } = await import('@/server/staff-menu');
    const id = await saveAddon(cafeSlug, payload);
    return { ok: true, data: id };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteAddonAction(
  cafeSlug: string,
  itemId: string,
  addonId: string
): Promise<ActionResult> {
  try {
    const { deleteAddon } = await import('@/server/staff-menu');
    await deleteAddon(cafeSlug, itemId, addonId);
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}



