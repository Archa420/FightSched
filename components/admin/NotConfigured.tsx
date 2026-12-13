/** Shown instead of the panel when Supabase is not set up (no URL or key in .env.local). */
export function NotConfigured() {
  return (
    <div className="adm-warn">
      <strong>Datubāze nav pieslēgta.</strong> Pieslēgšanās un panelis darbojas ar Supabase:
      iestatiet <code>NEXT_PUBLIC_SUPABASE_URL</code> un{" "}
      <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> failā <code>.env.local</code> (vērtības dod{" "}
      <code>pnpm exec supabase start</code>).
    </div>
  );
}
