'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import writeXlsxFile from 'write-excel-file/browser';
import { DemoAiAssistantCard } from '@/components/demo/DemoAiAssistantCard';
import { DemoDashboardTab } from '@/components/demo/DemoDashboardTab';
import { DemoOrdersTab } from '@/components/demo/DemoOrdersTab';
import { MenuEditor, type MenuEditorAdapter } from '@/components/staff/MenuEditor';
import { SalesDashboard } from '@/components/staff/SalesDashboard';
import { SuggestionsCard } from '@/components/staff/SuggestionsCard';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Toast } from '@/components/ui/Toast';
import { toCsv } from '@/lib/csv';
import { todayIstDate } from '@/lib/dates';
import { computeLocalizedDemoSuggestions } from '@/lib/demo-analytics';
import {
  getDemoBookingStatusLabel,
  getDemoModeLabel,
  getDemoPayLabel,
  getDemoRoleLabel,
  localizeDemoText,
} from '@/lib/demo-i18n';
import {
  computeDemoSalesReport,
  createSeedDemoState,
  DEMO_ADMIN_PASS,
  DEMO_ADMIN_USER,
  loadDemoState,
  markDemoOrderPaid,
  moveDemoOrder,
  resetDemoState,
  saveDemoState,
  subscribeDemoState,
  type DemoOrder,
  type DemoOrderStatus,
  type DemoState,
} from '@/lib/demo-store';
import {
  DEMO_THEME_CAFE_META,
  DEMO_THEME_VARS,
  loadDemoTheme,
  saveDemoTheme,
  subscribeDemoTheme,
  type DemoThemeMode,
} from '@/lib/demo-theme';
import { t, type Lang } from '@/lib/i18n';
import { buildSalesWorkbookData } from '@/lib/sales-export';

const DEMO_SESSION_KEY = 'alandi_demo_admin_authed';

type TabId =
  | 'dashboard'
  | 'orders'
  | 'sales'
  | 'stock'
  | 'menu'
  | 'bookings'
  | 'settings'
  | 'team';

