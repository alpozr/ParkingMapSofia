import { it, expect } from "vitest";
import { parse, kind, allowed, distance } from "./data";
const data = {
  type: "way",
  id: 1,
  lat: 42,
  lon: 23,
  timestamp: "",
  tags: { "parking:left": "no", "parking:lane:right": "parallel" },
};
it("street restrictions", () => expect(parse(data).map(kind)).toEqual([5, 6]));
it("unknown fee", () =>
  expect(kind(parse({ ...data, tags: { amenity: "parking" } })[0])).toBe(6));
it("private", () =>
  expect(
    allowed(
      parse({ ...data, tags: { amenity: "parking", access: "private" } })[0],
    ),
  ).toBe(false));
it("distance", () =>
  expect(distance({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBe(111195));
import { score, norm } from "./data";
it("scoring", () => {
  let s = parse(data)[1];
  expect(score(s, 300, [])).toBeLessThan(score(s, 100, []));
  expect(score({ ...s, personal: true }, 150, [])).toBeGreaterThan(
    score(s, 100, []),
  );
});
it("Cyrillic", () => expect(norm("Студентски град")).toBe("studentskigrad"));
import { stats, remaining, price } from "./stats";
it("no speculative predictions", () => expect(stats([]).level).toBe(0));
it("recent outcomes", () =>
  expect(
    stats(Array(7).fill({ time: Date.now(), result: 0, wait: 1 })).level,
  ).toBe(3));
it("timer", () => {
  expect(remaining(12345, 12000)).toBe(1);
  expect(remaining(1, 2)).toBe(0);
});
it("fees require an in-force tariff", () => {
  const fixture = {
    source: "https://example.org",
    from: "2026-01-01",
    to: "2026-01-31",
    days: [4],
    perHour: 2,
    maxMinutes: 120,
    open: 600,
    close: 900,
    exceptions: [],
    sms: "",
    pay: "",
  };
  expect(price("2026-01-08T10:00", 70, fixture)).toBe(4);
  expect(price("2026-01-08T10:00", 130, fixture)).toBeNull();
  expect(price("2026-01-08T10:00", 60)).toBeNull();
});
it("no free label from missing access, restrictions or conditional fees", () => {
  for (const extra of [
    {},
    { access: "private" },
    { access: "yes", "fee:conditional": "yes @ (Mo-Fr)" },
  ]) {
    const s = parse({
      ...data,
      tags: { amenity: "parking", fee: "no", ...extra } as Record<
        string,
        string
      >,
    })[0];
    expect(kind(s)).not.toBe(1);
  }
});
it("excludes unsafe parking", () => {
  const cases: Record<string, string>[] = [
    { parking: "on_kerb" },
    { access: "no" },
    { parking_space: "disabled" },
    { parking: "no" },
    { highway: "bus_stop" },
    { highway: "crossing" },
    { emergency: "fire_exit" },
    { capacity: "2", "capacity:disabled": "2" },
  ];
  for (const tags of cases) {
    expect(
      allowed(
        parse({
          ...data,
          tags: { amenity: "parking", ...tags } as Record<string, string>,
        })[0],
      ),
    ).toBe(false);
  }
});
it("relation centers and explicit public free parking", () => {
  const s = parse({
    ...data,
    type: "relation",
    center: { lat: 42.7, lon: 23.3 },
    tags: { amenity: "parking", fee: "no", access: "yes" },
  })[0];
  expect(s.lat).toBe(42.7);
  expect(kind(s)).toBe(1);
});
