import { pattern } from "./pattern";
import React, {
  useEffect,
  useState,
  useRef,
  useMemo,
  lazy,
  Suspense,
} from "react";
import { createRoot } from "react-dom/client";
import { motion, MotionConfig } from "framer-motion";
import {
  MapPin,
  LocateFixed,
  RefreshCw,
  Search,
  Sunset,
  Star,
  CloudRain,
  Bell,
  Download,
  ChartNoAxesCombined,
  Map as MapIcon,
  Sparkles,
} from "lucide-react";
import {
  type City,
  type Lang,
  type Air,
  type Forecast,
  key,
  cities,
  read,
  save,
  num,
  tr,
  date,
  time,
  condition,
  find,
  forecast,
  air,
  hour,
  generate,
} from "./data";
import { scene } from "./scene";
import Charts from "./Charts";
import Details from "./Details";
import "./theme.css";
const Radar = lazy(() => import("./Radar"));
const portfolio = "https://manavmaniya.github.io/maniyamanav/";
type Install = Event & { prompt: () => Promise<void> };
let installEvent: Install | null = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installEvent = e as Install;
  window.dispatchEvent(new Event("sky-install"));
});
if ("serviceWorker" in navigator && import.meta.env.PROD)
  navigator.serviceWorker.register("./sw.js").catch(() => {});
