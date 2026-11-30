// ============================================================================
// Domain types shared across the app. These mirror the DB schema (0001_init.sql)
// and the prototype's data shapes.
// ============================================================================

// Internal roles run the admin tool; the two VIP tiers are member-facing
// (free_vip = monthly list, no links; elite_vip = full info + links + reports).
export type Role =
  | "admin"
  | "management"
  | "staff"
  | "free_vip"
  | "elite_vip";

export type ListingStatus = "pending" | "approved" | "rejected";
export type Decision = "approved" | "rejected";

export type AiVerdict =
  | "Top Pick"
  | "Strong Buy"
  | "Conditional"
  | "Likely fit"
  | "Borderline"
  | "Likely reject";

export interface AiFactors {
  yield: number;
  tenant: number;
  location: number;
  lease: number;
  risk: number;
}

export interface Photo {
  url: string;
  storage_path?: string | null;
}

/** A raw scraped listing awaiting Mish's review. */
export interface IncomingListing {
  id: string;
  source_url: string | null;
  source_ref: string | null;
  address: string | null;
  suburb: string | null;
  state: string | null; // 'QLD' | 'NSW' ...
  price: number | null;
  is_poa: boolean;
  stated_yield: number | null;
  nla: number | null;
  web_url?: string | null; // property listing webpage ("Link webpage" in the sheet)
  net_income?: number | null; // sheet "Net Income" column
  cashflow?: number | null; // computed: net income − price × 65% LVR × 6.6%
  source_status?: string | null; // raw sheet status (VIP, ASKING, SOLD, ...) imported as-is
  code?: string | null; // sheet CODE column (e.g. A00-123)
  listing_date?: string | null; // sheet DATE column (ISO date)
  client_name?: string | null; // editable; sheet CLIENT column, defaults empty
  comments?: string | null; // editable; sheet COMMENTS column
  other_info?: string | null; // editable; sheet OTHER column
  property_type?: string | null; // sheet "asset class" column (a.k.a. Property Type)
  opportunities?: string | null; // sheet OPPORTUNITIES column
  listing_month?: string | null; // month of the source sheet ('YYYY-MM')
  im_url: string | null;
  status: ListingStatus;

  // UI conveniences populated by the data layer (not stored columns)
  foundAt?: string;
  decision?: { reason: string; decidedAt: string; decision: Decision } | null;
}

/** An approved property in the VIP pool. */
export interface Property {
  id: string;
  listing_id: string | null;
  internal_code: string;
  address: string | null;
  suburb: string | null;
  state: string | null;
  price: number;
  yield: number;
  income: number;
  nla: number | null;
  asset_class: string | null; // Property Type (kept as the column name on properties)
  summary: string | null;
  // The source listing's Opportunities, surfaced to members as the
  // "Opportunities" column. Populated by the data layer via a join (not a stored
  // column on properties); empty when the listing has none.
  description?: string | null;
  /** The Information Memorandum (usually a Drive file) — the sheet IM column. */
  im_url: string | null;
  /** The actual listing page (realcommercial etc.). Attached from the source
   *  listing web_url; `properties` has no column of its own for it. */
  source_url?: string | null;
  confirmed: boolean;
  confirmed_by?: string | null;
  confirmed_at?: string | null;
  in_vip_list: boolean;
  vip_list_month: string | null;
  source_month?: string | null; // month of the sheet it was imported from ('YYYY-MM')
  source_status?: string | null; // sheet status (VIP, ASKING, ...) when sourced from a listing
  created_at: string;
}

/** A property featured on a given month's VIP list (call 2026-06-29). */
export interface VipPublication {
  id: string;
  month: string; // 'YYYY-MM'
  property_id: string;
  position: number | null;
  published_by?: string | null;
  published_at: string;
}

export type ReportStatus = "pending" | "generating" | "complete" | "failed";

/**
 * The Claude-generated property report. The "numbers" third part is derived
 * live from the financial engine; `numbers` here is a snapshot kept for record.
 */
export interface PropertyReport {
  id: string;
  property_id: string;
  status: ReportStatus;
  composite_score: number | null;
  due_diligence: string | null; // markdown
  executive_summary: string | null; // markdown
  numbers: unknown | null;
  model: string | null;
  error: string | null;
  requested_by?: string | null;
  requested_at: string;
  generated_at: string | null;
}

export interface FinancialInputs {
  purchase_price: number;
  lvr: number;
  interest_rate: number;
  management_fee: number;
  gross_income: number;
  outgoings: number;
}

export interface DecisionRecord {
  id: string;
  listing_id: string | null;
  suburb: string | null;
  asset_class: string | null;
  type?: string;
  price: number | null;
  yield: number | null;
  decision: Decision;
  decided_at: string;
  reason: string;
}

export interface PreferenceProfile {
  version: number;
  approve_signals: string[];
  reject_signals: string[];
  total_decisions: number;
  approved_count?: number;
  rejected_count?: number;
  ai_confidence: number;
  generated_at: string;
}

export interface AreaNewsItem {
  title: string;
  source: string;
  url?: string;
  date: string;
  published_date?: string | null;
  relevance_score?: number;
}

export interface LeaseExtraction {
  tenant_name: string | null;
  lease_commencement: string | null;
  lease_expiry: string | null;
  wale_remaining: string | null;
  rental_review_type: "CPI" | "fixed" | "market" | null;
  lease_structure: "net" | "gross" | null;
  options_remaining: string | null;
  make_good_summary: string | null;
  security_details: string | null;
}

export interface DocumentRecord {
  id: string;
  property_id: string;
  type: string;
  filename: string;
  storage_path: string | null;
  uploaded_at: string;
  extracted_data: LeaseExtraction | null;
  extraction_status: "pending" | "complete" | "failed";
  extracted_at: string | null;
}
