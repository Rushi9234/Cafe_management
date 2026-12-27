export interface MarqueeProps {
  items: string[];
  displayFontVar: string;
}

export function Marquee({ items, displayFontVar }: MarqueeProps) {
  const repeated = [...items, ...items, ...items, ...items];
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden whitespace-nowrap bg-[var(--mq)] py-2.5 text-[var(--mqi)]"
      style={{ fontFamily: displayFontVar, fontSize: '21px', lineHeight: 1 }}
    >
      <div className="marquee-track inline-block">
        {repeated.map((item, idx) => (
          <span key={`${item}-${idx}`} className="mx-4 inline-block">
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}
