// US High School Learning — progress sync backend
// Cloudflare Worker + D1 (binding: DB). No accounts: a sync code is the key.
// Only the SHA-256 hash of the sync code is stored.

const MAX_DATA_BYTES = 512 * 1024;

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Sync-Code",
    "Access-Control-Max-Age": "86400",
  };
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders() },
  });
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function newSyncCode() {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O/1/I/L
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const chars = [...bytes].map((b) => alphabet[b % alphabet.length]);
  return [0, 4, 8, 12].map((i) => chars.slice(i, i + 4).join("")).join("-");
}

function normalizeCode(raw) {
  return String(raw || "").trim().toUpperCase();
}

async function getRecord(env, code) {
  const hash = await sha256Hex(code);
  return env.DB.prepare(
    "SELECT code_hash, version, data, updated_at, device_name FROM sync_records WHERE code_hash = ?"
  ).bind(hash).first();
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return json({ ok: true, service: "us-high-school-learning-api" });
    }

    if (url.pathname === "/sync/create" && request.method === "POST") {
      let deviceName = "";
      try {
        const body = await request.json();
        deviceName = String(body?.deviceName || "").slice(0, 64);
      } catch (_) { /* empty body is fine */ }
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = newSyncCode();
        const hash = await sha256Hex(code);
        const now = new Date().toISOString();
        try {
          await env.DB.prepare(
            "INSERT INTO sync_records (code_hash, version, data, updated_at, device_name) VALUES (?, 0, NULL, ?, ?)"
          ).bind(hash, now, deviceName).run();
          return json({ syncCode: code, version: 0, updatedAt: now });
        } catch (_) { /* collision: retry with a new code */ }
      }
      return json({ error: "could not create sync code" }, 500);
    }

    if (url.pathname === "/sync/pull" && request.method === "POST") {
      const code = normalizeCode(request.headers.get("X-Sync-Code"));
      if (!code) return json({ error: "missing sync code" }, 400);
      const rec = await getRecord(env, code);
      if (!rec) return json({ error: "sync code not found" }, 404);
      return json({
        version: rec.version,
        updatedAt: rec.updated_at,
        data: rec.data ? JSON.parse(rec.data) : null,
      });
    }

    if (url.pathname === "/sync/push" && request.method === "POST") {
      const code = normalizeCode(request.headers.get("X-Sync-Code"));
      if (!code) return json({ error: "missing sync code" }, 400);
      let body;
      try {
        body = await request.json();
      } catch (_) {
        return json({ error: "invalid json" }, 400);
      }
      const data = body?.data;
      if (!data || typeof data !== "object" || Array.isArray(data)) {
        return json({ error: "data must be an object" }, 400);
      }
      const dataText = JSON.stringify(data);
      if (new TextEncoder().encode(dataText).length > MAX_DATA_BYTES) {
        return json({ error: "data too large" }, 413);
      }
      const baseVersion = Number(body?.baseVersion);
      if (!Number.isInteger(baseVersion) || baseVersion < 0) {
        return json({ error: "baseVersion must be a non-negative integer" }, 400);
      }
      const deviceName = String(body?.deviceName || "").slice(0, 64);
      const rec = await getRecord(env, code);
      if (!rec) return json({ error: "sync code not found" }, 404);
      if (rec.version !== baseVersion) {
        return json({
          error: "version conflict",
          version: rec.version,
          updatedAt: rec.updated_at,
          data: rec.data ? JSON.parse(rec.data) : null,
        }, 409);
      }
      const now = new Date().toISOString();
      const nextVersion = rec.version + 1;
      const result = await env.DB.prepare(
        "UPDATE sync_records SET version = ?, data = ?, updated_at = ?, device_name = ? WHERE code_hash = ? AND version = ?"
      ).bind(nextVersion, dataText, now, deviceName, rec.code_hash, rec.version).run();
      if (!result.meta || result.meta.changes !== 1) {
        const fresh = await getRecord(env, code);
        return json({
          error: "version conflict",
          version: fresh?.version ?? rec.version,
          updatedAt: fresh?.updated_at ?? rec.updated_at,
          data: fresh?.data ? JSON.parse(fresh.data) : null,
        }, 409);
      }
      return json({ version: nextVersion, updatedAt: now });
    }

    return json({ error: "not found" }, 404);
  },
};
