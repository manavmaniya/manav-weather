import { MongoMemoryServer } from "mongodb-memory-server-core";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { once } from "node:events";
const mongo = process.env.SKIP_MONGO
  ? null
  : await MongoMemoryServer.create({ instance: { ip: "127.0.0.1" } });
const child = spawn(process.execPath, ["server.mjs"], {
  env: { ...process.env, PORT: "0", MONGODB_URI: mongo?.getUri() || "" },
  stdio: ["ignore", "pipe", "inherit"],
});
try {
  const [line] = await once(child.stdout, "data", {
    signal: AbortSignal.timeout(20000),
  });
  const base = "http://127.0.0.1:" + String(line).trim().split(" ").at(-1);
  assert.equal(
    (await (await fetch(base + "/api/health")).json()).mongo,
    !!mongo,
  );
  assert.equal(
    (await fetch(base + "/api/forecast?latitude=999&longitude=3")).status,
    400,
  );
  const query = base + "/api/forecast?latitude=21.17&longitude=72.83";
  const r = await fetch(query);
  assert.equal((await r.json()).daily.time.length, 14);
  const second = await fetch(query);
  if (mongo) assert.equal(second.headers.get("X-Skyline-Cache"), "HIT");
  console.log(
    "Express OK, 14 days, second request: " +
      second.headers.get("X-Skyline-Cache"),
  );
} finally {
  child.kill();
  await mongo?.stop();
}
