"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import {
  addOfficial,
  checkCorner,
  copyJudges,
  deleteBout,
  reorderBouts,
  saveBout,
  type BoutInput,
  type CornerInput,
} from "@/app/admin/sacensibas/[id]/bout-actions";
import type { AdminBout, AdminCorner, Candidate, WeightClass } from "@/lib/admin/data";
import { COUNTRY } from "@/lib/data/labels";
import type { Sport } from "@/lib/demo/types";

type Ev = { id: string; sport: Sport; organization_id: string };
type Official = { id: string; full_name: string };

/** Usual rounds × minutes per sport, for a new bout. */
const DEFAULTS: Record<Sport, [number, number]> = { mma: [3, 5], boks: [3, 3], kik: [3, 2] };
const STATUS = {
  scheduled: "Plānota",
  live: "Notiek",
  finished: "Beigusies",
  cancelled: "Atcelta",
};
export const SIDE = { red: "Sarkanais", blue: "Zilais" } as const;

export function cornerName(c: AdminCorner | undefined): string {
  if (!c) return "Brīva vieta";
  if (c.fighter) return c.fighter.full_name;
  if (c.entrant_name)
    return `${c.entrant_name} (viesis${c.entrant_country ? `, ${c.entrant_country}` : ""})`;
  if (c.slot_label) return c.slot_label;
  return "Brīva vieta";
}

/** The card builder: bouts in order, moved with buttons (phone and keyboard), edited one at a time. */
export function BoutEditor({
  event,
  bouts,
  candidates,
  officials,
  classes,
}: {
  event: Ev;
  bouts: AdminBout[];
  candidates: Candidate[];
  officials: Official[];
  classes: WeightClass[];
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const [pending, start] = useTransition();
  const [judges, setJudges] = useState(officials);

  const run = (fn: () => Promise<{ error?: string; ok?: string }>) =>
    start(async () => setMsg(await fn()));

  const move = (i: number, by: -1 | 1) => {
    const ids = bouts.map((b) => b.id);
    const j = i + by;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    run(() => reorderBouts(event.id, ids));
  };

  return (
    <div className="bouts-ed">
      <div className="adm-msgs" aria-live="polite">
        {msg.error && <p className="adm-err">{msg.error}</p>}
        {msg.ok && <p className="adm-ok">{msg.ok}</p>}
      </div>
      <ol className="adm-list bout-list">
        {bouts.length === 0 && <li className="adm-empty">Vēl nav nevienas cīņas.</li>}
        {bouts.map((b, i) => {
          const red = b.corners.find((c) => c.corner === "red");
          const blue = b.corners.find((c) => c.corner === "blue");
          const locked = b.status === "live" || b.status === "finished";
          return (
            <li className="adm-row bout-row" key={b.id}>
              <div className="main">
                <div className="name">
                  <span className="num">{i + 1}.</span> {cornerName(red)}{" "}
                  <span className="vs">pret</span> {cornerName(blue)}
                </div>
                <div className="meta">
                  {[
                    b.weight_label || "kategorija nav norādīta",
                    `${b.rounds} × ${String(b.round_minutes).replace(".", ",")} min`,
                    b.is_main_event && "galvenā cīņa",
                    b.title,
                    b.judges.length ? `tiesneši: ${b.judges.length}` : "nav tiesnešu",
                  ]
                    .filter(Boolean)
                    .join(" • ")}
                </div>
              </div>
              <div className="acts">
                <span className={`adm-badge ${b.status === "scheduled" ? "pending" : "approved"}`}>
                  {STATUS[b.status]}
                </span>
                <button
                  className="btn btn-outline sm"
                  type="button"
                  aria-label={`Pārvietot ${i + 1}. cīņu augšup`}
                  disabled={pending || i === 0}
                  onClick={() => move(i, -1)}
                >
                  ↑
                </button>
                <button
                  className="btn btn-outline sm"
                  type="button"
                  aria-label={`Pārvietot ${i + 1}. cīņu lejup`}
                  disabled={pending || i === bouts.length - 1}
                  onClick={() => move(i, 1)}
                >
                  ↓
                </button>
                {!locked && (
                  <button
                    className="btn btn-outline sm"
                    type="button"
                    onClick={() => setEditing(editing === b.id ? null : b.id)}
                    aria-expanded={editing === b.id}
                  >
                    Labot
                  </button>
                )}
                {!locked && (
                  <button
                    className="btn btn-outline sm"
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      const fromReg =
                        b.regs.length > 0 ? " Pieteiktie cīkstoņi paliks pasākuma dalībnieki." : "";
                      if (confirm(`Dzēst ${i + 1}. cīņu?${fromReg}`)) run(() => deleteBout(b.id));
                    }}
                  >
                    Dzēst
                  </button>
                )}
                {b.judges.length > 0 && bouts.length > 1 && (
                  <button
                    className="btn btn-outline sm"
                    type="button"
                    disabled={pending}
                    onClick={() => run(() => copyJudges(event.id, b.id))}
                  >
                    Tie paši tiesneši visām cīņām
                  </button>
                )}
              </div>
              {editing === b.id && (
                <BoutForm
                  event={event}
                  bout={b}
                  candidates={candidates}
                  officials={judges}
                  onOfficial={(o) => setJudges((l) => [...l, o])}
                  classes={classes}
                  onDone={(ok) => {
                    setEditing(null);
                    setMsg({ ok });
                  }}
                />
              )}
            </li>
          );
        })}
      </ol>
      {editing === "new" ? (
        <BoutForm
          event={event}
          candidates={candidates}
          officials={judges}
          onOfficial={(o) => setJudges((l) => [...l, o])}
          classes={classes}
          onDone={(ok) => {
            setEditing(null);
            setMsg({ ok });
          }}
        />
      ) : (
        <div className="row-btns">
          <button className="btn btn-gold" type="button" onClick={() => setEditing("new")}>
            Pievienot cīņu
          </button>
        </div>
      )}
    </div>
  );
}

