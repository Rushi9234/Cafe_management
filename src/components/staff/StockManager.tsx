'use client';

import { useState } from 'react';
import { toggleSoldOutAction } from '@/app/staff/[cafe]/actions';
import { Card } from '@/components/ui/Card';
import { Switch } from '@/components/ui/Switch';
import { Toast } from '@/components/ui/Toast';

export interface StockItem {
  id: string;
  name: string;
  category: string;
  soldOut: boolean;
}

export interface StockManagerProps {
  cafeSlug: string;
  initialItems: StockItem[];
  labels: Record<string, string>;
}

export function StockManager({
  cafeSlug,
  initialItems,
  labels,
}: StockManagerProps) {
  const [items, setItems] = useState<StockItem[]>(initialItems);
  const [undoItem, setUndoItem] = useState<{ id: string; prevSoldOut: boolean; name: string } | null>(null);

  const toggle = async (item: StockItem, nextSoldOut: boolean) => {
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, soldOut: nextSoldOut } : i))
    );
    const res = await toggleSoldOutAction(cafeSlug, item.id, nextSoldOut);
    if (!res.ok) {
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, soldOut: item.soldOut } : i))
      );
      return;
    }
    setUndoItem({ id: item.id, prevSoldOut: item.soldOut, name: item.name });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{labels.Stock}</h1>
        <p className="text-sm text-[#cdbcae]">
          {labels['Tap an item when it runs out. Guests see it at once.']}
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {items.map((item) => (
          <Card
            key={item.id}
            className="flex items-center justify-between gap-3 bg-[#211a16] border-[#43362e]"
          >
            <div>
              <p className="font-semibold">{item.name}</p>
              <p className="text-xs text-[#cdbcae]">
                {item.category} · {item.soldOut ? labels['Sold out'] : labels.On}
              </p>
            </div>
            <Switch
              checked={!item.soldOut}
              label={`${item.name} ${labels.Stock}`}
              onChange={(available) => toggle(item, !available)}
            />
          </Card>
        ))}
      </div>

      <Toast
        message={undoItem ? `${undoItem.name} — ${labels.Saved}` : null}
        actionLabel={labels.Undo}
        onAction={async () => {
          if (!undoItem) return;
          const target = undoItem;
          setUndoItem(null);
          await toggleSoldOutAction(cafeSlug, target.id, target.prevSoldOut);
          setItems((prev) =>
            prev.map((i) =>
              i.id === target.id ? { ...i, soldOut: target.prevSoldOut } : i
            )
          );
        }}
        onDismiss={() => setUndoItem(null)}
      />
    </div>
  );
}
