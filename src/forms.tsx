import type { Spot, Point } from "./data";
type T = (s: string) => string;
export const fields: Record<string, string> = {
  name: "Ad|Name|Име",
  parking: "Park türü|Type|Тип",
  conditions: "Koşullar|Conditions|Условия",
  restaurant: "Restoran / AVM|Restaurant / Mall|Ресторант / Мол",
  note: "Not|Note|Бележка",
  rating: "Kolaylık (1–5)|Ease (1–5)|Лекота (1–5)",
  capacity: "Kapasite|Capacity|Капацитет",
  days: "Günler|Days|Дни",
  opening_hours: "Saatler|Hours|Часове",
  last: "Son ziyaret|Last visit|Посещение",
  entrance: "Otopark girişi|Car entrance|Вход за коли",
  walk: "Yaya girişi|Pedestrian entrance|Вход за пешеходци",
  floor: "Kat|Floor|Етаж",
  pickup: "Teslim alma noktası|Pickup point|Вземане",
  meters: "Yürüyüş (m)|Walk (m)|Пеш (m)",
  verified: "Son doğrulama|Last verified|Проверено",
  access: "Erişim|Access|Достъп",
  maxstay: "Azami süre|Maximum stay|Престой",
  fee: "Ücret|Fee|Такса",
  near: "Yakın sokak|Nearby street|Улица",
};
export const submit = "Kaydet|Save|Запази";
export function Edit({
  s,
  p,
  t,
  commit,
}: {
  s?: Spot;
  p: Point;
  t: T;
  commit: (s: Spot, file?: File) => void;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget),
          tags = { ...s?.tags };
        for (let k of [...Object.keys(fields), "fee", "access"])
          if (f.has(k)) tags[k] = String(f.get(k)).trim();
        const file = f.get("photo") as File;
        commit(
          {
            id: s?.id || crypto.randomUUID(),
            lat: Number(f.get("lat")),
            lng: Number(f.get("lng")),
            personal: true,
            date: new Date().toISOString().slice(0, 10),
            tags,
          },
          file?.size ? file : undefined,
        );
      }}
    >
      <div className="grid grid-cols-2 gap-2">
        {["lat", "lng"].map((k, i) => (
          <label key={k}>
            {i ? t("Boylam|Longitude|Дължина") : t("Enlem|Latitude|Ширина")}
            <input
              name={k}
              required
              type="number"
              min={i ? -180 : -90}
              max={i ? 180 : 90}
              step="any"
              defaultValue={(i ? p.lng : p.lat).toFixed(6)}
            />
          </label>
        ))}
      </div>
      <label>
        {t(fields.fee)}
        <select name="fee" defaultValue={s?.tags.fee}>
          <option value="unknown">{t("Bilinmiyor|Unknown|Няма данни")}</option>
          <option value="yes">{t("Ücretli|Paid|Платен")}</option>
          <option value="no">{t("Ücretsiz|Free|Безплатен")}</option>
        </select>
      </label>
      <label>
        {t(fields.access)}
        <select name="access" defaultValue={s?.tags.access}>
          <option value="private">{t("Önerme|Exclude|Без препоръка")}</option>
          <option value="yes">
            {t(
              "Yasal ve halka açık olduğunu doğruladım|Verified legal public parking|Потвърдено законно паркиране",
            )}
          </option>
        </select>
      </label>
      {Object.keys(fields)
        .slice(0, 15)
        .map((k) => (
          <label key={k}>
            {t(fields[k])}
            <input
              name={k}
              defaultValue={s?.tags[k]}
              required={k === "name"}
              maxLength={350}
              pattern={k === "name" ? ".*\\S.*" : undefined}
              type={
                ["capacity", "meters", "rating"].includes(k)
                  ? "number"
                  : ["verified", "last"].includes(k)
                    ? "date"
                    : "text"
              }
              min={k === "rating" ? 1 : 0}
              max={k === "rating" ? 5 : undefined}
            />
          </label>
        ))}
      <label>
        {t("Fotoğraf|Photo|Снимка")} · JPEG/PNG/WebP ≤ 5 MB
        <input
          type="file"
          name="photo"
          accept="image/jpeg,image/png,image/webp"
        />
      </label>
      <button className="primary">{t(submit)}</button>
    </form>
  );
}
