import crypto from "node:crypto";
import { dbBatch, dbExecute, dbQuery, ensureDatabaseReady, getDbMode, type QueryStatement } from "./index";
import { DEFAULT_MILESTONES, DEFAULT_SETTINGS } from "./seed";
import { formatMonthShort, PROJECT_STATUS_META, todayISO } from "@/lib/format";
import type {
  AddonSelection,
  DashboardSummary,
  FurnitureSpecs,
  MaterialItem,
  ProjectItem,
  ProjectMilestone,
  ProjectRecord,
  ProjectRenderRecord,
  ProjectStatus,
  TransactionRecord,
  WorkshopSettings,
} from "@/types";

function uid(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function safeJsonParse<T>(str: string | null | undefined, fallback: T): T {
  if (!str) return fallback;
  try {
    return JSON.parse(str) as T;
  } catch {
    return fallback;
  }
}

// ============================================================================
// SETTINGS
// ============================================================================
export async function getSettings(): Promise<WorkshopSettings> {
  await ensureDatabaseReady();
  const rows = await dbQuery<{ key: string; value: string }>("SELECT key, value FROM settings");
  const map = new Map(rows.map((r) => [r.key, r.value]));

  return {
    business_name: map.get("business_name") ?? DEFAULT_SETTINGS.business_name,
    tagline: map.get("tagline") ?? DEFAULT_SETTINGS.tagline,
    owner_name: map.get("owner_name") ?? DEFAULT_SETTINGS.owner_name,
    phone: map.get("phone") ?? DEFAULT_SETTINGS.phone,
    email: map.get("email") ?? DEFAULT_SETTINGS.email,
    address: map.get("address") ?? DEFAULT_SETTINGS.address,
    bank_name: map.get("bank_name") ?? DEFAULT_SETTINGS.bank_name,
    bank_account_no: map.get("bank_account_no") ?? DEFAULT_SETTINGS.bank_account_no,
    bank_account_holder: map.get("bank_account_holder") ?? DEFAULT_SETTINGS.bank_account_holder,
    default_margin_percent: Number(map.get("default_margin_percent") ?? DEFAULT_SETTINGS.default_margin_percent),
    default_dp_percent: Number(map.get("default_dp_percent") ?? DEFAULT_SETTINGS.default_dp_percent),
    default_termin2_percent: Number(map.get("default_termin2_percent") ?? DEFAULT_SETTINGS.default_termin2_percent),
    default_pelunasan_percent: Number(map.get("default_pelunasan_percent") ?? DEFAULT_SETTINGS.default_pelunasan_percent),
    quotation_validity_days: Number(map.get("quotation_validity_days") ?? DEFAULT_SETTINGS.quotation_validity_days),
    quotation_notes: map.get("quotation_notes") ?? DEFAULT_SETTINGS.quotation_notes,
  };
}

export async function updateSettings(partial: Partial<WorkshopSettings>): Promise<WorkshopSettings> {
  await ensureDatabaseReady();
  const now = new Date().toISOString();
  const allowedKeys = Object.keys(DEFAULT_SETTINGS) as Array<keyof WorkshopSettings>;
  const stmts: QueryStatement[] = [];

  for (const key of allowedKeys) {
    if (partial[key] !== undefined) {
      stmts.push({
        sql: `INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, ?)`,
        params: [key, String(partial[key]), now],
      });
    }
  }

  await dbBatch(stmts);
  return getSettings();
}

export async function getStoredSettingValue(key: string): Promise<string | null> {
  await ensureDatabaseReady();
  const rows = await dbQuery<{ value: string }>("SELECT value FROM settings WHERE key = ?", [key]);
  return rows[0]?.value ?? null;
}

export async function setStoredSettingValue(key: string, value: string): Promise<void> {
  await ensureDatabaseReady();
  await dbExecute(
    "INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, ?)",
    [key, value, new Date().toISOString()]
  );
}

// ============================================================================
// MATERIALS CATALOG
// ============================================================================
export async function listMaterials(includeInactive = false): Promise<MaterialItem[]> {
  await ensureDatabaseReady();
  const sql = includeInactive
    ? "SELECT * FROM materials ORDER BY sort_order ASC, name ASC"
    : "SELECT * FROM materials WHERE is_active = 1 ORDER BY sort_order ASC, name ASC";
  return dbQuery<MaterialItem>(sql);
}

export async function upsertMaterial(
  input: Omit<MaterialItem, "id" | "updated_at"> & { id?: string }
): Promise<MaterialItem> {
  await ensureDatabaseReady();
  const now = new Date().toISOString();
  const id = input.id || uid("mat");

  if (input.id) {
    await dbExecute(
      `UPDATE materials SET category = ?, code = ?, name = ?, unit = ?, cost_price = ?, sell_price = ?,
       swatch_color = ?, description = ?, is_active = ?, sort_order = ?, updated_at = ? WHERE id = ?`,
      [
        input.category,
        input.code.toUpperCase().trim(),
        input.name.trim(),
        input.unit.trim(),
        Math.round(input.cost_price),
        Math.round(input.sell_price),
        input.swatch_color || "#B86B35",
        input.description || "",
        input.is_active ?? 1,
        input.sort_order ?? 50,
        now,
        id,
      ]
    );
  } else {
    await dbExecute(
      `INSERT INTO materials
        (id, category, code, name, unit, cost_price, sell_price, swatch_color, description, is_active, sort_order, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.category,
        input.code.toUpperCase().trim(),
        input.name.trim(),
        input.unit.trim(),
        Math.round(input.cost_price),
        Math.round(input.sell_price),
        input.swatch_color || "#B86B35",
        input.description || "",
        input.is_active ?? 1,
        input.sort_order ?? 50,
        now,
      ]
    );
  }

  const rows = await dbQuery<MaterialItem>("SELECT * FROM materials WHERE id = ?", [id]);
  return rows[0];
}

export async function deleteMaterial(id: string): Promise<void> {
  await ensureDatabaseReady();
  await dbExecute("DELETE FROM materials WHERE id = ?", [id]);
}

// ============================================================================
// PROJECTS & PROPOSALS
// ============================================================================
interface RawProjectRow {
  id: string;
  code: string;
  title: string;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  status: ProjectStatus;
  priority: "rendah" | "normal" | "tinggi" | "urgent";
  proposal_date: string;
  target_date: string;
  subtotal_cost: number;
  subtotal_sell: number;
  discount_amount: number;
  tax_percent: number;
  total_contract: number;
  dp_percent: number;
  termin2_percent: number;
  pelunasan_percent: number;
  milestones_json: string;
  notes: string;
  created_at: string;
  updated_at: string;
  total_paid?: number;
  total_expense?: number;
  item_count?: number;
}

interface RawProjectItemRow {
  id: string;
  project_id: string;
  name: string;
  furniture_type: ProjectItem["furniture_type"];
  pricing_mode: ProjectItem["pricing_mode"];
  length_cm: number;
  height_cm: number;
  depth_cm: number;
  quantity: number;
  volume_metric: number;
  material_code: string;
  material_name: string;
  finishing_code: string;
  finishing_name: string;
  color_tone: string;
  addons_json: string;
  sheets_estimate: number;
  hpl_sheets_estimate: number;
  unit_cost: number;
  unit_sell: number;
  total_cost: number;
  total_sell: number;
  margin_percent: number;
  specs_json: string;
  sort_order: number;
}

function hydrateProject(row: RawProjectRow): ProjectRecord {
  const totalPaid = Number(row.total_paid ?? 0);
  const totalExpense = Number(row.total_expense ?? 0);
  const remaining = Math.max(0, Number(row.total_contract) - totalPaid);
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    customer_name: row.customer_name,
    customer_phone: row.customer_phone ?? "",
    customer_address: row.customer_address ?? "",
    status: row.status,
    priority: row.priority ?? "normal",
    proposal_date: row.proposal_date,
    target_date: row.target_date ?? "",
    subtotal_cost: Number(row.subtotal_cost ?? 0),
    subtotal_sell: Number(row.subtotal_sell ?? 0),
    discount_amount: Number(row.discount_amount ?? 0),
    tax_percent: Number(row.tax_percent ?? 0),
    total_contract: Number(row.total_contract ?? 0),
    dp_percent: Number(row.dp_percent ?? 50),
    termin2_percent: Number(row.termin2_percent ?? 30),
    pelunasan_percent: Number(row.pelunasan_percent ?? 20),
    milestones: safeJsonParse<ProjectMilestone[]>(row.milestones_json, DEFAULT_MILESTONES),
    notes: row.notes ?? "",
    created_at: row.created_at,
    updated_at: row.updated_at,
    total_paid: totalPaid,
    total_expense: totalExpense,
    remaining_receivable: row.status === "dibatalkan" ? 0 : remaining,
    actual_profit: totalPaid - totalExpense,
    estimated_profit: Number(row.total_contract ?? 0) - Number(row.subtotal_cost ?? 0),
    item_count: Number(row.item_count ?? 0),
  };
}

function hydrateProjectItem(row: RawProjectItemRow): ProjectItem {
  return {
    id: row.id,
    project_id: row.project_id,
    name: row.name,
    furniture_type: row.furniture_type,
    pricing_mode: row.pricing_mode,
    length_cm: Number(row.length_cm),
    height_cm: Number(row.height_cm),
    depth_cm: Number(row.depth_cm),
    quantity: Number(row.quantity),
    volume_metric: Number(row.volume_metric),
    material_code: row.material_code,
    material_name: row.material_name,
    finishing_code: row.finishing_code,
    finishing_name: row.finishing_name,
    color_tone: row.color_tone ?? "Oak Natural",
    addons: safeJsonParse<AddonSelection[]>(row.addons_json, []),
    sheets_estimate: Number(row.sheets_estimate ?? 0),
    hpl_sheets_estimate: Number(row.hpl_sheets_estimate ?? 0),
    unit_cost: Number(row.unit_cost ?? 0),
    unit_sell: Number(row.unit_sell ?? 0),
    total_cost: Number(row.total_cost ?? 0),
    total_sell: Number(row.total_sell ?? 0),
    margin_percent: Number(row.margin_percent ?? 35),
    specs: safeJsonParse<FurnitureSpecs>(row.specs_json, {
      doors: 2,
      drawers: 0,
      shelves: 2,
      complexity: "standar",
      includeLed: false,
      includeMirror: false,
      includeInstallation: true,
      laborCostPerUnit: 0,
      colorHex: "#CFA679",
    }),
    sort_order: Number(row.sort_order ?? 0),
  };
}

export async function generateNextCode(table: "projects" | "transactions", prefix: string): Promise<string> {
  const year = new Date().getFullYear();
  const rows = await dbQuery<{ code: string }>(
    `SELECT code FROM ${table} WHERE code LIKE ? ORDER BY code DESC LIMIT 1`,
    [`${prefix}-${year}-%`]
  );
  const pad = table === "projects" ? 3 : 4;
  if (rows.length === 0) {
    return `${prefix}-${year}-${String(1).padStart(pad, "0")}`;
  }
  const parts = rows[0].code.split("-");
  const lastNum = Number(parts[parts.length - 1]) || 0;
  return `${prefix}-${year}-${String(lastNum + 1).padStart(pad, "0")}`;
}

export async function listProjects(filters?: {
  status?: string;
  search?: string;
  includeItems?: boolean;
}): Promise<ProjectRecord[]> {
  await ensureDatabaseReady();

  const where: string[] = [];
  const params: unknown[] = [];

  if (filters?.status && filters.status !== "all") {
    where.push("p.status = ?");
    params.push(filters.status);
  }
  if (filters?.search?.trim()) {
    const q = `%${filters.search.trim()}%`;
    where.push("(p.title LIKE ? OR p.customer_name LIKE ? OR p.code LIKE ? OR p.customer_address LIKE ?)");
    params.push(q, q, q, q);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

  const rows = await dbQuery<RawProjectRow>(
    `SELECT p.*,
      COALESCE((SELECT SUM(t.amount) FROM transactions t WHERE t.project_id = p.id AND t.type = 'income' AND t.status = 'lunas'), 0) AS total_paid,
      COALESCE((SELECT SUM(t.amount) FROM transactions t WHERE t.project_id = p.id AND t.type = 'expense' AND t.status = 'lunas'), 0) AS total_expense,
      COALESCE((SELECT COUNT(*) FROM project_items i WHERE i.project_id = p.id), 0) AS item_count
     FROM projects p
     ${whereClause}
     ORDER BY p.proposal_date DESC, p.created_at DESC`,
    params
  );

  const projects = rows.map(hydrateProject);

  if (filters?.includeItems && projects.length > 0) {
    const allItems = await dbQuery<RawProjectItemRow>(
      "SELECT * FROM project_items ORDER BY sort_order ASC"
    );
    const grouped = new Map<string, ProjectItem[]>();
    for (const row of allItems) {
      const item = hydrateProjectItem(row);
      const list = grouped.get(item.project_id) ?? [];
      list.push(item);
      grouped.set(item.project_id, list);
    }
    for (const p of projects) {
      p.items = grouped.get(p.id) ?? [];
    }
  }

  return projects;
}

export async function getProjectById(id: string): Promise<ProjectRecord | null> {
  await ensureDatabaseReady();
  const rows = await dbQuery<RawProjectRow>(
    `SELECT p.*,
      COALESCE((SELECT SUM(t.amount) FROM transactions t WHERE t.project_id = p.id AND t.type = 'income' AND t.status = 'lunas'), 0) AS total_paid,
      COALESCE((SELECT SUM(t.amount) FROM transactions t WHERE t.project_id = p.id AND t.type = 'expense' AND t.status = 'lunas'), 0) AS total_expense,
      COALESCE((SELECT COUNT(*) FROM project_items i WHERE i.project_id = p.id), 0) AS item_count
     FROM projects p WHERE p.id = ?`,
    [id]
  );
  if (rows.length === 0) return null;

  const project = hydrateProject(rows[0]);
  const itemRows = await dbQuery<RawProjectItemRow>(
    "SELECT * FROM project_items WHERE project_id = ? ORDER BY sort_order ASC",
    [id]
  );
  project.items = itemRows.map(hydrateProjectItem);

  const renders = await dbQuery<ProjectRenderRecord>(
    "SELECT * FROM project_renders WHERE project_id = ? ORDER BY created_at DESC",
    [id]
  );
  project.renders = renders;
  return project;
}

export interface CreateProjectInput {
  title: string;
  customer_name: string;
  customer_phone?: string;
  customer_address?: string;
  status?: ProjectStatus;
  priority?: "rendah" | "normal" | "tinggi" | "urgent";
  proposal_date?: string;
  target_date?: string;
  discount_amount?: number;
  tax_percent?: number;
  dp_percent?: number;
  termin2_percent?: number;
  pelunasan_percent?: number;
  notes?: string;
  milestones?: ProjectMilestone[];
  items: Array<Omit<ProjectItem, "id" | "project_id" | "sort_order">>;
  render_ids?: string[];
}

export async function createProject(input: CreateProjectInput): Promise<ProjectRecord> {
  await ensureDatabaseReady();
  const id = uid("prj");
  const code = await generateNextCode("projects", "FF");
  const now = new Date().toISOString();

  const subtotalCost = input.items.reduce((sum, i) => sum + Math.round(i.total_cost), 0);
  const subtotalSell = input.items.reduce((sum, i) => sum + Math.round(i.total_sell), 0);
  const discount = Math.max(0, Math.round(input.discount_amount ?? 0));
  const taxPercent = Math.max(0, Number(input.tax_percent ?? 0));
  const afterDiscount = Math.max(0, subtotalSell - discount);
  const totalContract = Math.round(afterDiscount + (afterDiscount * taxPercent) / 100);

  const stmts: QueryStatement[] = [
    {
      sql: `INSERT INTO projects
        (id, code, title, customer_name, customer_phone, customer_address, status, priority,
         proposal_date, target_date, subtotal_cost, subtotal_sell, discount_amount, tax_percent,
         total_contract, dp_percent, termin2_percent, pelunasan_percent, milestones_json, notes,
         created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        id,
        code,
        input.title.trim(),
        input.customer_name.trim(),
        input.customer_phone?.trim() ?? "",
        input.customer_address?.trim() ?? "",
        input.status ?? "diajukan",
        input.priority ?? "normal",
        input.proposal_date || todayISO(),
        input.target_date ?? "",
        subtotalCost,
        subtotalSell,
        discount,
        taxPercent,
        totalContract,
        input.dp_percent ?? 50,
        input.termin2_percent ?? 30,
        input.pelunasan_percent ?? 20,
        JSON.stringify(input.milestones ?? DEFAULT_MILESTONES),
        input.notes ?? "",
        now,
        now,
      ],
    },
  ];

  input.items.forEach((it, idx) => {
    stmts.push({
      sql: `INSERT INTO project_items
        (id, project_id, name, furniture_type, pricing_mode, length_cm, height_cm, depth_cm,
         quantity, volume_metric, material_code, material_name, finishing_code, finishing_name,
         color_tone, addons_json, sheets_estimate, hpl_sheets_estimate, unit_cost, unit_sell,
         total_cost, total_sell, margin_percent, specs_json, sort_order)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      params: [
        uid("itm"),
        id,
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
        it.color_tone || "Oak Natural",
        JSON.stringify(it.addons ?? []),
        it.sheets_estimate ?? 0,
        it.hpl_sheets_estimate ?? 0,
        Math.round(it.unit_cost),
        Math.round(it.unit_sell),
        Math.round(it.total_cost),
        Math.round(it.total_sell),
        Number(it.margin_percent ?? 35),
        JSON.stringify(it.specs ?? {}),
        idx + 1,
      ],
    });
  });

  if (input.render_ids?.length) {
    for (const rid of input.render_ids) {
      stmts.push({
        sql: "UPDATE project_renders SET project_id = ? WHERE id = ?",
        params: [id, rid],
      });
    }
  }

  await dbBatch(stmts);
  return (await getProjectById(id))!;
}

export async function updateProject(
  id: string,
  updates: Partial<{
    title: string;
    customer_name: string;
    customer_phone: string;
    customer_address: string;
    status: ProjectStatus;
    priority: "rendah" | "normal" | "tinggi" | "urgent";
    proposal_date: string;
    target_date: string;
    discount_amount: number;
    tax_percent: number;
    dp_percent: number;
    termin2_percent: number;
    pelunasan_percent: number;
    milestones: ProjectMilestone[];
    notes: string;
    items: Array<Omit<ProjectItem, "id" | "project_id" | "sort_order">>;
  }>
): Promise<ProjectRecord | null> {
  await ensureDatabaseReady();
  const existing = await getProjectById(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const itemsToSave = updates.items ?? existing.items ?? [];
  const subtotalCost = itemsToSave.reduce((s, i) => s + Math.round(i.total_cost), 0);
  const subtotalSell = itemsToSave.reduce((s, i) => s + Math.round(i.total_sell), 0);
  const discount = updates.discount_amount !== undefined ? Math.max(0, Math.round(updates.discount_amount)) : existing.discount_amount;
  const taxPercent = updates.tax_percent !== undefined ? Math.max(0, Number(updates.tax_percent)) : existing.tax_percent;
  const afterDiscount = Math.max(0, subtotalSell - discount);
  const totalContract = Math.round(afterDiscount + (afterDiscount * taxPercent) / 100);

  const stmts: QueryStatement[] = [
    {
      sql: `UPDATE projects SET
        title = ?, customer_name = ?, customer_phone = ?, customer_address = ?,
        status = ?, priority = ?, proposal_date = ?, target_date = ?,
        subtotal_cost = ?, subtotal_sell = ?, discount_amount = ?, tax_percent = ?,
        total_contract = ?, dp_percent = ?, termin2_percent = ?, pelunasan_percent = ?,
        milestones_json = ?, notes = ?, updated_at = ?
        WHERE id = ?`,
      params: [
        updates.title ?? existing.title,
        updates.customer_name ?? existing.customer_name,
        updates.customer_phone ?? existing.customer_phone,
        updates.customer_address ?? existing.customer_address,
        updates.status ?? existing.status,
        updates.priority ?? existing.priority,
        updates.proposal_date ?? existing.proposal_date,
        updates.target_date ?? existing.target_date,
        subtotalCost,
        subtotalSell,
        discount,
        taxPercent,
        totalContract,
        updates.dp_percent ?? existing.dp_percent,
        updates.termin2_percent ?? existing.termin2_percent,
        updates.pelunasan_percent ?? existing.pelunasan_percent,
        JSON.stringify(updates.milestones ?? existing.milestones),
        updates.notes ?? existing.notes,
        now,
        id,
      ],
    },
  ];

  if (updates.items) {
    stmts.push({ sql: "DELETE FROM project_items WHERE project_id = ?", params: [id] });
    updates.items.forEach((it, idx) => {
      stmts.push({
        sql: `INSERT INTO project_items
          (id, project_id, name, furniture_type, pricing_mode, length_cm, height_cm, depth_cm,
           quantity, volume_metric, material_code, material_name, finishing_code, finishing_name,
           color_tone, addons_json, sheets_estimate, hpl_sheets_estimate, unit_cost, unit_sell,
           total_cost, total_sell, margin_percent, specs_json, sort_order)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          uid("itm"),
          id,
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
          it.color_tone || "Oak Natural",
          JSON.stringify(it.addons ?? []),
          it.sheets_estimate ?? 0,
          it.hpl_sheets_estimate ?? 0,
          Math.round(it.unit_cost),
          Math.round(it.unit_sell),
          Math.round(it.total_cost),
          Math.round(it.total_sell),
          Number(it.margin_percent ?? 35),
          JSON.stringify(it.specs ?? {}),
          idx + 1,
        ],
      });
    });
  }

  await dbBatch(stmts);
  return getProjectById(id);
}

