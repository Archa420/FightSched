/** Shown instead of the panel when Supabase is not set up (no URL or key in .env.local). */
export function NotConfigured() {
  return (
    <div className="adm-warn">
      <strong>Datubāze nav pieslēgta.</strong> Pieslēgšanās un panelis darbojas ar Supabase. Failā{" "}
      <code>.env.local</code> iestatiet <code>NEXT_PUBLIC_SUPABASE_URL</code> un{" "}
      <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>, tad restartējiet <code>pnpm dev</code>.
      <ul>
        <li>
          <strong>Bez Docker:</strong> bezmaksas testa projekts vietnē supabase.com. Adrese un
          atslēgas ir sadaļā Settings → API Keys. Soļi aprakstīti README (&quot;Bez Docker: mākoņa
          projekts&quot;).
        </li>
        <li>
          <strong>Ar Docker:</strong> <code>pnpm exec supabase start</code> izdrukā lokālās
          vērtības.
        </li>
      </ul>
    </div>
  );
}
