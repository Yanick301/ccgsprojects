export interface SupabaseConfig {
  url: string;
  publishableKey: string;
  secretKey: string;
}

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const publishableKey = (
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();
  const secretKey = (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();

  if (!url || (!publishableKey && !secretKey)) return null;
  return { url, publishableKey, secretKey };
}

export async function verifySupabaseConnection(): Promise<{
  configured: boolean;
  reachable: boolean;
  schemaReady: boolean;
  error?: string;
}> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return { configured: false, reachable: false, schemaReady: false };
  }
  const key = cfg.secretKey || cfg.publishableKey;
  try {
    const res = await fetch(`${cfg.url}/rest/v1/dossiers?select=id&limit=1`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
    });
    if (res.ok) {
      return { configured: true, reachable: true, schemaReady: true };
    }
    const text = await res.text().catch(() => '');
    const missingTable = res.status === 404 || text.includes('PGRST205') || text.includes('does not exist');
    return {
      configured: true,
      reachable: true,
      schemaReady: !missingTable,
      error: missingTable ? 'Tables absentes : exécutez supabase/schema.sql dans Supabase SQL Editor.' : `HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      configured: true,
      reachable: false,
      schemaReady: false,
      error: err instanceof Error ? err.message : 'Erreur réseau Supabase',
    };
  }
}
