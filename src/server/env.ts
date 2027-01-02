import 'server-only';
import { z } from 'zod';
import { AppError } from '@/lib/errors';

function resolveSiteUrlInput(raw: Record<string, string | undefined>): string | undefined {
  const explicit = raw.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit;

  const vercelHost = raw.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (!vercelHost) return undefined;

  if (vercelHost.startsWith('http://') || vercelHost.startsWith('https://')) {
    return vercelHost;
  }
  return `https://${vercelHost}`;
}

const phase1EnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z
    .string({ error: 'NEXT_PUBLIC_SITE_URL is required' })
    .trim()
    .min(1, 'NEXT_PUBLIC_SITE_URL is required')
    .url('NEXT_PUBLIC_SITE_URL must be a valid URL'),
});

const fullEnvSchema = phase1EnvSchema.extend({
  NEXT_PUBLIC_SUPABASE_URL: z
    .string({ error: 'NEXT_PUBLIC_SUPABASE_URL is required' })
    .trim()
    .min(1, 'NEXT_PUBLIC_SUPABASE_URL is required')
    .url('NEXT_PUBLIC_SUPABASE_URL must be a valid URL'),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string({ error: 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is required' })
    .trim()
    .min(1, 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is required'),
  SUPABASE_SECRET_KEY: z
    .string({ error: 'SUPABASE_SECRET_KEY is required' })
    .trim()
    .min(1, 'SUPABASE_SECRET_KEY is required'),
  RATE_SALT: z
    .string({ error: 'RATE_SALT is required' })
    .trim()
    .min(16, 'RATE_SALT must be at least 16 characters'),
  CRON_SECRET: z
    .string({ error: 'CRON_SECRET is required' })
    .trim()
    .min(16, 'CRON_SECRET must be at least 16 characters'),
});

export type ServerEnv = z.infer<typeof phase1EnvSchema>;
export type FullServerEnv = z.infer<typeof fullEnvSchema>;

function formatIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.join('.') || 'ENV'}: ${issue.message}`)
    .join('; ');
}

export interface SupabaseConfigStatus {
  status: 'missing' | 'partial' | 'invalid' | 'ready';
  configured: boolean;
  missing: string[];
  invalid: string[];
}

function isValidHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getSupabaseConfigStatus(
  raw: Record<string, string | undefined> = process.env
): SupabaseConfigStatus {
  const url = raw.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
  const pub = raw.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? '';
  const sec = raw.SUPABASE_SECRET_KEY?.trim() ?? '';

  const missing: string[] = [];
  const invalid: string[] = [];

  if (!url) {
    missing.push('NEXT_PUBLIC_SUPABASE_URL');
  } else if (!isValidHttpUrl(url)) {
    invalid.push('NEXT_PUBLIC_SUPABASE_URL');
  }
  if (!pub) missing.push('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
  if (!sec) missing.push('SUPABASE_SECRET_KEY');

  const presentCount = [url, pub, sec].filter(Boolean).length;

  if (presentCount === 0) {
    return { status: 'missing', configured: false, missing, invalid };
  }
  if (invalid.length > 0) {
    return { status: 'invalid', configured: false, missing, invalid };
  }
  if (missing.length > 0) {
    return { status: 'partial', configured: false, missing, invalid };
  }
  return { status: 'ready', configured: true, missing: [], invalid: [] };
}

let loggedPartialKey = '';

export function logPartialSupabaseConfig(
  raw: Record<string, string | undefined> = process.env
): void {
  const st = getSupabaseConfigStatus(raw);
  if (st.status !== 'partial' && st.status !== 'invalid') return;

  const summaryParts: string[] = [];
  if (st.missing.length > 0) summaryParts.push(`missing: ${st.missing.join(', ')}`);
  if (st.invalid.length > 0) summaryParts.push(`invalid: ${st.invalid.join(', ')}`);
  const msg = `[env] Incomplete Supabase configuration (${summaryParts.join('; ')})`;
  if (msg !== loggedPartialKey) {
    loggedPartialKey = msg;
    console.error(msg);
  }
}

export function isFullServerEnvConfigured(
  raw: Record<string, string | undefined> = process.env
): boolean {
  const normalized = {
    ...raw,
    NEXT_PUBLIC_SITE_URL: resolveSiteUrlInput(raw),
  };
  return fullEnvSchema.safeParse(normalized).success;
}

export function parseServerEnv(raw: Record<string, string | undefined>): ServerEnv {
  const normalized = {
    ...raw,
    NEXT_PUBLIC_SITE_URL: resolveSiteUrlInput(raw),
  };
  const result = phase1EnvSchema.safeParse(normalized);
  if (!result.success) {
    throw new AppError(
      'CONFIG_MISSING',
      `Invalid server environment: ${formatIssues(result.error)}`,
      503
    );
  }
  return result.data;
}

export function parseFullEnv(raw: Record<string, string | undefined>): FullServerEnv {
  logPartialSupabaseConfig(raw);
  const normalized = {
    ...raw,
    NEXT_PUBLIC_SITE_URL: resolveSiteUrlInput(raw),
  };
  const result = fullEnvSchema.safeParse(normalized);
  if (!result.success) {
    throw new AppError(
      'CONFIG_MISSING',
      `Invalid server environment: ${formatIssues(result.error)}`,
      503
    );
  }
  return result.data;
}

let cachedEnv: ServerEnv | null = null;
let cachedFullEnv: FullServerEnv | null = null;

export function getEnv(): ServerEnv {
  if (!cachedEnv) {
    cachedEnv = parseServerEnv(process.env);
  }
  return cachedEnv;
}

export function getFullEnv(): FullServerEnv {
  if (!cachedFullEnv) {
    cachedFullEnv = parseFullEnv(process.env);
  }
  return cachedFullEnv;
}

export interface OptionalAiEnv {
  provider: 'gemini' | 'openai';
  model: string;
  apiKey: string;
}

export function getOptionalAiEnv(
  raw: Record<string, string | undefined> = process.env
): OptionalAiEnv | null {
  const apiKey = raw.AI_API_KEY?.trim();
  if (!apiKey) return null;
  const provider = raw.AI_PROVIDER?.trim() === 'openai' ? 'openai' : 'gemini';
  const model =
    raw.AI_MODEL?.trim() ||
    (provider === 'openai' ? 'gpt-4o-mini' : 'gemini-2.5-flash');
  return { provider, model, apiKey };
}
