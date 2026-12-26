export type MaterialCategory = "material" | "finishing" | "hardware" | "service";

export interface MaterialItem {
  id: string;
  category: MaterialCategory;
  code: string;
  name: string;
  unit: string;
  cost_price: number;
  sell_price: number;
  swatch_color: string;
  description: string;
  is_active: number;
  sort_order: number;
  updated_at: string;
}

export type ProjectStatus =
  | "draft"
  | "diajukan"
  | "negosiasi"
  | "disetujui"
  | "produksi"
  | "finishing"
  | "instalasi"
  | "selesai"
  | "dibatalkan";

export type ProjectPriority = "rendah" | "normal" | "tinggi" | "urgent";

export type FurnitureType =
  | "kitchen_lower"
  | "kitchen_upper"
  | "wardrobe"
  | "backdrop_tv"
  | "bed_frame"
  | "table"
  | "credenza"
  | "wall_panel"
  | "custom";

export type PricingMode = "linear" | "area" | "unit";

export interface AddonSelection {
  code: string;
  name: string;
  unit: string;
  qty: number;
  unit_cost: number;
  unit_sell: number;
}

export interface FurnitureSpecs {
  doors: number;
  drawers: number;
  shelves: number;
  complexity: "standar" | "menengah" | "kompleks";
  includeLed: boolean;
  includeMirror: boolean;
  includeInstallation: boolean;
  laborCostPerUnit: number;
  colorHex: string;
  notes?: string;
}

export interface ProjectItem {
  id: string;
  project_id: string;
  name: string;
  furniture_type: FurnitureType;
  pricing_mode: PricingMode;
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
  addons: AddonSelection[];
  sheets_estimate: number;
  hpl_sheets_estimate: number;
  unit_cost: number;
  unit_sell: number;
  total_cost: number;
  total_sell: number;
  margin_percent: number;
  specs: FurnitureSpecs;
  sort_order: number;
}

export interface ProjectMilestone {
  key: string;
  label: string;
  done: boolean;
  date: string;
}

export interface ProjectRecord {
  id: string;
  code: string;
  title: string;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  status: ProjectStatus;
  priority: ProjectPriority;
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
  milestones: ProjectMilestone[];
  notes: string;
  created_at: string;
  updated_at: string;
  // Computed / joined fields
  items?: ProjectItem[];
  renders?: ProjectRenderRecord[];
  total_paid?: number;
  total_expense?: number;
  remaining_receivable?: number;
  actual_profit?: number;
  estimated_profit?: number;
  item_count?: number;
}

export type TransactionType = "income" | "expense";

export interface TransactionRecord {
  id: string;
  code: string;
  project_id: string | null;
  project_code?: string | null;
  project_title?: string | null;
  date: string;
  type: TransactionType;
  category: string;
  payment_method: string;
  amount: number;
  status: "lunas" | "pending";
  counterparty: string;
  description: string;
  reference_no: string;
  created_at: string;
  updated_at: string;
}

export interface WorkshopSettings {
  business_name: string;
  tagline: string;
  owner_name: string;
  phone: string;
  email: string;
  address: string;
  bank_name: string;
  bank_account_no: string;
  bank_account_holder: string;
  default_margin_percent: number;
  default_dp_percent: number;
  default_termin2_percent: number;
  default_pelunasan_percent: number;
  quotation_validity_days: number;
  quotation_notes: string;
}

export interface ProjectRenderRecord {
  id: string;
  project_id: string | null;
  title: string;
  furniture_type: string;
  dimensions_label: string;
  style: string;
  camera_angle: string;
  prompt: string;
  engine: "gemini-ai" | "cloudflare-flux-ai" | "openai-ai" | "3d-parametric-studio";
  image_data: string;
  created_at: string;
}

export interface DashboardSummary {
  kpis: {
    totalContractValue: number;
    activePipelineValue: number;
    totalIncome: number;
    totalExpense: number;
    netCashflow: number;
    totalReceivable: number;
    avgMarginPercent: number;
    totalProjects: number;
    activeProjects: number;
    completedProjects: number;
    pendingProposals: number;
  };
  monthlyCashflow: Array<{
    month: string;
    label: string;
    income: number;
    expense: number;
    profit: number;
  }>;
  statusBreakdown: Array<{
    status: ProjectStatus;
    label: string;
    count: number;
    value: number;
  }>;
  expenseCategories: Array<{
    category: string;
    amount: number;
  }>;
  recentProjects: ProjectRecord[];
  recentTransactions: TransactionRecord[];
  upcomingDeadlines: ProjectRecord[];
  dbMode: "cloudflare-d1-api" | "cloudflare-worker" | "local-sqlite";
}
