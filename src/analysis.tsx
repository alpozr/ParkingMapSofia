import { levels, outcomes } from "./analysisData";
import { useState } from "react";
import { type Visit, type Spot, kind, distance } from "./data";
import { stats } from "./stats";
import { center } from "./map";
const regions: [string, number, number][] = [
  ["Sofia Center", center.lat, center.lng],
  ["Manastirski Livadi", 42.6578782, 23.2945689],
  ["Lozenets", 42.6734543, 23.3256852],
  ["Mladost 1", 42.6582334, 23.369937],
  ["Studentski Grad", 42.6513461, 23.347883],
  ["Oborishte", 42.701951, 23.3378389],
  ["Vladimir Vazov", 42.7054452, 23.4006748],
  ["Nadezhda 1", 42.7264447, 23.2965083],
  ["Lyulin", 42.7181255, 23.2543959],
  ["Vitosha", 42.6468281, 23.3292104],
  ["Krasno Selo", 42.6736589, 23.2825005],
];
export default function Analysis({
  t,
  spots,
  visits,
  heat,
}: {
  t: (x: string) => string;
  spots: Spot[];
  visits: Visit[];
  heat: (a: Spot[]) => void;
}) {
  const [i, choose] = useState(0);
  const [, lat, lng] = regions[i];
  const local = spots.filter(
      (s) => !s.tags.side && distance({ lat, lng }, s) <= 1000,
    ),
    ids = new Map(local.map((s) => [s.id, s])),
    v = visits.filter((x) => ids.has(x.id)),
    m = stats(v);
  return (
    <>
      <select value={i} onChange={(e) => choose(+e.target.value)}>
        {regions.map(([name], j) => (
          <option key={j} value={j}>
            {name}
          </option>
        ))}
      </select>
      <p>
        OSM · 1 km · {lat}, {lng}
      </p>
      {[
        local.length,
        local.filter((s) => kind(s) === 1).length,
        local.filter((s) => s.tags.fee === "yes").length,
        local.filter((s) => !["yes", "no"].includes(s.tags.fee)).length,
        m.count,
        m.wait,
        m.rate,
        m.best,
      ].map((x, j) => (
        <article className="justify-between" key={j}>
          {t(
            [
              "Otopark|Parking|Паркинги",
              "Ücretsiz|Free|Безплатни",
              "Ücretli|Paid|Платени",
              "Ücret bilinmiyor|Fee unknown|Неясна такса",
              "Deneyim|Attempts|Опити",
              "Bekleme (dk)|Wait (min)|Чакане (мин)",
              "Başarı|Success|Успех",
              "En iyi aralık|Best period|Най-добро време",
            ][j],
          )}
          <strong>{x}</strong>
        </article>
      ))}
      <button
        disabled={v.length < 10}
        onClick={() => heat(v.map((x) => ids.get(x.id)!))}
      >
        {t(
          "Deneyim yoğunluğu (10+)|Experience heatmap (10+)|Карта на опитите (10+)",
        )}
      </button>
      <h2>{t("Tüm geçmiş|All history|История")}</h2>
      {!visits.length && <p>{t(levels[0])}</p>}
      {visits.map((x, i) => (
        <p key={i}>
          {new Date(x.time).toLocaleString(undefined, {
            timeZone: "Europe/Sofia",
          })}{" "}
          · {spots.find((s) => s.id === x.id)?.tags.name || x.id} ·{" "}
          {t(outcomes[x.result])} · ★{x.rating} · {x.wait} min · {x.note}
        </p>
      ))}
    </>
  );
}
