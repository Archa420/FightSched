"use client";

import { useActionState } from "react";
import { createFederation, inviteAdmin } from "@/app/admin/federacijas/actions";
import { Messages, Submit } from "@/components/admin/AuthForms";
import { initialForm } from "@/lib/admin/form";
import { COUNTRY } from "@/lib/data/labels";

export function NewFederationForm() {
  const [state, action, pending] = useActionState(createFederation, initialForm);
  const f = state.fields;
  return (
    <form action={action} className="adm-form adm-card" key={state.ok}>
      <Messages state={state} />
      <div className="adm-grid">
        <label className="field">
          <span>Nosaukums</span>
          <input name="name" required defaultValue={f?.name} />
        </label>
        <label className="field">
          <span>Valsts</span>
          <select name="country" defaultValue={f?.country ?? "LV"}>
            {Object.entries(COUNTRY).map(([c, n]) => (
              <option key={c} value={c}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="field">
        <span>Admina e-pasts (nav obligāti)</span>
        <input name="email" type="email" defaultValue={f?.email} />
        <small>
          Izveido ielūgumu: šis cilvēks kļūs par federācijas adminu, kad reģistrēsies ar šo e-pastu.
        </small>
      </label>
      <div className="row-btns">
        <Submit pending={pending}>Izveidot federāciju</Submit>
      </div>
    </form>
  );
}

export function InviteForm({ organizationId }: { organizationId: string }) {
  const [state, action, pending] = useActionState(inviteAdmin, initialForm);
  return (
    <form action={action} className="adm-inline" key={state.ok}>
      <input type="hidden" name="organization_id" value={organizationId} />
      <input
        name="email"
        type="email"
        required
        placeholder="admina e-pasts"
        aria-label="Admina e-pasts"
      />
      <button className="btn btn-black sm" type="submit" disabled={pending}>
        Ielūgt adminu
      </button>
      {state.error && <span className="adm-err">{state.error}</span>}
      {state.ok && <span className="adm-ok">{state.ok}</span>}
    </form>
  );
}
