export type Point = { lat: number; lng: number };
export type Spot = Point & {
  id: string;
  tags: Record<string, string>;
  date: string;
  personal?: boolean;
};
export type Raw = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags: Spot["tags"];
  timestamp: string;
};
export const colors = [
  "#155ce6",
  "#098959",
  "#2166eb",
  "#8051ce",
  "#c15a08",
  "#cf384d",
  "#637489",
  "#e6ac10",
];
export function parse(r: Raw): Spot[] {
  const p = r.center ?? r,
    t = r.tags || {};
  if (!Number.isFinite(p.lat) || !Number.isFinite(p.lon)) return [];
  const base = {
    lat: p.lat!,
    lng: p.lon!,
    date: r.timestamp?.slice(0, 10) || "",
    id: r.type + "/" + r.id,
    tags: t,
  };
  if (t.amenity === "parking") return [base];
  return ["left", "right"].flatMap((side) => {
    let val = (suffix: string) =>
      [side, "both"]
        .map(
          (s) =>
            t["parking:" + s + suffix] ||
            t[
              "parking:" + (suffix ? "condition" : "lane") + ":" + s + suffix
            ] ||
            (!suffix ? t["parking:condition:" + s] : ""),
        )
        .find(Boolean);
    let lane = val(""),
      condition =
        val(":restriction") ||
        t["parking:condition:" + side] ||
        t["parking:condition:both"] ||
        "";
    if (!lane || ["separate", "no_markings"].includes(lane)) return [];
    return [
      {
        ...base,
        id: base.id + "#" + side,
        tags: {
          ...t,
          parking: lane,
          side,
          restriction: condition,
          fee: val(":fee") || (condition === "ticket" ? "yes" : ""),
          maxstay: val(":maxstay") || t.maxstay,
          access: val(":access") || t.access,
        },
      },
    ];
  });
}
export function kind(s: Spot) {
  let t = s.tags;
  if (
    /^(no|no_parking|no_stopping|no_standing)$/.test(t.parking) ||
    /^no_(parking|stopping|standing)$/.test(t.restriction)
  )
    return 5;
  if (s.personal) return 7;
  if (
    t.access === "private" ||
    ["underground", "multi-storey", "garage_boxes"].includes(t.parking)
  )
    return 3;
  if (
    t.maxstay ||
    Object.keys(t).some((k) => k.includes("conditional")) ||
    t.access === "customers" ||
    t.fee === "interval" ||
    t.access === "permit" ||
    (t.restriction && t.restriction !== "ticket")
  )
    return 4;
  return t.fee === "yes"
    ? 2
    : t.fee === "no" &&
        allowed(s) &&
        ["yes", "public", "permissive"].includes(t.access)
      ? 1
      : 6;
}
export function allowed(s: Spot) {
  let t = s.tags;
  const type = t.parking || "";
  if (
    t.side ||
    t.highway ||
    t.emergency ||
    t.restriction ||
    t.reserved ||
    t.crossing ||
    t.public_transport ||
    t.fire_hydrant ||
    t.disabled === "designated" ||
    t.parking_space === "disabled"
  )
    return false;
  if (
    !s.personal &&
    type &&
    ![
      "surface",
      "underground",
      "multi-storey",
      "street_side",
      "rooftop",
      "carports",
    ].includes(type)
  )
    return false;
  if (
    /kerb|sidewalk|impound|^no$|no_parking|no_stopping|no_standing|bus.stop|fire.exit|disabled|engelli|yasak|kaldırım|no parking|crossing|инвалид|забранено|тротоар|yaya geçidi|otobüs durağı|yangın çıkışı/i.test(
      [type, t.name, t.conditions, t.description].join(" "),
    ) ||
    type === "no"
  )
    return false;
  if (s.personal && t.access !== "yes") return false;
  return (
    (!t.access || ["yes", "public", "permissive"].includes(t.access)) &&
    !Object.keys(t).some((k) => k.includes("conditional")) &&
    ![t.motor_vehicle, t.vehicle, t.motorcar].some((v) => v && v !== "yes") &&
    ![t.bus, t.hgv, t.taxi].includes("designated") &&
    !(
      t.capacity &&
      (+t.capacity === 0 || +t.capacity <= Number(t["capacity:disabled"]))
    )
  );
}
export function distance(a: Point, b: Point) {
  let r = Math.PI / 180;
  return Math.round(
    12742000 *
      Math.asin(
        Math.sqrt(
          Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
            Math.cos(a.lat * r) *
              Math.cos(b.lat * r) *
              Math.sin(((b.lng - a.lng) * r) / 2) ** 2,
        ),
      ),
  );
}
let last = 0;
export async function refresh(box: string, signal: AbortSignal) {
  if (Date.now() - last < 30000) throw Error();
  last = Date.now();
  const data =
    "[out:json][timeout:15];(nwr[amenity=parking](" +
    box +
    ');way[~"^parking:(lane|left|right|both)"~"."](' +
    box +
    "););out meta center;";
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(
        import.meta.env.VITE_OVERPASS ||
          "https://overpass-api.de/api/interpreter",
        {
          method: "POST",
          body: new URLSearchParams({ data }),
          signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
        },
      );
      if (res.status < 500 && !res.ok) break;
      const body = await res.json();
      if (!res.ok || body.remark) throw Error();
      return (body.elements as Raw[]).flatMap(parse);
    } catch (e) {
      if (signal.aborted || i === 2) throw e;
      await new Promise((r) => setTimeout(r, 2000 * 2 ** i));
    }
  }
  throw Error();
}
export type Visit = {
  id: string;
  time: number;
  result: number;
  wait: number;
  rating: number;
  note: string;
};
export type Place = Point & { name: string; key: string; kind: string };
export const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(
      /[а-я]/g,
      (x) =>
        "a b v g d e zh z i y k l m n o p r s t u f h ts ch sh sht a y yu ya".split(
          " ",
        )[x.charCodeAt(0) - 1072],
    )
    .replace(/[^a-z0-9]/g, "");
