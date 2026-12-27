'use client';

import Image from 'next/image';
import { useMemo, useState, type MouseEvent } from 'react';
import { formatPaise } from '@/lib/money';
import type { Lang } from '@/lib/i18n';
import type { CafeMenuData, MenuItem } from '@/server/menu';
import type { CafeTheme } from '@/themes/types';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Sheet } from '@/components/ui/Sheet';
import { Toast } from '@/components/ui/Toast';
import { TopBar } from '@/components/ui/TopBar';
import { BottomBar } from '@/components/ui/BottomBar';
import { Splash } from '@/components/motion/Splash';
import { SpinningDisc } from '@/components/motion/SpinningDisc';
import { FloatingToppings } from '@/components/motion/FloatingToppings';
import { DripDivider } from '@/components/motion/DripDivider';
import { Marquee } from '@/components/motion/Marquee';
import { FlyToCart, type FlyRequest } from '@/components/motion/FlyToCart';

export interface CafeShowcaseProps {
  theme: CafeTheme;
  menu: CafeMenuData;
  lang: Lang;
  labels: {
    skip: string;
    language: string;
    menu: string;
    cart: string;
    orders: string;
    visit: string;
    allCafes: string;
    tagline: string;
    headline: string;
    orderNow: string;
    bookTable: string;
    everyoneOrders: string;
    bestseller: string;
    from: string;
    add: string;
    chooseOne: string;
    addSomething: string;
    close: string;
    comeOver: string;
    call: string;
    samplePrices: string;
    photoForReference: string;
    veg: string;
    jainOption: string;
    askTheCafe: string;
    addedPrefix: string;
    addToOrder: string;
  };
}

