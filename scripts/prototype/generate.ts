/**
 * Tournament divisions and judges' cards, ported 1:1 from the prototype's "sample data generator"
 * (docs/prototype/cinu-kalendars.html, lines 664–764). Same seeds and the same order of random draws,
 * so every generated name, result and scorecard matches the prototype exactly.
 */
import type {
  Country,
  Division,
  Entrant,
  Gender,
  Method,
  RawBout,
  RawEvent,
  Result,
  Sport,
  Stage,
} from "../../lib/demo/types";

export const JUDGES = [
  "Inese Kalve",
  "Gatis Riekstiņš",
  "Rūta Jansone",
  "Tõnu Lepik",
  "Vytautas Mažeika",
  "Kaspars Zīle",
  "Agnese Brūvere",
];

export const hashStr = (t: string): number => {
  let h = 2166136261;
  for (const ch of t) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

export const rng = (seed: number) => (): number => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const GENDER: Record<Gender, string> = { M: "Vīrieši", S: "Sievietes" };

/** [code, name, ages label, min age, max age] */
export type AgeGroup = [string, string, string, number, number];

export const AGES: Record<Sport, AgeGroup[]> = {
  boks: [
    ["E", "Pieaugušie", "19–40 g.", 19, 40],
    ["Y", "Jaunieši", "17–18 g.", 17, 18],
    ["J", "Juniori", "15–16 g.", 15, 16],
    ["K", "Skolēni", "13–14 g.", 13, 14],
  ],
  kik: [
    ["E", "Pieaugušie", "19–40 g.", 19, 40],
    ["J", "Juniori", "17–18 g.", 17, 18],
    ["C", "Vecākie kadeti", "13–15 g.", 13, 15],
    ["V", "Veterāni", "41–55 g.", 41, 55],
  ],
  mma: [
    ["E", "Pieaugušie", "18+ g.", 18, 40],
    ["J", "Juniori", "16–17 g.", 16, 17],
  ],
};

export const ageOf = (sport: Sport, a: string): AgeGroup =>
  (AGES[sport] || AGES.boks).find((x) => x[0] === a) || ["E", "Pieaugušie", "", 19, 40];

export const STD: Record<Sport, { src: string } & Record<Gender, string[]>> = {
  boks: {
    src: "World Boxing / Latvijas Boksa federācija",
    M: ["50 kg", "55 kg", "60 kg", "65 kg", "70 kg", "75 kg", "80 kg", "85 kg", "90 kg", "+90 kg"],
    S: ["48 kg", "51 kg", "54 kg", "57 kg", "60 kg", "65 kg", "70 kg", "75 kg", "80 kg", "+80 kg"],
  },
  kik: {
    src: "WAKO / Latvijas Kikboksa federācija (K-1)",
    M: [
      "-57 kg",
      "-60 kg",
      "-63,5 kg",
      "-67 kg",
      "-71 kg",
      "-75 kg",
      "-81 kg",
      "-86 kg",
      "-91 kg",
      "+91 kg",
    ],
    S: ["-52 kg", "-56 kg", "-60 kg", "-65 kg", "-70 kg", "+70 kg"],
  },
  mma: {
    src: "IMMAF (amatieru MMA)",
    M: ["56,7 kg", "61,2 kg", "65,8 kg", "70,3 kg", "77,1 kg", "83,9 kg", "93 kg", "120 kg"],
    S: ["52,2 kg", "56,7 kg", "61,2 kg", "65,8 kg"],
  },
};

export const divId = (g: Gender, label: string, a = "E"): string =>
  a +
  "-" +
  g +
  "-" +
  label.replace(/ kg/, "").replace(/^\+/, "p").replace(/^-/, "").replace(",", "");

type Pool = Record<Gender, Record<"LV" | "LT" | "EE", [string[], string[]]>>;

// prettier-ignore
const POOL: Pool = {
  M:{LV:[["Kristers","Raivis","Edgars","Mareks","Toms","Rolands","Niks","Emīls","Ralfs","Dāvis","Mārcis","Haralds","Renārs","Aigars","Krišjānis","Gints"],["Kalniņš","Ozoliņš","Liepiņš","Vītols","Krastiņš","Strods","Zvirbulis","Avotiņš","Rubenis","Celms","Briedis","Graudiņš","Puriņš","Eglītis","Dzenis"]],
     LT:[["Lukas","Matas","Dovydas","Karolis","Ignas","Rokas","Domantas"],["Jankauskas","Stankevičius","Vasiliauskas","Žukauskas","Butkus","Paulauskas","Urbonas"]],
     EE:[["Kristjan","Martin","Sander","Oliver","Robin","Markus"],["Saar","Sepp","Mägi","Kukk","Rebane","Ilves"]]},
  S:{LV:[["Anete","Elza","Paula","Marta","Katrīna","Evelīna","Sintija","Agate","Līva","Dārta","Monta","Estere"],["Kalniņa","Ozoliņa","Liepiņa","Vītola","Krastiņa","Strode","Zariņa","Bērziņa","Avotiņa","Eglīte","Puriņa","Dzene"]],
     LT:[["Austėja","Gabija","Ugnė","Emilija","Kamilė"],["Kazlauskaitė","Petrauskaitė","Jankauskaitė","Butkutė","Urbonaitė"]],
     EE:[["Liisa","Helena","Mia","Grete","Sofia"],["Saar","Mägi","Kukk","Rebane","Sepp"]]}
};

const KOTXT: Partial<Record<Sport, string[]>> = {
  boks: [
    "KO (labais āķis)",
    "KO (kreisais āķis)",
    "TKO (tiesnesis aptur cīņu)",
    "TKO (trīs nokdauni)",
    "TKO (stūris pārtrauc cīņu)",
  ],
  kik: [
    "KO (augstais sitiens ar kāju)",
    "TKO (sitieni ar ceļgalu)",
    "KO (labais tiešais)",
    "TKO (tiesnesis aptur cīņu)",
  ],
};

function person(
  r: () => number,
  g: Gender,
  usedNames: Set<string>,
  lasts: Set<string> | null,
  ar?: [number, number],
): Entrant {
  for (let t = 0; t < 200; t++) {
    const c = r() < 0.6 ? "LV" : r() < 0.5 ? "LT" : "EE";
    const [fs, ls] = POOL[g][c];
    const n = fs[Math.floor(r() * fs.length)] + " " + ls[Math.floor(r() * ls.length)];
    const last = n.split(" ").pop()!;
    if (!usedNames.has(n) && !(lasts && lasts.has(last))) {
      usedNames.add(n);
      if (lasts) lasts.add(last);
      return { n, c, age: ar ? ar[0] + Math.floor(r() * (ar[1] - ar[0] + 1)) : undefined };
    }
  }
  return { n: "Dalībnieks " + usedNames.size, c: "LV" as Country };
}

function genResult(r: () => number, sport: Sport, nR: number, secs: number): Result {
  const win = r() < 0.5 ? "r" : "b";
  if (r() < 0.36) {
    const rd = 1 + Math.floor(r() * nR),
      sec = 8 + Math.floor(r() * (secs - 10)),
      t = Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
    const arr = KOTXT[sport]!;
    return { win, m: "KO", d: arr[Math.floor(r() * arr.length)], rd, t };
  }
  const split = r() < 0.2,
    cards = [0, 1, 2].map((j) => {
      const kw = split && j === 1 ? 1 : r() < 0.5 ? nR : nR - 1;
      const redK = win === "r" ? kw : nR - kw;
      return `${9 * nR + redK}-${9 * nR + nR - redK}`;
    });
  return {
    win,
    m: "DEC" as Method,
    d: `${split ? "Dalīts" : "Vienbalsīgs"} lēmums (${cards.join(", ")})`,
    rd: nR,
    t: Math.floor(secs / 60) + ":00",
  };
}

function genDivision(
  e: RawEvent,
  usedNames: Set<string>,
  g: Gender,
  label: string,
  size: number,
  state: "done" | "upcoming",
  a = "E",
) {
  const A = ageOf(e.sport, a),
    r = rng(hashStr(e.id + a + g + label)),
    id = divId(g, label, a),
    w = `${A[1]} · ${GENDER[g]} · ${label}`;
  const nR = 3,
    secs = e.sport === "kik" ? 120 : 180,
    rounds = `${nR} × ${secs / 60} min`;
  const stages: Stage[] = size === 8 ? ["QF", "SF", "F"] : size === 4 ? ["SF", "F"] : ["F"];
  const lasts = new Set<string>();
  let cur: Entrant[] = Array.from({ length: size }, () =>
    person(r, g, usedNames, lasts, [A[3], A[4]]),
  );
  const bouts: RawBout[] = [];
  stages.forEach((st, si) => {
    const next: Entrant[] = [];
    for (let k = 0; k < cur.length; k += 2) {
      const bt: RawBout = { div: id, stage: st, r: cur[k], b: cur[k + 1], w, rounds };
      if (st === "F") bt.title = `Čempiona cīņa · ${label}`;
      if (state === "done" && !cur[k].tbd && !cur[k + 1].tbd) {
        bt.res = genResult(r, e.sport, nR, secs);
        next.push(bt[bt.res.win as "r" | "b"] as Entrant);
      } else next.push({ n: `${k / 2 + 1}. ${st === "QF" ? "CF" : "PF"} uzvarētājs`, tbd: true });
      if (state !== "done") bt.time = si === 0 ? "Šodien vēlāk" : "Pēc iepriekšējās kārtas";
      bouts.push(bt);
    }
    cur = next;
  });
  e.bouts.push(...bouts);
}

type DivSpec = [Gender, string, number, "done" | "upcoming", string?];

// prettier-ignore
const DIVISIONS: [string, DivSpec[]][] = [
 ["rk26",[["M","55 kg",4,"done"],["M","65 kg",8,"done"],["M","70 kg",4,"upcoming"],["M","75 kg",8,"done"],["M","80 kg",2,"upcoming"],["M","+90 kg",2,"done"],
          ["S","51 kg",4,"done"],["S","54 kg",4,"upcoming"],["S","60 kg",2,"done"],["S","65 kg",4,"done"],
          ["M","60 kg",4,"done","Y"],["M","65 kg",8,"done","Y"],["M","75 kg",2,"upcoming","Y"],["S","57 kg",2,"done","Y"],["S","60 kg",4,"upcoming","Y"],
          ["M","50 kg",4,"done","J"],["M","55 kg",2,"done","J"],["S","48 kg",2,"upcoming","J"]]],
 ["kgp26",[["M","-63,5 kg",4,"done"],["M","-67 kg",8,"done"],["M","-71 kg",4,"done"],["M","-81 kg",4,"done"],["M","+91 kg",2,"done"],
          ["S","-56 kg",4,"done"],["S","-60 kg",4,"done"],["S","-65 kg",2,"done"],
          ["M","-63,5 kg",4,"done","J"],["M","-71 kg",8,"done","J"],["S","-56 kg",2,"done","J"],
          ["M","-57 kg",4,"done","C"],["S","-52 kg",2,"done","C"],
          ["M","-86 kg",2,"done","V"],["M","+91 kg",2,"done","V"]]]
];

/**
 * Adds the generated bracket bouts to the tournaments and lists their divisions, mutating `events`
 * exactly as the prototype does. `nameOf` resolves a corner to its display name.
 */
export function addDivisions(
  events: RawEvent[],
  nameOf: (x: RawBout["r"]) => string,
): Map<string, Division[]> {
  const byId = new Map(events.map((e) => [e.id, e]));
  const usedNames = new Set(
    events.flatMap((e) => e.bouts.flatMap((bt) => [bt.r, bt.b])).map(nameOf),
  );
  for (const [id, list] of DIVISIONS) {
    const e = byId.get(id);
    if (e) list.forEach(([g, l, n, st, a]) => genDivision(e, usedNames, g, l, n, st, a));
  }
  const divs = new Map<string, Division[]>();
  events
    .filter((e) => e.bracket)
    .forEach((e) => {
      const std = STD[e.sport],
        present = new Set(e.bouts.map((b) => b.div));
      divs.set(
        e.id,
        AGES[e.sport]
          .flatMap(([a]) =>
            (["M", "S"] as Gender[]).flatMap((g) =>
              std[g].map((l) => ({ id: divId(g, l, a), a, g, label: l })),
            ),
          )
          .filter((d) => present.has(d.id)),
      );
    });
  return divs;
}

export function judgesFor(eventId: string): string[] {
  const r = rng(hashStr(eventId));
  const pool = [...JUDGES];
  const out: string[] = [];
  while (out.length < 3) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  return out;
}

export type Scorecard = { j: string; rounds: [number, number][]; tot: [number, number] };

export const nRounds = (bt: RawBout): number => parseInt(bt.rounds, 10);

export function scorecards(eventId: string, i: number, bt: RawBout): Scorecard[] | null {
  const res = bt.res;
  if (!res) return null;
  const n = nRounds(bt),
    stop = res.m !== "DEC",
    scored = stop ? res.rd - 1 : n;
  const totals = [...res.d.matchAll(/(\d+)-(\d+)/g)].map((m) => [+m[1], +m[2]]);
  return judgesFor(eventId).map((j, ji) => {
    // The prototype concatenates the bout index as a number: e.id + i + j.
    const r = rng(hashStr(eventId + i + j));
    let k: number;
    if (!stop && totals[ji]) k = totals[ji][0] - 9 * n;
    else {
      k = 0;
      for (let x = 0; x < scored; x++)
        if (r() < (res.win === "r" ? 0.68 : res.win === "b" ? 0.32 : 0.5)) k++;
    }
    k = Math.max(0, Math.min(scored, k));
    const rounds = Array.from({ length: scored }, (_, x): [number, number] =>
      x < k ? [10, 9] : [9, 10],
    );
    for (let x = rounds.length - 1; x > 0; x--) {
      const y = Math.floor(r() * (x + 1));
      [rounds[x], rounds[y]] = [rounds[y], rounds[x]];
    }
    return {
      j,
      rounds,
      tot: rounds.reduce<[number, number]>((a, q) => [a[0] + q[0], a[1] + q[1]], [0, 0]),
    };
  });
}
