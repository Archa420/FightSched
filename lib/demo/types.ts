/** Shapes of the prototype's embedded data (docs/prototype/cinu-kalendars.html). */

export type Sport = "mma" | "boks" | "kik";
export type Country = "LV" | "LT" | "EE" | "PL";
export type Side = "r" | "b";
export type Method = "KO" | "SUB" | "DEC";
export type Stage = "QF" | "SF" | "F";
export type Gender = "M" | "S";

/** Win/loss/draw. */
export type Rec = [number, number, number];
export type WinMethods = Record<Method, number>;

export type RawFighter = {
  id: string;
  n: string;
  nick?: string;
  sport: Sport;
  w: string;
  club: string;
  c: Country;
  age: number;
  h: number;
  reach: number;
  stance: string;
  coach: string;
  /** Record before the events in the data. */
  base: Rec;
  /** Win methods before the events in the data: KO, SUB, DEC. */
  bm: Rec;
  /** The club's id in demo-data.json. */
  clubId?: string;
  /** Optional waist-up cut-out. Null everywhere in the demo. */
  photo?: string | null;
};

/** An entrant without a profile, or an undecided bracket slot. */
export type Entrant = { n: string; c?: Country; age?: number; tbd?: boolean };

/** A fighter id (profile) or an inline entrant. */
export type Corner = string | Entrant;

export type Result = {
  win: Side | "n";
  m: Method;
  d: string;
  rd: number;
  t: string;
};

export type Live = { rd: number; t: string; cards: [number, number][] };

export type RawBout = {
  r: Corner;
  b: Corner;
  w: string;
  rounds: string;
  title?: string;
  note?: string;
  stage?: Stage;
  div?: string;
  time?: string;
  res?: Result;
  live?: Live;
  /** The three judges. */
  judges?: string[];
  /** Each judge's rounds as [red, blue], for finished bouts. */
  scores?: { j: string; rounds: [number, number][] }[];
};

export type RawEvent = {
  id: string;
  n: string;
  sport: Sport;
  /** YYYY-MM-DD, a Riga calendar day. */
  date: string;
  city: string;
  venue: string;
  org: string;
  tickets?: string;
  bracket?: boolean;
  live?: boolean;
  bouts: RawBout[];
  /** Optional event photo. Null everywhere in the demo. */
  image?: string | null;
  /** Start time, HH:MM in Riga. */
  time?: string;
  /** Tournament divisions, and the age groups' names by code. */
  divs?: Division[];
  ageNames?: Record<string, string>;
  /** Accepted registrations not tied to a bout. Only events with any have the key. */
  participants?: Participant[];
};

/** A registered participant: name, public fighter id (when public), country, club, weight class. */
export type Participant = { n: string; id?: string; c: Country; club?: string; w?: string };

export type Division = { id: string; a: string; g: Gender; label: string };
