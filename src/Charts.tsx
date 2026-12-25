import { useState } from "react";
import {
  AreaChart,
  Area,
  Tooltip,
  ResponsiveContainer,
  YAxis,
  XAxis,
} from "recharts";
import {
  type Forecast,
  type Lang,
  tr,
  num,
  time,
  hour,
  condition,
} from "./data";
import { ChevronLeft, ChevronRight } from "lucide-react";
export default function Charts({
  w,
  l,
  f,
}: {
  w: Forecast;
  l: Lang;
  f: boolean;
}) {
  const [tab, setTab] = useState(0),
    t = tr(l),
    h = w.hourly,
    i = hour(w);
  const tabs = [
    t("Temp", "तापमान", "તાપમાન"),
    t("Rain", "बारिश", "વરસાદ"),
    t("Wind", "हवा", "પવન"),
  ];
  const unit = [f ? "°F" : "°C", "%", " km/h"][tab],
    color = ["#b7aeff", "#73d7ff", "#75dfca"][tab];
  const data = h.time.slice(i, i + 24).map((x, j) => {
    const k = i + j,
      v = h.temperature_2m[k],
      n = [
        f ? v * 1.8 + 32 : v,
        h.precipitation_probability[k],
        h.wind_speed_10m[k],
      ][tab];
    return {
      x: time(x),
      value: Number.isFinite(n) ? Math.round(n) : null,
      icon: condition(h.weather_code[k], h.is_day[k], l),
    };
  });
  const peak = data.reduce((a, b) =>
    (b.value ?? -999) > (a.value ?? -999) ? b : a,
  );
  const slide = (n: number) => {
    const el = document.getElementById("chart")!;
    el.scrollBy({ left: n * el.clientWidth, behavior: "smooth" });
  };
  return (
    <section className="panel hourly">
      <div className="head">
        <h2>{t("Next 24 hours", "अगले 24 घंटे", "આગામી ૨૪ કલાક")}</h2>
        <div className="switch" id="tabs">
          {tabs.map((x, j) => (
            <button key={x} aria-pressed={j === tab} onClick={() => setTab(j)}>
              {x}
            </button>
          ))}
        </div>
      </div>
      <div id="chart" tabIndex={0}>
        <div style={{ width: "max(100%, 1776px)" }}>
          <div className="flex">
            {data.map((p, j) => (
              <div key={j} className="hour" style={{ width: "4.166667%" }}>
                <span>{j ? p.x : t("Now", "अभी", "હમણાં")}</span>
                <img src={"./icons/" + p.icon[1] + ".svg"} alt={p.icon[0]} />
                <b>
                  {p.value ?? "–"}
                  {tab === 2 ? "" : unit[0]}
                </b>
              </div>
            ))}
          </div>
          <ResponsiveContainer width="100%" height={76}>
            <AreaChart
              data={data}
              margin={{ left: 37, right: 37, top: 10, bottom: 5 }}
            >
              <defs>
                <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
                  <stop stopColor={color} stopOpacity=".45" />
                  <stop offset="1" stopColor={color} stopOpacity="0" />
                </linearGradient>
              </defs>
              <XAxis dataKey="x" hide padding={{ left: 0, right: 0 }} />
              <YAxis
                hide
                domain={tab === 1 ? [0, 100] : ["dataMin - 2", "dataMax + 2"]}
              />
              <Tooltip
                contentStyle={{
                  background: "#21263a",
                  border: "1px solid #666893",
                  borderRadius: 12,
                }}
                position={{ y: 0 }}
              />
              <Area
                type="monotone"
                name={tabs[tab]}
                dataKey="value"
                unit={unit}
                stroke={color}
                strokeWidth={2}
                fill="url(#fade)"
                dot={{ r: 3 }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="head chartfoot">
        <span id="summary">
          {t("Peak", "अधिकतम", "મહત્તમ")} · {num(peak.value ?? NaN)}
          {unit} · {peak.x}
        </span>
        <div>
          <button aria-label="Earlier" onClick={() => slide(-1)}>
            <ChevronLeft size={18} />
          </button>
          <button id="next" aria-label="Later" onClick={() => slide(1)}>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </section>
  );
}
