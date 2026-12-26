import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import {
  buildSampleSeedData,
  DEFAULT_MATERIALS,
  DEFAULT_SETTINGS,
  SCHEMA_STATEMENTS,
} from "./seed";

export type DbMode = "cloudflare-d1-api" | "cloudflare-worker" | "local-sqlite";

export interface QueryStatement {
  sql: string;
  params?: unknown[];
}

export function getDbMode(): DbMode {
  if (process.env.CLOUDFLARE_D1_WORKER_URL && process.env.CLOUDFLARE_WORKER_SECRET) {
    return "cloudflare-worker";
  }
  if (
    process.env.CLOUDFLARE_ACCOUNT_ID &&
    process.env.CLOUDFLARE_DATABASE_ID &&
    process.env.CLOUDFLARE_API_TOKEN
  ) {
    return "cloudflare-d1-api";
  }
  return "local-sqlite";
}

// ============================================================================
// Local SQLite Driver (Node built-in node:sqlite, 100% SQLite/D1 compatible)
// ============================================================================
interface NodeSqliteStmt {
  all(...params: unknown[]): unknown[];
  run(...params: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
}

interface NodeSqliteDb {
  exec(sql: string): void;
  prepare(sql: string): NodeSqliteStmt;
}

const globalForDb = globalThis as unknown as {
  __ffLocalSqlite?: NodeSqliteDb;
  __ffDbInitialized?: boolean;
  __ffDbInitPromise?: Promise<void>;
};

function getLocalSqlite(): NodeSqliteDb {
  if (globalForDb.__ffLocalSqlite) {
    return globalForDb.__ffLocalSqlite;
  }

  // Load Node's built-in node:sqlite without Turbopack bundler interference
  const proc = process as unknown as {
    getBuiltinModule?: (id: string) => unknown;
  };
  let sqliteMod = proc.getBuiltinModule?.("node:sqlite") as
    | { DatabaseSync: new (location: string) => NodeSqliteDb }
    | undefined;

  if (!sqliteMod) {
    const req = createRequire(path.join(process.cwd(), "package.json"));
    const modId = ["node", "sqlite"].join(":");
    sqliteMod = req(modId) as {
      DatabaseSync: new (location: string) => NodeSqliteDb;
    };
  }

  // On Vercel (without Cloudflare env vars), filesystem outside /tmp is read-only
  const isReadOnlyHost = Boolean(process.env.VERCEL);
  const dataDir = isReadOnlyHost
    ? path.join("/tmp", "familyfurnish-data")
    : path.join(process.cwd(), ".data");

  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const dbPath = path.join(dataDir, "familyfurnish.sqlite");
  const db = new sqliteMod.DatabaseSync(dbPath);
  db.exec("PRAGMA foreign_keys = ON;");
  globalForDb.__ffLocalSqlite = db;
  return db;
}

function normalizeRow<T>(row: unknown): T {
  return Object.assign({}, row) as T;
}

// ============================================================================
// Cloudflare D1 REST API & Worker Proxy Drivers
// ============================================================================
interface D1ApiResult<T = Record<string, unknown>> {
  results?: T[];
  success: boolean;
  meta?: {
    changes?: number;
    last_row_id?: number;
  };
}

interface D1ApiResponse<T = Record<string, unknown>> {
  success: boolean;
  errors?: Array<{ code?: number; message: string }>;
  error?: string;
  result?: D1ApiResult<T>[];
}

async function runCloudflareD1Rest<T>(sql: string, params: unknown[] = []): Promise<D1ApiResult<T>> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID!;
  const databaseId = process.env.CLOUDFLARE_DATABASE_ID!;
  const token = process.env.CLOUDFLARE_API_TOKEN!;

  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ sql, params }),
    cache: "no-store",
  });

  const data = (await res.json()) as D1ApiResponse<T>;
  if (!res.ok || !data.success) {
    const errMsg =
      data.errors?.map((e) => e.message).join("; ") ||
      data.error ||
      `Cloudflare D1 HTTP ${res.status}`;
    throw new Error(`Cloudflare D1 Error: ${errMsg}`);
  }

  return data.result?.[0] ?? { results: [], success: true };
}

