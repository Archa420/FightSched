/** docs/demo/demo-data.json, loaded back, must hold exactly the prototype's embedded data. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEMO, load } from "@/lib/data/load";

const html = readFileSync("docs/prototype/cinu-kalendars.html", "utf8");

function literal(name: string): Record<string, unknown>[] {
  const start = html.indexOf(`const ${name} = [`);
  const end = html.indexOf("\n];", start);
  expect(start).toBeGreaterThan(0);
  // Pin the prototype's one live date expression to the export day.
  const src = html
    .slice(start + `const ${name} = `.length, end + 2)
    .replace(/date:\(d=>`[^`]*`\)\(new Date\(\)\)/, `date:"${DEMO.about.exportDate}"`);
  return new Function(`return ${src}`)();
}

const loaded = load(DEMO.about.exportDate);

describe("demo-data.json against the prototype", () => {
  it("fighters match", () => {
    const proto = literal("F");
    expect(loaded.fighters.map(({ clubId: _c, photo: _p, ...f }) => f)).toEqual(proto);
  });

  it("events match, with the prototype's hand-written bouts first", () => {
    const proto = literal("E");
    expect(loaded.events.map((e) => e.id)).toEqual(proto.map((e) => e.id));
    loaded.events.forEach((e, k) => {
      const p = proto[k] as { bouts: Record<string, unknown>[] } & Record<string, unknown>;
      const { bouts, time: _t, image: _i, divs: _d, ageNames: _a, ...rest } = e;
      const { bouts: pb, ...prest } = p;
      expect(rest).toEqual(prest);
      // Hand-written bouts are the first ones; generated bracket bouts follow.
      pb.forEach((b, i) => {
        const { judges: _j, scores: _s, ...mine } = bouts[i];
        expect(mine).toEqual(b);
      });
    });
  });
});
