import { useRegisterSW } from "virtual:pwa-register/react";

import { useEffect, useState, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import { setup, center } from "./map";
import {
  parse,
  kind,
  colors,
  distance,
  allowed,
  refresh,
  type Spot,
  type Point,
} from "./data";
import {
  LocateFixed,
  Plus,
  Minus,
  Layers,
  Navigation,
  MapPin,
  Search,
  X,
  Map as MapIcon,
  Bike,
  Heart,
  ChartColumn,
  User,
  Timer,
  MapPinPlus,
  SlidersHorizontal,
} from "lucide-react";
import "./style.css";
type View = ReturnType<typeof setup>;
const labels = [
  "Tümü|All|Всички",
  "Ücretsiz|Free|Безплатни",
  "Ücretli|Paid|Платени",
  "Kapalı / Özel|Indoor / Private|Закрити / Частни",
  "Koşullu|Conditional|Условни",
  "Yasak|Prohibited|Забранени",
  "Bilinmiyor|Unknown|Неизвестно",
  "Kişisel|Personal|Лични",
];
const tabs = [
  "Harita|Map|Карта",
  "Kurye|Courier|Куриер",
  "Favoriler|Favorites|Любими",
  "Analiz|Analysis|Анализ",
  "Profil|Profile|Профил",
];
import L from "leaflet";
import {
  type Place,
  type Visit,
  place,
  norm,
  geocode,
  score,
  weights,
} from "./data";
import { Edit, fields, submit } from "./forms";
import type { User as Account } from "@supabase/supabase-js";
type Backend = typeof import("./cloud");
const folders = [
  "Ev çevresi|Home|Дом",
  "İş çevresi|Work|Работа",
  "Kurye bölgeleri|Courier areas|Куриерски зони",
  "AVM|Mall|Мол",
  "Şehir merkezi|Centre|Център",
  "Ücretsiz park yerleri|Free parking|Безплатни",
];
import { lazy, Suspense } from "react";
import { Clock } from "./timer";
import { zoneAt, ZoneInfo, areas, keys, tint, gallery } from "./zone";
import { stats } from "./stats";
import { levels, outcomes } from "./analysisData";
const Analysis = lazy(() => import("./analysis"));
const ranges = [100, 200, 300, 500, 1000];
const initial = {
  remote: true,
  notes: {} as Record<string, string>,
  lang: 0,
  dark: false,
  radius: 300,
  weights,
  visits: [] as Visit[],
  mine: [] as Spot[],
  fav: {} as Record<string, string>,
};
const route = () =>
  Math.max(
    0,
    ["map", "courier", "favorites", "analysis", "profile"].indexOf(
      location.hash.slice(1),
    ),
  );
function App() {
  const {
    needRefresh: [upgrade],
    updateServiceWorker,
  } = useRegisterSW();
  const [online, status] = useState(navigator.onLine);
  useEffect(() => {
    window.onoffline = () => status(false);
    window.ononline = () => status(true);
  }, []);
  const [data, setData] = useState<typeof initial>(
    () => JSON.parse(localStorage.getItem("pm-guest") || "null") || initial,
  );
  const [loaded, markLoaded] = useState(false);
  const [refreshed, stamp] = useState(localStorage.getItem("pm-date"));
  const [end, setEnd] = useState(Number(localStorage.getItem("pm-end")) || 0),
    [zones, zone] = useState(() =>
      keys.filter((k) => localStorage.getItem("pm-zone-" + k) !== "off"),
    ),
    [streetPoint, pointAt] = useState<Point>(center),
    [heat, setHeat] = useState<L.Layer>();
  const [street, setStreet] = useState<import("./map").Street>();
  const [spot, select] = useState<Spot>();
  const [conflict, stale] = useState(false);
  const [backend, connect] = useState<Backend>(),
    [user, account] = useState<Account>(),
    [photoUrl, image] = useState(""),
    [group, folder] = useState(""),
    [road, roadLayer] = useState(false);
  const rev = useRef(0),
    queue = useRef(Promise.resolve()),
    ready = useRef(true);
  const uid = user?.id || "";
  useEffect(() => {
    import("./cloud").then((b) => {
      connect(b);
      b.cloud?.auth.onAuthStateChange((_event, session) => {
        let u = session?.user;
        account((prev) => (prev?.id === u?.id ? prev : u));
      });
    });
  }, []);
  useEffect(() => {
    open("");
    select(undefined);
    folder("");
    heat?.remove();
    setHeat(undefined);
    if (!user) {
      setData(
        JSON.parse(localStorage.getItem("pm-guest") || "null") || initial,
      );
      ready.current = true;
      return;
    }
    ready.current = false;
    stale(false);
    setData(initial);
    let cancelled = false;
    backend!
      .cloud!.from("private_maps")
      .select("*")
      .eq("user_id", uid)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          stale(true);
          return msg(failure);
        }
        rev.current = data?.revision || 0;
        setData({ ...initial, ...data?.payload });
        ready.current = true;
      });
    // Recheck after returning from another device. Avoid replacing an open editor.
    async function resume() {
      if (
        document.hidden ||
        !ready.current ||
        document.querySelector("section:not([hidden]) form")
      )
        return;
      await queue.current;
      if (cancelled || !ready.current) return;
      const before = rev.current;
      const { data } = await backend!
        .cloud!.from("private_maps")
        .select("*")
        .eq("user_id", uid)
        .maybeSingle();
      if (
        !cancelled &&
        data &&
        data.revision > before &&
        rev.current === before &&
        ready.current
      ) {
        rev.current = data.revision;
        setData({ ...initial, ...data.payload });
      }
    }
    document.addEventListener("visibilitychange", resume);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", resume);
    };
  }, [uid]);
  useEffect(() => {
    let path = spot?.tags.photo,
      active = true;
    image("");
    if (path?.startsWith("data:image/jpeg;base64,")) image(path);
    else if (uid && path?.startsWith(uid + "/"))
      backend?.cloud?.storage
        .from("parking")
        .createSignedUrl(path, 600)
        .then((r) => {
          if (active) image(r.data?.signedUrl || "");
        });
    return () => {
      active = false;
    };
  }, [spot, uid]);
  function save(p: Partial<typeof data>) {
    if (!ready.current) {
      msg(failure);
      return false;
    }
    const d = { ...data, ...p };
    if (!user) {
      try {
        localStorage.setItem("pm-guest", JSON.stringify(d));
      } catch {
        msg(t("Depolama dolu|Storage full|Пълна памет"));
        return false;
      }
    } else
      queue.current = queue.current
        .then(async () => {
          if (
            !ready.current ||
            uid !==
              (await backend!.cloud!.auth.getSession()).data.session?.user.id
          )
            return;
          let table = backend!.cloud!.from("private_maps"),
            revision = rev.current + 1;
          const row = { user_id: uid, payload: d, revision };
          let result = await (
            rev.current
              ? table.update(row).eq("user_id", uid).eq("revision", rev.current)
              : table.insert(row)
          )
            .select("revision")
            .single();
          if (result.error) throw Error();
          rev.current = revision;
        })
        .catch(() => {
          ready.current = false;
          stale(true);
          msg(
            t(
              "Eşitleme hatası. Dışa aktarın ve yenileyin.|Sync failed. Export and reload.|Грешка. Експортирайте и презаредете.",
            ),
          );
        });
    setData(d);
    return true;
  }

  const { lang, dark, radius, visits, mine, fav } = data,
    t = (s: string) => s.split("|")[lang] || s.split("|")[0];
  const ref = useRef<View | null>(null),
    [origin, move] = useState<Point>(center),
    [gps, locate] = useState<Point>(),
    [spots, load] = useState<Spot[]>([]),
    [filter, setFilter] = useState(0),
    [panel, open] = useState(""),
    [toast, msg] = useState(""),
    [tiles, setTiles] = useState(false);
  const [tab, setTab] = useState(route),
    [q, query] = useState(""),
    [places, index] = useState<Place[]>([]),
    [results, list] = useState<Place[]>([]),
    [target, aim] = useState<Place>(),
    [expanded, expand] = useState(false),
    [busy, wait] = useState(false);
  const api = useRef<AbortController | null>(null),
    search = useRef<AbortController | null>(null);
  const courier = tab === 1,
    base = target || origin;
  const currentArea = useMemo(() => zoneAt(base), [base]);
  const failure = t(
    "Bağlantı hatası · Yerel veri kullanılıyor|Connection error · Using local data|Грешка · Локални данни",
  );
  useEffect(() => {
    ref.current = setup(
      (p) => {
        move({ ...p });
        api.current?.abort();
      },
      (p, segment) => {
        setStreet(segment);
        pointAt(p);
        select(undefined);
        ref.current!.map.panTo(p, { animate: false });
        aim(undefined);
        query("");
        open(segment ? "street" : "");
        expand(false);
      },
    );
    fetch("spots.json")
      .then((r) => r.json())
      .then((r) =>
        load(
          merge(
            r.flatMap(parse),
            JSON.parse(localStorage.getItem("pm-live") || "[]"),
          ),
        ),
      )
      .catch(() => msg(failure))
      .finally(() => markLoaded(true));
    fetch("poi.json")
      .then((r) => r.json())
      .then((r) => index(r.map(place)))
      .catch(() => msg(failure));
    window.onhashchange = () => {
      setTab(route());
      open("");
      expand(false);
    };
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.lang = ["tr", "en", "bg"][lang];
  }, [dark, lang]);
  function merge(a: Spot[], b: Spot[]) {
    return Array.from(new Map([...a, ...b].map((x) => [x.id, x])).values());
  }
  async function update() {
    const m = ref.current!.map,
      b = m.getBounds(),
      a = (api.current = new AbortController());
    if (m.getZoom() < 15) return msg(t("Haritaya yaklaşın|Zoom in|Увеличете"));
    wait(true);
    try {
      const fresh = await refresh(
        [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()]
          .map((n) => n.toFixed(3))
          .join(","),
        a.signal,
      );
      if (!a.signal.aborted) {
        let date = new Date().toISOString().slice(0, 10);
        stamp(date);
        localStorage.setItem("pm-date", date);
        localStorage.setItem("pm-live", JSON.stringify(fresh));
        load(merge(spots, fresh));
        msg("OSM ✓ " + fresh.length);
      }
    } catch {
      if (!a.signal.aborted) msg(failure);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    let id = setTimeout(() => msg(""), 4500);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    search.current?.abort();
    let id = setTimeout(() => {
      let key = norm(q);
      list(
        !key
          ? []
          : places
              .filter((p) => p.key.includes(key))
              .sort(
                (a, b) =>
                  Number(courier && /restaurant|fast_food/.test(b.kind)) -
                    Number(courier && /restaurant|fast_food/.test(a.kind)) ||
                  distance(origin, a) - distance(origin, b),
              )
              .slice(0, 12),
      );
    }, 220);
    return () => clearTimeout(id);
  }, [places, q, courier]);
  function focus(p: Point, z = 17) {
    ref.current!.map.setView(p, z);
  }
  function gpsClick() {
    if (!navigator.geolocation)
      return msg(t("GPS kullanılamıyor|GPS unavailable|Няма GPS"));
    navigator.geolocation?.getCurrentPosition(
      ({ coords: c }) => {
        const p = { lat: c.latitude, lng: c.longitude };
        locate(p);
        aim(undefined);
        query("");
        focus(p);
      },
      () => msg(t("GPS konumu alınamadı|GPS unavailable|Няма GPS")),
      { timeout: 10000 },
    );
  }
  useEffect(() => {
    let g = L.layerGroup().addTo(ref.current!.map);
    zones.forEach((k) => {
      L.geoJSON(areas[k], {
        interactive: false,
        style: {
          color: tint[k],
          fillOpacity: 0.13,
          opacity: 0.68,
          weight: 2,
          dashArray: "5 4",
        },
      }).addTo(g);
    });
    return () => {
      g.remove();
    };
  }, [zones]);
  const visible = useMemo(
    () =>
      [...mine, ...spots].filter(
        (s) =>
          (road || !s.tags.side || filter === 5) &&
          (!filter ||
            kind(s) === filter ||
            (filter === 2 && s.tags.fee === "yes") ||
            (filter === 1 && s.personal && s.tags.fee === "no")) &&
          (!courier ||
            (allowed(s) &&
              (visits.find((v) => v.id === s.id)?.result || 0) < 4)),
      ),
    [filter, spots, mine, courier, road, visits],
  );
  useEffect(() => {
    const group = ref.current!.selection.clearLayers();
    if (street && panel === "street")
      L.polyline(street.line, {
        interactive: false,
        color: "#185ce3",
        weight: 7,
        opacity: 0.72,
      }).addTo(group);
  }, [street, panel]);
  function show(s: Spot) {
    select(s);
    open("detail");
    focus(s);
  }
  useEffect(() => {
    ref.current!.show(visible, show);
  }, [visible, origin]);
  useEffect(() => {
    let g = ref.current!.overlay.clearLayers();
    if (gps)
      L.circleMarker(gps, {
        radius: 9,
        color: "white",
        fillColor: "#1769fa",
        fillOpacity: 1,
      }).addTo(g);
    if (target) {
      L.circle(target, {
        radius,
        color: "#2569ff",
        weight: 1,
        fillOpacity: 0.06,
      }).addTo(g);
      L.circleMarker(target, {
        radius: 9,
        color: "#142449",
        fillOpacity: 1,
      }).addTo(g);
    }
  }, [target, radius, gps]);
  const blocked = useMemo(
    () =>
      new Set(
        [...visits].reverse().reduce((m, v) => {
          if (v.result >= 4) m.add(v.id);
          else m.delete(v.id);
          return m;
        }, new Set<string>()),
      ),
    [visits],
  );
  const safe = (s: Spot) => allowed(s) && !blocked.has(s.id);
  const nearby = useMemo(
    () =>
      visible
        .filter(
          (s) =>
            Math.abs(s.lat - base.lat) < 0.01 &&
            Math.abs(s.lng - base.lng) < 0.014 &&
            safe(s),
        )
        .map((s) => ({ s, d: distance(s, base) }))
        .filter((x) => x.d <= radius)
        .map((x) => ({ ...x, value: score(x.s, x.d, visits, data.weights) }))
        .sort((a, b) => b.value - a.value || a.d - b.d),
    [visible, base, radius, data],
  );

  const add = t("Park noktası ekle|Add parking|Добави паркинг"),
    remove = t("Sil|Delete|Изтрий");
  const favorites = [...mine, ...spots].filter(
    (s) => fav[s.id] && (!group || fav[s.id] === group),
  );
  const allFolders = Array.from(new Set([...folders, ...Object.values(fav)]));
  function favorite(s: Spot, value: string) {
    let next = { ...fav };
    if (value) next[s.id] = value;
    else delete next[s.id];
    save({ fav: next });
  }

  const title = (s: Spot) =>
    s.tags.name ||
    s.tags.operator ||
    s.tags.near ||
    t("Otopark|Parking|Паркинг") + " · " + s.id.split("/").pop()?.slice(-4);
  const nav = (s: Spot) =>
    safe(s) && (
      <a
        className="go"
        aria-label="Google Maps"
        target="_blank"
        rel="noreferrer"
        href={
          "https://www.google.com/maps/dir/?api=1&destination=" +
          s.lat +
          "," +
          s.lng
        }
      >
        <Navigation size={19} />
      </a>
    );
  const meters = (d: number) =>
    d + " m · ~" + Math.max(1, Math.ceil(d / 75)) + t(" dk| min| мин");
  const row = (s: Spot, d: number) => (
    <article key={s.id}>
      <button className="row" onClick={() => show(s)}>
        <b style={{ background: colors[kind(s)] }}>P</b>
        <span>
          <strong>{title(s)}</strong>
          <small>
            <i style={{ background: colors[kind(s)] }} />
            {t(labels[kind(s)])} · {meters(d)}
          </small>
        </span>
      </button>
      {nav(s)}
    </article>
  );
  const range = (
    <select
      aria-label={t("Yarıçap|Radius|Радиус")}
      value={radius}
      onChange={(e) => save({ radius: +e.target.value })}
    >
      {ranges.map((r) => (
        <option value={r} key={r}>
          {r} m
        </option>
      ))}
    </select>
  );
  const safety = t(
    "Kuş uçuşu · Tahmini yürüyüş. Tabelalar ve yerel kurallar önceliklidir. Yalnızca güvenle durduğunuzda kullanın.|Straight line · Estimated walk. Signs and local rules prevail. Use only when safely stopped.|По права линия · Приблизително пеша. Спазвайте знаците и правилата. Използвайте само в покой.",
  );
  const empty = <p>{t("Eşleşen kayıt yok|No matching records|Няма записи")}</p>;
  const history = visits.filter((v) => v.id === spot?.id);
  const tagText = (k: string, v: string) => {
    const terms: Record<string, string> = {
      surface: "Açık|Surface|Открит",
      underground: "Yeraltı|Underground|Подземен",
      "multi-storey": "Katlı|Multi-storey|Многоетажен",
      street_side: "Yol kenarı|Street side|Край пътя",
      private: "Özel|Private|Частен",
      customers: "Müşteriler|Customers|Клиенти",
      yes: "Evet|Yes|Да",
      no: "Hayır|No|Не",
      permit: "İzin gerekli|Permit required|С разрешение",
    };
    return (k === "parking" || k === "access") && Object.hasOwn(terms, v)
      ? t(terms[v])
      : v;
  };
  const feeLabel = (s: Spot) =>
    t(
      labels[
        s.tags["fee:conditional"]
          ? 4
          : s.tags.fee === "yes"
            ? 2
            : kind(s) === 1 || (s.personal && s.tags.fee === "no")
              ? 1
              : 6
      ],
    );
  const layers = (
    <>
      {labels.map((l, i) => (
        <button
          key={i}
          aria-pressed={filter === i}
          onClick={() => {
            setFilter(i);
            open("");
          }}
        >
          {i > 0 ? (
            <i style={{ background: colors[i] }} />
          ) : (
            <SlidersHorizontal size={15} />
          )}
          {t(l)}
        </button>
      ))}
    </>
  );

  return (
    <main className={courier ? "courier" : ""}>
      <div id="map" />
      {!target && <div className="cross" aria-hidden="true" />}
      <aside>
        <header>
          <b className="logo">P</b>
          <strong>
            ParkingMap <em>Sofia</em>
          </strong>
          <button
            aria-label={t("Sayaç|Timer|Таймер")}
            onClick={() => open("timer")}
          >
            <Timer size={22} />
          </button>
        </header>
        <form
          className="search"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!q.trim()) return;
            if (!data.remote)
              return msg(
                t(
                  "Çevrimiçi arama kapalı|Online search disabled|Онлайн търсенето е изключено",
                ),
              );
            aim(undefined);
            let a = (search.current = new AbortController());
            try {
              const r = await geocode(q, a.signal);
              if (!a.signal.aborted) {
                list(r);
                if (!r.length)
                  msg(t("Eşleşen kayıt yok|No matches|Няма записи"));
              }
            } catch {
              if (!a.signal.aborted) msg(failure);
            }
          }}
        >
          <button type="submit" aria-label={t("Ara|Search|Търси")}>
            <Search />
          </button>
          <input
            maxLength={180}
            value={q}
            placeholder={t(
              courier
                ? "Restoran ara|Find a restaurant|Търси ресторант"
                : "Adres veya restoran ara|Search address or restaurant|Адрес или ресторант",
            )}
            onChange={(e) => {
              query(e.target.value);
              aim(undefined);
              open("");
              if (tab > 1) location.hash = "map";
            }}
          />
          {q && (
            <button
              type="button"
              aria-label="X"
              onClick={() => {
                query("");
                aim(undefined);
              }}
            >
              <X />
            </button>
          )}
        </form>
        {q && !target && (
          <div className="results">
            {results.map((p, i) => (
              <button
                key={i}
                onClick={() => {
                  aim(p);
                  query(p.name);
                  focus(p, 16);
                  expand(false);
                }}
              >
                <MapPin size={18} />
                {p.name} · {distance(origin, p)} m
              </button>
            ))}
            <p>
              {data.remote &&
                t(
                  "Adres için Enter · Nominatim|Enter for address · Nominatim|Enter за адрес · Nominatim",
                )}
            </p>
          </div>
        )}
        <div className="chips">{layers}</div>
      </aside>
      <button
        className="add"
        aria-label={add}
        onClick={() => {
          select(undefined);
          open("edit");
        }}
      >
        <MapPinPlus size={26} />
      </button>
      {!panel && tab < 2 && zones.length > 0 && (
        <button className="area-label" onClick={() => open("layers")}>
          {currentArea &&
          currentArea !== "edge" &&
          zones.includes(currentArea.zone) ? (
            <>
              <i style={{ background: tint[currentArea.zone] }} />
              {currentArea.zone} Zone
            </>
          ) : (
            t("Bölge haritası|Zone map|Карта на зоните")
          )}{" "}
          · {t("2020 arşivi|2020 archive|Архив 2020")}
        </button>
      )}
      <div className="tools">
        <button
          aria-label={t("Katmanlar|Layers|Слоеве")}
          onClick={() => open("layers")}
        >
          <Layers />
        </button>
        <button aria-label="+" onClick={() => ref.current!.map.zoomIn()}>
          <Plus />
        </button>
        <button aria-label="−" onClick={() => ref.current!.map.zoomOut()}>
          <Minus />
        </button>
        <button aria-label="GPS" onClick={gpsClick}>
          <LocateFixed />
        </button>
      </div>
      {!panel && tab < 2 && (
        <section className={"near " + (expanded ? "expanded" : "")}>
          <button
            className="handle"
            aria-label="↕"
            onClick={() => expand(!expanded)}
          />
          <div className="flex items-center justify-between">
            <h2>
              {t("Yakındaki parklar|Nearby parking|Паркинги наблизо")}{" "}
              <em>{nearby.length}</em>
            </h2>
            {range}
          </div>
          <small className="legend">
            {t(
              "Kuş uçuşu · Tahmini yürüyüş|Straight line · Estimated walk|По права линия · Пеш приблизително",
            )}
          </small>
          {courier && <p>{safety}</p>}
          {!loaded ? (
            <div className="skeleton" />
          ) : nearby.length ? (
            nearby.slice(0, 50).map(({ s, d }) => row(s, d))
          ) : (
            empty
          )}
          {!courier && <p>{safety}</p>}
        </section>
      )}
      <section
        hidden={!panel && tab < 2}
        ref={(el) => {
          if (el && el.dataset.page !== panel + tab) {
            el.dataset.page = panel + tab;
            el.scrollTop = 0;
          }
        }}
      >
        <Clock
          active={panel === "timer"}
          t={t}
          end={end}
          set={(n) => {
            setEnd(n);
            localStorage.setItem("pm-end", String(n));
          }}
          notify={msg}
        />
        {!panel && tab === 3 && (
          <Suspense fallback={<div className="skeleton" />}>
            <Analysis
              t={t}
              spots={spots}
              visits={visits}
              heat={async (a) => {
                await import("leaflet.heat");
                heat?.remove();
                setHeat(
                  L.heatLayer(
                    a.map((s) => [s.lat, s.lng, 0.6]),
                    { radius: 32 },
                  ).addTo(ref.current!.map),
                );
                focus(a[0], 15);
                location.hash = "map";
              }}
            />
          </Suspense>
        )}
        <button
          className="close"
          aria-label="X"
          onClick={() => {
            if (panel) open("");
            else location.hash = "map";
          }}
        >
          <X />
        </button>
        {!panel && <h2>{t(tabs[tab])}</h2>}
        {panel === "street" && street && (
          <>
            <h2>{street.name || t("Yol kenarı|Roadside|Край пътя")}</h2>
            <ZoneInfo p={streetPoint} t={t} />
            <p>
              {t(
                "OSM yol çizim yönüne göre|Relative to OSM way direction|По посока на линията в OSM",
              )}
            </p>
            {["left", "right"].map((side) => {
              const entry = spots.find(
                (s) => s.id === "way/" + street.id + "#" + side,
              );
              const lane = entry?.tags.parking;
              const status = !entry
                ? t("Park bilgisi yok|No parking data|Няма данни")
                : kind(entry) === 5
                  ? t(labels[5])
                  : lane === "lane" || lane === "parallel"
                    ? t("Park şeridi|Parking lane|Лента за паркиране")
                    : t("OSM kaydı|OSM record|OSM запис") + " · " + lane;
              return (
                <article key={side}>
                  <strong>
                    {t(side === "left" ? "Sol|Left|Ляво" : "Sağ|Right|Дясно")}
                  </strong>
                  <span>{status}</span>
                  {entry && (
                    <button
                      className="go ml-auto"
                      onClick={() => {
                        select(entry);
                        open("detail");
                      }}
                    >
                      {t("Detay|Details|Детайли")}
                    </button>
                  )}
                </article>
              );
            })}
            <p>
              {t(
                "Kayıt eksikliği park izni anlamına gelmez. Tabelaları kontrol edin.|Missing data does not mean parking is allowed. Check signs.|Липсата на данни не означава разрешение. Проверете знаците.",
              )}
            </p>
            <a
              target="_blank"
              rel="noreferrer"
              href={"https://www.openstreetmap.org/way/" + street.id}
            >
              OSM · {street.id} ↗
            </a>
            <button onClick={() => open("edit")}>{add}</button>
          </>
        )}
        {panel === "layers" && (
          <>
            <h2>{t("Katmanlar|Layers|Слоеве")}</h2>
            <div className="grid grid-cols-2 gap-2">{layers}</div>
            <button
              onClick={() => {
                const { map, tile } = ref.current!;
                if (tiles) map.removeLayer(tile);
                else tile.addTo(map);
                setTiles(!tiles);
              }}
            >
              OpenStreetMap {tiles ? "✓" : ""}
            </button>
            <p>
              {t(
                "Sokak bilgisi için yaklaşıp yola dokunun. Bu katman ek işaretleri gösterir.|Zoom in and tap a street for details. This layer shows extra markers.|Увеличете и докоснете улица. Слоят показва допълнителни маркери.",
              )}
            </p>
            <button
              aria-pressed={road}
              onClick={() => {
                roadLayer(!road);
                if (!road) setFilter(0);
              }}
            >
              {road ? "✓ " : ""}
              {t("Yol kenarı|Roadside|Край пътя")}
            </button>
            <h3 className="mt-4 font-bold">
              {t("Ücretli park bölgeleri|Paid parking zones|Платени зони")}
            </h3>
            <p>
              {t(
                "Her iki renk de ücretli. Kesikli sınırlar 2020 verisidir. Kapsam kısmi, güncelliği doğrulanmadı. Renksiz alan ücretsiz sayılmaz.|Both zones are paid. Dashed boundaries from 2020 are partial and unverified today. Unshaded does not mean free.|И двете зони са платени. Пунктираните граници от 2020 г. са частични и непотвърдени днес. Без цвят не означава безплатно.",
              )}
            </p>
            {keys.map((k) => (
              <div className="flex items-center gap-3" key={k}>
                <button
                  className="zone-toggle px-3"
                  aria-pressed={zones.includes(k)}
                  onClick={() => {
                    const on = !zones.includes(k);
                    localStorage.setItem("pm-zone-" + k, on ? "on" : "off");
                    zone(on ? [...zones, k] : zones.filter((x) => x !== k));
                  }}
                >
                  <i style={{ background: tint[k] }} />
                  {k} Zone {zones.includes(k) ? "✓" : ""}
                </button>
                <a href={gallery(k)} target="_blank" rel="noreferrer">
                  CGM ↗
                </a>
              </div>
            ))}
            <a
              href="https://sofiaplan.bg/api/#dataset-34"
              target="_blank"
              rel="noreferrer"
            >
              SofiaPlan · 01.09.2020 ↗
            </a>
            <ZoneInfo p={base} t={t} />
            <p>
              OSM · BBBike · 2026-12-05{" "}
              {refreshed && " · Overpass " + refreshed}
            </p>
            <button disabled={busy} onClick={update}>
              {t("Alanı yenile|Refresh area|Обнови")} · Overpass
            </button>
          </>
        )}
        {panel === "edit" && (
          <>
            <h2>{spot ? title(spot) : add}</h2>
            <p>
              {t(
                "Haritada seçilen merkez · Özel kayıt|Map centre · Private|Център · Личен запис",
              )}
            </p>
            <Edit
              s={spot}
              t={t}
              p={spot || origin}
              commit={async (s, f) => {
                try {
                  if (f) s.tags.photo = await backend!.photo(f, uid);
                  if (
                    !save({ mine: [s, ...mine.filter((x) => x.id !== s.id)] })
                  )
                    return;
                  show(s);
                  setFilter(0);
                } catch {
                  msg(
                    t(
                      "Fotoğraf kaydedilemedi|Photo failed|Грешка със снимката",
                    ),
                  );
                }
              }}
            />
          </>
        )}
        {!panel && tab === 2 && (
          <>
            <select value={group} onChange={(e) => folder(e.target.value)}>
              <option value="">{t(labels[0])}</option>
              {allFolders.map((x) => (
                <option key={x} value={x}>
                  {t(x)}
                </option>
              ))}
            </select>
            {!favorites.length && empty}
            {favorites.map((s) => (
              <div key={s.id}>
                {row(s, distance(base, s))}
                <small>
                  {s.lat.toFixed(5)}, {s.lng.toFixed(5)} · {feeLabel(s)} ·{" "}
                  {s.tags.restaurant ||
                    places.find(
                      (p) =>
                        /^(restaurant|fast_food)$/.test(p.kind) &&
                        distance(s, p) < 100,
                    )?.name}{" "}
                  ★{" "}
                  {visits.find((v) => v.id === s.id)?.rating ||
                    s.tags.rating ||
                    "—"}{" "}
                  ·{" "}
                  {visits.find((v) => v.id === s.id)
                    ? new Date(
                        visits.find((v) => v.id === s.id)!.time,
                      ).toLocaleDateString()
                    : s.tags.last || "—"}
                </small>
              </div>
            ))}
            <h2>{t(labels[7])}</h2>
            {mine.map((s) => row(s, distance(base, s)))}
          </>
        )}
        {!panel && tab === 4 && (
          <>
            <p>
              {user?.email ||
                t(
                  "Misafir · Bu cihaz|Guest · This device|Гост · Това устройство",
                )}
            </p>
            {backend?.cloud ? (
              user ? (
                <button onClick={() => backend.cloud!.auth.signOut()}>
                  {t("Çıkış|Sign out|Изход")}
                </button>
              ) : (
                <>
                  <button
                    onClick={async () => {
                      if (
                        (
                          await backend.cloud!.auth.signInWithOAuth({
                            provider: "google",
                            options: { redirectTo: backend.redirect },
                          })
                        ).error
                      )
                        msg(failure);
                    }}
                  >
                    Google
                  </button>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      let { error } = await backend.cloud!.auth.signInWithOtp({
                        email: String(
                          new FormData(e.currentTarget).get("email"),
                        ),
                        options: { emailRedirectTo: backend.redirect },
                      });
                      msg(
                        error
                          ? failure
                          : t(
                              "E-postanızı kontrol edin|Check email|Проверете пощата",
                            ),
                      );
                    }}
                  >
                    <input
                      required
                      name="email"
                      placeholder="Email"
                      type="email"
                    />
                    <button className="primary">
                      {t(
                        "Giriş bağlantısı gönder|Send sign-in link|Линк за вход",
                      )}
                    </button>
                  </form>
                </>
              )
            ) : (
              <p>
                {t(
                  "Bulut bağlantısı yapılandırılmadı|Cloud not configured|Няма облачна връзка",
                )}
              </p>
            )}
            <label>
              {t("Dil|Language|Език")}
              <select
                value={lang}
                onChange={(e) => save({ lang: +e.target.value })}
              >
                {["Türkçe", "English", "Български"].map((v, i) => (
                  <option key={i} value={i}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <button onClick={() => save({ dark: !dark })}>
              {t(
                dark
                  ? "Açık tema|Light theme|Светла тема"
                  : "Koyu tema|Dark theme|Тъмна тема",
              )}
            </button>
            {range}
            <details>
              <summary>
                {t("Sıralama ağırlıkları|Ranking weights|Тегла")}
              </summary>
              {[
                "Mesafe|Distance|Разстояние",
                fields.fee,
                fields.access,
                fields.rating,
                "Geçmiş|History|История",
                "Güncellik|Freshness|Актуалност",
                labels[7],
              ].map((k, i) => (
                <label key={i}>
                  {t(k)} · {data.weights[i]}
                  <input
                    type="range"
                    value={data.weights[i]}
                    onChange={(e) =>
                      save({
                        weights: data.weights.map((n, j) =>
                          i === j ? +e.target.value : n,
                        ),
                      })
                    }
                  />
                </label>
              ))}
            </details>
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={data.remote}
                onChange={(e) => save({ remote: e.target.checked })}
              />
              {t(
                "Çevrimiçi adres araması|Online address search|Онлайн търсене",
              )}
            </label>
            <p>
              {t(
                "GPS otomatik kaydedilmez. Kayıtlar özel. Çevrimiçi adres araması Nominatim’e iletilir.|GPS is not auto-saved. Private records. Online searches go to Nominatim.|GPS не се записва автоматично. Лични данни. Адресите се изпращат до Nominatim.",
              )}
            </p>
            <a
              download="parking.json"
              href={
                "data:application/json;charset=utf-8," +
                encodeURIComponent(JSON.stringify(data))
              }
            >
              {t("Dışa aktar|Export|Експорт")}
            </a>
            <p>© OpenStreetMap · ODbL · BBBike 2026-12-05 · Overpass</p>
            <p>{safety}</p>
          </>
        )}
        {panel === "visit" && spot && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              let f = new FormData(e.currentTarget);
              save({
                visits: [
                  {
                    id: spot.id,
                    time: Date.now(),
                    result: Number(f.get("result")),
                    wait: Number(f.get("wait")),
                    rating: Number(f.get("rating")),
                    note: String(f.get("note")),
                  },
                  ...visits,
                ],
              });
              open("detail");
            }}
          >
            <h2>{title(spot)}</h2>
            <select name="result">
              {outcomes.map((x, i) => (
                <option key={i} value={i}>
                  {t(x)}
                </option>
              ))}
            </select>
            <label>
              {t("Bekleme (dk)|Wait (min)|Чакане (мин)")}
              <input
                name="wait"
                type="number"
                required
                min="0"
                max="1440"
                defaultValue="0"
              />
            </label>
            <label>
              ★
              <input
                name="rating"
                type="number"
                required
                min="1"
                max="5"
                defaultValue="3"
              />
            </label>
            <textarea
              name="note"
              maxLength={500}
              placeholder={t(fields.note)}
            />
            <button className="primary">{t(submit)}</button>
          </form>
        )}
        {panel === "detail" && spot && (
          <>
            <h2>{title(spot)}</h2>
            <ZoneInfo p={spot} t={t} />
            {t(labels[kind(spot)])} · {t(fields.fee)} — {feeLabel(spot)}{" "}
            {gps && "GPS " + distance(gps, spot) + " m"}
            {target && (
              <p>
                {target.name} · {meters(distance(target, spot))}
              </p>
            )}
            <p>{safety}</p>
            {safe(spot) && (
              <div className="flex gap-2">
                {nav(spot)}
                <a
                  href={
                    "https://maps.apple.com/?daddr=" + spot.lat + "," + spot.lng
                  }
                >
                  Apple Maps
                </a>
              </div>
            )}
            <button onClick={() => open("visit")}>
              {t("Deneyim kaydet|Log experience|Запиши опит")}
            </button>
            <button
              onClick={() => favorite(spot, fav[spot.id] ? "" : folders[0])}
            >
              <Heart fill={fav[spot.id] ? "currentColor" : "none"} />
              {t(
                fav[spot.id]
                  ? "Favoriden çıkar|Remove favorite|Премахни от любими"
                  : "Favorilere ekle|Add favorite|Добави в любими",
              )}
            </button>
            {fav[spot.id] && (
              <label>
                {t("Klasör|Folder|Папка")}
                <select
                  value={fav[spot.id]}
                  onChange={(e) => favorite(spot, e.target.value)}
                >
                  {allFolders.map((x) => (
                    <option key={x} value={x}>
                      {t(x)}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => {
                    let v = prompt(
                      t("Yeni klasör|New folder|Нова папка"),
                    )?.trim();
                    if (v) favorite(spot, v.slice(0, 45));
                  }}
                >
                  ＋
                </button>
              </label>
            )}
            <button
              onClick={async () => {
                let url =
                  "https://www.openstreetmap.org/?mlat=" +
                  spot.lat +
                  "&mlon=" +
                  spot.lng;
                try {
                  if (navigator.share) await navigator.share({ url });
                  else {
                    await navigator.clipboard.writeText(url);
                    msg("✓");
                  }
                } catch {
                  msg(url);
                }
              }}
            >
              {t("Konumu paylaş|Share location|Сподели")}
            </button>
            {spot.personal ? (
              <>
                <button onClick={() => open("edit")}>
                  {t("Düzenle|Edit|Редакция")}
                </button>
                <button
                  onClick={() => {
                    if (confirm(remove + "?")) {
                      let next = { ...fav };
                      delete next[spot.id];
                      let notes = { ...data.notes };
                      delete notes[spot.id];
                      save({
                        notes,
                        mine: mine.filter((s) => s.id !== spot.id),
                        fav: next,
                        visits: visits.filter((v) => v.id !== spot.id),
                      });
                      if (uid && spot.tags.photo)
                        backend?.cloud?.storage
                          .from("parking")
                          .remove([spot.tags.photo]);
                      open("");
                    }
                  }}
                >
                  {remove}
                </button>
              </>
            ) : (
              <a
                target="_blank"
                rel="noreferrer"
                href={
                  "https://www.openstreetmap.org/note/new#map=19/" +
                  spot.lat +
                  "/" +
                  spot.lng
                }
              >
                {t("Hata bildir|Report error|Докладвай")}
              </a>
            )}
            <p>
              {t("Kolaylık tahmini|Ease estimate|Оценка")} ·{" "}
              {t(levels[stats(history).level])} ({history.length})
            </p>
            {history.slice(0, 5).map((v) => (
              <small key={v.time}>
                {t(outcomes[v.result])} · ★{v.rating} · {v.note}
              </small>
            ))}
            {photoUrl && <img alt="P" src={photoUrl} />}
            <p>
              {spot.personal ? (
                t(labels[7])
              ) : (
                <a
                  href={
                    "https://www.openstreetmap.org/" + spot.id.split("#")[0]
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  OSM · {spot.id} ↗
                </a>
              )}{" "}
              · {spot.date}
            </p>
            <p>
              {t(
                "Canlı doluluk ve saha doğrulaması yok|No live availability or field verification|Без данни на живо или проверка",
              )}
            </p>
            {Object.entries(spot.tags)
              .filter(
                ([k, v]) =>
                  v && !["photo", "fee", "amenity", "name"].includes(k),
              )
              .map(([k, v]) => (
                <p key={k}>
                  {Object.hasOwn(fields, k) ? t(fields[k]) : k} ·{" "}
                  {tagText(k, v)}
                </p>
              ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (
                  save({
                    notes: {
                      ...data.notes,
                      [spot.id]: String(
                        new FormData(e.currentTarget).get("note"),
                      ),
                    },
                  })
                )
                  msg("✓");
              }}
            >
              <label>
                {t(fields.note)}
                <textarea
                  key={spot.id}
                  name="note"
                  maxLength={1000}
                  defaultValue={data.notes[spot.id]}
                />
              </label>
              <button>{t(submit)}</button>
            </form>
          </>
        )}
      </section>
      {heat && (
        <button
          className="status"
          onClick={() => {
            heat.remove();
            setHeat(undefined);
          }}
        >
          × Heatmap
        </button>
      )}
      {conflict && uid && (
        <button
          className="status"
          onClick={() => {
            location.hash = "profile";
            open("");
          }}
        >
          {t(
            "Eşitlenmedi · Profil|Not synced · Profile|Без синхронизация · Профил",
          )}
        </button>
      )}
      {!online && (
        <div className="status">
          {t(
            "Çevrimdışı · Yerel harita ve arama|Offline · Local map and search|Офлайн · Локална карта и търсене",
          )}
        </div>
      )}
      {upgrade && (
        <button className="status" onClick={() => updateServiceWorker(true)}>
          {t("Güncelle|Update|Обнови")}
        </button>
      )}
      <nav>
        {[MapIcon, Bike, Heart, ChartColumn, User].map((Icon, i) => (
          <a
            key={i}
            aria-current={tab === i ? "page" : undefined}
            onClick={() => open("")}
            href={
              "#" + ["map", "courier", "favorites", "analysis", "profile"][i]
            }
          >
            <Icon size={22} />
            {t(tabs[i])}
          </a>
        ))}
      </nav>
      {toast && <output>{toast}</output>}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
