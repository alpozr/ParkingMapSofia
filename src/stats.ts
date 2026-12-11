import type { Visit } from "./data";
const formatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  hour: "2-digit",
  hourCycle: "h23",
  timeZone: "Europe/Sofia",
});
export const slot = (time: number) => {
  let parts = formatter.formatToParts(time);
  return [
    parts.find((x) => x.type === "weekday")!.value,
    Math.floor(Number(parts.find((x) => x.type === "hour")!.value) / 3) * 3,
  ] as const;
};
export function stats(v: Visit[], now = Date.now()) {
  let [day, hour] = slot(now),
    total = 0,
    n = 0,
    success = 0,
    wait = 0;
  let groups = new Map<string, number[]>();
  for (let x of v) {
    const [d, h] = slot(x.time),
      ok = Number(x.result < 3);
    const weight =
      Math.exp(-Math.max(0, now - x.time) / 15552000000) *
      (day === d ? 2 : 1) *
      (hour === h ? 3 : 1);
    total += (weight * ok) / (1 + x.wait / 10);
    n += weight;
    success += ok;
    wait += x.wait;
    const key = d + " " + h + "–" + (h + 3);
    groups.set(key, [...(groups.get(key) || []), ok]);
  }
  let best = [...groups]
    .filter(([, a]) => a.length >= 5)
    .map(([key, a]) => ({ key, rate: a.reduce((x, y) => x + y) / a.length }))
    .sort((a, b) => b.rate - a.rate)[0];
  return {
    count: v.length,
    best: best?.rate ? best.key : "—",
    wait: v.length ? (wait / v.length).toFixed(1) : "—",
    rate: v.length < 5 ? "—" : Math.round((success / v.length) * 100) + "%",
    level:
      v.length < 5 || n < 2
        ? 0
        : total / n > 0.7
          ? 3
          : total / n > 0.35
            ? 2
            : 1,
  };
}
export const remaining = (end: number, now = Date.now()) =>
  Math.max(0, Math.ceil((end - now) / 1000));
export type Tariff = {
  from: string;
  to: string;
  source: string;
  perHour: number;
  maxMinutes: number;
  days: number[];
  open: number;
  close: number;
  sms: string;
  pay: string;
  exceptions: string[];
};
export function price(start: string, duration: number, tariff?: Tariff) {
  const date = start.slice(0, 10),
    time = Number(start.slice(11, 13)) * 60 + Number(start.slice(14, 16));
  if (
    !tariff ||
    !tariff.source.startsWith("https://") ||
    date < tariff.from ||
    date > tariff.to ||
    duration < 1 ||
    duration > tariff.maxMinutes ||
    !tariff.days.includes(new Date(date).getUTCDay()) ||
    time < tariff.open ||
    time + duration > tariff.close ||
    tariff.exceptions.includes(date)
  )
    return null;
  return +(Math.ceil(duration / 60) * tariff.perHour).toFixed(2);
}
