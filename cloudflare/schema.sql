-- ============================================================================
-- FamilyFurnish Studio — Cloudflare D1 / SQLite Schema
-- Jalankan dengan: npx wrangler d1 execute familyfurnish-db --remote --file=./cloudflare/schema.sql
-- ============================================================================

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS materials (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL CHECK (category IN ('material', 'finishing', 'hardware', 'service')),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  unit TEXT NOT NULL,
  cost_price INTEGER NOT NULL DEFAULT 0,
  sell_price INTEGER NOT NULL DEFAULT 0,
  swatch_color TEXT DEFAULT '#B86B35',
  description TEXT DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT DEFAULT '',
  customer_address TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'diajukan', 'negosiasi', 'disetujui', 'produksi', 'finishing', 'instalasi', 'selesai', 'dibatalkan')
  ),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('rendah', 'normal', 'tinggi', 'urgent')),
  proposal_date TEXT NOT NULL,
  target_date TEXT DEFAULT '',
  subtotal_cost INTEGER NOT NULL DEFAULT 0,
  subtotal_sell INTEGER NOT NULL DEFAULT 0,
  discount_amount INTEGER NOT NULL DEFAULT 0,
  tax_percent REAL NOT NULL DEFAULT 0,
  total_contract INTEGER NOT NULL DEFAULT 0,
  dp_percent REAL NOT NULL DEFAULT 50,
  termin2_percent REAL NOT NULL DEFAULT 30,
  pelunasan_percent REAL NOT NULL DEFAULT 20,
  milestones_json TEXT NOT NULL DEFAULT '[]',
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS project_items (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  name TEXT NOT NULL,
  furniture_type TEXT NOT NULL,
  pricing_mode TEXT NOT NULL DEFAULT 'linear',
  length_cm REAL NOT NULL DEFAULT 100,
  height_cm REAL NOT NULL DEFAULT 80,
  depth_cm REAL NOT NULL DEFAULT 60,
  quantity INTEGER NOT NULL DEFAULT 1,
  volume_metric REAL NOT NULL DEFAULT 1,
  material_code TEXT NOT NULL,
  material_name TEXT NOT NULL,
  finishing_code TEXT NOT NULL,
  finishing_name TEXT NOT NULL,
  color_tone TEXT DEFAULT 'Oak Natural',
  addons_json TEXT NOT NULL DEFAULT '[]',
  sheets_estimate REAL NOT NULL DEFAULT 0,
  hpl_sheets_estimate REAL NOT NULL DEFAULT 0,
  unit_cost INTEGER NOT NULL DEFAULT 0,
  unit_sell INTEGER NOT NULL DEFAULT 0,
  total_cost INTEGER NOT NULL DEFAULT 0,
  total_sell INTEGER NOT NULL DEFAULT 0,
  margin_percent REAL NOT NULL DEFAULT 35,
  specs_json TEXT NOT NULL DEFAULT '{}',
  sort_order INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  project_id TEXT,
  date TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  category TEXT NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'Transfer BCA',
  amount INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'lunas' CHECK (status IN ('lunas', 'pending')),
  counterparty TEXT DEFAULT '',
  description TEXT DEFAULT '',
  reference_no TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS project_renders (
  id TEXT PRIMARY KEY,
  project_id TEXT,
  title TEXT NOT NULL,
  furniture_type TEXT NOT NULL,
  dimensions_label TEXT NOT NULL,
  style TEXT NOT NULL DEFAULT 'Japandi Minimalis',
  camera_angle TEXT NOT NULL DEFAULT 'Perspektif 3/4 Ruangan',
  prompt TEXT NOT NULL DEFAULT '',
  engine TEXT NOT NULL DEFAULT '3d-parametric-studio',
  image_data TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
CREATE INDEX IF NOT EXISTS idx_projects_date ON projects(proposal_date);
CREATE INDEX IF NOT EXISTS idx_project_items_project ON project_items(project_id);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type);
CREATE INDEX IF NOT EXISTS idx_transactions_project ON transactions(project_id);
CREATE INDEX IF NOT EXISTS idx_materials_category ON materials(category);
CREATE INDEX IF NOT EXISTS idx_renders_project ON project_renders(project_id);
