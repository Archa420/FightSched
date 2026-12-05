"use client";

import { Icon } from "./Icon";

type Opt<V extends string> = readonly [V, string];

/** Text tabs (the prototype's bigTabs): active is ink and bold with a gold underline. */
export function TextTabs<V extends string>({
  opts,
  value,
  onChange,
  label,
  className = "",
}: {
  opts: readonly Opt<V>[];
  value: V;
  onChange: (v: V) => void;
  label?: string;
  className?: string;
}) {
  return (
    <div className={`tabs ${className}`} role="group" aria-label={label}>
      {opts.map(([v, l]) => (
        <button type="button" key={v} aria-pressed={v === value} onClick={() => onChange(v)}>
          {l}
        </button>
      ))}
    </div>
  );
}

/** Square chips (the prototype's chips). `live` adds a gold dot and "Notiek" for screen readers. */
export function Chips<V extends string>({
  opts,
  value,
  onChange,
  label,
  live,
  disabled,
  className = "",
}: {
  opts: readonly Opt<V>[];
  value: V | null;
  onChange: (v: V) => void;
  label?: string;
  live?: (v: V) => boolean;
  disabled?: (v: V) => boolean;
  className?: string;
}) {
  return (
    <div className={`chips ${className}`} role="group" aria-label={label}>
      {opts.map(([v, l]) => (
        <button
          type="button"
          key={v}
          className="chip"
          aria-pressed={v === value}
          disabled={disabled?.(v)}
          onClick={() => onChange(v)}
        >
          {l}
          {live?.(v) ? (
            <i className="chip-dot" title="Notiek">
              <span className="sr">Notiek</span>
            </i>
          ) : null}
        </button>
      ))}
    </div>
  );
}

/** Two-way switch (gender). Same buttons and states as chips, drawn as one segmented control. */
export function Switch<V extends string>(props: Parameters<typeof Chips<V>>[0]) {
  return <Chips {...props} className={`switch ${props.className ?? ""}`} />;
}

/** Select (the prototype's pill), square with a 2px ink border. */
export function Select({
  id,
  label,
  opts,
  value,
  onChange,
}: {
  id: string;
  label: string;
  opts: readonly Opt<string>[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="select">
      <select id={id} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {opts.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <Icon name="down" />
    </label>
  );
}

/** Search field: 48px, 2px ink border. */
export function Search({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
}) {
  return (
    <label className="search">
      <Icon name="search" />
      <input
        id="q"
        type="search"
        placeholder={placeholder}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