function initialCorner(c: AdminCorner | undefined): CornerInput {
  if (c?.fighter_id) return { kind: "fighter", fighter_id: c.fighter_id };
  if (c?.entrant_name)
    return { kind: "guest", name: c.entrant_name, country: c.entrant_country ?? "LV" };
  return { kind: "open" };
}

function BoutForm({
  event,
  bout,
  candidates,
  officials,
  onOfficial,
  classes,
  onDone,
}: {
  event: Ev;
  bout?: AdminBout;
  candidates: Candidate[];
  officials: Official[];
  onOfficial: (o: Official) => void;
  classes: WeightClass[];
  onDone: (ok: string) => void;
}) {
  const [dr, dm] = DEFAULTS[event.sport];
  const [classId, setClassId] = useState(bout?.weight_class_id ?? "");
  const [label, setLabel] = useState(bout && !bout.weight_class_id ? bout.weight_label : "");
  const [rounds, setRounds] = useState(String(bout?.rounds ?? dr));
  const [minutes, setMinutes] = useState(String(bout?.round_minutes ?? dm).replace(".", ","));
  const [title, setTitle] = useState(bout?.title ?? "");
  const [main, setMain] = useState(bout?.is_main_event ?? false);
  const [note, setNote] = useState(bout?.note ?? "");
  const [red, setRed] = useState<CornerInput>(
    initialCorner(bout?.corners.find((c) => c.corner === "red")),
  );
  const [blue, setBlue] = useState<CornerInput>(
    initialCorner(bout?.corners.find((c) => c.corner === "blue")),
  );
  const [seats, setSeats] = useState<string[]>(() => {
    const s = ["", "", ""];
    for (const j of bout?.judges ?? []) if (j.official) s[j.seat - 1] = j.official.id;
    return s;
  });
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const sportClasses = classes.filter((c) => c.sport === event.sport);
  const regCorners = new Set(bout?.regs.map((r) => r.corner) ?? []);

  const submit = () =>
    start(async () => {
      const input: BoutInput = {
        weight_class_id: classId,
        weight_label: classId ? "" : label,
        rounds: Number(rounds),
        round_minutes: Number(minutes.replace(",", ".")),
        title,
        is_main_event: main,
        note,
        red,
        blue,
        judges: seats,
      };
      const res = await saveBout(event.id, bout?.id ?? null, input);
      if (res.error) setError(res.error);
      else onDone(res.ok ?? "Saglabāts.");
    });

  return (
    <form
      className="adm-form adm-card bout-form"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <h3 className="adm-h3">{bout ? `Labot ${bout.position + 1}. cīņu` : "Jauna cīņa"}</h3>
      {error && <p className="adm-err">{error}</p>}
      <div className="adm-grid">
        <label className="field">
          <span>Svara kategorija</span>
          <select value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="">— cita (ierakstīt) —</option>
            {sportClasses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        {!classId && (
          <label className="field">
            <span>Svars (teksts)</span>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="piem. 75 kg"
            />
          </label>
        )}
        <label className="field">
          <span>Raundi</span>
          <input
            inputMode="numeric"
            value={rounds}
            onChange={(e) => setRounds(e.target.value)}
            required
          />
        </label>
        <label className="field">
          <span>Raunda garums (min)</span>
          <input
            inputMode="decimal"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
            required
          />
        </label>
      </div>
      <div className="adm-grid">
        <label className="field">
          <span>Tituls (nav obligāti)</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="field">
          <span>Piezīme (nav obligāti)</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </div>
      <label className="check">
        <input type="checkbox" checked={main} onChange={(e) => setMain(e.target.checked)} /> Galvenā
        cīņa
      </label>

      <div className="adm-grid corners">
        {(["red", "blue"] as const).map((side) => (
          <CornerPicker
            key={side}
            side={side}
            value={side === "red" ? red : blue}
            other={side === "red" ? blue : red}
            onChange={side === "red" ? setRed : setBlue}
            candidates={candidates}
            eventId={event.id}
            boutId={bout?.id ?? null}
            classId={classId}
            fromRegistration={regCorners.has(side)}
          />
        ))}
      </div>

      <fieldset className="field">
        <legend>Tiesneši</legend>
        <div className="adm-grid">
          {seats.map((v, i) => (
            <label className="field" key={i}>
              <span>{i + 1}. tiesnesis</span>
              <select
                value={v}
                onChange={(e) => setSeats((s) => s.map((x, k) => (k === i ? e.target.value : x)))}
              >
                <option value="">— nav —</option>
                {officials.map((o) => (
                  <option key={o.id} value={o.id} disabled={seats.includes(o.id) && v !== o.id}>
                    {o.full_name}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <NewOfficial orgId={event.organization_id} onAdd={onOfficial} />
      </fieldset>

      <div className="row-btns">
        <button className="btn btn-black" type="submit" disabled={pending}>
          {pending ? "Saglabā…" : "Saglabāt cīņu"}
        </button>
        <button className="btn btn-outline" type="button" onClick={() => onDone("")}>
          Atcelt
        </button>
      </div>
    </form>
  );
}

function CornerPicker({
  side,
  value,
  other,
  onChange,
  candidates,
  eventId,
  boutId,
  classId,
  fromRegistration,
}: {
  side: "red" | "blue";
  value: CornerInput;
  other: CornerInput;
  onChange: (c: CornerInput) => void;
  candidates: Candidate[];
  eventId: string;
  boutId: string | null;
  classId: string;
  fromRegistration: boolean;
}) {
  const [q, setQ] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [initial] = useState(value);
  const fighterId = value.kind === "fighter" ? value.fighter_id : "";
  const otherId = other.kind === "fighter" ? other.fighter_id : "";
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = t ? candidates.filter((c) => c.name.toLowerCase().includes(t)) : candidates;
    // Keep the chosen fighter in the list even when the search hides them.
    const chosen = candidates.find((c) => c.id === fighterId);
    const top = list.slice(0, 60);
    return chosen && !top.includes(chosen) ? [chosen, ...top] : top;
  }, [q, candidates, fighterId]);

  useEffect(() => {
    let live = true;
    if (!fighterId) {
      Promise.resolve().then(() => live && setWarnings([]));
      return;
    }
    checkCorner(eventId, boutId, fighterId, classId).then((w) => live && setWarnings(w));
    return () => {
      live = false;
    };
  }, [eventId, boutId, fighterId, classId]);

  const changedFromReg = fromRegistration && JSON.stringify(initial) !== JSON.stringify(value);
  const participants = shown.filter((c) => c.participant);
  const others = shown.filter((c) => !c.participant);
  const opt = (c: Candidate) => (
    <option key={c.id} value={c.id} disabled={c.id === otherId}>
      {c.name}
      {c.club ? ` — ${c.club}` : ""} ({c.country})
    </option>
  );

  return (
    <fieldset className={`field corner-pick ${side}`}>
      <legend>
        <span className={`corner-tag ${side}`}>{SIDE[side]}</span> stūris
      </legend>
      <div className="seg" role="radiogroup" aria-label={`${SIDE[side]} stūris`}>
        {(
          [
            ["fighter", "Cīkstonis"],
            ["guest", "Viesis"],
            ["open", "Brīva vieta"],
          ] as const
        ).map(([k, l]) => (
          <label className="check" key={k}>
            <input
              type="radio"
              name={`kind-${side}`}
              checked={value.kind === k}
              onChange={() =>
                onChange(
                  k === "fighter"
                    ? { kind: "fighter", fighter_id: "" }
                    : k === "guest"
                      ? { kind: "guest", name: "", country: "LV" }
                      : { kind: "open" },
                )
              }
            />
            {l}
          </label>
        ))}
      </div>
      {value.kind === "fighter" && (
        <>
          <input
            type="search"
            placeholder="Meklēt pēc vārda"
            aria-label={`Meklēt cīkstoni (${SIDE[side].toLowerCase()} stūris)`}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <select
            aria-label={`Cīkstonis (${SIDE[side].toLowerCase()} stūris)`}
            value={fighterId}
            onChange={(e) => onChange({ kind: "fighter", fighter_id: e.target.value })}
            required
          >
            <option value="">— izvēlieties —</option>
            {participants.length > 0 && (
              <optgroup label="Pasākuma dalībnieki">{participants.map(opt)}</optgroup>
            )}
            {others.length > 0 && <optgroup label="Citi cīkstoņi">{others.map(opt)}</optgroup>}
          </select>
        </>
      )}
      {value.kind === "guest" && (
        <div className="adm-grid">
          <input
            aria-label={`Viesa vārds (${SIDE[side].toLowerCase()} stūris)`}
            placeholder="Vārds Uzvārds"
            value={value.name}
            onChange={(e) => onChange({ ...value, name: e.target.value })}
            required
          />
          <select
            aria-label={`Viesa valsts (${SIDE[side].toLowerCase()} stūris)`}
            value={value.country}
            onChange={(e) => onChange({ ...value, country: e.target.value })}
          >
            {Object.entries(COUNTRY).map(([c, n]) => (
              <option key={c} value={c}>
                {n}
              </option>
            ))}
          </select>
        </div>
      )}
      {changedFromReg && (
        <p className="adm-warn">
          Šis stūris bija aizpildīts no trenera pieteikuma. Pēc saglabāšanas pieteikums paliks
          spēkā, bet bez šīs cīņas.
        </p>
      )}
      {warnings.length > 0 && (
        <div className="adm-warn">
          <ul>
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}
    </fieldset>
  );
}

function NewOfficial({ orgId, onAdd }: { orgId: string; onAdd: (o: Official) => void }) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="adm-inline">
      <input
        aria-label="Jauna tiesneša vārds"
        placeholder="Jauns tiesnesis: vārds uzvārds"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <button
        className="btn btn-outline sm"
        type="button"
        disabled={pending || !name.trim()}
        onClick={() =>
          start(async () => {
            const res = await addOfficial(orgId, name);
            if (res.error || !res.id) setError(res.error ?? "");
            else {
              onAdd({ id: res.id, full_name: name.trim() });
              setName("");
              setError("");
            }
          })
        }
      >
        Pievienot tiesnesi
      </button>
      {error && <span className="adm-err">{error}</span>}
    </div>
  );
}
