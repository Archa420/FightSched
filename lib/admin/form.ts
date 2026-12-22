/** What a form's Server Action returns to useActionState. */
export type FormState = { error?: string; ok?: string; fields?: Record<string, string> };
export const initialForm: FormState = {};

/** A trimmed text field; "" when missing. */
export const text = (fd: FormData, name: string): string => String(fd.get(name) ?? "").trim();

/** Keep what the user typed (not passwords) so a failed submit does not clear the form. */
export const keep = (fd: FormData, ...names: string[]): Record<string, string> =>
  Object.fromEntries(names.map((n) => [n, text(fd, n)]));

/** Only same-site panel paths, so ?next= cannot send people elsewhere. */
export const safeNext = (next: string | null | undefined, fallback = "/admin"): string =>
  next && /^\/(admin|jauna-parole)(\/|$|\?)/.test(next) ? next : fallback;
