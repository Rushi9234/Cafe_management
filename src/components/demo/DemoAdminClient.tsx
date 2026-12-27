'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import writeXlsxFile from 'write-excel-file/browser';
import { MenuEditor, type MenuEditorAdapter } from '@/components/staff/MenuEditor';
import { SalesDashboard } from '@/components/staff/SalesDashboard';
import { SuggestionsCard } from '@/components/staff/SuggestionsCard';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Toast } from '@/components/ui/Toast';
import { toCsv } from '@/lib/csv';
import { todayIstDate } from '@/lib/dates';
import {
  answerDemoQuestion,
  authenticateDemoAccount,
  computeDemoSalesReport,
  computeDemoSuggestions,
  createSeedDemoState,
  DEMO_ACCOUNTS,
  loadDemoState,
  resetDemoState,
  saveDemoState,
  subscribeDemoState,
  type DemoOrder,
  type DemoProfileId,
  type DemoState,
} from '@/lib/demo-store';
import { t, type Lang } from '@/lib/i18n';
import { formatPaise } from '@/lib/money';
import { buildSalesWorkbookData } from '@/lib/sales-export';

const DEMO_SESSION_KEY = 'alandi_demo_admin_profile';

type TabId =
  | 'orders'
  | 'menu'
  | 'stock'
  | 'bookings'
  | 'settings'
  | 'sales'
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
  const [profile, setProfile] = useState<DemoProfileId | null>(null);
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [loginErr, setLoginErr] = useState<string | null>(null);

  const activeProfile: DemoProfileId = profile ?? 'admin';
  const [state, setState] = useState<DemoState>(() => createSeedDemoState(new Date(), 'admin'));
  const [tab, setTab] = useState<TabId>('orders');
  const [toast, setToast] = useState<string | null>(null);
  const [codeInputs, setCodeInputs] = useState<Record<string, string>>({});

  // Sales range state
  const today = todayIstDate();
  const [salesRange, setSalesRange] = useState<'today' | '7d' | '30d' | 'custom'>('30d');
  const [fromDate, setFromDate] = useState(() => shiftIst(today, -29));
  const [toDate, setToDate] = useState(today);

  // Demo AI question
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState<ReturnType<typeof answerDemoQuestion> | null>(null);

  useEffect(() => {
    let resolved: DemoProfileId = profile ?? 'admin';
    queueMicrotask(() => {
      try {
        const saved = window.sessionStorage.getItem(DEMO_SESSION_KEY);
        if (saved === '0' || saved === 'admin') {
          resolved = saved;
          setProfile(saved);
        }
      } catch {
        // ignore
      }
      setState(loadDemoState(resolved));
    });
    return subscribeDemoState((next) => setState(next), activeProfile);
  }, [activeProfile, profile]);

  const updateState = (updater: (cur: DemoState) => DemoState) => {
    const next = updater(loadDemoState(activeProfile));
    saveDemoState(next, activeProfile);
    setState(next);
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const matched = authenticateDemoAccount(user, pass);
    if (matched) {
      setProfile(matched);
      setState(loadDemoState(matched));
      setLoginErr(null);
      try {
        window.sessionStorage.setItem(DEMO_SESSION_KEY, matched);
      } catch {
        // ignore
      }
    } else {
      setLoginErr(t(lang, 'Invalid demo credentials'));
    }
  };

  const handleLogout = () => {
    setProfile(null);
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
        updateState((cur) => ({
          ...cur,
          items: cur.items.map((i) =>
            i.id === itemId
              ? { ...i, deletedAt: restore ? null : new Date().toISOString() }
              : i
          ),
        }));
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
          };
        });
        return { ok: true, data: id };
      },
      deleteCategory: async (_cafe, categoryId) => {
        const cur = loadDemoState(activeProfile);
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
        const cur = loadDemoState(activeProfile);
        const item = cur.items.find((i) => i.id === itemId);
        if (!item || item.variants.length <= 1) {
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

  const salesReport = useMemo(
    () => computeDemoSalesReport(state, fromDate, toDate),
    [state, fromDate, toDate]
  );

  const suggestionsResult = useMemo(
    () => computeDemoSuggestions(state),
    [state]
  );

  const moveOrder = (order: DemoOrder, nextStatus: DemoOrder['status']) => {
    const nowIso = new Date().toISOString();
    if (nextStatus === 'done') {
      const entered = (codeInputs[order.id] ?? '').trim();
      if (entered !== order.code) {
        setToast(t(lang, 'Wrong 4-digit code'));
        return;
      }
    }
    updateState((cur) => ({
      ...cur,
      orders: cur.orders.map((o) =>
        o.id === order.id
          ? {
              ...o,
              status: nextStatus,
              cookingAt:
                nextStatus === 'cooking' ? o.cookingAt ?? nowIso : o.cookingAt,
              readyAt: nextStatus === 'ready' ? o.readyAt ?? nowIso : o.readyAt,
              cancelledAt: nextStatus === 'cancelled' ? nowIso : o.cancelledAt,
              cancelReason:
                nextStatus === 'cancelled' ? 'Cancelled in demo' : o.cancelReason,
              cancelledBy: nextStatus === 'cancelled' ? 'Demo Admin' : o.cancelledBy,
            }
          : o
      ),
    }));
    setToast(t(lang, 'Saved'));
  };

  const markPaid = (orderId: string) => {
    updateState((cur) => ({
      ...cur,
      orders: cur.orders.map((o) =>
        o.id === orderId && !o.paidAt
          ? { ...o, paidAt: new Date().toISOString() }
          : o
      ),
    }));
    setToast(t(lang, 'Saved'));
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
      'Sample data',
    ];
    const out: Record<string, string> = {};
    for (const k of keys) out[k] = t(lang, k);
    return out;
  }, [lang]);

  return (
    <div className="min-h-screen bg-[#14100e] text-[#fff7ee]">
      <div className="border-b border-amber-500/40 bg-amber-950/70 px-4 py-2 text-xs text-amber-200">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">
            {t(lang, 'Demo mode — changes stay in this browser')}
            {profile ? ` · ${DEMO_ACCOUNTS[profile].displayName}` : ''}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {(['en', 'hi', 'mr'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`rounded-lg px-2 py-1 font-bold uppercase ${
                  lang === l ? 'bg-[#ffc21a] text-[#14100e]' : 'bg-[#211a16]'
                }`}
              >
                {l}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setState(resetDemoState(activeProfile));
                setToast(t(lang, 'Reset demo data'));
              }}
              className="rounded-lg border border-amber-400/50 px-2.5 py-1 font-semibold hover:bg-amber-900/50"
            >
              {t(lang, 'Reset demo data')}
            </button>
            {profile && (
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg border border-amber-400/50 px-2.5 py-1 font-semibold hover:bg-amber-900/50"
              >
                {t(lang, 'Sign out')}
              </button>
            )}
            <Link
              href={`/demo?profile=${activeProfile}`}
              className="rounded-lg bg-[#e3a857] px-2.5 py-1 font-bold text-[#14100e]"
            >
              {t(lang, 'Guest view')}
            </Link>
          </div>
        </div>
      </div>

      {!profile ? (
        <main className="mx-auto max-w-md p-6 pt-12">
          <Card className="space-y-4 border-[#43362e] bg-[#211a16]">
            <h1 className="text-2xl font-bold">{t(lang, 'Demo Admin')}</h1>
            <div className="space-y-1 rounded-xl bg-[#14100e] p-3 text-xs text-[#cdbcae]">
              <p>
                <strong>Rushikesh kedar:</strong> ID <code>0</code> / Pass{' '}
                <code>123456</code>
              </p>
              <p>
                <strong>Admin:</strong> ID <code>admin</code> / Pass{' '}
                <code>admin123</code>
              </p>
            </div>
            <form onSubmit={handleLogin} className="space-y-3">
              <input
                type="text"
                value={user}
                onChange={(e) => setUser(e.target.value)}
                placeholder={t(lang, 'Username')}
                aria-label={t(lang, 'Username')}
                className="min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3"
              />
              <input
                type="password"
                value={pass}
                onChange={(e) => setPass(e.target.value)}
                placeholder={t(lang, 'Password')}
                aria-label={t(lang, 'Password')}
                className="min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3"
              />
              {loginErr && (
                <p className="text-sm font-semibold text-rose-400">{loginErr}</p>
              )}
              <Button variant="accent" type="submit" className="w-full">
                {t(lang, 'Sign in')}
              </Button>
            </form>
          </Card>
        </main>
      ) : (
        <main className="mx-auto max-w-6xl space-y-6 p-4">
          <nav className="flex flex-wrap gap-2">
            {(
              [
                ['orders', t(lang, 'Orders')],
                ['menu', t(lang, 'Prices and photos')],
                ['stock', t(lang, 'Stock')],
                ['bookings', t(lang, 'Bookings')],
                ['settings', t(lang, 'Settings')],
                ['sales', t(lang, 'Sales')],
                ['team', t(lang, 'Staff')],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`min-h-[44px] rounded-xl px-4 text-sm font-semibold ${
                  tab === id
                    ? 'bg-[#ffc21a] text-[#14100e]'
                    : 'border border-[#43362e] bg-[#211a16] text-[#fff7ee]'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {tab === 'orders' && (
            <div className="space-y-3">
              {state.orders.slice(0, 15).map((o) => (
                <Card
                  key={o.id}
                  className="space-y-2 border-[#43362e] bg-[#211a16]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold">#{o.token}</span> · {o.mode} ·{' '}
                      <span className="text-[#ffc21a]">{o.status}</span>
                      <p className="text-xs text-[#cdbcae]">
                        {o.guestName} · {formatPaise(o.totalPaise, lang)} ·{' '}
                        {o.payMethod.toUpperCase()} {o.paidAt ? `(${t(lang, 'paid')})` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {!o.paidAt && o.status !== 'cancelled' && (
                        <Button variant="primary" onClick={() => markPaid(o.id)}>
                          {t(lang, 'Mark paid')}
                        </Button>
                      )}
                      {o.status === 'new' && (
                        <Button
                          variant="accent"
                          onClick={() => moveOrder(o, 'accepted')}
                        >
                          {t(lang, 'Accept')}
                        </Button>
                      )}
                      {o.status === 'accepted' && (
                        <Button
                          variant="accent"
                          onClick={() => moveOrder(o, 'cooking')}
                        >
                          {t(lang, 'Start cooking')}
                        </Button>
                      )}
                      {o.status === 'cooking' && (
                        <Button
                          variant="accent"
                          onClick={() => moveOrder(o, 'ready')}
                        >
                          {t(lang, 'Ready')}
                        </Button>
                      )}
                      {o.status === 'ready' && (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            maxLength={4}
                            value={codeInputs[o.id] ?? ''}
                            onChange={(e) =>
                              setCodeInputs((p) => ({
                                ...p,
                                [o.id]: e.target.value,
                              }))
                            }
                            placeholder={o.code}
                            aria-label="4-digit code"
                            className="min-h-[44px] w-20 rounded-xl border border-[#43362e] bg-[#14100e] px-2 text-center"
                          />
                          <Button
                            variant="accent"
                            onClick={() => moveOrder(o, 'done')}
                          >
                            {t(lang, 'Hand over')}
                          </Button>
                        </div>
                      )}
                      {(o.status === 'new' || o.status === 'accepted') && (
                        <Button
                          variant="danger"
                          onClick={() => moveOrder(o, 'cancelled')}
                        >
                          {t(lang, 'Cancel')}
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {tab === 'menu' && (
            <MenuEditor
              cafeSlug="demo"
              lang={lang}
              categories={state.categories}
              initialItems={state.items}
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
                    className="flex items-center justify-between border-[#43362e] bg-[#211a16]"
                  >
                    <span className="font-semibold">{item.name}</span>
                    <Button
                      variant={item.soldOut ? 'danger' : 'primary'}
                      onClick={() => {
                        updateState((cur) => ({
                          ...cur,
                          items: cur.items.map((i) =>
                            i.id === item.id ? { ...i, soldOut: !i.soldOut } : i
                          ),
                        }));
                      }}
                    >
                      {item.soldOut ? t(lang, 'Sold out') : t(lang, 'Available')}
                    </Button>
                  </Card>
                ))}
            </div>
          )}

          {tab === 'bookings' && (
            <div className="space-y-3">
              {state.bookings.map((b) => (
                <Card
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-[#43362e] bg-[#211a16]"
                >
                  <div>
                    <p className="font-bold">
                      {b.guestName} ({b.partySize})
                    </p>
                    <p className="text-xs text-[#cdbcae]">
                      {b.bookingTime} · {b.status}
                    </p>
                  </div>
                  {b.status === 'pending' && (
                    <div className="flex gap-2">
                      <Button
                        variant="accent"
                        onClick={() =>
                          updateState((cur) => ({
                            ...cur,
                            bookings: cur.bookings.map((bk) =>
                              bk.id === b.id ? { ...bk, status: 'confirmed' } : bk
                            ),
                          }))
                        }
                      >
                        {t(lang, 'Confirm')}
                      </Button>
                      <Button
                        variant="danger"
                        onClick={() =>
                          updateState((cur) => ({
                            ...cur,
                            bookings: cur.bookings.map((bk) =>
                              bk.id === b.id ? { ...bk, status: 'declined' } : bk
                            ),
                          }))
                        }
                      >
                        {t(lang, 'Decline')}
                      </Button>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}

          {tab === 'settings' && (
            <Card className="space-y-3 border-[#43362e] bg-[#211a16]">
              <h2 className="text-lg font-bold">{t(lang, 'Settings')}</h2>
              <label className="flex min-h-[44px] items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={state.settings.takingOrders}
                  onChange={(e) =>
                    updateState((cur) => ({
                      ...cur,
                      settings: {
                        ...cur.settings,
                        takingOrders: e.target.checked,
                      },
                    }))
                  }
                />
                {t(lang, 'Taking orders')}
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs">
                  <span className="text-[#cdbcae]">UPI ID</span>
                  <input
                    type="text"
                    value={state.settings.upiId}
                    onChange={(e) =>
                      updateState((cur) => ({
                        ...cur,
                        settings: { ...cur.settings, upiId: e.target.value },
                      }))
                    }
                    className="min-h-[44px] w-full rounded-xl border border-[#43362e] bg-[#14100e] px-3 text-sm"
                  />
                </label>
              </div>
            </Card>
          )}

          {tab === 'sales' && (
            <div className="space-y-6">
              <Card className="space-y-3 border-[#43362e] bg-[#211a16]">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold">{t(lang, 'Ask your data')}</h2>
                  <span className="rounded-full bg-amber-900/70 px-2.5 py-0.5 text-xs font-semibold text-amber-200">
                    {t(lang, 'Sample data')}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={aiQuestion}
                    onChange={(e) => setAiQuestion(e.target.value)}
                    placeholder={t(lang, 'What sold best this week?')}
                    className="min-h-[44px] flex-1 rounded-xl border border-[#43362e] bg-[#14100e] px-3"
                  />
                  <Button
                    variant="accent"
                    onClick={() =>
                      setAiAnswer(
                        answerDemoQuestion(
                          state,
                          aiQuestion || 'What sold best this week?'
                        )
                      )
                    }
                  >
                    {t(lang, 'Ask')}
                  </Button>
                </div>
                {aiAnswer && (
                  <div className="space-y-2 rounded-xl bg-[#14100e] p-3 text-sm">
                    <p className="text-xs text-[#cdbcae]">
                      {aiAnswer.dateRange} · {aiAnswer.reportName}
                    </p>
                    <p className="font-semibold">{aiAnswer.answer}</p>
                    {aiAnswer.rows.length > 0 && (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-[#43362e] text-[#cdbcae]">
                              {Object.keys(aiAnswer.rows[0]).map((k) => (
                                <th key={k} className="py-1 pr-3">
                                  {k}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {aiAnswer.rows.map((r, idx) => (
                              <tr key={idx} className="border-b border-[#43362e]/40">
                                {Object.values(r).map((v, cIdx) => (
                                  <td key={cIdx} className="py-1 pr-3">
                                    {String(v)}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </Card>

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
                report={salesReport}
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
                  for (const d of salesReport.byDay) {
                    rows.push(['By day', d.day, d.orders, (d.totalPaise / 100).toFixed(2)]);
                  }
                  for (const i of salesReport.byItem) {
                    rows.push(['By item', i.name, i.qty, (i.totalPaise / 100).toFixed(2)]);
                  }
                  const csv = toCsv(['Section', 'Label', 'Count', 'Total INR'], rows);
                  downloadBlob(
                    new Blob([csv], { type: 'text/csv;charset=utf-8' }),
                    `demo-sales-${fromDate}-to-${toDate}.csv`
                  );
                }}
                onDownloadExcel={async () => {
                  const sheets = buildSalesWorkbookData(salesReport, {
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
            <Card className="space-y-3 border-[#43362e] bg-[#211a16]">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">{t(lang, 'Staff')}</h2>
                <span className="text-xs text-[#cdbcae]">
                  {t(lang, 'View only')}
                </span>
              </div>
              <div className="space-y-2">
                {state.team.map((m) => (
                  <div
                    key={m.name}
                    className="flex items-center justify-between rounded-xl bg-[#14100e] p-3 text-sm"
                  >
                    <span className="font-semibold">{m.name}</span>
                    <span className="text-xs uppercase text-[#cdbcae]">
                      {m.role}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </main>
      )}

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
