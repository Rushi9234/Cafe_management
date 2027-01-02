'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  deleteAddonAction,
  deleteCategoryAction,
  deleteVariantAction,
  saveAddonAction,
  saveCategoryAction,
  saveDishAction,
  saveVariantAction,
  softDeleteMenuItemAction,
  toggleSoldOutAction,
  uploadPhotoAction,
} from '@/app/staff/[cafe]/actions';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Toast } from '@/components/ui/Toast';
import type { Lang } from '@/lib/i18n';
import { shrinkImageInBrowser } from '@/lib/image-resize';
import { formatPaise, rupeesToPaise } from '@/lib/money';
import type {
  StaffMenuCategory,
  StaffMenuItem,
} from '@/server/staff-menu';

type TriBool = boolean | null;

export interface MenuEditorAdapter {
  saveDish: (
    cafeSlug: string,
    payload: Parameters<typeof saveDishAction>[1]
  ) => Promise<{ ok: boolean; data?: string; code?: string; updatedAt?: string }>;
  softDeleteDish: (
    cafeSlug: string,
    itemId: string,
    restore?: boolean
  ) => Promise<{
    ok: boolean;
    code?: string;
    restored?: {
      category: { id: string; name: string; sort: number };
      updatedAt: string;
    };
  }>;
  toggleSoldOut: (
    cafeSlug: string,
    itemId: string,
    soldOut: boolean
  ) => Promise<{ ok: boolean; code?: string }>;
  saveCategory: (
    cafeSlug: string,
    payload: { id?: string; name: string; sort?: number }
  ) => Promise<{ ok: boolean; data?: string; code?: string }>;
  deleteCategory: (
    cafeSlug: string,
    categoryId: string
  ) => Promise<{ ok: boolean; code?: string }>;
  saveVariant: (
    cafeSlug: string,
    payload: {
      id?: string;
      itemId: string;
      name: string;
      pricePaise: number;
      sort?: number;
    }
  ) => Promise<{ ok: boolean; data?: string; code?: string }>;
  deleteVariant: (
    cafeSlug: string,
    itemId: string,
    variantId: string
  ) => Promise<{ ok: boolean; code?: string }>;
  saveAddon: (
    cafeSlug: string,
    payload: {
      id?: string;
      itemId: string;
      name: string;
      pricePaise: number;
      sort?: number;
    }
  ) => Promise<{ ok: boolean; data?: string; code?: string }>;
  deleteAddon: (
    cafeSlug: string,
    itemId: string,
    addonId: string
  ) => Promise<{ ok: boolean; code?: string }>;
  uploadPhoto: (
    cafeSlug: string,
    file: File
  ) => Promise<{ ok: boolean; data?: string; code?: string }>;
}

const defaultAdapter: MenuEditorAdapter = {
  saveDish: saveDishAction,
  softDeleteDish: softDeleteMenuItemAction,
  toggleSoldOut: toggleSoldOutAction,
  saveCategory: saveCategoryAction,
  deleteCategory: deleteCategoryAction,
  saveVariant: saveVariantAction,
  deleteVariant: deleteVariantAction,
  saveAddon: saveAddonAction,
  deleteAddon: deleteAddonAction,
  uploadPhoto: async (cafeSlug, file) => {
    const shrunk = await shrinkImageInBrowser(file, 1600, 2 * 1024 * 1024);
    const fd = new FormData();
    fd.append('photo', shrunk);
    return uploadPhotoAction(cafeSlug, fd);
  },
};

export interface MenuEditorProps {
  cafeSlug: string;
  lang: Lang;
  categories: StaffMenuCategory[];
  initialItems: StaffMenuItem[];
  labels: Record<string, string>;
  previewHref?: string;
  adapter?: MenuEditorAdapter;
}

