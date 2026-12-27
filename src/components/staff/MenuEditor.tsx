'use client';

import { useState } from 'react';
import {
  saveMenuItemAction,
  setPriceAction,
  softDeleteMenuItemAction,
  uploadPhotoAction,
} from '@/app/staff/[cafe]/actions';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Toast } from '@/components/ui/Toast';
import type { Lang } from '@/lib/i18n';
import { formatPaise, rupeesToPaise } from '@/lib/money';
import { shrinkImageInBrowser } from '@/lib/image-resize';
import type { MenuItem } from '@/server/menu';

export interface MenuEditorProps {
  cafeSlug: string;
  lang: Lang;
  categories: Array<{ id: string; name: string }>;
  initialItems: MenuItem[];
  labels: Record<string, string>;
}

export function MenuEditor({
  cafeSlug,
  lang,
  categories,
  initialItems,
  labels,
}: MenuEditorProps) {
  const [items, setItems] = useState<MenuItem[]>(initialItems);
  const [toast, setToast] = useState<string | null>(null);
  const [undoDeleteId, setUndoDeleteId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newPriceRupees, setNewPriceRupees] = useState('');
  const [newCatId, setNewCatId] = useState(categories[0]?.id ?? '');
  const [newDesc, setNewDesc] = useState('');
  const [newPhoto, setNewPhoto] = useState('');
  const [uploading, setUploading] = useState(false);

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const shrunk = await shrinkImageInBrowser(file, 1600, 2 * 1024 * 1024);
      const fd = new FormData();
      fd.append('photo', shrunk);
      const res = await uploadPhotoAction(cafeSlug, fd);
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
    if (!newName.trim() || !Number.isFinite(rupees) || rupees <= 0 || !newCatId) {
      setToast(labels['Enter a name and a price.']);
      return;
    }
    const pricePaise = rupeesToPaise(rupees);
    const res = await saveMenuItemAction(cafeSlug, {
      categoryId: newCatId,
      name: newName.trim(),
      description: newDesc.trim(),
      photo: newPhoto,
      pricePaise,
    });
    if (res.ok && res.data) {
      setToast(labels.Saved);
      setNewName('');
      setNewPriceRupees('');
      setNewDesc('');
      setNewPhoto('');
    } else {
      setToast(labels['Try again']);
    }
  };

  const handlePriceSave = async (variantId: string, rupeesStr: string) => {
    const rupees = Number(rupeesStr);
    if (!Number.isFinite(rupees) || rupees < 1) return;
    const res = await setPriceAction(cafeSlug, variantId, rupeesToPaise(rupees));
    if (res.ok) {
      setToast(labels.Saved);
    } else {
      setToast(labels['Try again']);
    }
  };

  const handleDelete = async (item: MenuItem) => {
    const res = await softDeleteMenuItemAction(cafeSlug, item.id, false);
    if (res.ok) {
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      setUndoDeleteId(item.id);
      setToast(labels['Item deleted']);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{labels['Prices and photos']}</h1>

      <Card className="space-y-3 bg-[#211a16] border-[#43362e]">
        <h2 className="text-lg font-bold">{labels['Add item']}</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={labels.Name}
            aria-label={labels.Name}
            className="min-h-[44px] rounded-xl border border-[#43362e] bg-[#14100e] px-3"
          />
          <input
            type="number"
            min={1}
            value={newPriceRupees}
            onChange={(e) => setNewPriceRupees(e.target.value)}
            placeholder={`${labels.Price} (₹)`}
            aria-label={labels.Price}
            className="min-h-[44px] rounded-xl border border-[#43362e] bg-[#14100e] px-3"
          />
          <select
            value={newCatId}
            onChange={(e) => setNewCatId(e.target.value)}
            aria-label={labels.Category}
            className="min-h-[44px] rounded-xl border border-[#43362e] bg-[#14100e] px-3"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <label className="flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-[#43362e] bg-[#33281f] px-3 text-sm font-semibold">
            <span>{uploading ? '...' : labels['Change photo']}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="sr-only"
              onChange={(e) => void handlePhotoUpload(e.target.files?.[0])}
            />
          </label>
        </div>
        <input
          type="text"
          value={newDesc}
          onChange={(e) => setNewDesc(e.target.value)}
          placeholder={labels.Description}
          aria-label={labels.Description}
          className="min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3"
        />
        <Button variant="accent" onClick={handleAddItem}>
          {labels['Add item']}
        </Button>
      </Card>

      <div className="space-y-3">
        {items.map((item) => (
          <Card key={item.id} className="space-y-3 bg-[#211a16] border-[#43362e]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold">{item.name}</h3>
                <p className="text-xs text-[#cdbcae]">{item.category}</p>
              </div>
              <Button variant="danger" onClick={() => handleDelete(item)}>
                {labels['Delete item']}
              </Button>
            </div>
            <div className="grid gap-2 md:grid-cols-2">
              {item.variants.map((v) => (
                <VariantPriceRow
                  key={v.id}
                  variantId={v.id}
                  name={v.name}
                  pricePaise={v.pricePaise}
                  lang={lang}
                  saveLabel={labels.Save}
                  onSave={handlePriceSave}
                />
              ))}
            </div>
          </Card>
        ))}
      </div>

      <Toast
        message={toast}
        actionLabel={undoDeleteId ? labels.Undo : undefined}
        onAction={
          undoDeleteId
            ? async () => {
                const id = undoDeleteId;
                setUndoDeleteId(null);
                setToast(null);
                await softDeleteMenuItemAction(cafeSlug, id, true);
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

function VariantPriceRow({
  variantId,
  name,
  pricePaise,
  lang,
  saveLabel,
  onSave,
}: {
  variantId: string;
  name: string;
  pricePaise: number;
  lang: Lang;
  saveLabel: string;
  onSave: (variantId: string, rupeesStr: string) => Promise<void>;
}) {
  const [val, setVal] = useState(String(Math.round(pricePaise / 100)));
  return (
    <div className="flex items-center gap-2 rounded-xl bg-[#33281f] p-2">
      <span className="min-w-0 flex-1 text-sm font-semibold">
        {name} ({formatPaise(pricePaise, lang)})
      </span>
      <input
        type="number"
        min={1}
        value={val}
        onChange={(e) => setVal(e.target.value)}
        aria-label={name}
        className="min-h-[44px] w-24 rounded-lg border border-[#43362e] bg-[#14100e] px-2 text-base"
      />
      <Button variant="primary" onClick={() => onSave(variantId, val)}>
        {saveLabel}
      </Button>
    </div>
  );
}
