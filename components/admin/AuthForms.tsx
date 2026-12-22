"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { forgotPassword, newPassword, signIn, signUp } from "@/app/(auth)/actions";
import { initialForm, type FormState } from "@/lib/admin/form";

export function Messages({ state }: { state: FormState }) {
  if (!state.error && !state.ok) return null;
  return (
    <div className="adm-msgs" aria-live="polite">
      {state.error && <p className="adm-err">{state.error}</p>}
      {state.ok && <p className="adm-ok">{state.ok}</p>}
    </div>
  );
}

export function Submit({
  pending,
  disabled,
  children,
}: {
  pending: boolean;
  disabled?: boolean;
  children: string;
}) {
  return (
    <button type="submit" className="btn btn-gold" disabled={pending || disabled}>
      {pending ? "Lūdzu, uzgaidiet…" : children}
    </button>
  );
}

export function LoginForm({ next, notice }: { next: string; notice?: string }) {
  const [state, action, pending] = useActionState(signIn, initialForm);
  return (
    <form action={action} className="adm-form">
      {notice && !state.error && <p className="adm-ok">{notice}</p>}
      <Messages state={state} />
      <input type="hidden" name="next" value={next} />
      <label className="field">
        <span>E-pasts</span>
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.fields?.email}
        />
      </label>
      <label className="field">
        <span>Parole</span>
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      <div className="row-btns">
        <Submit pending={pending}>Pieslēgties</Submit>
      </div>
    </form>
  );
}

export function SignupForm({ federations }: { federations: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(signUp, initialForm);
  const [invited, setInvited] = useState(state.fields?.invited === "on");
  if (state.ok) return <Messages state={state} />;
  const f = state.fields ?? {};
  return (
    <form action={action} className="adm-form">
      <Messages state={state} />
      <div className="adm-grid">
        <label className="field">
          <span>Vārds</span>
          <input name="first_name" autoComplete="given-name" required defaultValue={f.first_name} />
        </label>
        <label className="field">
          <span>Uzvārds</span>
          <input name="last_name" autoComplete="family-name" required defaultValue={f.last_name} />
        </label>
      </div>
      <label className="field">
        <span>E-pasts</span>
        <input name="email" type="email" autoComplete="email" required defaultValue={f.email} />
      </label>
      <label className="field">
        <span>Parole</span>
        <input name="password" type="password" autoComplete="new-password" minLength={8} required />
        <small>Vismaz 8 rakstzīmes.</small>
      </label>
      {!invited && (
        <label className="field">
          <span>Jūsu federācija</span>
          <select name="organization_id" required defaultValue={f.organization_id ?? ""}>
            <option value="" disabled>
              Izvēlieties…
            </option>
            {federations.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
          <small>Federācija apstiprinās jūsu trenera kontu.</small>
        </label>
      )}
      <label className="check">
        <input
          type="checkbox"
          name="invited"
          checked={invited}
          onChange={(e) => setInvited(e.target.checked)}
        />
        Mani ielūdza (federācijas administrators vai pasākuma moderators)
      </label>
      <div className="row-btns">
        <Submit pending={pending}>Reģistrēties</Submit>
      </div>
    </form>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState(forgotPassword, initialForm);
  if (state.ok) return <Messages state={state} />;
  return (
    <form action={action} className="adm-form">
      <Messages state={state} />
      <label className="field">
        <span>E-pasts</span>
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.fields?.email}
        />
      </label>
      <div className="row-btns">
        <Submit pending={pending}>Sūtīt saiti</Submit>
      </div>
    </form>
  );
}

export function NewPasswordForm() {
  const [state, action, pending] = useActionState(newPassword, initialForm);
  return (
    <form action={action} className="adm-form">
      <Messages state={state} />
      <label className="field">
        <span>Jaunā parole</span>
        <input name="password" type="password" autoComplete="new-password" minLength={8} required />
      </label>
      <label className="field">
        <span>Atkārtojiet paroli</span>
        <input
          name="password2"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </label>
      <div className="row-btns">
        <Submit pending={pending}>Saglabāt</Submit>
      </div>
      <p className="auth-links">
        <Link href="/aizmirsu-paroli">Pieprasīt jaunu saiti</Link>
      </p>
    </form>
  );
}
