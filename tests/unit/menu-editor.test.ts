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

  it('prevents deleting the last active variant on a dish', async () => {
    maybeSingleMock.mockResolvedValue({ data: { cafe_id: 'cafe-1' } });
    countSelectMock.mockResolvedValue({ count: 1 });

    await expect(
      deleteVariant('kailas', 'item-1', 'var-1')
    ).rejects.toMatchObject({ code: 'NO_VARIANT', status: 400 });
  });

  it('propagates error when deleting a non-empty category', async () => {
    rpcMock.mockResolvedValue({
      error: { message: 'CATEGORY_NOT_EMPTY' },
    });

    await expect(deleteCategory('kailas', 'cat-1')).rejects.toThrow();
  });
});