async function runCloudflareWorker<T>(
  payload: { sql?: string; params?: unknown[]; batch?: QueryStatement[] }
): Promise<D1ApiResult<T>[]> {
  const url = process.env.CLOUDFLARE_D1_WORKER_URL!;
  const secret = process.env.CLOUDFLARE_WORKER_SECRET!;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    cache: "no-store",
  });

  const data = (await res.json()) as D1ApiResponse<T>;
  if (!res.ok || !data.success) {
    throw new Error(`Cloudflare Worker Error: ${data.error || res.statusText}`);
  }

  return data.result ?? [];
}

// ============================================================================
// Unified Query Interface
// ============================================================================
export async function dbQuery<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  const mode = getDbMode();

  if (mode === "cloudflare-worker") {
    const res = await runCloudflareWorker<T>({ sql, params });
    return (res[0]?.results ?? []).map((r) => normalizeRow<T>(r));
  }

  if (mode === "cloudflare-d1-api") {
    const res = await runCloudflareD1Rest<T>(sql, params);
    return (res.results ?? []).map((r) => normalizeRow<T>(r));
  }

  const db = getLocalSqlite();
  const stmt = db.prepare(sql);
  const rows = stmt.all(...params);
  return rows.map((r) => normalizeRow<T>(r));
}

export async function dbExecute(
  sql: string,
  params: unknown[] = []
): Promise<{ changes: number; lastRowId: number }> {
  const mode = getDbMode();

  if (mode === "cloudflare-worker") {
    const res = await runCloudflareWorker({ sql, params });
    return {
      changes: Number(res[0]?.meta?.changes ?? 0),
      lastRowId: Number(res[0]?.meta?.last_row_id ?? 0),
    };
  }

  if (mode === "cloudflare-d1-api") {
    const res = await runCloudflareD1Rest(sql, params);
    return {
      changes: Number(res.meta?.changes ?? 0),
      lastRowId: Number(res.meta?.last_row_id ?? 0),
    };
  }

  const db = getLocalSqlite();
  const stmt = db.prepare(sql);
  const info = stmt.run(...params);
  return {
    changes: Number(info.changes ?? 0),
    lastRowId: Number(info.lastInsertRowid ?? 0),
  };
}

