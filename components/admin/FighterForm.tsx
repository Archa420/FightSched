"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { deleteFighter, saveFighter } from "@/app/admin/cikstoni/actions";
import { Messages, Submit } from "@/components/admin/AuthForms";
import { initialForm } from "@/lib/admin/form";
import { GENDER, kg } from "@/lib/admin/fmt";
import type { ClubOption, MyFighter, WeightClass } from "@/lib/admin/data";
import { COUNTRY, LEVEL, SPORTS } from "@/lib/data/labels";
import { ageOn, sportAge } from "@/lib/domain/lv";

/** Add or edit one of the coach's fighters. Age shows as you type; it is never saved. */
export function FighterForm({
  fighter,
  classes,
  clubs,
}: {
  fighter?: MyFighter;
  classes: WeightClass[];
  clubs: ClubOption[];
}) {
  const [state, action, pending] = useActionState(saveFighter, initialForm);
  const f = state.fields;
  const [sport, setSport] = useState(f?.sport ?? fighter?.sport ?? "mma");
  const [gender, setGender] = useState(f?.gender ?? fighter?.gender ?? "M");
  const [birth, setBirth] = useState(f?.birth_date ?? fighter?.birth_date ?? "");
  const [checked, setChecked] = useState<Set<string>>(
    new Set(
      f?.classes ? f.classes.split(",") : (fighter?.classes.map((c) => c.weight_class_id) ?? []),
    ),
  );
  const shown = classes.filter((c) => c.sport === sport && (!c.gender || c.gender === gender));
  const now = new Date();
  const age = /^\d{4}-\d{2}-\d{2}$/.test(birth) ? ageOn(birth, now) : null;
  const sa = age !== null ? sportAge(birth, now) : null;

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
      {fighter && <input type="hidden" name="id" value={fighter.id} />}
      <div className="adm-grid">
        <label className="field">
          <span>Vārds</span>
          <input
            name="first_name"
            required
            defaultValue={f?.first_name ?? fighter?.first_name ?? ""}
          />
        </label>
        <label className="field">
          <span>Uzvārds</span>
          <input
            name="last_name"
            required
            defaultValue={f?.last_name ?? fighter?.last_name ?? ""}
          />
        </label>
      </div>

      <div className="adm-grid">
        <label className="field">
          <span>Klubs</span>
          <input
            name="club"
            list="club-list"
            required
            autoComplete="off"
            defaultValue={f?.club ?? fighter?.club?.name ?? ""}
          />
          <datalist id="club-list">
            {clubs.map((c) => (
              <option key={c.id} value={c.name} />
            ))}
          </datalist>
          <small>
            Izvēlieties no saraksta vai ierakstiet jaunu: jaunu klubu apstiprinās federācija.
          </small>
        </label>
        <label className="field">
          <span>Valsts</span>
          <select name="country" defaultValue={f?.country ?? fighter?.country ?? "LV"}>
            {Object.entries(COUNTRY).map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="adm-grid">
        <label className="field">
          <span>Dzimšanas datums</span>
          <input
            name="birth_date"
            type="date"
            required
            max={new Date().toISOString().slice(0, 10)}
            value={birth}
            onChange={(e) => setBirth(e.target.value)}
          />
          <small aria-live="polite">
            {age !== null
              ? `Vecums: ${age} g. • sporta vecums šogad: ${sa}`
              : "Vecums tiek aprēķināts automātiski."}
          </small>
        </label>
        <label className="field">
          <span>Dzimums</span>
          <select
            name="gender"
            value={gender}
            onChange={(e) => setGender(e.target.value as "M" | "S")}
          >
            {Object.entries(GENDER).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>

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
          <span>Līmenis</span>
          <select name="level" defaultValue={f?.level ?? fighter?.level ?? "amateur"}>
            {Object.entries(LEVEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Svars (kg)</span>
          <input
            name="weight_kg"
            inputMode="decimal"
            pattern="[0-9]+([.,][0-9])?"
            defaultValue={
              f?.weight_kg ?? (fighter?.weight_kg != null ? String(fighter.weight_kg) : "")
            }
          />
        </label>
      </div>

      <fieldset className="field">
        <legend>Svara kategorijas</legend>
        <div className="checks">
          {shown.map((c) => (
            <label className="check" key={c.id}>
              <input
                type="checkbox"
                name="classes"
                value={c.id}
                checked={checked.has(c.id)}
                onChange={() => toggle(c.id)}
              />
              {c.name}
              {c.limit_kg != null && c.name.indexOf("kg") < 0 ? ` (${kg(c.limit_kg)})` : ""}
            </label>
          ))}
        </div>
        <small>Var atzīmēt vairākas kategorijas.</small>
      </fieldset>

      <div className="row-btns">
        <Submit pending={pending}>{fighter ? "Saglabāt" : "Pievienot cīkstoni"}</Submit>
        <Link className="btn btn-outline" href="/admin/cikstoni">
          Atcelt
        </Link>
      </div>
    </form>
  );
}

/** Delete, after a confirmation step. */
export function DeleteFighter({ id, name }: { id: string; name: string }) {
  const [state, action, pending] = useActionState(deleteFighter, initialForm);
  const [sure, setSure] = useState(false);
  return (
    <form action={action} className="adm-inline">
      <input type="hidden" name="id" value={id} />
      {sure ? (
        <>
          <span>Dzēst {name} un visus viņa pieteikumus?</span>
          <button className="btn btn-black sm" type="submit" disabled={pending}>
            Jā, dzēst
          </button>
          <button className="btn btn-outline sm" type="button" onClick={() => setSure(false)}>
            Nē
          </button>
        </>
      ) : (
        <button className="btn btn-outline sm" type="button" onClick={() => setSure(true)}>
          Dzēst cīkstoni
        </button>
      )}
      {state.error && <span className="adm-err">{state.error}</span>}
    </form>
  );
}
