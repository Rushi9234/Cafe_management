export type AppErrorCode =
  | 'NO_CAFE'
  | 'CLOSED'
  | 'BAD_CART'
  | 'BAD_TABLE'
  | 'BAD_GUEST'
  | 'NO_DELIVERY'
  | 'BAD_ADDRESS'
  | 'ITEM_GONE'
  | 'SOLD_OUT'
  | 'MIN_ORDER'
  | 'NOT_ALLOWED'
  | 'ALREADY_MOVED'
  | 'BAD_MOVE'
  | 'NEED_REASON'
  | 'BAD_PRICE'
  | 'ALREADY_PAID'
  | 'BAD_STATUS'
  | 'ALREADY_DECIDED'
  | 'LAST_OWNER'
  | 'RATE_LIMITED'
  | 'UNAUTHORIZED'
  | 'NOT_FOUND'
  | 'BAD_INPUT'
  | 'BAD_CODE'
  | 'BAD_CATEGORY'
  | 'BAD_PHOTO'
  | 'NO_VARIANT'
  | 'CATEGORY_NOT_EMPTY'
  | 'CONFLICT'
  | 'CONFIG_MISSING'
  | 'UNKNOWN';

const KNOWN_CODES: ReadonlySet<string> = new Set<AppErrorCode>([
  'NO_CAFE',
  'CLOSED',
  'BAD_CART',
  'BAD_TABLE',
  'BAD_GUEST',
  'NO_DELIVERY',
  'BAD_ADDRESS',
  'ITEM_GONE',
  'SOLD_OUT',
  'MIN_ORDER',
  'NOT_ALLOWED',
  'ALREADY_MOVED',
  'BAD_MOVE',
  'NEED_REASON',
  'BAD_PRICE',
  'ALREADY_PAID',
  'BAD_STATUS',
  'ALREADY_DECIDED',
  'LAST_OWNER',
  'RATE_LIMITED',
  'UNAUTHORIZED',
  'NOT_FOUND',
  'BAD_INPUT',
  'BAD_CODE',
  'BAD_CATEGORY',
  'BAD_PHOTO',
  'NO_VARIANT',
  'CATEGORY_NOT_EMPTY',
  'CONFLICT',
  'CONFIG_MISSING',
]);

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly detail?: string;
  readonly status: number;

  constructor(code: AppErrorCode, detail?: string, status?: number) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = 'AppError';
    this.code = code;
    this.detail = detail;
    this.status = status ?? defaultStatusFor(code);
  }
}

function defaultStatusFor(code: AppErrorCode): number {
  switch (code) {
    case 'UNAUTHORIZED':
      return 401;
    case 'NOT_ALLOWED':
      return 403;
    case 'NO_CAFE':
    case 'NOT_FOUND':
      return 404;
    case 'RATE_LIMITED':
      return 429;
    case 'CONFLICT':
      return 409;
    case 'CONFIG_MISSING':
      return 503;
    case 'UNKNOWN':
      return 500;
    default:
      return 400;
  }
}

export function mapDbError(err: unknown): AppError {
  if (err instanceof AppError) return err;

  const maybe = err as { message?: string; details?: string; detail?: string } | null;
  const msg = (maybe?.message ?? '').trim();
  const detail = maybe?.detail ?? maybe?.details;

  for (const code of KNOWN_CODES) {
    if (msg === code || msg.includes(code)) {
      return new AppError(code as AppErrorCode, detail);
    }
  }

  return new AppError('UNKNOWN', undefined, 500);
}
