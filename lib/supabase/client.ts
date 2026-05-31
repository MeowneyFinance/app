import { createBrowserClient } from "@supabase/ssr";

// Client do Supabase para uso no navegador (componentes "use client").
// Usa a chave PUBLISHABLE — segura para o cliente; a proteção real vem do RLS.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
