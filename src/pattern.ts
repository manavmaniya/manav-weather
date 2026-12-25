import { hour, time, tr, num, type Lang, type Forecast } from "./data";
// Cluster the next day's hourly model output in normalized temperature/rain/wind space.
// Report a consecutive window in the mildest, driest cluster, never an invented forecast.
export function pattern(w: Forecast, l: Lang, temp: (value: number) => string) {
  const start = hour(w),
    h = w.hourly,
    t = tr(l);
  const rows = h.time
    .slice(start, start + 24)
    .map((stamp, i) => ({
      stamp,
      values: [
        h.temperature_2m[start + i],
        h.precipitation_probability[start + i],
        h.wind_speed_10m[start + i],
      ],
    }))
    .filter((r) => r.values.every(Number.isFinite));
  if (rows.length !== 24)
    return t(
      "Not enough hourly data.",
      "घंटेवार डेटा अधूरा है।",
      "કલાકવાર માહિતી અપૂરતી છે.",
    );
  const mean = rows[0].values.map(
    (_, k) => rows.reduce((s, p) => s + p.values[k], 0) / rows.length,
  );
  const sd = mean.map(
    (v, k) =>
      Math.sqrt(
        rows.reduce((s, p) => s + (p.values[k] - v) ** 2, 0) / rows.length,
      ) || 1,
  );
  const points = rows.map((r) => r.values.map((v, k) => (v - mean[k]) / sd[k]));
  let centers = [points[0], points[8], points[16]],
    groups: number[] = [];
  for (let k = 0; k < 10; k++) {
    groups = points.map((p) => {
      const scores = centers.map((c) =>
        c.reduce((s, v, i) => s + (p[i] - v) ** 2, 0),
      );
      return scores.indexOf(Math.min(...scores));
    });
    centers = centers.map((center, c) => {
      const members = points.filter((_, i) => groups[i] === c);
      return members.length
        ? center.map(
            (_, i) => members.reduce((s, p) => s + p[i], 0) / members.length,
          )
        : center;
    });
  }
  const risks = centers.map((c, k) =>
    groups.includes(k)
      ? c[1] * sd[1] +
        mean[1] +
        Math.abs(c[0] * sd[0] + mean[0] - 23) +
        0.3 * (c[2] * sd[2] + mean[2])
      : Infinity,
  );
  const group = risks.indexOf(Math.min(...risks));
  let end = 0,
    length = 0,
    n = 0;
  groups.forEach((g, i) => {
    n = g === group ? n + 1 : 0;
    if (n > length) {
      length = n;
      end = i;
    }
  });
  const a = end - length + 1,
    range = rows.slice(a, end + 1),
    temps = range.map((x) => x.values[0]);
  return (
    t(
      "Local pattern analysis · Next 24h",
      "स्थानीय विश्लेषण · अगले 24 घंटे",
      "સ્થાનિક વિશ્લેષણ · આગામી ૨૪ કલાક",
    ) +
    " — " +
    t("Weather window", "मौसम की अवधि", "હવામાન સમયગાળો") +
    " " +
    time(rows[a].stamp) +
    " – " +
    time(h.time[start + end + 1]) +
    ": " +
    temp(Math.min(...temps)) +
    " – " +
    temp(Math.max(...temps)) +
    ", " +
    t("peak rain chance", "अधिकतम बारिश की संभावना", "વરસાદની મહત્તમ શક્યતા") +
    " " +
    num(Math.max(...range.map((x) => x.values[1]))) +
    "%, " +
    t("peak wind", "अधिकतम हवा", "મહત્તમ પવન") +
    " " +
    num(Math.max(...range.map((x) => x.values[2]))) +
    " km/h."
  );
}
