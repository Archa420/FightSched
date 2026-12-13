"use client";

import { useActionState, useState } from "react";
import { decideClub, decideCoach, decideRegistration } from "@/app/admin/actions";
import { initialForm } from "@/lib/admin/form";

const ACTIONS = { registration: decideRegistration, coach: decideCoach, club: decideClub };

/**
 * Apstiprināt / Noraidīt for one row. Declining asks for a short reason first (required for
 * registrations, so the coach knows why).
 */
export function Decide({ kind, id }: { kind: keyof typeof ACTIONS; id: string }) {
  const [state, action, pending] = useActionState(ACTIONS[kind], initialForm);
  const [declining, setDeclining] = useState(false);
  if (state.ok) return <span className="adm-badge approved">{state.ok}</span>;
  return (
    <form action={action} className="adm-inline">
      <input type="hidden" name="id" value={id} />
      {declining ? (
        <>
          {kind !== "club" && (
            <input
              name="reason"
              aria-label="Noraidījuma iemesls"
              placeholder={kind === "registration" ? "Iemesls (obligāti)" : "Iemesls"}
              required={kind === "registration"}
              maxLength={300}
              autoFocus
            />
          )}
          <button className="btn btn-black sm" name="decision" value="decline" disabled={pending}>
            Noraidīt
          </button>
          <button type="button" className="btn btn-outline sm" onClick={() => setDeclining(false)}>
            Atcelt
          </button>
        </>
      ) : (
        <>
          <button className="btn btn-gold sm" name="decision" value="accept" disabled={pending}>
            Apstiprināt
          </button>
          <button type="button" className="btn btn-outline sm" onClick={() => setDeclining(true)}>
            Noraidīt
          </button>
        </>
      )}
      {state.error && <span className="adm-err">{state.error}</span>}
    </form>
  );
}
