import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { type City, type Lang, tr } from "./data";
import { Pause, Play } from "lucide-react";
type Frame = { time: number; path: string };
export default function Radar({
  city,
  lang,
  zone,
}: {
  city: City;
  lang: Lang;
  zone: string;
}) {
  const ref = useRef<HTMLDivElement>(null),
    map = useRef<L.Map | null>(null);
  const [frames, setFrames] = useState<Frame[]>([]),
    [index, setIndex] = useState(0),
    [play, setPlay] = useState(false),
    [error, setError] = useState(false);
  const t = tr(lang);
  useEffect(() => {
    const m = L.map(ref.current!, {
      scrollWheelZoom: false,
      maxZoom: 7,
      minZoom: 2,
    }).setView([city.latitude, city.longitude], 6);
    map.current = m;
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    L.circleMarker(m.getCenter(), {
      radius: 7,
      color: "#fff",
      weight: 3,
      fillColor: "#6442f2",
      fillOpacity: 1,
    })
      .addTo(m)
      .bindTooltip(
        Object.assign(document.createElement("span"), {
          textContent: city.name,
        }),
      );
    const resize = new ResizeObserver(() => m.invalidateSize());
    resize.observe(ref.current!);
    return () => {
      resize.disconnect();
      m.remove();
      map.current = null;
    };
  }, [city.name, city.latitude, city.longitude]);
  useEffect(() => {
    const ac = new AbortController();
    async function update() {
      try {
        const r = await fetch(
          "https://api.rainviewer.com/public/weather-maps.json",
          { signal: ac.signal },
        );
        const data = await r.json();
        const list: Frame[] = data.radar.past.filter((f: Frame) =>
          /^\/v2\/radar\/[a-zA-Z0-9_-]+$/.test(f.path),
        );
        if (!list.length) throw Error();
        setFrames(list);
        setIndex(list.length - 1);
        setError(false);
      } catch {
        if (!ac.signal.aborted) setError(true);
      }
    }
    update();
    const timer = setInterval(update, 600000);
    return () => {
      clearInterval(timer);
      ac.abort();
    };
  }, []);
  useEffect(() => {
    if (!play || !frames.length) return;
    const timer = setInterval(
      () => setIndex((i) => (i + 1) % frames.length),
      1400,
    );
    return () => clearInterval(timer);
  }, [play, frames]);
  const frame = frames[index];
  useEffect(() => {
    if (!map.current || !frame) return;
    const layer = L.tileLayer(
      "https://tilecache.rainviewer.com" +
        frame.path +
        "/256/{z}/{x}/{y}/2/1_1.png",
      {
        opacity: 0.76,
        maxZoom: 7,
        attribution: '<a href="https://www.rainviewer.com/">RainViewer</a>',
      },
    ).addTo(map.current);
    layer.on("tileerror", () => setError(true));
    return () => {
      layer.off("tileerror");
      layer.remove();
    };
  }, [city.name, city.latitude, city.longitude, frame]);
  return (
    <section className="panel radar">
      <div className="head">
        <h2>{t("Rain radar", "बारिश का रडार", "વરસાદનું રડાર")}</h2>
        <span className="sub">
          {frame &&
            new Date(frame.time * 1000).toLocaleString(lang + "-IN", {
              timeZone: zone,
              hour: "numeric",
              minute: "2-digit",
              day: "numeric",
              month: "short",
            })}
        </span>
      </div>
      <div ref={ref} className="mt-4 h-80 rounded-2xl isolate" />
      <div className="flex items-center gap-3 my-3">
        <button
          disabled={!frame}
          aria-label={play ? "Pause" : "Play"}
          onClick={() => setPlay(!play)}
        >
          {play ? <Pause /> : <Play />}
        </button>
        <input
          type="range"
          aria-label="Radar time"
          min={0}
          max={Math.max(0, frames.length - 1)}
          value={index}
          onChange={(e) => {
            setPlay(false);
            setIndex(+e.target.value);
          }}
        />
        <button
          disabled={!frame}
          onClick={() => {
            setPlay(false);
            setIndex(frames.length - 1);
          }}
        >
          {t("Latest", "नवीनतम", "નવીનતમ")}
        </button>
      </div>
      <p className="sub">
        {error
          ? t(
              "Some radar data is unavailable.",
              "कुछ रडार डेटा उपलब्ध नहीं है।",
              "કેટલીક રડાર માહિતી ઉપલબ્ધ નથી.",
            )
          : t(
              "Past 2 hours · Coverage varies. A blank map can mean no coverage.",
              "पिछले 2 घंटे · खाली नक्शा कवरेज की कमी भी दिखा सकता है।",
              "છેલ્લા ૨ કલાક · ખાલી નકશો કવરેજનો અભાવ પણ દર્શાવી શકે છે.",
            )}
      </p>
    </section>
  );
}