export function MenuEditor({
  cafeSlug,
  lang,
  categories: initialCategories,
  initialItems,
  labels,
  previewHref,
  adapter = defaultAdapter,
}: MenuEditorProps) {
  const [categories, setCategories] = useState<StaffMenuCategory[]>(
    initialCategories
  );
  const [items, setItems] = useState<StaffMenuItem[]>(initialItems);
  const [toast, setToast] = useState<string | null>(null);
  const [undoDeleteId, setUndoDeleteId] = useState<string | null>(null);
  const [conflictAlert, setConflictAlert] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [filterCatId, setFilterCatId] = useState<string>('all');
  const [showCategories, setShowCategories] = useState(false);
  const [showDeleted, setShowDeleted] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  // Add item state
  const [newName, setNewName] = useState('');
  const [newPriceRupees, setNewPriceRupees] = useState('');
  const [newCatId, setNewCatId] = useState(initialCategories[0]?.id ?? '');
  const [newDesc, setNewDesc] = useState('');
  const [newPhoto, setNewPhoto] = useState('');
  const [newBest, setNewBest] = useState(false);
  const [newSpecial, setNewSpecial] = useState(false);
  const [newVeg, setNewVeg] = useState<TriBool>(true);
  const [newJain, setNewJain] = useState<TriBool>(null);
  const [newEgg, setNewEgg] = useState<TriBool>(null);
  const [newNuts, setNewNuts] = useState<TriBool>(null);
  const [newMilk, setNewMilk] = useState<TriBool>(null);
  const [uploading, setUploading] = useState(false);

  // Edit dish state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const activeItems = useMemo(
    () =>
      items.filter((i) => {
        if (i.deletedAt) return false;
        if (filterCatId !== 'all' && i.categoryId !== filterCatId) return false;
        if (
          search.trim() &&
          !i.name.toLowerCase().includes(search.trim().toLowerCase())
        ) {
          return false;
        }
        return true;
      }),
    [items, filterCatId, search]
  );

  const deletedItems = useMemo(
    () => items.filter((i) => Boolean(i.deletedAt)),
    [items]
  );

  const handleNewPhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const res = await adapter.uploadPhoto(cafeSlug, file);
      if (res.ok && res.data) {
        setNewPhoto(res.data);
        setToast(labels.Saved);
      } else {
        setToast(labels['Try again']);
      }
    } catch {
      setToast(labels['Try again']);
    } finally {
      setUploading(false);
    }
  };

  const handleAddItem = async () => {
    const rupees = Number(newPriceRupees);
    if (!newName.trim() || !Number.isFinite(rupees) || rupees < 1 || !newCatId) {
      setToast(labels['Enter a name and a price.']);
      return;
    }
    const pricePaise = rupeesToPaise(rupees);
    const res = await adapter.saveDish(cafeSlug, {
      categoryId: newCatId,
      name: newName.trim(),
      description: newDesc.trim(),
      photo: newPhoto,
      isBest: newBest,
      isSpecial: newSpecial,
      isVeg: newVeg,
      hasJain: newJain,
      hasEgg: newEgg,
      hasNuts: newNuts,
      hasMilk: newMilk,
      variantName: 'Regular',
      pricePaise,
    });
    if (res.ok && res.data) {
      const catName =
        categories.find((c) => c.id === newCatId)?.name ?? '';
      const created: StaffMenuItem = {
        id: res.data,
        categoryId: newCatId,
        categoryName: catName,
        name: newName.trim(),
        description: newDesc.trim(),
        photo: newPhoto,
        isBest: newBest,
        isSpecial: newSpecial,
        soldOut: false,
        deletedAt: null,
        sort: items.length,
        isVeg: newVeg,
        hasJain: newJain,
        hasEgg: newEgg,
        hasNuts: newNuts,
        hasMilk: newMilk,
        updatedAt: res.updatedAt,
        versionHash: `${newCatId}|${newName.trim()}|${newDesc.trim()}|${newPhoto}|${newBest}|${newSpecial}|${newVeg}|${newJain}|${newEgg}|${newNuts}|${newMilk}`,
        variants: [
          {
            id: `${res.data}-v1`,
            name: 'Regular',
            pricePaise,
            sort: 0,
            active: true,
          },
        ],
        addons: [],
      };
      setItems((prev) => [created, ...prev]);
      setToast(labels.Saved);
      setNewName('');
      setNewPriceRupees('');
      setNewDesc('');
      setNewPhoto('');
      setNewBest(false);
      setNewSpecial(false);
    } else {
      setToast(labels['Try again']);
    }
  };

  const handleToggleSoldOut = async (item: StaffMenuItem) => {
    const next = !item.soldOut;
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, soldOut: next } : i))
    );
    const res = await adapter.toggleSoldOut(cafeSlug, item.id, next);
    if (!res.ok) {
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, soldOut: !next } : i))
      );
      setToast(labels['Try again']);
    } else {
      setToast(labels.Saved);
    }
  };

  const handleDelete = async (item: StaffMenuItem) => {
    setConfirmDeleteId(null);
    const res = await adapter.softDeleteDish(cafeSlug, item.id, false);
    if (res.ok) {
      setItems((prev) =>
        prev.map((i) =>
          i.id === item.id ? { ...i, deletedAt: new Date().toISOString() } : i
        )
      );
      setUndoDeleteId(item.id);
      setToast(labels['Item deleted']);
    } else {
      setToast(labels['Try again']);
    }
  };

  const handleRestore = async (itemId: string) => {
    const res = await adapter.softDeleteDish(cafeSlug, itemId, true);
    if (res.ok) {
      const restored = res.restored;
      if (restored?.category.id) {
        setCategories((prev) => {
          if (prev.some((c) => c.id === restored.category.id)) return prev;
          return [...prev, restored.category].sort((a, b) => a.sort - b.sort);
        });
      }
      setItems((prev) =>
        prev.map((i) => {
          if (i.id !== itemId) return i;
          const nextCatId = restored?.category.id ?? i.categoryId;
          const nextCatName =
            restored?.category.name ||
            categories.find((c) => c.id === nextCatId)?.name ||
            i.categoryName;
          return {
            ...i,
            deletedAt: null,
            categoryId: nextCatId,
            categoryName: nextCatName,
            updatedAt: restored?.updatedAt ?? i.updatedAt,
            versionHash: `${nextCatId}|${i.name}|${i.description}|${i.photo}|${i.isBest}|${i.isSpecial}|${i.isVeg}|${i.hasJain}|${i.hasEgg}|${i.hasNuts}|${i.hasMilk}`,
          };
        })
      );
      setToast(labels.Saved);
    } else {
      setToast(labels['Try again']);
    }
  };

  const handleAddCategory = async () => {
    if (!newCatName.trim()) return;
    const res = await adapter.saveCategory(cafeSlug, {
      name: newCatName.trim(),
      sort: categories.length,
    });
    if (res.ok && res.data) {
      const next = {
        id: res.data,
        name: newCatName.trim(),
        sort: categories.length,
      };
      setCategories((prev) => [...prev, next]);
      if (!newCatId) setNewCatId(res.data);
      setNewCatName('');
      setToast(labels.Saved);
    } else {
      setToast(labels['Try again']);
    }
  };

  const handleRenameCategory = async (cat: StaffMenuCategory, name: string) => {
    if (!name.trim()) return;
    const res = await adapter.saveCategory(cafeSlug, {
      id: cat.id,
      name: name.trim(),
      sort: cat.sort,
    });
    if (res.ok) {
      setCategories((prev) =>
        prev.map((c) => (c.id === cat.id ? { ...c, name: name.trim() } : c))
      );
      setItems((prev) =>
        prev.map((i) =>
          i.categoryId === cat.id ? { ...i, categoryName: name.trim() } : i
        )
      );
      setToast(labels.Saved);
    } else {
      setToast(labels['Try again']);
    }
  };

  const handleDeleteCategory = async (categoryId: string) => {
    const res = await adapter.deleteCategory(cafeSlug, categoryId);
    if (res.ok) {
      setCategories((prev) => prev.filter((c) => c.id !== categoryId));
      setToast(labels.Saved);
    } else if (res.code === 'CATEGORY_NOT_EMPTY') {
      setToast(
        labels['Move or delete items in this category first.'] ??
          labels['Try again']
      );
    } else {
      setToast(labels['Try again']);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{labels['Prices and photos']}</h1>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            onClick={() => setShowCategories((s) => !s)}
          >
            {labels.Categories}
          </Button>
          <Link
            href={previewHref ?? `/${cafeSlug}`}
            className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--line)] bg-[var(--card)] px-4 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--soft2)]"
          >
            {labels['Preview as guest']}
          </Link>
        </div>
      </div>

      {conflictAlert && (
        <div
          role="alert"
          className="rounded-xl border border-amber-500/60 bg-amber-950/70 p-4 text-sm font-semibold text-amber-200"
        >
          {conflictAlert}
        </div>
      )}

      {showCategories && (
        <Card className="space-y-3 border-[var(--line)] bg-[var(--card)]">
          <h2 className="text-lg font-bold">{labels.Categories}</h2>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder={labels.Category}
              aria-label={labels.Category}
              className="min-h-[44px] flex-1 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3"
            />
            <Button variant="accent" onClick={handleAddCategory}>
              {labels.Save}
            </Button>
          </div>
          <div className="space-y-2">
            {categories.map((cat) => (
              <CategoryRow
                key={cat.id}
                cat={cat}
                saveLabel={labels.Save}
                deleteLabel={labels['Delete item']}
                onSave={(name) => handleRenameCategory(cat, name)}
                onDelete={() => handleDeleteCategory(cat.id)}
              />
            ))}
          </div>
        </Card>
      )}

      <Card className="space-y-3 border-[var(--line)] bg-[var(--card)]">
        <h2 className="text-lg font-bold">{labels['Add item']}</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={labels.Name}
            aria-label={labels.Name}
            className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3"
          />
          <input
            type="number"
            min={1}
            value={newPriceRupees}
            onChange={(e) => setNewPriceRupees(e.target.value)}
            placeholder={`${labels.Price} (₹)`}
            aria-label={labels.Price}
            className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3"
          />
          <select
            value={newCatId}
            onChange={(e) => setNewCatId(e.target.value)}
            aria-label={labels.Category}
            className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-3 text-sm font-semibold">
              <span>{uploading ? '...' : labels['Change photo']}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="sr-only"
                onChange={(e) => void handleNewPhotoUpload(e.target.files?.[0])}
              />
            </label>
            {newPhoto && (
              <Button variant="ghost" onClick={() => setNewPhoto('')}>
                {labels['Remove photo']}
              </Button>
            )}
          </div>
        </div>
        {newPhoto && (
          <img
            src={newPhoto}
            alt={newName || 'Preview'}
            className="h-24 w-24 rounded-xl object-cover"
          />
        )}
        <input
          type="text"
          value={newDesc}
          onChange={(e) => setNewDesc(e.target.value)}
          placeholder={labels.Description}
          aria-label={labels.Description}
          className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3"
        />
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex min-h-[44px] items-center gap-2">
            <input
              type="checkbox"
              checked={newBest}
              onChange={(e) => setNewBest(e.target.checked)}
            />
            {labels['Best seller']}
          </label>
          <label className="flex min-h-[44px] items-center gap-2">
            <input
              type="checkbox"
              checked={newSpecial}
              onChange={(e) => setNewSpecial(e.target.checked)}
            />
            {labels.Special}
          </label>
        </div>
        <FoodLabelsGrid
          labels={labels}
          veg={newVeg}
          jain={newJain}
          egg={newEgg}
          nuts={newNuts}
          milk={newMilk}
          onVeg={setNewVeg}
          onJain={setNewJain}
          onEgg={setNewEgg}
          onNuts={setNewNuts}
          onMilk={setNewMilk}
        />
        <Button variant="accent" onClick={handleAddItem}>
          {labels['Add item']}
        </Button>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={labels.Search}
          aria-label={labels.Search}
          className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 md:w-64"
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFilterCatId('all')}
            className={`min-h-[44px] rounded-xl px-3 text-sm font-semibold ${
              filterCatId === 'all'
                ? 'bg-[var(--acc)] text-[var(--onacc)]'
                : 'border border-[var(--line)] bg-[var(--card)] text-[var(--ink)]'
            }`}
          >
            {labels.All}
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setFilterCatId(c.id)}
              className={`min-h-[44px] rounded-xl px-3 text-sm font-semibold ${
                filterCatId === c.id
                  ? 'bg-[var(--acc)] text-[var(--onacc)]'
                  : 'border border-[var(--line)] bg-[var(--card)] text-[var(--ink)]'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        {activeItems.map((item) => (
          <Card key={item.id} className="space-y-3 border-[var(--line)] bg-[var(--card)]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                {item.photo && (
                  <img
                    src={item.photo}
                    alt={item.name}
                    className="h-14 w-14 rounded-xl object-cover"
                  />
                )}
                <div>
                  <h3 className="text-lg font-bold">{item.name}</h3>
                  <p className="text-xs text-[var(--mut)]">{item.categoryName}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  role="switch"
                  aria-checked={item.soldOut}
                  onClick={() => void handleToggleSoldOut(item)}
                  className={`min-h-[44px] rounded-xl px-3 text-xs font-semibold ${
                    item.soldOut
                      ? 'bg-rose-900/70 text-rose-200'
                      : 'border border-[var(--line)] bg-[var(--soft2)] text-[var(--ink)]'
                  }`}
                >
                  {labels['Sold out']}: {item.soldOut ? labels.Yes : labels.No}
                </button>
                <Button
                  variant="ghost"
                  onClick={() =>
                    setEditingId(editingId === item.id ? null : item.id)
                  }
                >
                  {editingId === item.id ? labels.Cancel : labels.Edit}
                </Button>
                {confirmDeleteId === item.id ? (
                  <div className="flex items-center gap-2">
                    <Button variant="danger" onClick={() => void handleDelete(item)}>
                      {labels['Confirm delete?']}
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => setConfirmDeleteId(null)}
                    >
                      {labels.Cancel}
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="danger"
                    onClick={() => setConfirmDeleteId(item.id)}
                  >
                    {labels['Delete item']}
                  </Button>
                )}
              </div>
            </div>

            {editingId === item.id && (
              <DishEditForm
                cafeSlug={cafeSlug}
                item={item}
                categories={categories}
                labels={labels}
                adapter={adapter}
                onSaved={(updated) => {
                  setItems((prev) =>
                    prev.map((i) => (i.id === item.id ? updated : i))
                  );
                  setEditingId(null);
                  setConflictAlert(null);
                  setToast(labels.Saved);
                }}
                onConflict={() => {
                  setConflictAlert(
                    labels[
                      'This dish was changed by someone else. Reload and try again.'
                    ]
                  );
                }}
                onError={() => setToast(labels['Try again'])}
              />
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--mut)]">
                {labels.Sizes}
              </p>
              <div className="grid gap-2 md:grid-cols-2">
                {item.variants.map((v) => (
                  <VariantRow
                    key={v.id}
                    variant={v}
                    lang={lang}
                    canDelete={item.variants.length > 1}
                    saveLabel={labels.Save}
                    deleteLabel={labels['Delete item']}
                    onSave={async (name, rupeesStr) => {
                      const rupees = Number(rupeesStr);
                      if (!name.trim() || !Number.isFinite(rupees) || rupees < 1) {
                        return;
                      }
                      const pricePaise = rupeesToPaise(rupees);
                      const res = await adapter.saveVariant(cafeSlug, {
                        id: v.id,
                        itemId: item.id,
                        name: name.trim(),
                        pricePaise,
                        sort: v.sort,
                      });
                      if (res.ok) {
                        setItems((prev) =>
                          prev.map((it) =>
                            it.id === item.id
                              ? {
                                  ...it,
                                  variants: it.variants.map((vr) =>
                                    vr.id === v.id
                                      ? { ...vr, name: name.trim(), pricePaise }
                                      : vr
                                  ),
                                }
                              : it
                          )
                        );
                        setToast(labels.Saved);
                      } else {
                        setToast(labels['Try again']);
                      }
                    }}
                    onDelete={async () => {
                      const res = await adapter.deleteVariant(
                        cafeSlug,
                        item.id,
                        v.id
                      );
                      if (res.ok) {
                        setItems((prev) =>
                          prev.map((it) =>
                            it.id === item.id
                              ? {
                                  ...it,
                                  variants: it.variants.filter(
                                    (vr) => vr.id !== v.id
                                  ),
                                }
                              : it
                          )
                        );
                        setToast(labels.Saved);
                      } else {
                        setToast(labels['Try again']);
                      }
                    }}
                  />
                ))}
              </div>
              <AddSubRow
                placeholderName={labels.Name}
                placeholderPrice={`${labels.Price} (₹)`}
                addLabel={labels['Add item']}
                onAdd={async (name, rupees) => {
                  const pricePaise = rupeesToPaise(rupees);
                  const res = await adapter.saveVariant(cafeSlug, {
                    itemId: item.id,
                    name,
                    pricePaise,
                    sort: item.variants.length,
                  });
                  if (res.ok && res.data) {
                    setItems((prev) =>
                      prev.map((it) =>
                        it.id === item.id
                          ? {
                              ...it,
                              variants: [
                                ...it.variants,
                                {
                                  id: res.data!,
                                  name,
                                  pricePaise,
                                  sort: it.variants.length,
                                  active: true,
                                },
                              ],
                            }
                          : it
                      )
                    );
                    setToast(labels.Saved);
                  } else {
                    setToast(labels['Try again']);
                  }
                }}
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--mut)]">
                {labels['Add-ons']}
              </p>
              <div className="grid gap-2 md:grid-cols-2">
                {item.addons.map((a) => (
                  <VariantRow
                    key={a.id}
                    variant={a}
                    lang={lang}
                    canDelete={true}
                    saveLabel={labels.Save}
                    deleteLabel={labels['Delete item']}
                    onSave={async (name, rupeesStr) => {
                      const rupees = Number(rupeesStr);
                      if (!name.trim() || !Number.isFinite(rupees) || rupees < 0) {
                        return;
                      }
                      const pricePaise = rupeesToPaise(rupees);
                      const res = await adapter.saveAddon(cafeSlug, {
                        id: a.id,
                        itemId: item.id,
                        name: name.trim(),
                        pricePaise,
                        sort: a.sort,
                      });
                      if (res.ok) {
                        setItems((prev) =>
                          prev.map((it) =>
                            it.id === item.id
                              ? {
                                  ...it,
                                  addons: it.addons.map((ad) =>
                                    ad.id === a.id
                                      ? { ...ad, name: name.trim(), pricePaise }
                                      : ad
                                  ),
                                }
                              : it
                          )
                        );
                        setToast(labels.Saved);
                      } else {
                        setToast(labels['Try again']);
                      }
                    }}
                    onDelete={async () => {
                      const res = await adapter.deleteAddon(
                        cafeSlug,
                        item.id,
                        a.id
                      );
                      if (res.ok) {
                        setItems((prev) =>
                          prev.map((it) =>
                            it.id === item.id
                              ? {
                                  ...it,
                                  addons: it.addons.filter((ad) => ad.id !== a.id),
                                }
                              : it
                          )
                        );
                        setToast(labels.Saved);
                      } else {
                        setToast(labels['Try again']);
                      }
                    }}
                  />
                ))}
              </div>
              <AddSubRow
                placeholderName={labels.Name}
                placeholderPrice={`${labels.Price} (₹)`}
                addLabel={labels['Add item']}
                allowZero
                onAdd={async (name, rupees) => {
                  const pricePaise = rupeesToPaise(rupees);
                  const res = await adapter.saveAddon(cafeSlug, {
                    itemId: item.id,
                    name,
                    pricePaise,
                    sort: item.addons.length,
                  });
                  if (res.ok && res.data) {
                    setItems((prev) =>
                      prev.map((it) =>
                        it.id === item.id
                          ? {
                              ...it,
                              addons: [
                                ...it.addons,
                                {
                                  id: res.data!,
                                  name,
                                  pricePaise,
                                  sort: it.addons.length,
                                  active: true,
                                },
                              ],
                            }
                          : it
                      )
                    );
                    setToast(labels.Saved);
                  } else {
                    setToast(labels['Try again']);
                  }
                }}
              />
            </div>
          </Card>
        ))}
      </div>

      {deletedItems.length > 0 && (
        <Card className="space-y-3 border-[var(--line)] bg-[var(--card)]">
          <button
            type="button"
            onClick={() => setShowDeleted((s) => !s)}
            className="flex min-h-[44px] w-full items-center justify-between text-left font-bold"
          >
            <span>
              {labels['Deleted dishes']} ({deletedItems.length})
            </span>
            <span>{showDeleted ? '−' : '+'}</span>
          </button>
          {showDeleted && (
            <div className="space-y-2">
              {deletedItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg)] p-3"
                >
                  <div>
                    <p className="font-semibold">{item.name}</p>
                    <p className="text-xs text-[var(--mut)]">{item.categoryName}</p>
                  </div>
                  <Button
                    variant="primary"
                    onClick={() => void handleRestore(item.id)}
                  >
                    {labels.Restore}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <Toast
        message={toast}
        actionLabel={undoDeleteId ? labels.Undo : undefined}
        onAction={
          undoDeleteId
            ? async () => {
                const id = undoDeleteId;
                setUndoDeleteId(null);
                setToast(null);
                await handleRestore(id);
              }
            : undefined
        }
        onDismiss={() => {
          setToast(null);
          setUndoDeleteId(null);
        }}
      />
    </div>
  );
}

function FoodLabelsGrid({
  labels,
  veg,
  jain,
  egg,
  nuts,
  milk,
  onVeg,
  onJain,
  onEgg,
  onNuts,
  onMilk,
}: {
  labels: Record<string, string>;
  veg: TriBool;
  jain: TriBool;
  egg: TriBool;
  nuts: TriBool;
  milk: TriBool;
  onVeg: (v: TriBool) => void;
  onJain: (v: TriBool) => void;
  onEgg: (v: TriBool) => void;
  onNuts: (v: TriBool) => void;
  onMilk: (v: TriBool) => void;
}) {
  const rows: Array<{ label: string; value: TriBool; set: (v: TriBool) => void }> =
    [
      { label: labels.Veg, value: veg, set: onVeg },
      { label: labels.Jain, value: jain, set: onJain },
      { label: labels.Egg, value: egg, set: onEgg },
      { label: labels.Nuts, value: nuts, set: onNuts },
      { label: labels.Milk, value: milk, set: onMilk },
    ];
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
      {rows.map((r) => (
        <label key={r.label} className="space-y-1 text-xs">
          <span className="block font-semibold text-[var(--mut)]">{r.label}</span>
          <select
            aria-label={r.label}
            value={r.value === null ? 'unknown' : r.value ? 'yes' : 'no'}
            onChange={(e) => {
              const v = e.target.value;
              r.set(v === 'unknown' ? null : v === 'yes');
            }}
            className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-2 text-sm text-[var(--ink)]"
          >
            <option value="yes">{labels.Yes}</option>
            <option value="no">{labels.No}</option>
            <option value="unknown">{labels['Not known']}</option>
          </select>
        </label>
      ))}
    </div>
  );
}

function DishEditForm({
  cafeSlug,
  item,
  categories,
  labels,
  adapter,
  onSaved,
  onConflict,
  onError,
}: {
  cafeSlug: string;
  item: StaffMenuItem;
  categories: StaffMenuCategory[];
  labels: Record<string, string>;
  adapter: MenuEditorAdapter;
  onSaved: (updated: StaffMenuItem) => void;
  onConflict: () => void;
  onError: () => void;
}) {
  const [name, setName] = useState(item.name);
  const [desc, setDesc] = useState(item.description);
  const [catId, setCatId] = useState(item.categoryId);
  const [photo, setPhoto] = useState(item.photo);
  const [isBest, setIsBest] = useState(item.isBest);
  const [isSpecial, setIsSpecial] = useState(item.isSpecial);
  const [isVeg, setIsVeg] = useState<TriBool>(item.isVeg);
  const [hasJain, setHasJain] = useState<TriBool>(item.hasJain);
  const [hasEgg, setHasEgg] = useState<TriBool>(item.hasEgg);
  const [hasNuts, setHasNuts] = useState<TriBool>(item.hasNuts);
  const [hasMilk, setHasMilk] = useState<TriBool>(item.hasMilk);
  const [uploading, setUploading] = useState(false);

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const res = await adapter.uploadPhoto(cafeSlug, file);
      if (res.ok && res.data) setPhoto(res.data);
      else onError();
    } catch {
      onError();
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    const res = await adapter.saveDish(cafeSlug, {
      id: item.id,
      expectedUpdatedAt: item.updatedAt,
      expectedVersionHash: item.versionHash,
      categoryId: catId,
      name: name.trim(),
      description: desc.trim(),
      photo,
      isBest,
      isSpecial,
      isVeg,
      hasJain,
      hasEgg,
      hasNuts,
      hasMilk,
    });
    if (res.ok) {
      const catName =
        categories.find((c) => c.id === catId)?.name ?? item.categoryName;
      onSaved({
        ...item,
        categoryId: catId,
        categoryName: catName,
        name: name.trim(),
        description: desc.trim(),
        photo,
        isBest,
        isSpecial,
        isVeg,
        hasJain,
        hasEgg,
        hasNuts,
        hasMilk,
        updatedAt: res.updatedAt ?? item.updatedAt,
        versionHash: `${catId}|${name.trim()}|${desc.trim()}|${photo}|${isBest}|${isSpecial}|${isVeg}|${hasJain}|${hasEgg}|${hasNuts}|${hasMilk}`,
      });
    } else if (res.code === 'CONFLICT') {
      onConflict();
    } else {
      onError();
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3">
      <div className="grid gap-3 md:grid-cols-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label={labels.Name}
          className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3"
        />
        <select
          value={catId}
          onChange={(e) => setCatId(e.target.value)}
          aria-label={labels.Category}
          className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--card)] px-3"
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <input
        type="text"
        value={desc}
        onChange={(e) => setDesc(e.target.value)}
        placeholder={labels.Description}
        aria-label={labels.Description}
        className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-3"
      />
      <div className="flex flex-wrap items-center gap-3">
        {photo && (
          <img
            src={photo}
            alt={name}
            className="h-16 w-16 rounded-xl object-cover"
          />
        )}
        <label className="flex min-h-[44px] cursor-pointer items-center rounded-xl border border-[var(--line)] bg-[var(--soft2)] px-3 text-sm font-semibold">
          <span>{uploading ? '...' : labels['Change photo']}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            className="sr-only"
            onChange={(e) => void handleUpload(e.target.files?.[0])}
          />
        </label>
        {photo && (
          <Button variant="ghost" onClick={() => setPhoto('')}>
            {labels['Remove photo']}
          </Button>
        )}
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex min-h-[44px] items-center gap-2">
          <input
            type="checkbox"
            checked={isBest}
            onChange={(e) => setIsBest(e.target.checked)}
          />
          {labels['Best seller']}
        </label>
        <label className="flex min-h-[44px] items-center gap-2">
          <input
            type="checkbox"
            checked={isSpecial}
            onChange={(e) => setIsSpecial(e.target.checked)}
          />
          {labels.Special}
        </label>
      </div>
      <FoodLabelsGrid
        labels={labels}
        veg={isVeg}
        jain={hasJain}
        egg={hasEgg}
        nuts={hasNuts}
        milk={hasMilk}
        onVeg={setIsVeg}
        onJain={setHasJain}
        onEgg={setHasEgg}
        onNuts={setHasNuts}
        onMilk={setHasMilk}
      />
      <Button variant="accent" onClick={() => void handleSave()}>
        {labels.Save}
      </Button>
    </div>
  );
}

function CategoryRow({
  cat,
  saveLabel,
  deleteLabel,
  onSave,
  onDelete,
}: {
  cat: StaffMenuCategory;
  saveLabel: string;
  deleteLabel: string;
  onSave: (name: string) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [name, setName] = useState(cat.name);
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[var(--bg)] p-2">
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        aria-label={cat.name}
        className="min-h-[44px] flex-1 rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 text-sm"
      />
      <Button variant="primary" onClick={() => void onSave(name)}>
        {saveLabel}
      </Button>
      <Button variant="danger" onClick={() => void onDelete()}>
        {deleteLabel}
      </Button>
    </div>
  );
}

function VariantRow({
  variant,
  lang,
  canDelete,
  saveLabel,
  deleteLabel,
  onSave,
  onDelete,
}: {
  variant: { id: string; name: string; pricePaise: number };
  lang: Lang;
  canDelete: boolean;
  saveLabel: string;
  deleteLabel: string;
  onSave: (name: string, rupeesStr: string) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [name, setName] = useState(variant.name);
  const [val, setVal] = useState(String(Math.round(variant.pricePaise / 100)));
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[var(--soft2)] p-2">
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        aria-label={variant.name}
        className="min-h-[44px] min-w-[100px] flex-1 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2 text-sm"
      />
      <span className="text-xs text-[var(--mut)]">
        {formatPaise(variant.pricePaise, lang)}
      </span>
      <input
        type="number"
        min={0}
        value={val}
        onChange={(e) => setVal(e.target.value)}
        aria-label={`${variant.name} price`}
        className="min-h-[44px] w-20 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-2 text-base"
      />
      <Button variant="primary" onClick={() => void onSave(name, val)}>
        {saveLabel}
      </Button>
      {canDelete && (
        <Button variant="danger" onClick={() => void onDelete()}>
          {deleteLabel}
        </Button>
      )}
    </div>
  );
}

function AddSubRow({
  placeholderName,
  placeholderPrice,
  addLabel,
  allowZero = false,
  onAdd,
}: {
  placeholderName: string;
  placeholderPrice: string;
  addLabel: string;
  allowZero?: boolean;
  onAdd: (name: string, rupees: number) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [val, setVal] = useState('');
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={placeholderName}
        className="min-h-[44px] flex-1 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm"
      />
      <input
        type="number"
        min={allowZero ? 0 : 1}
        value={val}
        onChange={(e) => setVal(e.target.value)}
        placeholder={placeholderPrice}
        className="min-h-[44px] w-28 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm"
      />
      <Button
        variant="ghost"
        onClick={async () => {
          const n = Number(val);
          if (!name.trim() || !Number.isFinite(n) || (allowZero ? n < 0 : n < 1)) {
            return;
          }
          await onAdd(name.trim(), n);
          setName('');
          setVal('');
        }}
      >
        + {addLabel}
      </Button>
    </div>
  );
}
