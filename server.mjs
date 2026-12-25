import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { MongoClient } from "mongodb";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import fields from "./fields.json" with { type: "json" };
const app = express();
const root = fileURLToPath(new URL("./dist/", import.meta.url));
const shell = (await readFile(root + "index.html", "utf8")).replace(
  "</head>",
  '<meta name="sky-api" content="./api/"></head>',
);
app.disable("x-powered-by");
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        "connect-src": [
          "'self'",
          "https://*.open-meteo.com",
          "https://api.rainviewer.com",
        ],
        "img-src": [
          "'self'",
          "data:",
          "https://tile.openstreetmap.org",
          "https://tilecache.rainviewer.com",
        ],
        "upgrade-insecure-requests": null,
      },
    },
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: false,
  }),
);
let mongo, cache;
if (process.env.MONGODB_URI) {
  mongo = new MongoClient(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 4000,
  });
  await mongo.connect();
  cache = mongo.db("skyline_weather").collection("city_forecasts");
  await cache.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
}
app.use(
  "/api",
  rateLimit({
    windowMs: 60000,
    limit: 90,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);
app.get("/api/health", (_req, res) =>
  res.json({ ok: true, mongo: Boolean(cache) }),
);
app.get("/api/forecast", async (req, res) => {
  const { latitude, longitude } = req.query;
  const valid = (v, n) =>
    typeof v === "string" &&
    /^-?\d{1,3}(\.\d{1,10})?$/.test(v) &&
    Math.abs(+v) <= n;
  if (!valid(latitude, 90) || !valid(longitude, 180))
    return res.status(400).json({ error: "Invalid coordinates" });
  const point = {
    latitude: Number(latitude).toFixed(3),
    longitude: Number(longitude).toFixed(3),
  };
  const _id = point.latitude + "," + point.longitude;
  const saved = await cache
    ?.findOne({ _id, expiresAt: { $gt: new Date() } })
    .catch(() => null);
  if (saved) return res.set("X-Skyline-Cache", "HIT").json(saved.data);
  try {
    const r = await fetch(
      "https://api.open-meteo.com/v1/forecast?" +
        new URLSearchParams({ ...point, timezone: "auto", ...fields }),
      { signal: AbortSignal.timeout(12000) },
    );
    if (!r.ok) throw Error("Upstream");
    const data = await r.json();
    await cache
      ?.updateOne(
        { _id },
        { $set: { data, expiresAt: new Date(Date.now() + 600000) } },
        { upsert: true },
      )
      .catch(() => {});
    res.set("X-Skyline-Cache", "MISS").json(data);
  } catch {
    res.status(502).json({ error: "Forecast temporarily unavailable" });
  }
});
app.get(["/", "/index.html"], (_, res) => res.type("html").send(shell));
app.use(express.static(root, { index: false }));
const server = app.listen(
  Number(process.env.PORT || 4173),
  process.env.HOST || "127.0.0.1",
  () => console.log("Skyline listening on " + server.address().port),
);
for (const sig of ["SIGINT", "SIGTERM"])
  process.once(sig, () =>
    server.close(async () => {
      await mongo?.close();
    }),
  );
