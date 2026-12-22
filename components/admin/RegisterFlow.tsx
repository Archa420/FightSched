"use client";

import Link from "next/link";
import { useActionState, useEffect, useState, useTransition } from "react";
import {
  checkRegistration,
  createRegistration,
  withdrawRegistration,
  type Check,
} from "@/app/admin/pieteikumi/actions";
import { Messages, Submit } from "@/components/admin/AuthForms";
import { initialForm } from "@/lib/admin/form";
import { CORNER, kg, when } from "@/lib/admin/fmt";
import type { OpenEvent } from "@/lib/admin/data";
import { SPORTS } from "@/lib/data/labels";
import type { Sport } from "@/lib/demo/types";

export type FlowFighter = {
  id: string;
  name: string;
  sport: Sport;
  weight_kg: number | null;
  classes: { id: string; name: string }[];
};

/**
 * Fighter → event → weight class → (optionally) one corner of one bout. Every choice is checked
 * by the database before sending: blocking problems disable the button, warnings are shown and
 * saved with the registration for the federation to see.
 */
export function RegisterFlow({
  fighters,
  events,
  initialFighter,
}: {
  fighters: FlowFighter[];
  events: OpenEvent[];
  initialFighter?: string;
}) {
  const [state, action, pending] = useActionState(createRegistration, initialForm);
  const f0 = state.fields;
  const [fighterId, setFighterId] = useState(
    f0?.fighter ?? initialFighter ?? fighters[0]?.id ?? "",
  );
  const fighter = fighters.find((x) => x.id === fighterId);
  const sportEvents = events.filter((e) => e.sport === fighter?.sport);
  const [eventId, setEventId] = useState(f0?.event ?? "");
  const event = sportEvents.find((e) => e.id === eventId);
  const [wcId, setWcId] = useState(f0?.weight_class ?? "");
  const [bout, setBout] = useState(f0?.bout ?? "");
  const [check, setCheck] = useState<Check | null>(null);
  const [checking, startCheck] = useTransition();

  const allowed = new Set(event?.allowed.map((a) => a.weight_class_id) ?? []);
  const ready = !!fighter && !!event && !!wcId;

  useEffect(() => {
    if (!ready) return;
    const [boutId, corner] = bout ? bout.split(":") : [];
    let live = true;
    startCheck(async () => {
      const res = await checkRegistration({
        fighter: fighterId,
        event: eventId,
        weightClass: wcId,
        bout: boutId,
        corner,
      });
      if (live) setCheck(res);
    });
    return () => {
      live = false;
    };
  }, [ready, fighterId, eventId, wcId, bout]);

  if (fighters.length === 0) {
    return (
      <p className="adm-warn">
        Vispirms <Link href="/admin/cikstoni/jauns">pievienojiet cīkstoni</Link>.
      </p>
    );
  }

  const shownCheck = ready ? check : null;
  return (
    <form action={action} className="adm-form">
      <Messages state={state} />

      <label className="field">
        <span>1. Cīkstonis</span>
        <select
          name="fighter"
          value={fighterId}
          onChange={(e) => {
            setFighterId(e.target.value);
            setEventId("");
            setWcId("");
            setBout("");
          }}
        >
          {fighters.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name} ({SPORTS[x.sport]}, {kg(x.weight_kg)})
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span>2. Sacensības</span>
        <select
          name="event"
          value={eventId}
          required
          onChange={(e) => {
            setEventId(e.target.value);
            setBout("");
          }}
        >
          <option value="">
            {sportEvents.length ? "Izvēlieties…" : "Nav atvērtu sacensību šim sporta veidam"}
          </option>
          {sportEvents.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name} • {when(e.starts_at)}
              {e.org ? ` • ${e.org.name}` : ""}
            </option>
          ))}
        </select>
        {event?.age_group && (
          <small>
            Vecuma grupa: {event.age_group.name}
            {event.age_group.min_age != null && ` no ${event.age_group.min_age}`}
            {event.age_group.max_age != null && ` līdz ${event.age_group.max_age}`} gadiem (pēc
            dzimšanas gada).
          </small>
        )}
      </label>

      {event && fighter && (
        <fieldset className="field">
          <legend>3. Svara kategorija</legend>
          <div className="checks">
            {fighter.classes.map((c) => (
              <label className="check" key={c.id}>
                <input
                  type="radio"
                  name="weight_class"
                  value={c.id}
                  required
                  checked={wcId === c.id}
                  onChange={() => setWcId(c.id)}
                />
                {c.name}
                {allowed.size > 0 && !allowed.has(c.id) && " (pasākumā nav paredzēta)"}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {event && event.bouts.some((b) => b.corners.some((c) => c.open)) && (
        <fieldset className="field">
          <legend>4. Konkrēta cīņa (nav obligāti)</legend>
          <div className="checks">
            <label className="check">
              <input
                type="radio"
                name="bout"
                value=""
                checked={bout === ""}
                onChange={() => setBout("")}
              />
              Sacensībām kopumā
            </label>
            {event.bouts.flatMap((b) =>
              b.corners
                .filter((c) => c.open)
                .map((c) => {
                  const other = b.corners.find((x) => x.corner !== c.corner);
                  const v = `${b.id}:${c.corner}`;
                  return (
                    <label className="check" key={v}>
                      <input
                        type="radio"
                        name="bout"
                        value={v}
                        checked={bout === v}
                        onChange={() => setBout(v)}
                      />
                      {b.position + 1}. cīņa{b.weight_label && `, ${b.weight_label}`}:{" "}
                      {CORNER[c.corner]}
                      {other && !other.open ? ` pret ${other.label}` : ""}
                    </label>
                  );
                }),
            )}
          </div>
        </fieldset>
      )}

      <label className="field">
        <span>Piezīme federācijai (nav obligāti)</span>
        <textarea name="note" maxLength={500} defaultValue={f0?.note} />
      </label>

      {shownCheck && (
        <div className="adm-msgs" aria-live="polite">
          {shownCheck.blocking.length > 0 && (
            <div className="adm-err">
              <strong>Pieteikt nevar</strong>
              <ul>
                {shownCheck.blocking.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          )}
          {shownCheck.warnings.length > 0 && (
            <div className="adm-warn">
              <strong>Brīdinājumi</strong> (pieteikt var; federācija tos redzēs)
              <ul>
                {shownCheck.warnings.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          )}
          {shownCheck.blocking.length === 0 && shownCheck.warnings.length === 0 && (
            <p className="adm-ok">Viss atbilst pasākuma prasībām.</p>
          )}
        </div>
      )}

      <div className="row-btns">
        <Submit pending={pending} disabled={checking || !ready || !!shownCheck?.blocking.length}>
          Pieteikt
        </Submit>
        <Link className="btn btn-outline" href="/admin/pieteikumi">
          Atcelt
        </Link>
      </div>
    </form>
  );
}

export function Withdraw({ id }: { id: string }) {
  const [state, action, pending] = useActionState(withdrawRegistration, initialForm);
  if (state.ok) return <span className="adm-badge withdrawn">Atsaukts</span>;
  return (
    <form action={action} className="adm-inline">
      <input type="hidden" name="id" value={id} />
      <button className="btn btn-outline sm" type="submit" disabled={pending}>
        Atsaukt
      </button>
      {state.error && <span className="adm-err">{state.error}</span>}
    </form>
  );
}
