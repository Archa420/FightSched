"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveEvent } from "@/app/admin/sacensibas/actions";
import { Messages, Submit } from "@/components/admin/AuthForms";
import { initialForm } from "@/lib/admin/form";
import { EVENT_STATUS_LONG } from "@/lib/admin/fmt";
import type { AgeGroup, FedEvent, WeightClass } from "@/lib/admin/data";
import { SPORTS } from "@/lib/data/labels";
import { rigaInputs } from "@/lib/domain/lv";

/** One simple form for a federation's event: no wizard. */
export function EventForm({
  event,
  federations,
  classes,
  ageGroups,
  venues,
}: {
  event?: FedEvent;
  federations: { id: string; name: string }[];
  classes: WeightClass[];
  ageGroups: AgeGroup[];
  venues: { name: string; city: string }[];
}) {
  const [state, action, pending] = useActionState(saveEvent, initialForm);
  const f = state.fields;
  const [org, setOrg] = useState(
    f?.organization_id ?? event?.organization_id ?? federations[0]?.id ?? "",
  );
  const [sport, setSport] = useState(f?.sport ?? event?.sport ?? "mma");
  const [checked, setChecked] = useState<Set<string>>(
    new Set(
      f?.classes ? f.classes.split(",") : (event?.allowed.map((a) => a.weight_class_id) ?? []),
    ),
  );
  const start = event ? rigaInputs(new Date(event.starts_at)) : { date: "", time: "19:00" };
  const groups = ageGroups.filter(
    (g) => g.sport === sport && (!g.organization_id || g.organization_id === org),
  );
  const toggle = (id: string) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <form action={action} className="adm-form">
      <Messages state={state} />
      {event && <input type="hidden" name="id" value={event.id} />}
      {federations.length > 1 ? (
        <label className="field">
          <span>Federācija</span>
          <select name="organization_id" value={org} onChange={(e) => setOrg(e.target.value)}>
            {federations.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <input type="hidden" name="organization_id" value={org} />
      )}

      <label className="field">
        <span>Nosaukums</span>
        <input name="name" required defaultValue={f?.name ?? event?.name ?? ""} />
      </label>

      <div className="adm-grid">
        <label className="field">
          <span>Sporta veids</span>
          <select
            name="sport"
            value={sport}
            onChange={(e) => {
              setSport(e.target.value as "mma");
              setChecked(new Set());
            }}
          >
            {Object.entries(SPORTS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Veids</span>
          <select name="type" defaultValue={f?.type ?? event?.type ?? "fight_night"}>
            <option value="fight_night">Cīņu vakars</option>
            <option value="tournament">Turnīrs</option>
          </select>
        </label>
        <label className="field">
          <span>Statuss</span>
          <select name="status" defaultValue={f?.status ?? event?.status ?? "draft"}>
            {Object.entries(EVENT_STATUS_LONG).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="adm-grid">
        <label className="field">
          <span>Datums</span>
          <input name="date" type="date" required defaultValue={f?.date ?? start.date} />
        </label>
        <label className="field">
          <span>Sākums (Rīgas laiks)</span>
          <input name="time" type="time" required defaultValue={f?.time ?? start.time} />
        </label>
      </div>

      <div className="adm-grid">
        <label className="field">
          <span>Vieta</span>
          <input
            name="venue"
            list="venue-list"
            required
            defaultValue={f?.venue ?? event?.venue?.name ?? ""}
          />
          <datalist id="venue-list">
            {venues.map((v) => (
              <option key={`${v.name}|${v.city}`} value={v.name}>
                {v.city}
              </option>
            ))}
          </datalist>
        </label>
        <label className="field">
          <span>Pilsēta</span>
          <input name="city" required defaultValue={f?.city ?? event?.venue?.city ?? ""} />
        </label>
      </div>

      <label className="field">
        <span>Biļetes (nav obligāti)</span>
        <input
          name="tickets"
          placeholder="piem., no 25 €"
          defaultValue={f?.tickets ?? event?.tickets_text ?? ""}
        />
      </label>

      <fieldset className="field">
        <legend>Vecuma grupa (nav obligāti)</legend>
        <div className="adm-grid">
          <label className="field">
            <span>No saraksta</span>
            <select name="age_group_id" defaultValue={f?.age_group_id ?? event?.age_group_id ?? ""}>
              <option value="">Bez ierobežojuma vai jauna</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                  {(g.min_age != null || g.max_age != null) &&
                    ` (${g.min_age ?? ""}–${g.max_age ?? ""})`}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Jauna: vecums no</span>
            <input name="age_min" type="number" min={4} max={99} defaultValue={f?.age_min} />
          </label>
          <label className="field">
            <span>līdz</span>
            <input name="age_max" type="number" min={4} max={99} defaultValue={f?.age_max} />
          </label>
        </div>
        <small>Vecumu pārbauda pēc dzimšanas gada: sacensību gads mīnus dzimšanas gads.</small>
      </fieldset>

      <fieldset className="field">
        <legend>Atļautās svara kategorijas</legend>
        <div className="checks">
          {classes
            .filter((c) => c.sport === sport)
            .map((c) => (
              <label className="check" key={c.id}>
                <input
                  type="checkbox"
                  name="classes"
                  value={c.id}
                  checked={checked.has(c.id)}
                  onChange={() => toggle(c.id)}
                />
                {c.name}
                {c.gender === "S" ? " (S)" : c.gender === "M" ? " (V)" : ""}
              </label>
            ))}
        </div>
        <small>Ja neatzīmē nevienu, der visas kategorijas.</small>
      </fieldset>

      <div className="row-btns">
        <Submit pending={pending}>{event ? "Saglabāt" : "Izveidot pasākumu"}</Submit>
        <Link className="btn btn-outline" href="/admin/sacensibas">
          Atcelt
        </Link>
      </div>
    </form>
  );
}
