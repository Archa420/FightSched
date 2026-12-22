"use client";

import { useState, useTransition } from "react";
import {
  inviteModerator,
  removeModerator,
  type LiveResult,
} from "@/app/admin/sacensibas/[id]/tiesraide/actions";
import type { EventModerator } from "@/lib/admin/data";

/** The event's moderators: they run the bouts live and enter the judges' cards. */
export function Moderators({ eventId, list }: { eventId: string; list: EventModerator[] }) {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<LiveResult>({});
  const [pending, start] = useTransition();
  return (
    <div className="moderators">
      <p className="adm-note">
        Moderatori vada cīņas tiešraidē un ievada tiesnešu kartītes. Tiesneši paši nepieslēdzas.
      </p>
      <ul className="adm-list">
        {list.length === 0 && <li className="adm-empty">Vēl nav moderatoru.</li>}
        {list.map((m) => (
          <li className="adm-row" key={`${m.email}-${m.pending}`}>
            <div className="main">
              <div className="name">{m.name || m.email}</div>
              <div className="meta">
                {m.email}
                {m.pending ? " • ielūgts, vēl nav reģistrējies" : ""}
              </div>
            </div>
            {m.user_id && (
              <div className="acts">
                <button
                  className="btn btn-outline sm"
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    if (confirm(`Noņemt ${m.email} no šī pasākuma moderatoriem?`))
                      start(async () => setMsg(await removeModerator(eventId, m.user_id!)));
                  }}
                >
                  Noņemt
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <form
        className="adm-inline"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await inviteModerator(eventId, email.trim());
            setMsg(r);
            if (!r.error) setEmail("");
          });
        }}
      >
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="moderatora e-pasts"
          aria-label="Moderatora e-pasts"
        />
        <button className="btn btn-black sm" type="submit" disabled={pending}>
          Uzaicināt moderatoru
        </button>
      </form>
      <div className="adm-msgs" aria-live="polite">
        {msg.error && <p className="adm-err">{msg.error}</p>}
        {msg.ok && <p className="adm-ok">{msg.ok}</p>}
      </div>
    </div>
  );
}