export function CafeShowcase({ theme, menu, lang, labels }: CafeShowcaseProps) {
  const [cartCount, setCartCount] = useState(0);
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [variantIdx, setVariantIdx] = useState(0);
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [flyReq, setFlyReq] = useState<FlyRequest | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const bestSellers = useMemo(
    () => menu.items.filter((item) => item.isBest),
    [menu.items]
  );

  const cssVars = {
    '--bg': theme.colors.bg,
    '--card': theme.colors.card,
    '--ink': theme.colors.ink,
    '--mut': theme.colors.mut,
    '--line': theme.colors.line,
    '--soft2': theme.colors.soft2,
    '--main': theme.colors.main,
    '--onmain': theme.colors.onMain,
    '--acc': theme.colors.acc,
    '--onacc': theme.colors.onAcc,
    '--btn': theme.colors.btn,
    '--onbtn': theme.colors.onBtn,
    '--night': theme.colors.night,
    '--mq': theme.colors.mqBg,
    '--mqi': theme.colors.mqInk,
    colorScheme: theme.colorScheme,
  } as React.CSSProperties;

  const openItem = (item: MenuItem) => {
    setSelectedItem(item);
    setVariantIdx(0);
    setSelectedAddons([]);
  };

  const handleAddFromSheet = (e: MouseEvent<HTMLButtonElement>) => {
    if (!selectedItem) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setCartCount((c) => c + 1);
    setFlyReq({
      id: Date.now(),
      src: selectedItem.photo,
      fromRect: {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      },
    });
    setToastMsg(`${selectedItem.name} — ${labels.addedPrefix}`);
    setSelectedItem(null);
    window.setTimeout(() => setToastMsg(null), 2600);
  };

  const activeVariant = selectedItem?.variants[variantIdx] ?? selectedItem?.variants[0];
  const addonSum =
    selectedItem?.addons
      .filter((a) => selectedAddons.includes(a.id))
      .reduce((acc, a) => acc + a.pricePaise, 0) ?? 0;
  const sheetTotal = (activeVariant?.pricePaise ?? 0) + addonSum;

  return (
    <div
      data-cafe={theme.slug}
      style={cssVars}
      className="min-h-screen bg-[var(--bg)] pb-20 text-[var(--ink)] md:pb-10"
    >
      <Splash theme={theme} skipLabel={labels.skip} />
      <FlyToCart request={flyReq} onComplete={() => setFlyReq(null)} />

      <TopBar
        theme={theme}
        lang={lang}
        labels={{
          language: labels.language,
          menu: labels.menu,
          cart: labels.cart,
          orders: labels.orders,
          visit: labels.visit,
          allCafes: labels.allCafes,
        }}
        cartCount={cartCount}
      />

      {/* Hero */}
      <section
        className="relative overflow-hidden"
        style={{ backgroundColor: theme.colors.heroBg, color: theme.colors.heroInk }}
      >
        <FloatingToppings slug={theme.slug} />

        <div className="relative z-10 mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-6 px-4 pb-11 pt-6 md:min-h-[520px] md:grid-cols-[1.05fr_1fr] md:py-8">
          <div className="space-y-4">
            <h1
              className="leading-[0.92] tracking-tight"
              style={{
                fontFamily: theme.displayFontVar,
                fontWeight: lang === 'en' ? 400 : 600,
              }}
            >
              {theme.slug === 'bombay' ? (
                <span className="inline-block bg-gradient-to-b from-[#ffe25a] via-[#ff8a1c] to-[#f04a12] bg-clip-text text-[84px] text-transparent md:text-[156px]">
                  {theme.heroTitleTop}
                </span>
              ) : (
                <span className="block text-[64px] md:text-[116px]">
                  {theme.heroTitleTop}
                  <i className="block not-italic text-[#ffb27d]">
                    {theme.heroTitleAccent}
                  </i>
                </span>
              )}
            </h1>

            <div className="flex flex-wrap gap-1.5" style={{ fontFamily: theme.displayFontVar }}>
              {theme.stripLabels.map((lbl, idx) => (
                <span
                  key={lbl}
                  className="-skew-x-8 px-3 py-1.5 text-lg leading-none"
                  style={{
                    backgroundColor: idx === 1 ? '#ffc21a' : '#c8231b',
                    color: idx === 1 ? '#1a1009' : '#ffffff',
                  }}
                >
                  {lbl}
                </span>
              ))}
            </div>

            <p className="max-w-md text-lg text-white/90">{labels.headline}</p>

            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href="#bestsellers"
                className="inline-flex min-h-[52px] items-center justify-center rounded-xl bg-[var(--acc)] px-6 text-lg font-semibold text-[var(--onacc)] transition-transform active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--acc)]"
              >
                {labels.orderNow}
              </a>
              <a
                href="#visit"
                className="inline-flex min-h-[52px] items-center justify-center rounded-xl border border-white/25 bg-white/10 px-6 text-lg font-semibold text-white transition-transform active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--acc)]"
              >
                {labels.bookTable}
              </a>
            </div>
          </div>

          <SpinningDisc src={theme.discPhoto} alt={theme.discAlt} />
        </div>
      </section>

      <Marquee items={theme.marqueeItems} displayFontVar={theme.displayFontVar} />
      <DripDivider />

      <main className="mx-auto max-w-[1200px] space-y-10 px-4 pt-8">
        {/* Best-seller rail */}
        <section id="bestsellers" className="scroll-mt-24">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2
              className="text-2xl md:text-3xl"
              style={{ fontFamily: theme.displayFontVar }}
            >
              {labels.everyoneOrders}
            </h2>
            <span className="text-xs text-[var(--mut)]">
              {labels.samplePrices} · {labels.photoForReference}
            </span>
          </div>

          <div className="-mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-3">
            {bestSellers.map((item) => {
              const basePrice = item.variants[0]?.pricePaise ?? 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openItem(item)}
                  className="relative w-[236px] flex-none snap-center overflow-hidden rounded-[18px] bg-[var(--card)] text-left text-white transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-[var(--acc)]"
                >
                  <Image
                    src={item.photo}
                    alt={item.name}
                    width={236}
                    height={300}
                    sizes="236px"
                    className="h-[300px] w-[236px] object-cover"
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-3.5 pb-3.5 pt-14">
                    <span
                      className="block text-[22px] leading-tight"
                      style={{ fontFamily: theme.displayFontVar }}
                    >
                      {item.name}
                    </span>
                    <small className="mt-1 block text-sm font-semibold text-white/90">
                      {formatPaise(basePrice, lang)}
                    </small>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Menu preview (Phase 1 from menu.json) */}
        <section id="menu-preview" className="scroll-mt-24 space-y-4">
          <h2
            className="text-2xl md:text-3xl"
            style={{ fontFamily: theme.displayFontVar }}
          >
            {labels.menu}
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {menu.items.slice(0, 6).map((item) => {
              const minPrice = Math.min(
                ...item.variants.map((v) => v.pricePaise)
              );
              return (
                <Card
                  key={item.id}
                  className="reveal-card grid grid-cols-[120px_1fr] gap-3 overflow-hidden p-0 md:grid-cols-1"
                >
                  <div className="relative h-full min-h-[136px] bg-[var(--soft2)] md:h-[200px]">
                    <Image
                      src={item.photo}
                      alt={item.name}
                      width={400}
                      height={280}
                      sizes="(min-width: 1024px) 360px, (min-width: 768px) 50vw, 120px"
                      className="h-full w-full object-cover"
                    />
                    {item.isBest ? (
                      <span className="absolute left-2 top-2 rounded-md bg-[var(--acc)] px-2 py-0.5 text-xs font-semibold text-[var(--onacc)]">
                        {labels.bestseller}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-col justify-between gap-2 p-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-lg font-semibold leading-snug">
                          {item.name}
                        </h3>
                      </div>
                      <p className="mt-0.5 text-sm text-[var(--mut)]">
                        {item.description}
                      </p>
                      <p className="mt-1 text-xs text-[var(--mut)]">
                        {item.hasJainOption ? labels.jainOption : labels.askTheCafe}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-base font-bold">
                        {item.variants.length > 1 ? `${labels.from} ` : ''}
                        {formatPaise(minPrice, lang)}
                      </span>
                      <Button variant="accent" onClick={() => openItem(item)}>
                        {labels.add}
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Visit */}
        <section id="visit" className="scroll-mt-24">
          <Card className="space-y-2">
            <h2
              className="text-2xl"
              style={{ fontFamily: theme.displayFontVar }}
            >
              {labels.comeOver}
            </h2>
            <p className="text-base">{menu.address}</p>
            <p className="text-sm text-[var(--mut)]">
              {labels.call}: {menu.phone}
            </p>
          </Card>
        </section>
      </main>

      <BottomBar
        slug={theme.slug}
        labels={{
          menu: labels.menu,
          cart: labels.cart,
          orders: labels.orders,
          visit: labels.visit,
        }}
        cartCount={cartCount}
      />

      <Sheet
        open={selectedItem !== null}
        onClose={() => setSelectedItem(null)}
        title={selectedItem?.name ?? ''}
        closeLabel={labels.close}
      >
        {selectedItem ? (
          <div className="space-y-4">
            <Image
              src={selectedItem.photo}
              alt={selectedItem.name}
              width={480}
              height={240}
              sizes="480px"
              className="h-[200px] w-full rounded-xl object-cover"
            />
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold">{labels.chooseOne}</legend>
              <div className="grid gap-2">
                {selectedItem.variants.map((variant, idx) => (
                  <label
                    key={variant.id}
                    className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl bg-[var(--soft2)] px-3 py-2"
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="variant"
                        checked={idx === variantIdx}
                        onChange={() => setVariantIdx(idx)}
                      />
                      <span>{variant.name}</span>
                    </span>
                    <span className="font-semibold">
                      {formatPaise(variant.pricePaise, lang)}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {selectedItem.addons.length > 0 ? (
              <fieldset className="space-y-2">
                <legend className="text-sm font-semibold">
                  {labels.addSomething}
                </legend>
                <div className="grid gap-2">
                  {selectedItem.addons.map((addon) => {
                    const checked = selectedAddons.includes(addon.id);
                    return (
                      <label
                        key={addon.id}
                        className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl bg-[var(--soft2)] px-3 py-2"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedAddons((prev) =>
                                checked
                                  ? prev.filter((id) => id !== addon.id)
                                  : [...prev, addon.id]
                              )
                            }
                          />
                          <span>{addon.name}</span>
                        </span>
                        <span className="font-semibold">
                          +{formatPaise(addon.pricePaise, lang)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ) : null}

            <Button
              variant="accent"
              size="lg"
              className="w-full"
              onClick={handleAddFromSheet}
            >
              {labels.addToOrder.replace('{p}', formatPaise(sheetTotal, lang))}
            </Button>
          </div>
        ) : null}
      </Sheet>

      <Toast message={toastMsg} onDismiss={() => setToastMsg(null)} />
    </div>
  );
}
