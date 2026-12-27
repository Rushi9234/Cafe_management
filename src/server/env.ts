import 'server-only';
import { z } from 'zod';

const phase1EnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z
    .string({ error: 'NEXT_PUBLIC_SITE_URL is required' })
    .trim()
    .min(1, 'NEXT_PUBLIC_SITE_URL is required')
    .url('NEXT_PUBLIC_SITE_URL must be a valid URL'),
});

export type ServerEnv = z.infer<typeof phase1EnvSchema>;

export function parseServerEnv(raw: Record<string, string | undefined>): ServerEnv {
  const result = phase1EnvSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => {
        const key = issue.path.join('.') || 'ENV';
        return `${key}: ${issue.message}`;
      })
      .join('; ');
    throw new Error(`Invalid server environment: ${details}`);
  }
  return result.data;
}

let cachedEnv: ServerEnv | null = null;

export function getEnv(): ServerEnv {
  if (!cachedEnv) {
    cachedEnv = parseServerEnv(process.env);
  }
  return cachedEnv;
}