export async function dbBatch(statements: QueryStatement[]): Promise<void> {
  if (statements.length === 0) return;
  const mode = getDbMode();

  if (mode === "cloudflare-worker") {
    await runCloudflareWorker({ batch: statements });
    return;
  }

  if (mode === "cloudflare-d1-api") {
    for (const st of statements) {
      await runCloudflareD1Rest(st.sql, st.params ?? []);
    }
    return;
  }

  const db = getLocalSqlite();
  db.exec("BEGIN TRANSACTION;");
  try {
    for (const st of statements) {
      db.prepare(st.sql).run(...(st.params ?? []));
    }
    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}

// ============================================================================
// Auto Schema Init & Initial Seed
// ============================================================================
export async function initializeSchemaAndSeed(options?: {
  forceSeedSample?: boolean;
}): Promise<{ seededMaterials: boolean; seededSample: boolean }> {
  for (const ddl of SCHEMA_STATEMENTS) {
    await dbExecute(ddl);
  }

  const nowIso = new Date().toISOString();
  let seededMaterials = false;
  let seededSample = false;

  // Ensure default settings exist
  const existingSettings = await dbQuery<{ key: string }>("SELECT key FROM settings");
  const existingKeys = new Set(existingSettings.map((s) => s.key));
  for (const [key, val] of Object.entries(DEFAULT_SETTINGS)) {
    if (!existingKeys.has(key)) {
      await dbExecute(
        "INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)",
        [key, String(val), nowIso]
      );
    }
  }

  // Ensure default materials exist
  const matCountRows = await dbQuery<{ cnt: number }>("SELECT COUNT(*) as cnt FROM materials");
  if ((matCountRows[0]?.cnt ?? 0) === 0) {
    seededMaterials = true;
    const matStmts: QueryStatement[] = DEFAULT_MATERIALS.map((m) => ({
      sql: `INSERT OR IGNORE INTO materials
        (id, category, code, name, unit, cost_price, sell_price, swatch_color, description, is_active, sort_order, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      params: [
        m.id,
        m.category,
        m.code,
        m.name,
        m.unit,
        m.cost_price,
        m.sell_price,
        m.swatch_color,
        m.description,
        m.sort_order,
        nowIso,
      ],
    }));
    await dbBatch(matStmts);
  }

  // Seed realistic sample projects/transactions only on pristine DB or if explicitly requested
  const projectCountRows = await dbQuery<{ cnt: number }>("SELECT COUNT(*) as cnt FROM projects");
  const shouldSeedSample = options?.forceSeedSample || (projectCountRows[0]?.cnt ?? 0) === 0;

  // Check sentinel flag so if user intentionally deletes all sample projects, we don't re-seed automatically
  const seededFlag = await dbQuery<{ value: string }>(
    "SELECT value FROM settings WHERE key = '_sample_seeded'"
  );

  if (shouldSeedSample && (options?.forceSeedSample || seededFlag.length === 0)) {
    seededSample = true;
    const sample = buildSampleSeedData();

    const stmts: QueryStatement[] = [];
    for (const p of sample.projects) {
      stmts.push({
        sql: `INSERT OR IGNORE INTO projects
          (id, code, title, customer_name, customer_phone, customer_address, status, priority,
           proposal_date, target_date, subtotal_cost, subtotal_sell, discount_amount, tax_percent,
           total_contract, dp_percent, termin2_percent, pelunasan_percent, milestones_json, notes,
           created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          p.id,
          p.code,
          p.title,
          p.customer_name,
          p.customer_phone,
          p.customer_address,
          p.status,
          p.priority,
          p.proposal_date,
          p.target_date,
          p.subtotal_cost,
          p.subtotal_sell,
          p.discount_amount,
          p.tax_percent,
          p.total_contract,
          p.dp_percent,
          p.termin2_percent,
          p.pelunasan_percent,
          p.milestones_json,
          p.notes,
          p.created_at,
          p.updated_at,
        ],
      });
    }

    for (const it of sample.items) {
      stmts.push({
        sql: `INSERT OR IGNORE INTO project_items
          (id, project_id, name, furniture_type, pricing_mode, length_cm, height_cm, depth_cm,
           quantity, volume_metric, material_code, material_name, finishing_code, finishing_name,
           color_tone, addons_json, sheets_estimate, hpl_sheets_estimate, unit_cost, unit_sell,
           total_cost, total_sell, margin_percent, specs_json, sort_order)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          it.id,
          it.project_id,
          it.name,
          it.furniture_type,
          it.pricing_mode,
          it.length_cm,
          it.height_cm,
          it.depth_cm,
          it.quantity,
          it.volume_metric,
          it.material_code,
          it.material_name,
          it.finishing_code,
          it.finishing_name,
          it.color_tone,
          it.addons_json,
          it.sheets_estimate,
          it.hpl_sheets_estimate,
          it.unit_cost,
          it.unit_sell,
          it.total_cost,
          it.total_sell,
          it.margin_percent,
          it.specs_json,
          it.sort_order,
        ],
      });
    }

    for (const t of sample.transactions) {
      stmts.push({
        sql: `INSERT OR IGNORE INTO transactions
          (id, code, project_id, date, type, category, payment_method, amount, status,
           counterparty, description, reference_no, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          t.id,
          t.code,
          t.project_id,
          t.date,
          t.type,
          t.category,
          t.payment_method,
          t.amount,
          t.status,
          t.counterparty,
          t.description,
          t.reference_no,
          sample.nowIso,
          sample.nowIso,
        ],
      });
    }

    stmts.push({
      sql: `INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES ('_sample_seeded', '1', ?)`,
      params: [nowIso],
    });

    await dbBatch(stmts);
  }

  return { seededMaterials, seededSample };
}

export async function ensureDatabaseReady(): Promise<void> {
  if (globalForDb.__ffDbInitialized) return;
  if (!globalForDb.__ffDbInitPromise) {
    globalForDb.__ffDbInitPromise = initializeSchemaAndSeed()
      .then(() => {
        globalForDb.__ffDbInitialized = true;
      })
      .catch((err) => {
        globalForDb.__ffDbInitPromise = undefined;
        throw err;
      });
  }
  await globalForDb.__ffDbInitPromise;
}
