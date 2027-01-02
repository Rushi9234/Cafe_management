import { stdin as input, stdout as output } from 'node:process';
import readline from 'node:readline/promises';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

const envSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  SUPABASE_SECRET_KEY: z.string().min(1),
});

const slugSchema = z.string().trim().regex(/^[a-z0-9-]{2,40}$/);
const timeSchema = z.string().trim().regex(/^\d{2}:\d{2}$/);
const hexOptional = z
  .string()
  .trim()
  .refine((v) => v === '' || /^#[0-9a-fA-F]{6}$/.test(v), 'Use #RRGGBB or blank');

async function main() {
  const env = envSchema.parse(process.env);
  const supabase = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SECRET_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const rl = readline.createInterface({ input, output });
  try {
    const slug = slugSchema.parse(
      await rl.question('Cafe slug (e.g. sunrise-bakery): ')
    );
    const name = z
      .string()
      .trim()
      .min(1)
      .max(60)
      .parse(await rl.question('Display name: '));
    const tagline = (await rl.question('Tagline (short): ')).trim();
    const themeRaw = (
      await rl.question('Theme preset (bombay or mauli) [bombay]: ')
    )
      .trim()
      .toLowerCase();
    const theme = themeRaw === 'mauli' ? 'mauli' : 'bombay';
    const splashVariant = theme === 'mauli' ? 'pour' : 'drop';
    const address = (await rl.question('Address: ')).trim();
    const phone = (await rl.question('Phone: ')).trim();
    const opens = timeSchema.parse(
      (await rl.question('Opens IST (HH:MM) [10:00]: ')).trim() || '10:00'
    );
    const closes = timeSchema.parse(
      (await rl.question('Closes IST (HH:MM) [23:00]: ')).trim() || '23:00'
    );
    const tableCount = Number.parseInt(
      (await rl.question('Table count [8]: ')).trim() || '8',
      10
    );
    const primaryColor = hexOptional.parse(
      await rl.question('Optional primary hex (#RRGGBB, blank for preset): ')
    );
    const accentColor = hexOptional.parse(
      await rl.question('Optional accent hex (#RRGGBB, blank for preset): ')
    );
    const stripRaw = (
      await rl.question('Hero badge labels comma-separated (optional): ')
    ).trim();
    const stripLabels = stripRaw
      ? stripRaw.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 4)
      : [];

    const { data, error } = await supabase
      .from('cafes')
      .upsert(
        {
          slug,
          name,
          tagline,
          theme,
          splash_variant: splashVariant,
          address,
          phone,
          opens,
          closes,
          table_count: Number.isFinite(tableCount) ? tableCount : 8,
          primary_color: primaryColor,
          accent_color: accentColor,
          strip_labels: stripLabels,
          taking_orders: false,
        },
        { onConflict: 'slug' }
      )
      .select('id, slug, name, theme')
      .single();

    if (error) throw error;
    console.log(
      `Cafe ready: ${data.name} (/${data.slug}, theme preset: ${data.theme}).`
    );
    console.log('Next: run scripts/invite-owner.ts to invite the cafe owner.');
  } finally {
    rl.close();
  }
}

main().catch((err) => {
  console.error('Failed to create cafe:', err instanceof Error ? err.message : err);
  process.exit(1);
});
