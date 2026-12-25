export type City = {
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  admin1?: string;
  private?: boolean;
};
export type DataSet = { time: string[] } & Record<string, number[]>;
export type Forecast = {
  current: { time: string; is_day: number; weather_code: number } & Record<
    string,
    number
  >;
  daily: DataSet & { sunrise: string[]; sunset: string[] };
  hourly: DataSet;
  elevation: number;
  timezone: string;
};
export type Air = { time: string } & Record<string, number>;
export type Lang = "en" | "hi" | "gu";
export const cities: City[] = [
  ["Surat", "India", 21.17, 72.83],
  ["Ahmedabad", "India", 23.03, 72.58],
  ["Mumbai", "India", 19.08, 72.88],
  ["New Delhi", "India", 28.61, 77.21],
  ["London", "UK", 51.51, -0.13],
  ["Dubai", "UAE", 25.2, 55.27],
].map(([name, country, latitude, longitude]) => ({
  name: String(name),
  country: String(country),
  latitude: +latitude,
  longitude: +longitude,
}));
export const key = (c: City) =>
  c.latitude.toFixed(2) + "," + c.longitude.toFixed(2);
export function read<T>(k: string, d: T): T {
  try {
    return JSON.parse(localStorage.getItem("sky." + k) || "null") ?? d;
  } catch {
    return d;
  }
}
export function save(k: string, x: unknown) {
  try {
    localStorage.setItem("sky." + k, JSON.stringify(x));
  } catch {}
}
export const num = (x: number, n = 0) =>
  Number.isFinite(x) ? x.toFixed(n) : "–";
export function time(t: string) {
  if (!t) return "–";
  const [h, m] = t.slice(11, 16).split(":");
  return (
    (+h % 12 || 12) +
    (m === "00" ? "" : ":" + m) +
    " " +
    (+h < 12 ? "AM" : "PM")
  );
}
export const date = (t: string, lang: Lang) =>
  new Date(t.slice(0, 10) + "T12:00Z").toLocaleDateString(lang + "-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
export const hour = (w: Forecast) =>
  Math.max(
    0,
    w.hourly.time.findIndex(
      (t) => t.slice(0, 13) === w.current.time.slice(0, 13),
    ),
  );
export const tr = (lang: Lang) => (a: string, b: string, c: string) =>
  lang === "hi" ? b : lang === "gu" ? c : a;
export function condition(code: number, day: number, l: Lang) {
  const t = tr(l);
  if (code === 0)
    return day
      ? [t("Clear sky", "साफ़ आसमान", "સ્વચ્છ આકાશ"), "sun"]
      : [t("Clear night", "साफ़ रात", "સ્વચ્છ રાત"), "moon"];
  if (code < 3)
    return [
      t("Partly cloudy", "आंशिक बादल", "આંશિક વાદળો"),
      day ? "partly-cloudy" : "cloud",
    ];
  if (code === 3) return [t("Overcast", "बादल छाए हैं", "વાદળછાયું"), "cloud"];
  if (code < 50) return [t("Fog", "कोहरा", "ધુમ્મસ"), "cloud"];
  if (code < 60) return [t("Drizzle", "बूंदाबांदी", "ઝરમર વરસાદ"), "rain"];
  if (code >= 95)
    return [t("Thunderstorm", "गरज और बारिश", "ગાજવીજ સાથે વરસાદ"), "storm"];
  if ((code >= 71 && code <= 77) || code >= 85)
    return [t("Snow", "बर्फ़बारी", "હિમવર્ષા"), "snow"];
  return [t("Rain", "बारिश", "વરસાદ"), "rain"];
}
async function get<T>(
  url: string,
  params: Record<string, string>,
  signal?: AbortSignal,
): Promise<T> {
  const timeout = AbortSignal.timeout(16000);
  const r = await fetch(url + "?" + new URLSearchParams(params), {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!r.ok) throw Error(String(r.status));
  return r.json();
}
export async function find(q: string, l: Lang, signal: AbortSignal) {
  const data = await get<{ results?: City[] }>(
    "https://geocoding-api.open-meteo.com/v1/search",
    { name: q, language: l, count: "6" },
    signal,
  );
  return data.results || [];
}
import fields from "../fields.json";
const params = (c: City) => ({
  latitude: String(c.latitude),
  longitude: String(c.longitude),
  timezone: "auto",
});
export async function forecast(c: City, signal?: AbortSignal) {
  if (!c.private && document.querySelector('meta[name="sky-api"]')) {
    try {
      return await get<Forecast>("./api/forecast", params(c), signal);
    } catch {
      if (signal?.aborted) throw Error("Cancelled");
    }
  }
  const result = await get<Forecast>(
    "https://api.open-meteo.com/v1/forecast",
    { ...params(c), ...fields },
    signal,
  );
  if (
    !result?.current ||
    !result.daily?.time.length ||
    !result.hourly?.time.length
  )
    throw Error("Missing forecast");
  return result;
}
export async function air(c: City, signal: AbortSignal) {
  const result = await get<{ current: Air }>(
    "https://air-quality-api.open-meteo.com/v1/air-quality",
    { ...params(c), current: "us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone" },
    signal,
  );
  return result.current;
}
// Optional browser model. The numerical summary always remains available offline.
export async function generate(text: string, lang: Lang) {
  type Model = {
    availability: () => Promise<string>;
    create: (
      options: object,
    ) => Promise<{
      prompt: (s: string) => Promise<string>;
      destroy: () => void;
    }>;
  };
  const model = (window as unknown as { LanguageModel?: Model }).LanguageModel;
  if (!model || (await model.availability()) !== "available")
    throw Error("unavailable");
  const session = await model.create({
    initialPrompts: [
      {
        role: "system",
        content:
          "Write a single short plain-text weather summary in " +
          { en: "English", hi: "Hindi", gu: "Gujarati" }[lang] +
          ". Only use the provided weather observations, preserve units, do not give advice.",
      },
    ],
  });
  try {
    return await session.prompt(text);
  } finally {
    session.destroy();
  }
}