export function place([name, lat, lng, kind, en]: [
  string,
  number,
  number,
  string,
  string,
]): Place {
  return { name, lat, lng, key: norm(name + " " + en), kind };
}
let next = 0;
export async function geocode(
  q: string,
  signal: AbortSignal,
): Promise<Place[]> {
  const key = "geo-" + q,
    cache = sessionStorage.getItem(key);
  if (cache) return JSON.parse(cache);
  if (Date.now() < next) return [];
  next = Date.now() + 1500;
  const res = await fetch(
    (import.meta.env.VITE_GEOCODER ||
      "https://nominatim.openstreetmap.org/search") +
      "?" +
      new URLSearchParams({
        q,
        format: "jsonv2",
        limit: "8",
        viewbox: "23.19,42.79,23.50,42.58",
        bounded: "1",
        countrycodes: "bg",
      }),
    { signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]) },
  );
  if (!res.ok) throw Error();
  const list = (await res.json()).map(
    (v: { display_name: string; lat: string; lon: string }) =>
      place([v.display_name, +v.lat, +v.lon, "address", ""]),
  );
  sessionStorage.setItem(key, JSON.stringify(list));
  return list;
}
export const weights = [80, 22, 15, 20, 25, 10, 40];
export function score(s: Spot, d: number, visits: Visit[], w = weights) {
  let v = visits.filter((x) => x.id === s.id);
  return [
    1 - d / 1000,
    kind(s) === 1 || (s.personal && s.tags.fee === "no") ? 1 : 0,
    s.tags.access === "yes" ? 1 : 0,
    (v[0]?.rating || Number(s.tags.rating) || 0) / 5,
    v.length ? v.filter((x) => x.result < 3).length / v.length : 0,
    Math.exp(-Math.max(0, Date.now() - Date.parse(s.date)) / 31536000000) || 0,
    s.personal ? 1 : 0,
  ].reduce((a, b, i) => a + b * w[i], 0);
}