function Landscape({ w }: { w: Forecast }) {
  const ref = useRef<HTMLDivElement>(null);
  const svg = useMemo(() => scene(w.current), [w]);
  useEffect(() => {
    const el = ref.current!;
    const update = () => {
      const { width, height } = el.getBoundingClientRect();
      if (width && height) {
        const k = Math.sqrt((800 * height) / (350 * width));
        el.querySelector("#celestial")?.setAttribute(
          "transform",
          "translate(615 126) scale(" +
            k +
            " " +
            1 / k +
            ") translate(-615 -126)",
        );
      }
    };
    const ro = new ResizeObserver(update);
    ro.observe(el);
    update();
    return () => ro.disconnect();
  }, [svg]);
  return (
    <div
      className={"backdrop " + (w.current.weather_code >= 95 ? "storm" : "")}
      ref={ref}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
function App() {
  const [l, lang] = useState<Lang>(() => read("lang", "en")),
    t = tr(l);
  const [f, unit] = useState(() => read("f", false)),
    [recent, recents] = useState<City[]>(() => read("cities", [])),
    [favorites, star] = useState<City[]>(() => read("favorites", []));
  const [city, select] = useState<City>(() => recent[0] || cities[0]),
    [tick, reload] = useState(0),
    [data, set] = useState<{
      city: City;
      w: Forecast;
      offline?: boolean;
    } | null>(null);
  const [aq, setAir] = useState<Air | null>(),
    [loading, load] = useState(true),
    [message, msg] = useState(""),
    [q, query] = useState(""),
    [results, suggest] = useState<City[]>([]),
    [miss, noMatch] = useState(false);
  const [expanded, expand] = useState(false),
    [view, show] = useState(0),
    [compared, compare] = useState<{ city: City; w?: Forecast }[]>([]),
    [alerts, notify] = useState(false);
  const [installable, install] = useState(!!installEvent),
    [ai, summary] = useState(""),
    [thinking, think] = useState(false);
  const debounce = useRef<number>(0);
  const ac = useRef<AbortController | null>(null),
    last = useRef(""),
    locationId = useRef(0),
    aiRequest = useRef(0);
  const temp = (n: number) =>
    Number.isFinite(n) ? num(f ? n * 1.8 + 32 : n) + "°" : "–";
  const selected = data?.city || city,
    chosen = selected.private
      ? { ...selected, name: t("My location", "मेरी लोकेशन", "મારું સ્થાન") }
      : selected,
    w = data?.w,
    c = w?.current,
    d = w?.daily;
  const list = [chosen, ...favorites, ...recent, ...cities].filter(
    (p, i, all) => all.findIndex((x) => key(x) === key(p)) === i,
  );
  const saved = favorites.some((x) => key(x) === key(chosen));
  const icon = (code: number, day = 1) => {
    const [label, file] = condition(code, day, l);
    return <img src={"./icons/" + file + ".svg"} alt={label} title={label} />;
  };
  function choose(p: City) {
    locationId.current++;
    ac.current?.abort();
    msg("");
    query("");
    suggest([]);
    noMatch(false);
    select(p);
    reload((v) => v + 1);
  }
  useEffect(() => {
    document.documentElement.lang = l;
    save("lang", l);
    save("f", f);
    if (c)
      document.title =
        chosen.name + " " + temp(c.temperature_2m) + " | Skyline Weather";
    summary("");
    think(false);
    aiRequest.current++;
  }, [l, f, data]);
  useEffect(() => {
    const available = () => install(true),
      done = () => install(false);
    window.addEventListener("sky-install", available);
    window.addEventListener("appinstalled", done);
    const online = () => reload((x) => x + 1);
    window.addEventListener("online", online);
    const timer = setInterval(() => {
      if (alerts || !document.hidden) online();
    }, 900000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", online);
      window.removeEventListener("sky-install", available);
      window.removeEventListener("appinstalled", done);
    };
  }, [alerts]);
  useEffect(() => {
    const ctrl = new AbortController(),
      s = ctrl.signal;
    load(true);
    msg("");
    const a = air(city, s).catch(() => null);
    forecast(city, s)
      .then((weather) => {
        if (s.aborted) return;
        set({ city, w: weather });
        setAir(undefined);
        a.then((v) => {
          if (!s.aborted) setAir(v);
        });
        if (!city.private) {
          const r = [city, ...recent.filter((x) => key(x) !== key(city))].slice(
            0,
            5,
          );
          recents(r);
          save("cities", r);
          save("last", { city, w: weather });
        }
      })
      .catch(() => {
        if (s.aborted) return;
        const cached = read<{ city: City; w: Forecast } | null>("last", null);
        if (cached && key(cached.city) === key(city)) {
          set({ ...cached, offline: true });
          setAir(null);
        } else
          msg(
            t("Unable to refresh ", "अपडेट नहीं हुआ · ", "અપડેટ ન થયું · ") +
              city.name +
              ". " +
              t(
                "Check your connection and retry.",
                "इंटरनेट जाँचें।",
                "ઇન્ટરનેટ તપાસો.",
              ),
          );
      })
      .finally(() => {
        if (!s.aborted) load(false);
      });
    return () => ctrl.abort();
  }, [city, tick]);
  async function lookup(submit: boolean) {
    clearTimeout(debounce.current);
    ac.current?.abort();
    const ctrl = new AbortController();
    ac.current = ctrl;
    if (q.trim().length < 2) {
      noMatch(submit);
      return;
    }
    try {
      const matches = await find(q.trim(), l, ctrl.signal);
      if (ctrl.signal.aborted) return;
      noMatch(!matches.length);
      if (submit && matches.length) choose(matches[0]);
      else suggest(matches);
    } catch {
      if (!ctrl.signal.aborted)
        msg(t("Search unavailable", "खोज उपलब्ध नहीं", "શોધ ઉપલબ્ધ નથી"));
    }
  }
  useEffect(() => {
    suggest([]);
    noMatch(false);
    ac.current?.abort();
    debounce.current = window.setTimeout(() => {
      if (q.trim().length >= 2) lookup(false);
    }, 380);
    return () => clearTimeout(debounce.current);
  }, [q, l]);
  function locate() {
    const id = ++locationId.current;
    const fail = () => {
      if (id === locationId.current)
        msg(
          t(
            "Location unavailable. Search by city.",
            "शहर का नाम खोजें।",
            "શહેરનું નામ શોધો.",
          ),
        );
    };
    if (!navigator.geolocation) return fail();
    msg(t("Locating…", "स्थान खोज रहे हैं…", "સ્થાન શોધી રહ્યા છીએ…"));
    navigator.geolocation.getCurrentPosition(
      ({ coords: p }) => {
        if (id === locationId.current)
          choose({
            name: t("My location", "मेरी लोकेशन", "મારું સ્થાન"),
            latitude: +p.latitude.toFixed(2),
            longitude: +p.longitude.toFixed(2),
            private: true,
          });
      },
      fail,
      { timeout: 11000 },
    );
  }
  function bookmark() {
    const next = saved
      ? favorites.filter((x) => key(x) !== key(chosen))
      : [chosen, ...favorites].slice(0, 12);
    star(next);
    save("favorites", next);
  }
  const comparisonKeys = [
    chosen,
    ...list.filter((a) => key(a) !== key(chosen)),
  ].slice(0, 4);
  useEffect(() => {
    if (view !== 2 || !w) return;
    const ctrl = new AbortController();
    compare([]);
    Promise.all(
      comparisonKeys.map(async (p) => ({
        city: p,
        w:
          key(p) === key(chosen)
            ? w
            : await forecast(p, ctrl.signal).catch(() => undefined),
      })),
    ).then((v) => {
      if (!ctrl.signal.aborted) compare(v);
    });
    return () => ctrl.abort();
  }, [view, data, favorites]);
  const rain = w
    ? Math.max(
        ...w.hourly.precipitation_probability.slice(hour(w), hour(w) + 6),
      )
    : 0;
  const storm =
    w &&
    w.hourly.weather_code
      .slice(hour(w), hour(w) + 6)
      .some((code) => code >= 95);
  const detail =
    c && d
      ? [
          condition(c.weather_code, c.is_day, l)[0],
          t("Today", "आज", "આજે") +
            " " +
            temp(d.temperature_2m_min[0]) +
            "–" +
            temp(d.temperature_2m_max[0]),
          t("Rain chance in 6h", "अगले 6 घंटे में बारिश", "આગામી ૬ કલાકમાં વરસાદ") +
            " " +
            num(rain) +
            "%",
          t("Wind", "हवा", "પવન") + " " + num(c.wind_speed_10m) + " km/h",
          storm
            ? t("Thunderstorms forecast", "गरज की संभावना", "ગાજવીજની શક્યતા")
            : "",
        ]
          .filter(Boolean)
          .join(" · ")
      : "";
  async function alertButton() {
    if (alerts) {
      notify(false);
      last.current = "";
      return;
    }
    if (
      !("Notification" in window) ||
      (await Notification.requestPermission()) !== "granted"
    ) {
      msg(
        t(
          "Notifications unavailable or blocked.",
          "सूचनाएँ उपलब्ध नहीं हैं।",
          "સૂચનાઓ ઉપલબ્ધ નથી.",
        ),
      );
      return;
    }
    notify(true);
    msg(
      t(
        "Alerts on while this app is open.",
        "ऐप खुला होने पर सूचनाएँ चालू हैं।",
        "એપ ખુલ્લી હોય ત્યારે સૂચનાઓ ચાલુ છે.",
      ),
    );
  }
  useEffect(() => {
    if (!alerts || !c || data?.offline || Notification.permission !== "granted")
      return;
    const state =
      key(chosen) + (storm ? "storm" : rain >= 60 ? "rain" : "normal");
    if (last.current === state) return;
    last.current = state;
    const title =
      chosen.name + " · " + temp(c.temperature_2m) + (f ? "F" : "C");
    const options = {
      body: detail,
      icon: "./app-192.png",
      tag: "skyline-local",
    };
    if (navigator.serviceWorker?.controller)
      navigator.serviceWorker.ready
        .then((reg) => reg.showNotification(title, options))
        .catch(() => notify(false));
    else
      try {
        new Notification(title, options);
      } catch {
        notify(false);
      }
  }, [alerts, data]);
  async function brief() {
    const req = ++aiRequest.current;
    think(true);
    try {
      const text = await generate(
        detail + (w ? " · " + pattern(w, l, temp) : ""),
        l,
      );
      if (req === aiRequest.current) summary(text);
    } catch {
      if (req === aiRequest.current && w) summary(pattern(w, l, temp));
    } finally {
      if (req === aiRequest.current) think(false);
    }
  }
  const locationText = t("Use my location", "मेरी लोकेशन", "મારું સ્થાન"),
    placeholder = t("Search city or town", "शहर खोजें", "શહેર શોધો"),
    alertText = t(
      "Weather alerts while open",
      "ऐप खुले रहने पर सूचनाएँ",
      "એપ ખુલ્લી હોય ત્યારે સૂચનાઓ",
    );
  return (
    <MotionConfig reducedMotion="user">
      <header>
        <div className="wrap bar">
          <a className="brand" href={portfolio}>
            <Sunset color="#ffd08b" size={36} />
            Skyline
          </a>
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              lookup(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") query("");
            }}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) {
                clearTimeout(debounce.current);
                ac.current?.abort();
                suggest([]);
                noMatch(false);
              }
            }}
          >
            <Search className="glass" />
            <input
              id="search"
              aria-label={placeholder}
              type="search"
              autoComplete="off"
              maxLength={90}
              placeholder={placeholder}
              value={q}
              onChange={(e) => query(e.target.value)}
              required
            />
            <button>{t("Search", "खोजें", "શોધો")}</button>
            {(results.length > 0 || miss) && (
              <div id="results">
                {miss && t("No matching city", "शहर नहीं मिला", "શહેર મળ્યું નથી")}
                {results.map((p) => (
                  <button
                    type="button"
                    key={key(p) + p.name}
                    onClick={() => choose(p)}
                  >
                    {[p.name, p.admin1, p.country].filter(Boolean).join(", ")}
                  </button>
                ))}
              </div>
            )}
          </form>
          <div className="tools">
            <button
              id="locate"
              title={locationText}
              aria-label={locationText}
              onClick={locate}
            >
              <LocateFixed />
            </button>
            <button
              title="Refresh"
              aria-label="Refresh"
              onClick={() => choose(city)}
              disabled={loading}
            >
              <RefreshCw className={loading ? "animate-spin" : ""} />
            </button>
            <select
              aria-label="Language"
              value={l}
              onChange={(e) => lang(e.target.value as Lang)}
            >
              <option value="en">EN</option>
              <option value="hi">हिन्दी</option>
              <option value="gu">ગુજરાતી</option>
            </select>
            <div className="switch" id="units">
              {["°C", "°F"].map((x, i) => (
                <button
                  aria-pressed={f === !!i}
                  key={x}
                  onClick={() => unit(!!i)}
                >
                  {x}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>
      <main className="wrap">
        <nav>
          {list.map((p) => (
            <button
              className={key(p) === key(chosen) ? "active" : ""}
              key={key(p)}
              onClick={() => choose(p)}
            >
              {key(p) === key(chosen) ? (
                <MapPin />
              ) : favorites.some((a) => key(p) === key(a)) ? (
                <Star />
              ) : null}
              {p.name}
            </button>
          ))}
        </nav>
        <div role="status" id="notice">
          {loading
            ? t("Updating…", "अपडेट हो रहा है…", "અપડેટ થઈ રહ્યું છે…")
            : message || null}
          {data?.offline && (
            <span>
              {" "}
              {t("Saved forecast", "सहेजा पूर्वानुमान", "સાચવેલ આગાહી")} ·{" "}
              {w?.current.time.replace("T", " ")}
            </span>
          )}
        </div>
        {c && w && d && (
          <>
            <div className="layout">
              <div className="left">
                <motion.section
                  key={key(chosen)}
                  id="now"
                  initial={{ opacity: 0.5, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <Landscape w={w} />
                  <div>
                    <div className="head">
                      <h1>{chosen.name}</h1>
                      {!chosen.private && (
                        <button
                          className="star"
                          aria-label="Favorite"
                          aria-pressed={saved}
                          onClick={bookmark}
                        >
                          <Star size={20} fill={saved ? "#ffce75" : "none"} />
                        </button>
                      )}
                    </div>
                    <p>
                      {[chosen.admin1, chosen.country, date(c.time, l)]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <div>
                    <div className="temp">
                      {temp(c.temperature_2m)}
                      <sup>{f ? "F" : "C"}</sup>
                    </div>
                    <div className="condition">
                      {icon(c.weather_code, c.is_day)}
                      {condition(c.weather_code, c.is_day, l)[0]}
                    </div>
                  </div>
                  <div className="line">
                    <div>
                      {t("Feels like", "महसूस", "અનુભવ")}{" "}
                      {temp(c.apparent_temperature)}　↑{" "}
                      {temp(d.temperature_2m_max[0])}　↓{" "}
                      {temp(d.temperature_2m_min[0])}
                    </div>
                    <small>
                      {time(c.time)} · {w.timezone.replaceAll("_", " ")}
                    </small>
                  </div>
                </motion.section>
                <div className="viewtabs">
                  {[CloudRain, MapIcon, ChartNoAxesCombined].map((Icon, j) => (
                    <button
                      key={j}
                      aria-pressed={view === j}
                      onClick={() => show(j)}
                    >
                      <Icon size={17} />
                      {
                        [
                          t("Hourly", "हर घंटा", "કલાકવાર"),
                          t("Radar", "रडार", "રડાર"),
                          t("Compare", "तुलना", "સરખામણી"),
                        ][j]
                      }
                    </button>
                  ))}
                </div>
                <motion.div
                  className="min-w-0"
                  key={view}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                >
                  {view === 0 ? (
                    <Charts w={w} l={l} f={f} />
                  ) : view === 1 ? (
                    <Suspense fallback={<div className="panel">…</div>}>
                      <Radar city={chosen} lang={l} zone={w.timezone} />
                    </Suspense>
                  ) : (
                    <section className="panel">
                      <h2>
                        {t("City comparison", "शहरों की तुलना", "શહેરોની સરખામણી")}
                      </h2>
                      <p className="sub">
                        {t(
                          "Star cities to compare them here.",
                          "तुलना के लिए शहरों पर स्टार लगाएँ।",
                          "સરખાવવા શહેરોને સ્ટાર કરો.",
                        )}
                      </p>
                      {compared.length === 0
                        ? "…"
                        : compared.map(({ city: p, w: v }) => (
                            <button
                              className="compare"
                              key={key(p)}
                              onClick={() => choose(p)}
                            >
                              <span>{p.name}</span>
                              {v ? (
                                <>
                                  {icon(
                                    v.current.weather_code,
                                    v.current.is_day,
                                  )}
                                  <b>{temp(v.current.temperature_2m)}</b>
                                  <small>
                                    {num(
                                      v.daily.precipitation_probability_max[0],
                                    )}
                                    % {t("rain", "बारिश", "વરસાદ")}
                                  </small>
                                </>
                              ) : (
                                <span>–</span>
                              )}
                            </button>
                          ))}
                    </section>
                  )}
                </motion.div>
              </div>
              <section className="panel week">
                <div className="head">
                  <h2>
                    {t("14-day forecast", "14 दिन का अनुमान", "૧૪ દિવસની આગાહી")}
                  </h2>
                  <button className="more" onClick={() => expand(!expanded)}>
                    {expanded
                      ? t("Less", "कम", "ઓછું")
                      : t("All 14", "सभी 14", "બધા ૧૪")}
                  </button>
                </div>
                <p>
                  {t(
                    "Choose a day for details",
                    "विवरण के लिए दिन चुनें",
                    "વિગતો માટે દિવસ પસંદ કરો",
                  )}
                </p>
                {d.time.slice(0, expanded ? 14 : 7).map((x, i) => (
                  <details key={x}>
                    <summary>
                      <div>
                        {i ? date(x, l) : t("Today", "आज", "આજે")}
                        <small>
                          {num(d.precipitation_probability_max[i])}%{" "}
                          {t("rain", "बारिश", "વરસાદ")}
                        </small>
                      </div>
                      {icon(d.weather_code[i])}
                      <div className="range">
                        {temp(d.temperature_2m_max[i])}
                        <span>{temp(d.temperature_2m_min[i])}</span>
                      </div>
                    </summary>
                    <div className="detail">
                      <b>{condition(d.weather_code[i], 1, l)[0]}</b>
                      <div>
                        {t("Precipitation", "वर्षा", "વર્ષા")}{" "}
                        {num(d.precipitation_sum[i], 1)} mm · UV{" "}
                        {num(d.uv_index_max[i], 1)}
                      </div>
                      <div>
                        {t("Peak wind", "अधिकतम हवा", "મહત્તમ પવન")}{" "}
                        {num(d.wind_speed_10m_max[i])} km/h
                      </div>
                      <div>
                        ↑ {time(d.sunrise[i])}　↓ {time(d.sunset[i])}
                      </div>
                    </div>
                  </details>
                ))}
              </section>
            </div>
            <section className="panel mt-5 briefing">
              <div className="head">
                <h2>{t("Weather brief", "मौसम का सारांश", "હવામાન સારાંશ")}</h2>
                <div className="flex gap-2 flex-wrap">
                  <button onClick={brief} disabled={thinking}>
                    <Sparkles size={16} />
                    {thinking ? "…" : t("Device AI", "डिवाइस AI", "ઉપકરણ AI")}
                  </button>
                  <button
                    title={alertText}
                    aria-pressed={alerts}
                    onClick={alertButton}
                  >
                    <Bell size={16} />
                    {alerts
                      ? t("Alerts on", "सूचनाएँ चालू", "સૂચનાઓ ચાલુ")
                      : t("Alerts", "सूचनाएँ", "સૂચનાઓ")}
                  </button>
                  {installable && (
                    <button
                      onClick={() => {
                        installEvent?.prompt();
                        install(false);
                      }}
                    >
                      <Download size={16} />
                      {t("Install", "इंस्टॉल", "ઇન્સ્ટોલ")}
                    </button>
                  )}
                </div>
              </div>
              <p>{detail}</p>
              {ai && <p role="status">{ai}</p>}
            </section>
            <Details w={w} l={l} temp={temp} air={aq} />
          </>
        )}
        <footer>
          <a href={portfolio}>← Maniya Manav · Portfolio</a>
          <span>
            Forecasts by <a href="https://open-meteo.com/">Open-Meteo</a> · CAMS
            · GeoNames · <a href="https://www.rainviewer.com/">RainViewer</a>
          </span>
        </footer>
      </main>
    </MotionConfig>
  );
}
createRoot(document.getElementById("app")!).render(<App />);
