import {
  Droplet,
  Wind,
  Sun,
  Eye,
  Gauge,
  Cloud,
  CloudRain,
  Umbrella,
  Mountain,
} from "lucide-react";
import {
  type Air,
  type Forecast,
  type Lang,
  tr,
  num,
  hour,
  time,
} from "./data";
export default function Details({
  w,
  l,
  temp,
  air,
}: {
  w: Forecast;
  l: Lang;
  temp: (n: number) => string;
  air?: Air | null;
}) {
  const { current: c, hourly: h, daily: d } = w,
    i = hour(w),
    t = tr(l);
  const direction = [
    "N",
    "NNE",
    "NE",
    "ENE",
    "E",
    "ESE",
    "SE",
    "SSE",
    "S",
    "SSW",
    "SW",
    "WSW",
    "W",
    "WNW",
    "NW",
    "NNW",
  ][Math.round(c.wind_direction_10m / 22.5) % 16];
  const max = t("Daily peak", "दिन का अधिकतम", "દિવસનું મહત્તમ");
  const cards = [
    [
      Droplet,
      t("Humidity", "नमी", "ભેજ"),
      num(c.relative_humidity_2m),
      "%",
      t("Dew point", "ओसांक", "ઝાકળ બિંદુ") + " " + temp(h.dew_point_2m[i]),
    ],
    [
      Wind,
      t("Wind", "हवा", "પવન"),
      num(c.wind_speed_10m),
      "km/h",
      direction +
        " · " +
        t("Gusts", "झोंके", "ઝાપટાં") +
        " " +
        num(c.wind_gusts_10m) +
        " km/h",
    ],
    [
      Sun,
      t("UV index", "यूवी सूचकांक", "યુવી સૂચકાંક"),
      num(h.uv_index[i], 1),
      "",
      max + " " + num(d.uv_index_max[0], 1),
    ],
    [
      Eye,
      t("Visibility", "दृश्यता", "દૃશ્યતા"),
      num(h.visibility[i] / 1000, 1),
      "km",
      t("Horizontal distance", "क्षैतिज दूरी", "આડી દૂરી"),
    ],
    [
      Gauge,
      t("Pressure", "वायुदाब", "હવાનું દબાણ"),
      num(c.pressure_msl),
      "hPa",
      t("At sea level", "समुद्र तल पर", "સમુદ્ર સપાટી પર"),
    ],
    [
      Cloud,
      t("Cloud cover", "बादल", "વાદળો"),
      num(c.cloud_cover),
      "%",
      t("Sky coverage", "आसमान में बादल", "આકાશમાં વાદળો"),
    ],
    [
      Umbrella,
      t("Rain chance", "बारिश के आसार", "વરસાદની શક્યતા"),
      num(h.precipitation_probability[i]),
      "%",
      max + " " + num(d.precipitation_probability_max[0]) + "%",
    ],
    [
      CloudRain,
      t("Precipitation", "वर्षा", "વર્ષા"),
      num(d.precipitation_sum[0], 1),
      "mm",
      t("Today’s total forecast", "आज का अनुमान", "આજનો અંદાજ"),
    ],
    [
      Mountain,
      t("Elevation", "ऊँचाई", "ઊંચાઈ"),
      num(w.elevation),
      "m",
      t("Above sea level", "समुद्र तल से", "સમુદ્ર સપાટીથી"),
    ],
  ] as const;
  const v = Math.round(air?.us_aqi ?? NaN);
  const quality =
    v <= 50
      ? t("Good", "अच्छी", "સારી")
      : v <= 100
        ? t("Moderate", "मध्यम", "મધ્યમ")
        : v <= 150
          ? t(
              "Unhealthy for sensitive groups",
              "संवेदनशील लोगों के लिए खराब",
              "સંવેદનશીલ લોકો માટે ખરાબ",
            )
          : v <= 200
            ? t("Unhealthy", "खराब", "ખરાબ")
            : v <= 300
              ? t("Very unhealthy", "बहुत खराब", "ખૂબ ખરાબ")
              : t("Hazardous", "खतरनाक", "જોખમી");
  const r = d.sunrise[0],
    s = d.sunset[0],
    dur = Math.round(d.daylight_duration[0] / 60);
  const min = (x: string) =>
    x ? +x.slice(11, 13) * 60 + Number(x.slice(14, 16)) : 0;
  const progress = Math.min(
    1,
    Math.max(0, (min(c.time) - min(r)) / (min(s) - min(r) || 1)),
  );
  return (
    <>
      <h2 className="sectiontitle">
        {t("Today in detail", "आज का विवरण", "આજની વિગતો")}
      </h2>
      <div className="layout lower">
        <div id="metrics">
          {cards.map(([Icon, label, val, unit, note]) => (
            <section key={label} className="metric">
              <h3>
                <Icon />
                {label}
              </h3>
              <strong>
                {val} <span>{unit}</span>
              </strong>
              <p>{note}</p>
            </section>
          ))}
        </div>
        <div className="side">
          <section className="panel" id="air">
            <h2>{t("Air quality", "वायु गुणवत्ता", "હવાની ગુણવત્તા")}</h2>
            {air && Number.isFinite(v) ? (
              <>
                <div className="line">
                  <strong className="aqi">
                    {v} <small>US AQI</small>
                  </strong>
                  <b>{quality}</b>
                </div>
                <div className="scale">
                  <i style={{ left: Math.min(100, v / 3) + "%" }} />
                </div>
                <div className="pollution">
                  {["PM2.5", "PM10", "NO₂", "O₃"].map((x, k) => (
                    <span key={x}>
                      <small>{x}</small>
                      {num(
                        [air.pm2_5, air.pm10, air.nitrogen_dioxide, air.ozone][
                          k
                        ],
                        1,
                      )}
                    </span>
                  ))}
                </div>
                <small>{time(air.time)} · µg/m³</small>
              </>
            ) : (
              <p className="sub">
                {air === undefined
                  ? "…"
                  : t(
                      "Air data unavailable",
                      "डेटा उपलब्ध नहीं",
                      "માહિતી ઉપલબ્ધ નથી",
                    )}
              </p>
            )}
          </section>
          <section className="panel" id="sun">
            <div className="head">
              <h2>{t("Daylight", "दिन की रोशनी", "દિવસનો પ્રકાશ")}</h2>
              <small>
                {Math.floor(dur / 60)}h {dur % 60}m
              </small>
            </div>
            <svg viewBox="0 0 320 100" aria-hidden="true">
              <path
                d="M10 88Q160 -60 310 88"
                fill="none"
                stroke="#626786"
                strokeDasharray="4 5"
              />
              <path
                d="M10 88Q160 -60 310 88"
                fill="none"
                stroke="#ffcf87"
                strokeWidth={2.5}
                pathLength={100}
                strokeDasharray={100 * progress + " 101"}
              />
              <path d="M0 88H320" stroke="#4c526f" />
              {!!c.is_day && r && s && (
                <circle
                  cx={10 + 300 * progress}
                  cy={88 - 296 * progress * (1 - progress)}
                  r={9}
                  fill="#ffd281"
                />
              )}
            </svg>
            <div className="line">
              <span>
                <small>{t("Sunrise", "सूर्योदय", "સૂર્યોદય")}</small>
                <strong>{time(r)}</strong>
              </span>
              <span>
                <small>{t("Sunset", "सूर्यास्त", "સૂર્યાસ્ત")}</small>
                <strong>{time(s)}</strong>
              </span>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
