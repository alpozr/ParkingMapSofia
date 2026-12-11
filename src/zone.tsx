import raw from "./zones.json";
import type { Point } from "./data";
type Zone = "Blue" | "Green";
type Translate = (s: string) => string;
export const areas = raw as Record<
  Zone,
  GeoJSON.FeatureCollection<GeoJSON.MultiPolygon, { zone: Zone; id: number }>
>;
export const keys: Zone[] = ["Blue", "Green"];
export const tint = { Blue: "#175de0", Green: "#00825c" };
const cgm = "https://www.sofiatraffic.bg/bg/info-center/";
export const source = cgm + "pochasovo-plateno-parkirane";
export const gallery = (k: Zone) =>
  cgm + "karti-na-podzoni-za-lokalno" + (k === "Green" ? "-1" : "");
export function zoneAt({ lat, lng }: Point) {
  const matches = [];
  for (const key of keys)
    for (const f of areas[key].features) {
      let inside = false;
      for (const polygon of f.geometry.coordinates) {
        let odd = false;
        for (const ring of polygon)
          for (let i = 1; i < ring.length; i++) {
            const [x, y] = ring[i - 1],
              [u, v] = ring[i];
            if (
              y > lat !== v > lat &&
              lng < x + ((lat - y) * (u - x)) / (v - y)
            )
              odd = !odd;
            // Avoid assigning the wrong side of a boundary street within ~12 m.
            const dx = (u - x) * 82000,
              dy = (v - y) * 111000,
              a = (lng - x) * 82000,
              b = (lat - y) * 111000;
            const h = Math.max(
              0,
              Math.min(1, (a * dx + b * dy) / (dx * dx + dy * dy || 1)),
            );
            if (Math.hypot(a - h * dx, b - h * dy) < 12) return "edge";
          }
        if (odd) inside = true;
      }
      if (inside) matches.push(f.properties);
    }
  return matches.length > 1 ? "edge" : (matches[0] ?? null);
}
export function Rates({ k, t }: { k: Zone; t: Translate }) {
  const blue = k === "Blue";
  return (
    <div className="rate">
      <strong>
        {k} Zone · {blue ? "1,02" : "0,51"} € / {t("saat|hour|час")}
      </strong>
      <div>
        {t("İş günleri|Working days|Работни дни")} 08:30–
        {blue ? "20:00" : "19:30"}
        <br />
        {t("Cumartesi|Saturday|Събота")} {blue ? "08:30–20:00" : "10:00–18:00"}
      </div>
      <div>
        SMS {blue ? "1302" : "1303"} · {t("En fazla|Max|До")} {blue ? 2 : 4}{" "}
        {t("saat|hours|часа")}
      </div>
      <a href={source} target="_blank" rel="noreferrer">
        CGM · 10.08.2026 ↗
      </a>
    </div>
  );
}
export function ZoneInfo({ p, t }: { p: Point; t: Translate }) {
  const result = zoneAt(p);
  const code = result && result !== "edge" ? result : null;
  return (
    <div
      className="zone-info"
      style={{ borderColor: code ? tint[code.zone] : undefined }}
    >
      <strong>
        {code
          ? code.zone +
            " Zone · " +
            t("Alt bölge|Subzone|Подзона") +
            " " +
            code.id
          : t(
              result === "edge"
                ? "Bölge sınırı yakınında|Near zone boundary|Близо до граница"
                : "Bölge bilinmiyor|Zone unknown|Неизвестна зона",
            )}
      </strong>
      <small>
        {t(
          "Seçilen nokta · 2020 sınırları, güncelliği doğrulanmadı. Park izni ve ücret için tabelayı kontrol edin.|Selected point · 2020 boundaries, current extent unverified. Check signs for permission and fees.|Избрана точка · Граници от 2020 г., без актуална проверка. Проверете знаците и таксите.",
        )}
      </small>
      <details>
        <summary>
          {t(
            "Ücretli bölgeler ve saatler|Paid zones and hours|Платени зони и часове",
          )}
        </summary>
        {(code ? [code.zone] : keys).map((k) => (
          <Rates key={k} k={k} t={t} />
        ))}
      </details>
    </div>
  );
}