function shiftIst(ymd: string, deltaDays: number): string {
  const d = new Date(`${ymd}T12:00:00+05:30`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return todayIstDate(d);
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DemoAdminClient() {
  const [lang, setLang] = useState<Lang>('en');
  const [theme, setTheme] = useState<DemoThemeMode>('dark');
  const [authed, setAuthed] = useState(false);
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [loginErr, setLoginErr] = useState<string | null>(null);

  const [state, setState] = useState<DemoState>(() => createSeedDemoState());
  const [tab, setTab] = useState<TabId>('dashboard');
  const [toast, setToast] = useState<string | null>(null);
  const [codeInputs, setCodeInputs] = useState<Record<string, string>>({});

  // Beanora-inspired layout controls
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Sales range state
  const today = todayIstDate();
  const [salesRange, setSalesRange] = useState<'today' | '7d' | '30d' | 'custom'>('30d');
  const [fromDate, setFromDate] = useState(() => shiftIst(today, -29));
  const [toDate, setToDate] = useState(today);

  useEffect(() => {
    queueMicrotask(() => {
      try {
        if (window.sessionStorage.getItem(DEMO_SESSION_KEY) === '1') {
          setAuthed(true);
        }
      } catch {
        // ignore
      }
      setState(loadDemoState());
      try {
        const sp = new URLSearchParams(window.location.search);
        const paramCafe = sp.get('cafe');
        if (paramCafe === 'mauli') {
          setTheme('light');
          saveDemoTheme('light');
        } else if (paramCafe === 'bombay') {
          setTheme('dark');
          saveDemoTheme('dark');
        } else {
          setTheme(loadDemoTheme());
        }
      } catch {
        setTheme(loadDemoTheme());
      }
    });
    const unsubState = subscribeDemoState((next) => setState(next));
    const unsubTheme = subscribeDemoTheme((nextTheme) => setTheme(nextTheme));
    return () => {
      unsubState();
      unsubTheme();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setGlobalQuery('');
        setNotifOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleTheme = (next: DemoThemeMode) => {
    setTheme(next);
    saveDemoTheme(next);
  };

  const updateState = (updater: (cur: DemoState) => DemoState) => {
    const next = updater(loadDemoState());
    saveDemoState(next);
    setState(next);
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (user.trim() === DEMO_ADMIN_USER && pass === DEMO_ADMIN_PASS) {
      setAuthed(true);
      setLoginErr(null);
      try {
        window.sessionStorage.setItem(DEMO_SESSION_KEY, '1');
      } catch {
        // ignore
      }
    } else {
      setLoginErr(t(lang, 'Invalid demo credentials'));
    }
  };

  const handleSignOut = () => {
    setAuthed(false);
    setUser('');
    setPass('');
    try {
      window.sessionStorage.removeItem(DEMO_SESSION_KEY);
    } catch {
      // ignore
    }
  };

  const menuAdapter: MenuEditorAdapter = useMemo(
    () => ({
      saveDish: async (_cafe, payload) => {
        const id = payload.id ?? `demo-item-${Date.now()}`;
        updateState((cur) => {
          const catName =
            cur.categories.find((c) => c.id === payload.categoryId)?.name ?? '';
          const exists = cur.items.some((i) => i.id === id);
          const nextHash = `${payload.categoryId}|${payload.name}|${payload.description}|${payload.photo}|${payload.isBest}|${payload.isSpecial}|${payload.isVeg}|${payload.hasJain}|${payload.hasEgg}|${payload.hasNuts}|${payload.hasMilk}`;
          if (exists) {
            return {
              ...cur,
              items: cur.items.map((i) =>
                i.id === id
                  ? {
                      ...i,
                      categoryId: payload.categoryId,
                      categoryName: catName,
                      name: payload.name,
                      description: payload.description,
                      photo: payload.photo,
                      isBest: payload.isBest,
                      isSpecial: payload.isSpecial,
                      isVeg: payload.isVeg,
                      hasJain: payload.hasJain,
                      hasEgg: payload.hasEgg,
                      hasNuts: payload.hasNuts,
                      hasMilk: payload.hasMilk,
                      versionHash: nextHash,
                    }
                  : i
              ),
            };
          }
          return {
            ...cur,
            items: [
              {
                id,
                categoryId: payload.categoryId,
                categoryName: catName,
                name: payload.name,
                description: payload.description,
                photo: payload.photo,
                isBest: payload.isBest,
                isSpecial: payload.isSpecial,
                soldOut: false,
                deletedAt: null,
                sort: cur.items.length,
                isVeg: payload.isVeg,
                hasJain: payload.hasJain,
                hasEgg: payload.hasEgg,
                hasNuts: payload.hasNuts,
                hasMilk: payload.hasMilk,
                versionHash: nextHash,
                variants: [
                  {
                    id: `${id}-v1`,
                    name: payload.variantName ?? 'Regular',
                    pricePaise: payload.pricePaise ?? 5000,
                    sort: 0,
                    active: true,
                  },
                ],
                addons: [],
              },
              ...cur.items,
            ],
          };
        });
        return { ok: true, data: id };
      },
      softDeleteDish: async (_cafe, itemId, restore = false) => {
        updateState((cur) => {
          const item = cur.items.find((i) => i.id === itemId);
          if (!item) return cur;
          let categories = cur.categories;
          let categoryId = item.categoryId;
          let categoryName = item.categoryName;
          if (restore && !categories.some((c) => c.id === categoryId)) {
            if (categories.length > 0) {
              categoryId = categories[0].id;
              categoryName = categories[0].name;
            } else {
              const fallbackName = item.categoryName || 'Restored';
              categories = [
                { id: categoryId || 'cat-restored', name: fallbackName, sort: 0 },
              ];
              categoryId = categories[0].id;
              categoryName = categories[0].name;
            }
          }
          return {
            ...cur,
            categories,
            items: cur.items.map((i) =>
              i.id === itemId
                ? {
                    ...i,
                    categoryId,
                    categoryName,
                    deletedAt: restore ? null : new Date().toISOString(),
                  }
                : i
            ),
          };
        });
        return { ok: true };
      },
      toggleSoldOut: async (_cafe, itemId, soldOut) => {
        updateState((cur) => ({
          ...cur,
          items: cur.items.map((i) =>
            i.id === itemId ? { ...i, soldOut } : i
          ),
        }));
        return { ok: true };
      },
      saveCategory: async (_cafe, payload) => {
        const id = payload.id ?? `demo-cat-${Date.now()}`;
        updateState((cur) => {
          const exists = cur.categories.some((c) => c.id === id);
          return {
            ...cur,
            categories: exists
              ? cur.categories.map((c) =>
                  c.id === id ? { ...c, name: payload.name } : c
                )
              : [
                  ...cur.categories,
                  { id, name: payload.name, sort: cur.categories.length },
                ],
            items: cur.items.map((i) =>
              i.categoryId === id ? { ...i, categoryName: payload.name } : i
            ),
          };
        });
        return { ok: true, data: id };
      },
      deleteCategory: async (_cafe, categoryId) => {
        const cur = loadDemoState();
        if (cur.items.some((i) => i.categoryId === categoryId && !i.deletedAt)) {
          return { ok: false, code: 'CATEGORY_NOT_EMPTY' };
        }
        updateState((s) => ({
          ...s,
          categories: s.categories.filter((c) => c.id !== categoryId),
        }));
        return { ok: true };
      },
      saveVariant: async (_cafe, payload) => {
        const id = payload.id ?? `demo-var-${Date.now()}`;
        updateState((cur) => ({
          ...cur,
          items: cur.items.map((i) =>
            i.id === payload.itemId
              ? {
                  ...i,
                  variants: payload.id
                    ? i.variants.map((v) =>
                        v.id === payload.id
                          ? { ...v, name: payload.name, pricePaise: payload.pricePaise }
                          : v
                      )
                    : [
                        ...i.variants,
                        {
                          id,
                          name: payload.name,
                          pricePaise: payload.pricePaise,
                          sort: i.variants.length,
                          active: true,
                        },
                      ],
                }
              : i
          ),
        }));
        return { ok: true, data: id };
      },
      deleteVariant: async (_cafe, itemId, variantId) => {
        const cur = loadDemoState();
        const item = cur.items.find((i) => i.id === itemId);
        if (!item || item.variants.filter((v) => v.active).length <= 1) {
          return { ok: false, code: 'NO_VARIANT' };
        }
        updateState((s) => ({
          ...s,
          items: s.items.map((i) =>
            i.id === itemId
              ? { ...i, variants: i.variants.filter((v) => v.id !== variantId) }
              : i
          ),
        }));
        return { ok: true };
      },
      saveAddon: async (_cafe, payload) => {
        const id = payload.id ?? `demo-addon-${Date.now()}`;
        updateState((cur) => ({
          ...cur,
          items: cur.items.map((i) =>
            i.id === payload.itemId
              ? {
                  ...i,
                  addons: payload.id
                    ? i.addons.map((a) =>
                        a.id === payload.id
                          ? { ...a, name: payload.name, pricePaise: payload.pricePaise }
                          : a
                      )
                    : [
                        ...i.addons,
                        {
                          id,
                          name: payload.name,
                          pricePaise: payload.pricePaise,
                          sort: i.addons.length,
                          active: true,
                        },
                      ],
                }
              : i
          ),
        }));
        return { ok: true, data: id };
      },
      deleteAddon: async (_cafe, itemId, addonId) => {
        updateState((cur) => ({
          ...cur,
          items: cur.items.map((i) =>
            i.id === itemId
              ? { ...i, addons: i.addons.filter((a) => a.id !== addonId) }
              : i
          ),
        }));
        return { ok: true };
      },
      uploadPhoto: async (_cafe, file) => {
        const url = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ''));
          reader.onerror = () => reject(new Error('read failed'));
          reader.readAsDataURL(file);
        });
        return { ok: true, data: url };
      },
    }),
    []
  );

  const rawSalesReport = useMemo(
    () => computeDemoSalesReport(state, fromDate, toDate),
    [state, fromDate, toDate]
  );

  const localizedSalesReport = useMemo(
    () => ({
      ...rawSalesReport,
      byItem: rawSalesReport.byItem.map((i) => ({
        ...i,
        name: localizeDemoText(i.name, lang),
      })),
      byCategory: rawSalesReport.byCategory.map((c) => ({
        ...c,
        category: localizeDemoText(c.category, lang),
      })),
      byMode: rawSalesReport.byMode.map((m) => ({
        ...m,
        mode:
          m.mode === 'dine_in' || m.mode === 'pickup' || m.mode === 'delivery'
            ? getDemoModeLabel(lang, m.mode)
            : m.mode,
      })),
      byPay: rawSalesReport.byPay.map((p) => ({
        ...p,
        pay:
          p.pay === 'upi' || p.pay === 'cash'
            ? getDemoPayLabel(lang, p.pay)
            : p.pay,
      })),
      cancellations: rawSalesReport.cancellations.map((c) => ({
        ...c,
        reason: localizeDemoText(c.reason, lang),
        staffName: localizeDemoText(c.staffName, lang),
      })),
    }),
    [rawSalesReport, lang]
  );

  const suggestionsResult = useMemo(
    () => computeLocalizedDemoSuggestions(state, lang),
    [state, lang]
  );

  const localizedCategories = useMemo(
    () =>
      state.categories.map((c) => ({
        ...c,
        name: localizeDemoText(c.name, lang),
      })),
    [state.categories, lang]
  );

  const localizedMenuItems = useMemo(
    () =>
      state.items.map((it) => ({
        ...it,
        name: localizeDemoText(it.name, lang),
        description: localizeDemoText(it.description, lang),
        categoryName: localizeDemoText(it.categoryName, lang),
        variants: it.variants.map((v) => ({
          ...v,
          name: localizeDemoText(v.name, lang),
        })),
        addons: it.addons.map((a) => ({
          ...a,
          name: localizeDemoText(a.name, lang),
        })),
      })),
    [state.items, lang]
  );

  const activeOrderCount = useMemo(
    () =>
      state.orders.filter(
        (o) =>
          o.status === 'new' || o.status === 'cooking' || o.status === 'ready'
      ).length,
    [state.orders]
  );

  const pendingBookingCount = useMemo(
    () => state.bookings.filter((b) => b.status === 'pending').length,
    [state.bookings]
  );

  const notifications = useMemo(() => {
    const items: Array<{ id: string; text: string; target: TabId }> = [];
    for (const o of state.orders) {
      if (o.status === 'new' || o.status === 'ready') {
        items.push({
          id: `n-${o.id}`,
          text: `#${o.token}${
            o.tableNo ? ` · ${t(lang, 'Table {n}', { n: o.tableNo })}` : ''
          } · ${o.status === 'new' ? t(lang, 'New') : t(lang, 'Ready')}`,
          target: 'orders',
        });
      }
      if (items.length >= 4) break;
    }
    for (const b of state.bookings) {
      if (b.status === 'pending') {
        items.push({
          id: `n-${b.id}`,
          text: `${b.guestName} · ${b.bookingTime} (${t(lang, 'Pending')})`,
          target: 'bookings',
        });
      }
    }
    return items;
  }, [state.orders, state.bookings, lang]);

  const globalResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ id: string; label: string; sub: string; target: TabId }> = [];
    for (const o of state.orders) {
      const tableMatch = o.tableNo ? `table ${o.tableNo}` : '';
      if (
        String(o.token).includes(q) ||
        o.guestName.toLowerCase().includes(q) ||
        tableMatch.includes(q)
      ) {
        results.push({
          id: `sr-${o.id}`,
          label: `#${o.token} · ${o.guestName}`,
          sub: o.tableNo ? t(lang, 'Table {n}', { n: o.tableNo }) : getDemoModeLabel(lang, o.mode),
          target: 'orders',
        });
      }
      if (results.length >= 4) break;
    }
    for (const it of state.items) {
      if (it.deletedAt) continue;
      const loc = localizeDemoText(it.name, lang);
      if (
        it.name.toLowerCase().includes(q) ||
        loc.toLowerCase().includes(q)
      ) {
        results.push({
          id: `sr-${it.id}`,
          label: loc,
          sub: localizeDemoText(it.categoryName, lang),
          target: 'menu',
        });
      }
      if (results.length >= 7) break;
    }
    return results;
  }, [globalQuery, state.orders, state.items, lang]);

  const handleMoveOrder = (
    order: DemoOrder,
    nextStatus: DemoOrderStatus,
    reason?: string
  ) => {
    const res = moveDemoOrder(loadDemoState(), order.id, nextStatus, {
      code: codeInputs[order.id],
      reason,
      actor: 'Demo Staff',
    });
    if (!res.ok) {
      setToast(
        res.code === 'BAD_CODE'
          ? t(lang, 'Wrong code')
          : res.code === 'BAD_TRANSITION'
            ? t(lang, 'Already moved')
            : t(lang, 'Something went wrong')
      );
      return;
    }
    setState(res.nextState);
    if (nextStatus === 'done') {
      setCodeInputs((p) => {
        const next = { ...p };
        delete next[order.id];
        return next;
      });
    }
    setToast(t(lang, 'Saved'));
  };

  const handleMarkPaid = (orderId: string) => {
    const next = markDemoOrderPaid(loadDemoState(), orderId);
    setState(next);
    setToast(t(lang, 'Paid'));
  };

  const menuLabels = useMemo(() => {
    const keys = [
      'Prices and photos',
      'Add item',
      'Name',
      'Price',
      'Category',
      'Change photo',
      'Remove photo',
      'Description',
      'Delete item',
      'Item deleted',
      'Save',
      'Saved',
      'Undo',
      'Enter a name and a price.',
      'Try again',
      'Edit',
      'Cancel',
      'Sold out',
      'Best seller',
      'Special',
      'Veg',
      'Jain',
      'Egg',
      'Nuts',
      'Milk',
      'Yes',
      'No',
      'Not known',
      'Deleted dishes',
      'Restore',
      'Preview as guest',
      'Sizes',
      'Add-ons',
      'Categories',
      'Search',
      'All',
      'This dish was changed by someone else. Reload and try again.',
      'Move or delete items in this category first.',
      'Confirm delete?',
    ];
    const out: Record<string, string> = {};
    for (const k of keys) out[k] = t(lang, k);
    return out;
  }, [lang]);

  const salesLabels = useMemo(() => {
    const keys = [
      'Sales',
      'Sales today',
      'Last 7 days',
      'Last 30 days',
      'No orders yet',
      'Total',
      'orders',
      'average order',
      'Best sellers today',
      'Excel',
      'Custom',
      'From',
      'To',
      'Apply',
      'Total ordered',
      'Total paid',
      'Avg cook time',
      'Repeat guests',
      'min',
      'Previous period',
      'No earlier data',
      'Today vs same weekday last week',
      'Today',
      'Last week',
      'Sales by day',
      'Sales by week',
      'By hour (IST)',
      'By category',
      'By order type',
      'By payment type',
      'Cancelled orders',
      'paid',
      'Show as table',
      'Show as chart',
      'Period comparison',
      'High demand',
      'Low demand',
      'Top sellers',
      'Slow movers',
      'Sold',
      'Sample data',
    ];
    const out: Record<string, string> = {};
    for (const k of keys) out[k] = t(lang, k);
    return out;
  }, [lang]);

  const navGroups: Array<{
    heading: string;
    items: Array<{ id: TabId; label: string; badge?: number }>;
  }> = [
    {
      heading: t(lang, 'Main'),
      items: [
        { id: 'dashboard', label: t(lang, 'Dashboard') },
        { id: 'sales', label: t(lang, 'Sales') },
      ],
    },
    {
      heading: t(lang, 'Cafe'),
      items: [
        {
          id: 'orders',
          label: t(lang, 'Orders'),
          badge: activeOrderCount > 0 ? activeOrderCount : undefined,
        },
        { id: 'menu', label: t(lang, 'Prices and photos') },
        { id: 'stock', label: t(lang, 'Stock') },
        {
          id: 'bookings',
          label: t(lang, 'Bookings'),
          badge: pendingBookingCount > 0 ? pendingBookingCount : undefined,
        },
      ],
    },
    {
      heading: t(lang, 'System'),
      items: [
        { id: 'settings', label: t(lang, 'Settings') },
        { id: 'team', label: t(lang, 'Staff') },
      ],
    },
  ];

  const selectTab = (nextTab: TabId) => {
    setTab(nextTab);
    setMobileMenuOpen(false);
    setNotifOpen(false);
    setGlobalQuery('');
  };

  return (
    <div
      style={DEMO_THEME_VARS[theme]}
      data-demo-theme={theme}
      className="min-h-screen overflow-x-hidden bg-[var(--bg)] text-[var(--ink)]"
    >
      {/* Top Demo Banner */}
      <div className="border-b border-[var(--line)] bg-[var(--soft2)] px-4 py-2 text-xs text-[var(--ink)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">
            {t(lang, 'Demo mode — changes stay in this browser')}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {(['en', 'hi', 'mr'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                aria-pressed={lang === l}
                className={`min-h-[44px] rounded-lg px-3 py-1 font-bold uppercase ${
                  lang === l
                    ? 'bg-[var(--main)] text-[var(--onmain)]'
                    : 'border border-[var(--line)] bg-[var(--card)] text-[var(--ink)]'
                }`}
              >
                {l}
              </button>
            ))}
            <button
              type="button"
              onClick={() => toggleTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-pressed={theme === 'light'}
              className="min-h-[44px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-3 py-1 font-semibold text-[var(--ink)]"
            >
              {t(lang, 'Theme')}:{' '}
              {theme === 'light' ? t(lang, 'Light') : t(lang, 'Dark')}
            </button>
            <button
              type="button"
              onClick={() => {
                setState(resetDemoState());
                setCodeInputs({});
                setToast(t(lang, 'Demo data reset'));
              }}
              className="min-h-[44px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-3 py-1 font-semibold text-[var(--ink)]"
            >
              {t(lang, 'Reset demo data')}
            </button>
            <Link
              href="/demo/cafes"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-[var(--acc)] px-3 py-1 font-bold text-[var(--onacc)]"
            >
              {t(lang, 'Guest view')}
            </Link>
            {authed && (
              <button
                type="button"
                onClick={handleSignOut}
                className="min-h-[44px] rounded-lg border border-[var(--line)] bg-[var(--card)] px-3 py-1 font-semibold text-[var(--ink)]"
              >
                {t(lang, 'Sign out')}
              </button>
            )}
          </div>
        </div>
      </div>

      {!authed ? (
        <main className="mx-auto max-w-md p-6 pt-12">
          <Card className="space-y-4 border-[var(--line)] bg-[var(--card)]">
            <h1 className="text-2xl font-bold">{t(lang, 'Demo Admin')}</h1>
            <p className="text-xs text-[var(--mut)]">
              Demo login: <code>admin</code> / <code>admin123</code>
            </p>
            <form onSubmit={handleLogin} className="space-y-3">
              <input
                type="text"
                value={user}
                onChange={(e) => setUser(e.target.value)}
                placeholder={t(lang, 'Username')}
                aria-label={t(lang, 'Username')}
                className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-base"
              />
              <input
                type="password"
                value={pass}
                onChange={(e) => setPass(e.target.value)}
                placeholder={t(lang, 'Password')}
                aria-label={t(lang, 'Password')}
                className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-base"
              />
              {loginErr && (
                <p role="alert" className="text-sm font-semibold text-rose-600">
                  {loginErr}
                </p>
              )}
              <Button variant="accent" type="submit" className="w-full">
                {t(lang, 'Sign in')}
              </Button>
            </form>
          </Card>
        </main>
      ) : (
        <div className="mx-auto flex max-w-7xl">
          {/* Desktop Sidebar (Beanora-inspired grouped sidebar, collapsible) */}
          <aside
            aria-label={t(lang, 'Cafe')}
            className={`hidden shrink-0 flex-col border-r border-[var(--line)] bg-[var(--card)] p-3 lg:flex ${
              sidebarCollapsed ? 'w-24' : 'w-64'
            }`}
          >
            <div className="mb-4 flex items-center justify-between gap-2 px-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <img
                  src={DEMO_THEME_CAFE_META[theme].heroPhoto}
                  alt={DEMO_THEME_CAFE_META[theme].discAlt}
                  className="h-9 w-9 shrink-0 rounded-full border border-[var(--line)] object-cover"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[var(--main)]">
                    {DEMO_THEME_CAFE_META[theme].cafeName}
                  </p>
                  {!sidebarCollapsed && (
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--mut)]">
                      {t(lang, 'Demo Admin')}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSidebarCollapsed((v) => !v)}
                aria-label={t(lang, 'Open sidebar')}
                className="min-h-[36px] min-w-[36px] rounded-lg border border-[var(--line)] bg-[var(--bg)] text-xs font-bold"
              >
                {sidebarCollapsed ? '→' : '←'}
              </button>
            </div>

            <div className="space-y-4">
              {navGroups.map((group) => (
                <div key={group.heading} className="space-y-1">
                  {!sidebarCollapsed && (
                    <p className="px-2.5 text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
                      {group.heading}
                    </p>
                  )}
                  <div className="space-y-1">
                    {group.items.map((item) => (
                        <button
                        key={item.id}
                        type="button"
                        aria-label={
                          item.badge !== undefined && !sidebarCollapsed
                            ? `${item.label} ${item.badge}`
                            : item.label
                        }
                        onClick={() => selectTab(item.id)}
                        className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-3 text-left text-sm font-semibold ${
                          tab === item.id
                            ? 'bg-[var(--main)] text-[var(--onmain)]'
                            : 'text-[var(--ink)] hover:bg-[var(--soft2)]'
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                        {item.badge !== undefined && !sidebarCollapsed && (
                          <span className="rounded-full bg-[var(--acc)] px-2 py-0.5 text-[11px] font-bold text-[var(--onacc)]">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </aside>

          {/* Mobile Drawer */}
          {mobileMenuOpen && (
            <div
              className="fixed inset-0 z-50 flex bg-black/60 lg:hidden"
              role="dialog"
              aria-modal="true"
            >
              <aside className="flex h-full w-64 flex-col border-r border-[var(--line)] bg-[var(--card)] p-4">
                <div className="mb-4 flex items-center justify-between">
                  <span className="font-bold text-[var(--main)]">
                    {t(lang, 'Demo Cafe')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="min-h-[40px] rounded-lg border border-[var(--line)] px-3 text-xs font-semibold"
                  >
                    {t(lang, 'Close')}
                  </button>
                </div>
                <div className="space-y-4 overflow-y-auto">
                  {navGroups.map((group) => (
                    <div key={group.heading} className="space-y-1">
                      <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-[var(--mut)]">
                        {group.heading}
                      </p>
                      {group.items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => selectTab(item.id)}
                          className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 text-left text-sm font-semibold ${
                            tab === item.id
                              ? 'bg-[var(--main)] text-[var(--onmain)]'
                              : 'text-[var(--ink)] hover:bg-[var(--soft2)]'
                          }`}
                        >
                          <span>{item.label}</span>
                          {item.badge !== undefined && (
                            <span className="rounded-full bg-[var(--acc)] px-2 py-0.5 text-[11px] font-bold text-[var(--onacc)]">
                              {item.badge}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              </aside>
              <div
                className="flex-1"
                onClick={() => setMobileMenuOpen(false)}
                aria-hidden="true"
              />
            </div>
          )}

          {/* Main Column */}
          <div className="min-w-0 flex-1 space-y-5 p-4">
            {/* Sub-header: Drawer Toggle + Global Search (Ctrl+K) + Notifications */}
            <div className="relative flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-2.5">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label={t(lang, 'Open sidebar')}
                  className="min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm font-semibold lg:hidden"
                >
                  ☰
                </button>
                <div className="relative min-w-0 flex-1">
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={globalQuery}
                    onChange={(e) => setGlobalQuery(e.target.value)}
                    placeholder={t(lang, 'Search orders, dishes, tables...')}
                    aria-label={t(lang, 'Search orders, dishes, tables...')}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-base text-[var(--ink)]"
                  />
                  {globalResults.length > 0 && (
                    <div className="absolute left-0 right-0 top-12 z-40 rounded-xl border border-[var(--line)] bg-[var(--card)] p-2 shadow-xl">
                      {globalResults.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => selectTab(r.target)}
                          className="flex min-h-[44px] w-full items-center justify-between rounded-lg px-3 text-left text-xs hover:bg-[var(--soft2)]"
                        >
                          <span className="font-semibold text-[var(--ink)]">
                            {r.label}
                          </span>
                          <span className="text-[var(--mut)]">{r.sub}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="relative flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-expanded={notifOpen}
                  aria-label={
                    notifications.length > 0
                      ? `${t(lang, 'Notifications')} ${notifications.length}`
                      : t(lang, 'Notifications')
                  }
                  className="relative min-h-[44px] rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 text-sm font-semibold"
                >
                  🔔{' '}
                  {notifications.length > 0 && (
                    <span className="ml-1 rounded-full bg-[var(--acc)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--onacc)]">
                      {notifications.length}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 top-12 z-40 w-72 rounded-xl border border-[var(--line)] bg-[var(--card)] p-3 shadow-xl">
                    <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--mut)]">
                      {t(lang, 'Notifications')}
                    </p>
                    {notifications.length === 0 ? (
                      <p className="text-xs text-[var(--mut)]">
                        {t(lang, 'No notifications')}
                      </p>
                    ) : (
                      <div className="space-y-1">
                        {notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => selectTab(n.target)}
                            className="flex min-h-[40px] w-full items-center rounded-lg bg-[var(--bg)] px-2.5 text-left text-xs font-medium hover:bg-[var(--soft2)]"
                          >
                            {n.text}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Mobile/Compact quick tab pills (ensures every view is 1 tap on 360px) */}
            <nav className="flex flex-wrap gap-2 lg:hidden">
              {(
                [
                  ['dashboard', t(lang, 'Dashboard')],
                  ['orders', t(lang, 'Orders')],
                  ['sales', t(lang, 'Sales')],
                  ['stock', t(lang, 'Stock')],
                  ['menu', t(lang, 'Prices and photos')],
                  ['bookings', t(lang, 'Bookings')],
                  ['settings', t(lang, 'Settings')],
                  ['team', t(lang, 'Staff')],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => selectTab(id)}
                  className={`min-h-[44px] rounded-xl px-3.5 text-sm font-semibold ${
                    tab === id
                      ? 'bg-[var(--main)] text-[var(--onmain)]'
                      : 'border border-[var(--line)] bg-[var(--card)] text-[var(--ink)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>

            {tab === 'dashboard' && (
              <DemoDashboardTab
                state={state}
                lang={lang}
                theme={theme}
                onOpenSalesTab={() => selectTab('sales')}
                onOpenOrdersTab={() => selectTab('orders')}
                onOpenMenuTab={() => selectTab('menu')}
                onOpenBookingsTab={() => selectTab('bookings')}
                onMoveOrder={handleMoveOrder}
              />
            )}

            {tab === 'orders' && (
              <DemoOrdersTab
                orders={state.orders}
                lang={lang}
                codeInputs={codeInputs}
                onCodeInputChange={(orderId, val) =>
                  setCodeInputs((p) => ({ ...p, [orderId]: val }))
                }
                onMoveOrder={handleMoveOrder}
                onMarkPaid={handleMarkPaid}
                onInvalidCancelReason={() =>
                  setToast(t(lang, 'Enter a cancel reason.'))
                }
              />
            )}

            {tab === 'menu' && (
              <MenuEditor
                cafeSlug="demo"
                lang={lang}
                categories={localizedCategories}
                initialItems={localizedMenuItems}
                labels={menuLabels}
                previewHref="/demo"
                adapter={menuAdapter}
              />
            )}

            {tab === 'stock' && (
              <div className="grid gap-3 sm:grid-cols-2">
                {state.items
                  .filter((i) => !i.deletedAt)
                  .map((item) => (
                    <Card
                      key={item.id}
                      className="flex items-center justify-between gap-3 border-[var(--line)] bg-[var(--card)]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {item.photo && (
                          <img
                            src={item.photo}
                            alt={localizeDemoText(item.name, lang)}
                            className="h-12 w-12 shrink-0 rounded-xl object-cover"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-semibold">
                            {localizeDemoText(item.name, lang)}
                          </p>
                          <p className="text-xs text-[var(--mut)]">
                            {localizeDemoText(item.categoryName, lang)}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant={item.soldOut ? 'danger' : 'primary'}
                        onClick={() => {
                          updateState((cur) => ({
                            ...cur,
                            items: cur.items.map((i) =>
                              i.id === item.id
                                ? { ...i, soldOut: !i.soldOut }
                                : i
                            ),
                          }));
                          setToast(t(lang, 'Saved'));
                        }}
                      >
                        {item.soldOut
                          ? t(lang, 'Sold out')
                          : t(lang, 'Available')}
                      </Button>
                    </Card>
                  ))}
              </div>
            )}

            {tab === 'bookings' && (
              <div className="space-y-3">
                {state.bookings.length === 0 ? (
                  <Card className="border-[var(--line)] bg-[var(--card)] py-8 text-center text-sm text-[var(--mut)]">
                    {t(lang, 'No bookings yet')}
                  </Card>
                ) : (
                  state.bookings.map((b) => (
                    <Card
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-2 border-[var(--line)] bg-[var(--card)]"
                    >
                      <div>
                        <p className="font-bold">
                          {b.guestName} ({b.partySize})
                        </p>
                        <p className="text-xs text-[var(--mut)]">
                          {b.bookingTime} ·{' '}
                          {getDemoBookingStatusLabel(lang, b.status)}
                        </p>
                      </div>
                      {b.status === 'pending' && (
                        <div className="flex gap-2">
                          <Button
                            variant="accent"
                            onClick={() => {
                              updateState((cur) => ({
                                ...cur,
                                bookings: cur.bookings.map((bk) =>
                                  bk.id === b.id
                                    ? { ...bk, status: 'confirmed' }
                                    : bk
                                ),
                              }));
                              setToast(t(lang, 'Confirmed'));
                            }}
                          >
                            {t(lang, 'Confirm')}
                          </Button>
                          <Button
                            variant="danger"
                            onClick={() => {
                              updateState((cur) => ({
                                ...cur,
                                bookings: cur.bookings.map((bk) =>
                                  bk.id === b.id
                                    ? { ...bk, status: 'declined' }
                                    : bk
                                ),
                              }));
                              setToast(t(lang, 'Declined'));
                            }}
                          >
                            {t(lang, 'Decline')}
                          </Button>
                        </div>
                      )}
                    </Card>
                  ))
                )}
              </div>
            )}

            {tab === 'settings' && (
              <Card className="space-y-4 border-[var(--line)] bg-[var(--card)]">
                <h2 className="text-lg font-bold">{t(lang, 'Settings')}</h2>
                <div className="space-y-2">
                  <label className="flex min-h-[44px] items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={state.settings.takingOrders}
                      onChange={(e) => {
                        updateState((cur) => ({
                          ...cur,
                          settings: {
                            ...cur.settings,
                            takingOrders: e.target.checked,
                          },
                        }));
                        setToast(t(lang, 'Saved'));
                      }}
                    />
                    {t(lang, 'Take orders')}
                  </label>
                  <label className="flex min-h-[44px] items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={state.settings.offerDelivery}
                      onChange={(e) => {
                        updateState((cur) => ({
                          ...cur,
                          settings: {
                            ...cur.settings,
                            offerDelivery: e.target.checked,
                          },
                        }));
                        setToast(t(lang, 'Saved'));
                      }}
                    />
                    {t(lang, 'Offer delivery')}
                  </label>
                </div>
                <div className="space-y-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3 text-sm">
                  <p className="font-semibold text-[var(--ink)]">
                    {t(lang, 'Cafe theme')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(['dark', 'light'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => toggleTheme(m)}
                        className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-sm font-semibold ${
                          theme === m
                            ? 'bg-[var(--main)] text-[var(--onmain)]'
                            : 'border border-[var(--line)] bg-[var(--card)] text-[var(--ink)]'
                        }`}
                      >
                        <img
                          src={DEMO_THEME_CAFE_META[m].heroPhoto}
                          alt={DEMO_THEME_CAFE_META[m].discAlt}
                          className="h-6 w-6 rounded-full object-cover"
                        />
                        <span>{t(lang, DEMO_THEME_CAFE_META[m].badgeKey)}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3 text-xs text-[var(--mut)]">
                  <p className="font-semibold text-[var(--ink)]">
                    {t(lang, 'UPI')}
                  </p>
                  <p className="mt-1">
                    {t(lang, 'UPI payment is off in the demo')}
                  </p>
                </div>
                <div className="pt-1">
                  <Button
                    variant="primary"
                    onClick={() => {
                      setState(resetDemoState());
                      setToast(t(lang, 'Demo data reset'));
                    }}
                  >
                    {t(lang, 'Reset demo data')}
                  </Button>
                </div>
              </Card>
            )}

            {tab === 'sales' && (
              <div className="space-y-6">
                <DemoAiAssistantCard state={state} lang={lang} />

                <SuggestionsCard
                  result={suggestionsResult}
                  labels={{
                    title: t(lang, 'Suggestions'),
                    notEnough: t(lang, 'Not enough orders yet'),
                    needThreshold: t(
                      lang,
                      'Need at least 30 orders over 14 days'
                    ),
                  }}
                />

                <SalesDashboard
                  cafeSlug="demo"
                  lang={lang}
                  range={salesRange}
                  report={localizedSalesReport}
                  labels={salesLabels}
                  basePath="/demo/admin"
                  isSample
                  onRangeChange={(nextRange, f, tVal) => {
                    setSalesRange(nextRange);
                    if (nextRange === 'today') {
                      setFromDate(today);
                      setToDate(today);
                    } else if (nextRange === '7d') {
                      setFromDate(shiftIst(today, -6));
                      setToDate(today);
                    } else if (nextRange === '30d') {
                      setFromDate(shiftIst(today, -29));
                      setToDate(today);
                    } else if (nextRange === 'custom' && f && tVal && f <= tVal) {
                      setFromDate(f);
                      setToDate(tVal);
                    }
                  }}
                  onDownloadCsv={() => {
                    const rows: Array<Array<string | number>> = [];
                    for (const d of localizedSalesReport.byDay) {
                      rows.push([
                        'By day',
                        d.day,
                        d.orders,
                        (d.totalPaise / 100).toFixed(2),
                      ]);
                    }
                    for (const i of localizedSalesReport.byItem) {
                      rows.push([
                        'By item',
                        i.name,
                        i.qty,
                        (i.totalPaise / 100).toFixed(2),
                      ]);
                    }
                    const csv = toCsv(
                      ['Section', 'Label', 'Count', 'Total INR'],
                      rows
                    );
                    downloadBlob(
                      new Blob([csv], { type: 'text/csv;charset=utf-8' }),
                      `demo-sales-${fromDate}-to-${toDate}.csv`
                    );
                  }}
                  onDownloadExcel={async () => {
                    const sheets = buildSalesWorkbookData(localizedSalesReport, {
                      isSample: true,
                    });
                    const blob = await writeXlsxFile(
                      sheets as unknown as Parameters<typeof writeXlsxFile>[0]
                    ).toBlob();
                    downloadBlob(
                      blob,
                      `demo-sales-${fromDate}-to-${toDate}.xlsx`
                    );
                  }}
                />
              </div>
            )}

            {tab === 'team' && (
              <Card className="space-y-3 border-[var(--line)] bg-[var(--card)]">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold">{t(lang, 'Staff')}</h2>
                  <span className="text-xs text-[var(--mut)]">
                    {t(lang, 'View only')}
                  </span>
                </div>
                <div className="space-y-2">
                  {state.team.map((m) => (
                    <div
                      key={m.name}
                      className="flex items-center justify-between rounded-xl bg-[var(--bg)] p-3 text-sm"
                    >
                      <span className="font-semibold">
                        {localizeDemoText(m.name, lang)}
                      </span>
                      <span className="text-xs uppercase text-[var(--mut)]">
                        {getDemoRoleLabel(lang, m.role)}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>
        </div>
      )}

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