export async function deleteProject(id: string): Promise<void> {
  await ensureDatabaseReady();
  await dbExecute("DELETE FROM projects WHERE id = ?", [id]);
}

// ============================================================================
// TRANSACTIONS (FINANCE LEDGER)
// ============================================================================
export async function listTransactions(filters?: {
  type?: string;
  project_id?: string;
  category?: string;
  from?: string;
  to?: string;
  search?: string;
}): Promise<TransactionRecord[]> {
  await ensureDatabaseReady();
  const where: string[] = [];
  const params: unknown[] = [];

  if (filters?.type && filters.type !== "all") {
    where.push("t.type = ?");
    params.push(filters.type);
  }
  if (filters?.project_id && filters.project_id !== "all") {
    if (filters.project_id === "none") {
      where.push("t.project_id IS NULL");
    } else {
      where.push("t.project_id = ?");
      params.push(filters.project_id);
    }
  }
  if (filters?.category && filters.category !== "all") {
    where.push("t.category = ?");
    params.push(filters.category);
  }
  if (filters?.from) {
    where.push("t.date >= ?");
    params.push(filters.from);
  }
  if (filters?.to) {
    where.push("t.date <= ?");
    params.push(filters.to);
  }
  if (filters?.search?.trim()) {
    const q = `%${filters.search.trim()}%`;
    where.push("(t.code LIKE ? OR t.counterparty LIKE ? OR t.description LIKE ? OR t.category LIKE ? OR p.title LIKE ?)");
    params.push(q, q, q, q, q);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

  return dbQuery<TransactionRecord>(
    `SELECT t.*, p.code AS project_code, p.title AS project_title
     FROM transactions t
     LEFT JOIN projects p ON t.project_id = p.id
     ${whereClause}
     ORDER BY t.date DESC, t.created_at DESC`,
    params
  );
}

export interface CreateTransactionInput {
  project_id?: string | null;
  date: string;
  type: "income" | "expense";
  category: string;
  payment_method: string;
  amount: number;
  status?: "lunas" | "pending";
  counterparty?: string;
  description?: string;
  reference_no?: string;
}

export async function createTransaction(input: CreateTransactionInput): Promise<TransactionRecord> {
  await ensureDatabaseReady();
  const id = uid("trx");
  const code = await generateNextCode("transactions", "TRX");
  const now = new Date().toISOString();

  await dbExecute(
    `INSERT INTO transactions
      (id, code, project_id, date, type, category, payment_method, amount, status,
       counterparty, description, reference_no, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      code,
      input.project_id || null,
      input.date || todayISO(),
      input.type,
      input.category,
      input.payment_method || "Transfer BCA",
      Math.max(0, Math.round(input.amount)),
      input.status ?? "lunas",
      input.counterparty?.trim() ?? "",
      input.description?.trim() ?? "",
      input.reference_no?.trim() ?? "",
      now,
      now,
    ]
  );

  const rows = await dbQuery<TransactionRecord>(
    `SELECT t.*, p.code AS project_code, p.title AS project_title
     FROM transactions t LEFT JOIN projects p ON t.project_id = p.id
     WHERE t.id = ?`,
    [id]
  );
  return rows[0];
}

export async function updateTransaction(
  id: string,
  input: Partial<CreateTransactionInput>
): Promise<TransactionRecord | null> {
  await ensureDatabaseReady();
  const existing = await dbQuery<TransactionRecord>("SELECT * FROM transactions WHERE id = ?", [id]);
  if (existing.length === 0) return null;
  const cur = existing[0];
  const now = new Date().toISOString();

  await dbExecute(
    `UPDATE transactions SET
      project_id = ?, date = ?, type = ?, category = ?, payment_method = ?,
      amount = ?, status = ?, counterparty = ?, description = ?, reference_no = ?, updated_at = ?
     WHERE id = ?`,
    [
      input.project_id !== undefined ? input.project_id || null : cur.project_id,
      input.date ?? cur.date,
      input.type ?? cur.type,
      input.category ?? cur.category,
      input.payment_method ?? cur.payment_method,
      input.amount !== undefined ? Math.max(0, Math.round(input.amount)) : cur.amount,
      input.status ?? cur.status,
      input.counterparty ?? cur.counterparty,
      input.description ?? cur.description,
      input.reference_no ?? cur.reference_no,
      now,
      id,
    ]
  );

  const rows = await dbQuery<TransactionRecord>(
    `SELECT t.*, p.code AS project_code, p.title AS project_title
     FROM transactions t LEFT JOIN projects p ON t.project_id = p.id
     WHERE t.id = ?`,
    [id]
  );
  return rows[0] ?? null;
}

export async function deleteTransaction(id: string): Promise<void> {
  await ensureDatabaseReady();
  await dbExecute("DELETE FROM transactions WHERE id = ?", [id]);
}

// ============================================================================
// AI 3D RENDERS GALLERY
// ============================================================================
export async function listRenders(projectId?: string): Promise<ProjectRenderRecord[]> {
  await ensureDatabaseReady();
  if (projectId) {
    return dbQuery<ProjectRenderRecord>(
      "SELECT * FROM project_renders WHERE project_id = ? ORDER BY created_at DESC",
      [projectId]
    );
  }
  return dbQuery<ProjectRenderRecord>(
    "SELECT * FROM project_renders ORDER BY created_at DESC LIMIT 24"
  );
}

export async function saveRender(
  input: Omit<ProjectRenderRecord, "id" | "created_at">
): Promise<ProjectRenderRecord> {
  await ensureDatabaseReady();
  const id = uid("rnd");
  const now = new Date().toISOString();
  await dbExecute(
    `INSERT INTO project_renders
      (id, project_id, title, furniture_type, dimensions_label, style, camera_angle, prompt, engine, image_data, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.project_id || null,
      input.title,
      input.furniture_type,
      input.dimensions_label,
      input.style,
      input.camera_angle,
      input.prompt,
      input.engine,
      input.image_data,
      now,
    ]
  );
  const rows = await dbQuery<ProjectRenderRecord>("SELECT * FROM project_renders WHERE id = ?", [id]);
  return rows[0];
}

export async function deleteRender(id: string): Promise<void> {
  await ensureDatabaseReady();
  await dbExecute("DELETE FROM project_renders WHERE id = ?", [id]);
}

// ============================================================================
// DASHBOARD ANALYTICS
// ============================================================================
export async function getDashboardSummary(): Promise<DashboardSummary> {
  await ensureDatabaseReady();
  const [projects, transactions] = await Promise.all([
    listProjects(),
    listTransactions(),
  ]);

  const validProjects = projects.filter((p) => p.status !== "dibatalkan");
  const dealStatuses = new Set<ProjectStatus>(["disetujui", "produksi", "finishing", "instalasi", "selesai"]);
  const activeStatuses = new Set<ProjectStatus>(["disetujui", "produksi", "finishing", "instalasi"]);
  const proposalStatuses = new Set<ProjectStatus>(["draft", "diajukan", "negosiasi"]);

  const dealProjects = validProjects.filter((p) => dealStatuses.has(p.status));
  const totalContractValue = dealProjects.reduce((s, p) => s + p.total_contract, 0);
  const activePipelineValue = validProjects
    .filter((p) => proposalStatuses.has(p.status))
    .reduce((s, p) => s + p.total_contract, 0);

  const lunasTrx = transactions.filter((t) => t.status === "lunas");
  const totalIncome = lunasTrx
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + t.amount, 0);
  const totalExpense = lunasTrx
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + t.amount, 0);
  const netCashflow = totalIncome - totalExpense;

  const totalReceivable = dealProjects.reduce(
    (s, p) => s + Math.max(0, p.total_contract - (p.total_paid ?? 0)),
    0
  );

  const avgMarginPercent =
    dealProjects.length > 0
      ? Number(
          (
            dealProjects.reduce((sum, p) => {
              const m = p.total_contract > 0 ? ((p.total_contract - p.subtotal_cost) / p.total_contract) * 100 : 0;
              return sum + m;
            }, 0) / dealProjects.length
          ).toFixed(1)
        )
      : 0;

  // Build last 6 months series
  const monthMap = new Map<string, { income: number; expense: number }>();
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    monthMap.set(key, { income: 0, expense: 0 });
  }
  for (const t of lunasTrx) {
    const ym = t.date.slice(0, 7);
    const bucket = monthMap.get(ym);
    if (bucket) {
      if (t.type === "income") bucket.income += t.amount;
      else bucket.expense += t.amount;
    }
  }
  const monthlyCashflow = Array.from(monthMap.entries()).map(([month, v]) => ({
    month,
    label: formatMonthShort(month),
    income: v.income,
    expense: v.expense,
    profit: v.income - v.expense,
  }));

  // Status breakdown
  const statusOrder: ProjectStatus[] = [
    "draft",
    "diajukan",
    "negosiasi",
    "disetujui",
    "produksi",
    "finishing",
    "instalasi",
    "selesai",
  ];
  const statusBreakdown = statusOrder
    .map((status) => {
      const list = projects.filter((p) => p.status === status);
      return {
        status,
        label: PROJECT_STATUS_META[status].label,
        count: list.length,
        value: list.reduce((s, p) => s + p.total_contract, 0),
      };
    })
    .filter((s) => s.count > 0);

  // Expense categories
  const expCatMap = new Map<string, number>();
  for (const t of lunasTrx) {
    if (t.type === "expense") {
      expCatMap.set(t.category, (expCatMap.get(t.category) ?? 0) + t.amount);
    }
  }
  const expenseCategories = Array.from(expCatMap.entries())
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 6);

  // Upcoming deadlines
  const upcomingDeadlines = projects
    .filter((p) => activeStatuses.has(p.status) && p.target_date)
    .sort((a, b) => a.target_date.localeCompare(b.target_date))
    .slice(0, 5);

  return {
    kpis: {
      totalContractValue,
      activePipelineValue,
      totalIncome,
      totalExpense,
      netCashflow,
      totalReceivable,
      avgMarginPercent,
      totalProjects: validProjects.length,
      activeProjects: validProjects.filter((p) => activeStatuses.has(p.status)).length,
      completedProjects: validProjects.filter((p) => p.status === "selesai").length,
      pendingProposals: validProjects.filter((p) => proposalStatuses.has(p.status)).length,
    },
    monthlyCashflow,
    statusBreakdown,
    expenseCategories,
    recentProjects: projects.slice(0, 5),
    recentTransactions: transactions.slice(0, 6),
    upcomingDeadlines,
    dbMode: getDbMode(),
  };
}
