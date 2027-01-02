import { beforeEach, describe, expect, it, vi } from 'vitest';

const revalidateTagMock = vi.fn();
const requireStaffMock = vi.fn();
const rpcMock = vi.fn();
const maybeSingleMock = vi.fn();
const countSelectMock = vi.fn();

vi.mock('next/cache', () => ({
  revalidateTag: (...args: unknown[]) => revalidateTagMock(...args),
}));

vi.mock('@/server/auth', () => ({
  requireStaff: (...args: unknown[]) => requireStaffMock(...args),
}));

vi.mock('@/server/db', () => ({
  getSupabaseAdmin: () => ({
    rpc: (...args: unknown[]) => rpcMock(...args),
    from: (table: string) => {
      if (table === 'items') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: () => maybeSingleMock(),
              }),
              maybeSingle: () => maybeSingleMock(),
            }),
          }),
        };
      }
      if (table === 'variants') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => countSelectMock(),
            }),
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: () => maybeSingleMock(),
          }),
        }),
      };
    },
  }),
}));

import {
  computeItemVersion,
  deleteCategory,
  deleteVariant,
  saveDishWithConflictCheck,
} from '@/server/staff-menu';
import { softDeleteMenuItem } from '@/server/staff-ops';

describe('staff-menu Part B', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireStaffMock.mockResolvedValue({
      userId: 'user-1',
      cafeId: 'cafe-1',
      role: 'manager',
      cafeSlug: 'kailas',
    });
  });

  it('detects concurrent dish edits via versionHash and throws CONFLICT (409)', async () => {
    const dbRow = {
      category_id: 'cat-1',
      name: 'Masala Chai',
      description: 'Hot tea',
      photo: '',
      is_best: true,
      is_special: false,
      is_veg: true,
      has_jain: null,
      has_egg: false,
      has_nuts: null,
      has_milk: true,
    };
    maybeSingleMock.mockResolvedValue({ data: dbRow });

    await expect(
      saveDishWithConflictCheck('kailas', {
        id: 'item-1',
        expectedVersionHash: 'stale-hash',
        categoryId: 'cat-1',
        name: 'Masala Chai',
        description: 'Updated',
        photo: '',
        isBest: true,
        isSpecial: false,
        isVeg: true,
        hasJain: null,
        hasEgg: false,
        hasNuts: null,
        hasMilk: true,
      })
    ).rejects.toMatchObject({ code: 'CONFLICT', status: 409 });

    expect(rpcMock).not.toHaveBeenCalled();
  });

  it('saves dish with Not known (null) food labels and revalidates menu tag', async () => {
    const dbRow = {
      category_id: 'cat-1',
      name: 'Masala Chai',
      description: 'Hot tea',
      photo: '',
      is_best: true,
      is_special: false,
      is_veg: true,
      has_jain: null,
      has_egg: null,
      has_nuts: null,
      has_milk: null,
    };
    maybeSingleMock.mockResolvedValue({ data: dbRow });
    rpcMock.mockResolvedValue({ data: 'item-1', error: null });

    const id = await saveDishWithConflictCheck('kailas', {
      id: 'item-1',
      expectedVersionHash: computeItemVersion(dbRow),
      categoryId: 'cat-1',
      name: 'Masala Chai',
      description: 'Updated tea',
      photo: '',
      isBest: true,
      isSpecial: false,
      isVeg: true,
      hasJain: null,
      hasEgg: null,
      hasNuts: null,
      hasMilk: null,
    });

    expect(id).toBe('item-1');
    expect(rpcMock).toHaveBeenCalledWith(
      'save_menu_item',
      expect.objectContaining({
        p_has_jain: null,
        p_has_egg: null,
        p_has_nuts: null,
        p_has_milk: null,
      })
    );
    expect(revalidateTagMock).toHaveBeenCalledWith('menu:kailas', 'max');
  });

  it('prevents deleting the last active variant on a dish via atomic RPC', async () => {
    rpcMock.mockResolvedValue({ error: { message: 'NO_VARIANT' } });

    await expect(
      deleteVariant(
        'kailas',
        '11111111-1111-4111-8111-111111111111',
        '22222222-2222-4222-8222-222222222222'
      )
    ).rejects.toMatchObject({ code: 'NO_VARIANT', status: 400 });

    expect(rpcMock).toHaveBeenCalledWith('delete_variant', {
      p_user: 'user-1',
      p_cafe: 'cafe-1',
      p_item: '11111111-1111-4111-8111-111111111111',
      p_variant: '22222222-2222-4222-8222-222222222222',
    });
  });

  it('passes p_expected_updated_at directly to save_menu_item and propagates DB CONFLICT (409)', async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: 'CONFLICT' } });

    await expect(
      saveDishWithConflictCheck('kailas', {
        id: 'item-1',
        expectedUpdatedAt: '2026-12-30T10:00:00.000Z',
        categoryId: 'cat-1',
        name: 'Masala Chai',
        description: 'Updated',
        photo: '',
        isBest: true,
        isSpecial: false,
        isVeg: true,
        hasJain: null,
        hasEgg: false,
        hasNuts: null,
        hasMilk: true,
      })
    ).rejects.toMatchObject({ code: 'CONFLICT', status: 409 });

    expect(maybeSingleMock).not.toHaveBeenCalled();
    expect(rpcMock).toHaveBeenCalledWith(
      'save_menu_item',
      expect.objectContaining({
        p_expected_updated_at: '2026-12-30T10:00:00.000Z',
      })
    );
  });

  it('propagates error when deleting a non-empty category', async () => {
    rpcMock.mockResolvedValue({
      error: { message: 'CATEGORY_NOT_EMPTY' },
    });

    await expect(deleteCategory('kailas', 'cat-1')).rejects.toThrow();
  });

  it('returns restored category and fresh updatedAt when restoring a soft-deleted dish', async () => {
    rpcMock.mockResolvedValue({ data: 'cat-restored', error: null });
    maybeSingleMock.mockResolvedValue({
      data: {
        category_id: 'cat-restored',
        updated_at: '2026-12-31T00:10:00.000Z',
        categories: { id: 'cat-restored', name: 'Snacks', sort: 2 },
      },
      error: null,
    });

    const restored = await softDeleteMenuItem(
      'kailas',
      '11111111-1111-4111-8111-111111111111',
      true
    );

    expect(rpcMock).toHaveBeenCalledWith('restore_menu_item', {
      p_user: 'user-1',
      p_cafe: 'cafe-1',
      p_item: '11111111-1111-4111-8111-111111111111',
    });
    expect(restored).toEqual({
      category: { id: 'cat-restored', name: 'Snacks', sort: 2 },
      updatedAt: '2026-12-31T00:10:00.000Z',
    });
    expect(revalidateTagMock).toHaveBeenCalledWith('menu:kailas', 'max');
  });
});
