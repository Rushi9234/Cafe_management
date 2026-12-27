export type OrderStatus = 'new' | 'cooking' | 'ready' | 'done' | 'cancelled';

export interface CookingPanProps {
  status: OrderStatus;
}

export function CookingPan({ status }: CookingPanProps) {
  const isCooking = status === 'cooking';

  return (
    <svg
      viewBox="0 0 120 100"
      aria-hidden="true"
      data-cooking={isCooking ? 'true' : 'false'}
      data-status={status}
      className="w-[110px] flex-none"
    >
      {isCooking ? (
        <g className="cook-fire">
          <path d="M30 98q-8-18 8-30 10 12 6 30z" fill="#ff7a1f" />
          <path d="M52 98q-10-22 8-36 12 16 8 36z" fill="#ffc21a" />
          <path d="M76 98q-6-18 8-28 10 14 4 28z" fill="#ff7a1f" />
        </g>
      ) : null}
      <g className={isCooking ? 'cook-toss' : undefined}>
        <ellipse cx="58" cy="50" rx="30" ry="9" fill="#e9a13b" />
        <ellipse cx="58" cy="47" rx="25" ry="6" fill="#d9301c" />
        <circle cx="50" cy="46" r="3" fill="#ffe9b0" />
        <circle cx="66" cy="48" r="3" fill="#ffe9b0" />
      </g>
      <path d="M18 58h80q-4 18-24 18H42q-20 0-24-18z" fill="#6d6460" />
      <path
        d="M96 60l24-8"
        stroke="#a3522a"
        strokeWidth="7"
        strokeLinecap="round"
      />
    </svg>
  );
}
