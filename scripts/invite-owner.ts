import { stdin as input, stdout as output } from 'node:process';
import readline from 'node:readline/promises';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

const envSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  SUPABASE_SECRET_KEY: z.string().min(1),
});

async function main() {
  const env = envSchema.parse(process.env);
  const supabase = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SECRET_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const rl = readline.createInterface({ input, output });
  try {
    const cafeSlug = (await rl.question('Cafe slug (bombay or mauli): ')).trim();
    const ownerName = (await rl.question('Owner name: ')).trim();
    const email = (await rl.question('Owner email: ')).trim().toLowerCase();

    z.string().min(1).parse(ownerName);
    z.string().email().parse(email);

    const { data: cafe, error: cafeErr } = await supabase
      .from('cafes')
      .select('id, name')
      .eq('slug', cafeSlug)
      .single();

    if (cafeErr || !cafe) {
      throw new Error(`Cafe not found: ${cafeSlug}`);
    }

    const { data: invited, error: inviteErr } =
      await supabase.auth.admin.inviteUserByEmail(email, {
        redirectTo: `${env.NEXT_PUBLIC_SITE_URL}/staff/login`,
      });

    if (inviteErr || !invited.user) {
      throw inviteErr ?? new Error('Invite failed');
    }

    const { error: staffErr } = await supabase.from('staff').upsert(
      {
        user_id: invited.user.id,
        cafe_id: cafe.id,
        name: ownerName,
        role: 'owner',
        active: true,
      },
      { onConflict: 'user_id,cafe_id' }
    );

    if (staffErr) throw staffErr;
    console.log(`Owner invite sent for ${cafe.name}.`);
  } finally {
    rl.close();
  }
}

main().catch((err) => {
  console.error('Failed to invite owner:', err instanceof Error ? err.message : err);
  process.exit(1);
});
