import type { IncomingMessage, ServerResponse } from "node:http";
import { getDb } from "./db";
import { RESOURCE_TABLES, listBlob, upsertBlob, deleteBlob, getSetting, setSetting } from "./resources";

function readJsonBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res: ServerResponse, status: number, data: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(data));
}

export function createApiMiddleware() {
  return async function apiMiddleware(req: IncomingMessage, res: ServerResponse, next: (err?: unknown) => void) {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      const parts = url.pathname.split("/").filter(Boolean);

      if (parts[0] === "email-settings") {
        const db = getDb();
        if (req.method === "GET") {
          sendJson(res, 200, getSetting(db, "email_settings") ?? {});
          return;
        }
        if (req.method === "PUT") {
          const body = await readJsonBody(req);
          sendJson(res, 200, setSetting(db, "email_settings", body));
          return;
        }
        sendJson(res, 405, { error: "method not allowed" });
        return;
      }

      const table = RESOURCE_TABLES[parts[0]];
      if (!table) {
        next();
        return;
      }

      const db = getDb();
      const id = parts[1];

      if (req.method === "GET" && !id) {
        sendJson(res, 200, listBlob(db, table));
        return;
      }
      if (req.method === "POST" && !id) {
        const body = await readJsonBody(req);
        sendJson(res, 201, upsertBlob(db, table, body));
        return;
      }
      if (req.method === "PUT" && id) {
        const body = await readJsonBody(req);
        sendJson(res, 200, upsertBlob(db, table, { ...body, id }));
        return;
      }
      if (req.method === "DELETE" && id) {
        const ok = deleteBlob(db, table, id);
        sendJson(res, ok ? 200 : 404, { ok });
        return;
      }
      sendJson(res, 405, { error: "method not allowed" });
    } catch (err: any) {
      console.error("[api] error", err);
      sendJson(res, 500, { error: err?.message ?? String(err) });
    }
  };
}
