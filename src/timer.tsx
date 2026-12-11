import { createPortal } from "react-dom";
import { useState, useEffect } from "react";
import { remaining } from "./stats";
import { Rates } from "./zone";
export function Clock({
  end,
  set,
  t,
  active,
  notify,
}: {
  end: number;
  set: (x: number) => void;
  t: (s: string) => string;
  active: boolean;
  notify: (s: string) => void;
}) {
  const [now, tick] = useState(Date.now),
    [duration, minutes] = useState(60),
    [zone, change] = useState("Blue"),
    [start, begin] = useState(() =>
      new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16),
    );
  const left = remaining(end, now),
    done = t("Park süresi bitti|Parking time ended|Времето изтече");
  useEffect(() => {
    if (!end) return;
    let id = setInterval(() => {
      tick(Date.now());
      if (Date.now() >= end) {
        clearInterval(id);
        set(0);
        notify(done);
        if ("Notification" in window && Notification.permission === "granted")
          navigator.serviceWorker
            ?.getRegistration()
            .then((r) => r?.showNotification(done));
      }
    }, 1000);
    return () => clearInterval(id);
  }, [end, done]);
  const display =
    Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
  if (!active)
    return end
      ? createPortal(<div className="countdown">{display}</div>, document.body)
      : null;
  return (
    <>
      <h2>
        {t("Park sayacı|Parking timer|Таймер")} {display}
      </h2>
      <label>
        {t("Başlangıç · cihaz saati|Start · device time|Начало · местно време")}
        <input
          type="datetime-local"
          value={start}
          onChange={(e) => begin(e.target.value)}
        />
      </label>
      <label>
        {t("Süre (dk)|Duration (min)|Време (мин)")}
        <input
          type="number"
          min={1}
          max={1440}
          value={duration}
          onChange={(e) => minutes(+e.target.value)}
        />
      </label>
      <select value={zone} onChange={(e) => change(e.target.value)}>
        <option value="Blue">Blue Zone</option>
        <option value="Green">Green Zone</option>
      </select>
      <Rates k={zone === "Blue" ? "Blue" : "Green"} t={t} />
      <p>
        {t(
          "CGM yayın tarihi. Geçerlilik ve tatil istisnaları doğrulanmadı. Sayaç ödeme yapmaz.|CGM publication date. Validity and holiday exceptions unverified. Timer does not pay.|Дата на публикация на ЦГМ. Валидност и празници непотвърдени. Таймерът не плаща.",
        )}
      </p>
      <p>
        {t(
          "Uygulama kapalıyken bildirim garanti edilmez.|Background notifications are not guaranteed.|Без гаранция за известия във фонов режим.",
        )}
      </p>
      <button
        className="primary px-5"
        disabled={
          !end &&
          !(
            duration > 0 &&
            duration <= 1440 &&
            Date.parse(start) + duration * 60000 > Date.now()
          )
        }
        onClick={() => {
          if (end) {
            set(0);
            return;
          }
          set(Date.parse(start) + duration * 60000);
          if ("Notification" in window && Notification.permission === "default")
            void Notification.requestPermission();
        }}
      >
        {t(end ? "Durdur|Stop|Спри" : "Başlat|Start|Старт")}
      </button>
    </>
  );
}
