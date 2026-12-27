export interface CartLine {
  key: string;
  itemId: string;
  variantId: string;
  addonIds: string[];
  qty: number;
  /** Display-only snapshot from when item was added; server always recomputes. */
  displayUnitPaise: number;
  displayName: string;
  displayOptions: string;
  photo: string;
}

export interface MenuLookupItem {
  id: string;
  name: string;
  photo: string;
  soldOut: boolean;
  variants: Array<{ id: string; name: string; pricePaise: number }>;
  addons: Array<{ id: string; name: string; pricePaise: number }>;
}

export interface ReconciledCartLine extends CartLine {
  status: 'ok' | 'sold_out' | 'removed' | 'price_changed';
  currentUnitPaise: number;
}

export function makeCartLineKey(
  itemId: string,
  variantId: string,
  addonIds: string[]
): string {
  const sortedAddons = [...addonIds].sort().join(',');
  return `${itemId}:${variantId}:${sortedAddons}`;
}

/**
 * Reconciles persisted browser cart lines against the live menu without
 * silently dropping sold-out, removed, or repriced items.
 */
export function reconcileCart(
  lines: CartLine[],
  menuItems: MenuLookupItem[]
): {
  lines: ReconciledCartLine[];
  hasBlockingIssues: boolean;
  hasPriceChanges: boolean;
  subtotalPaise: number;
} {
  const byId = new Map(menuItems.map((m) => [m.id, m]));
  let hasBlockingIssues = false;
  let hasPriceChanges = false;
  let subtotalPaise = 0;

  const reconciled: ReconciledCartLine[] = lines.map((line) => {
    const item = byId.get(line.itemId);
    if (!item) {
      hasBlockingIssues = true;
      return { ...line, status: 'removed', currentUnitPaise: line.displayUnitPaise };
    }
    const variant = item.variants.find((v) => v.id === line.variantId);
    if (!variant) {
      hasBlockingIssues = true;
      return { ...line, status: 'removed', currentUnitPaise: line.displayUnitPaise };
    }
    const addonMap = new Map(item.addons.map((a) => [a.id, a]));
    let addonSum = 0;
    for (const aid of line.addonIds) {
      const addon = addonMap.get(aid);
      if (!addon) {
        hasBlockingIssues = true;
        return { ...line, status: 'removed', currentUnitPaise: line.displayUnitPaise };
      }
      addonSum += addon.pricePaise;
    }

    const currentUnitPaise = variant.pricePaise + addonSum;
    if (item.soldOut) {
      hasBlockingIssues = true;
      return { ...line, status: 'sold_out', currentUnitPaise };
    }

    subtotalPaise += currentUnitPaise * line.qty;

    if (currentUnitPaise !== line.displayUnitPaise) {
      hasPriceChanges = true;
      return { ...line, status: 'price_changed', currentUnitPaise };
    }

    return { ...line, status: 'ok', currentUnitPaise };
  });

  return {
    lines: reconciled,
    hasBlockingIssues,
    hasPriceChanges,
    subtotalPaise,
  };
}
