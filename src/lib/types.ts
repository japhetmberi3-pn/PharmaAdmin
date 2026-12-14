export type Paginated<T> = {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  from: number | null;
  to: number | null;
};

/** Accès à l'espace d'une officine (rôle et permissions dans cette pharmacie). */
export type PharmacyAccess = { id: number; name: string; role: { slug: string; name: string }; permissions: string[] };

export type Staff = {
  id: number;
  name: string;
  email: string;
  /** Rôle MUZAYA (null pour un employé d'officine). */
  role: { slug: string | null; name: string | null } | null;
  /** Membre de l'équipe MUZAYA. */
  platform: boolean;
  /** Permissions MUZAYA. */
  permissions: string[];
  /** Officines rattachées. */
  pharmacies: PharmacyAccess[];
  last_login_at: string | null;
  /** Double authentification activée. */
  two_factor?: boolean;
  /** Obligatoire pour ce compte et pas encore configurée : seul « Mon compte » est accessible. */
  two_factor_setup_required?: boolean;
};

export type HistoryEntry = {
  source: "plateforme" | "back-office";
  at: string;
  actor: string | null;
  action: string;
  old: Record<string, unknown> | null;
  new: Record<string, unknown> | null;
  reason: string | null;
};

export type Pharmacy = {
  id: number;
  name: string;
  owner: { id: number; name: string; email: string; suspended: boolean } | null;
  address: string | null;
  city: string | null;
  neighborhood: string | null;
  phone: string | null;
  hours: string | null;
  about: string | null;
  verification_status: "pending" | "verified" | "rejected" | "documents_requested";
  verification_note: string | null;
  verified_at: string | null;
  verified_by: string | null;
  account_status: "active" | "suspended";
  suspension_reason: string | null;
  latitude: number | null;
  longitude: number | null;
  certified_at: string | null;
  products_count: number | null;
  created_at: string;
};

export type PlatformUser = {
  id: number;
  name: string;
  email: string;
  role: string;
  profile_photo_url: string | null;
  google: boolean;
  email_verified: boolean;
  shop: { id: number; name: string; verification_status: string; account_status: string } | null;
  orders_count: number | null;
  suspended_at: string | null;
  suspension_reason: string | null;
  last_seen_at: string | null;
  created_at: string;
};

export type Product = {
  id: number;
  name: string;
  description: string | null;
  price: string | number;
  stock: number;
  dci: string | null;
  dosage: string | null;
  form: string | null;
  packaging: string | null;
  laboratory: string | null;
  barcode: string | null;
  prescription_required: boolean;
  archived_at: string | null;
  image_url: string | null;
  created_at: string;
  updated_at: string;
  shop: { id: number; name: string; account_status: string } | null;
  missing: string[];
};

export type OrderRow = {
  id: number;
  tracking_number: string | null;
  client: { id: number; name: string; email: string } | null;
  pharmacies: { id: number; name: string }[];
  items_count: number;
  total: number;
  order_type: "purchase" | "delivery";
  status: string;
  payment_method: string | null;
  payment_status: string | null;
  expired: boolean;
  created_at: string;
  updated_at: string;
};

export type OrderDetail = OrderRow & {
  recipient_name: string | null;
  phone: string | null;
  city: string | null;
  neighborhood: string | null;
  address: string | null;
  address_details: string | null;
  delivery_note: string | null;
  delivery_date: string | null;
  delivery_time: string | null;
  paid_at: string | null;
  items: {
    id: number;
    product: { id: number; name: string; stock: number } | null;
    shop: { id: number; name: string } | null;
    quantity: number;
    price: number;
    total: number;
  }[];
};

export type Admin = {
  id: number;
  name: string;
  email: string;
  active: boolean;
  deactivation_reason: string | null;
  last_login_at: string | null;
  last_login_ip: string | null;
  created_at: string;
  role: { id: number; slug: string; name: string } | null;
  /** Double authentification activée. */
  two_factor?: boolean;
  /** Rattachements aux pharmacies (rôle d'officine dans chacune). */
  assignments?: StaffAssignment[];
};

export type StaffAssignment = { id: number; active: boolean; shop: { id: number; name: string }; role: { id: number; slug: string; name: string } | null };

export type Role = {
  id: number;
  slug: string;
  scope: "platform" | "pharmacy";
  name: string;
  description: string | null;
  is_system: boolean;
  staff_count: number;
  permissions: string[];
};

export type PermissionDef = { slug: string; label: string; group: string };

export type LoginLog = {
  id: number;
  staff_user_id: number | null;
  email: string;
  success: boolean;
  reason: string | null;
  ip: string | null;
  user_agent: string | null;
  created_at: string;
};

export type OfficineProduct = {
  id: number;
  name: string;
  description: string | null;
  price: string | number;
  stock: number;
  dci: string | null;
  dosage: string | null;
  form: string | null;
  packaging: string | null;
  laboratory: string | null;
  barcode: string | null;
  prescription_required: boolean;
  archived_at: string | null;
  image_url: string | null;
  updated_at: string;
  missing: string[];
};

export type Movement = {
  id: number;
  product: { id: number; name: string } | null;
  reason: string;
  old_stock: number;
  new_stock: number;
  change: number;
  note: string | null;
  batch_id: number | null;
  actor: string | null;
  at: string;
};

export type Batch = {
  id: number;
  lot_number: string;
  quantity: number;
  remaining: number;
  supplier: string | null;
  received_by: string | null;
  withdrawn_at: string | null;
  created_at: string;
  expiry_date: string;
  days_left: number;
  status: "ok" | "expiring" | "expired" | "empty" | "withdrawn";
  product: { id: number; name: string } | null;
};

export type OfficineOrder = {
  id: number;
  tracking_number: string | null;
  client: string | null;
  order_type: "purchase" | "delivery";
  status: string;
  payment_method: string | null;
  payment_status: string | null;
  items_count: number;
  total: number;
  expires_at: string | null;
  next: string[];
  created_at: string;
};

export type TeamMember = {
  id: number;
  staff_id: number;
  name: string;
  email: string;
  role: { id: number; slug: string; name: string };
  active: boolean;
  last_login_at: string | null;
  since: string;
};

export type Plan = {
  id: number;
  name: string;
  description: string | null;
  price: number;
  duration_months: number;
  features: string[] | null;
  requires_certification: boolean;
  active: boolean;
  is_default?: boolean;
  subscribers?: number;
};

export type SubscriptionRow = {
  id: number;
  shop: { id: number; name: string; certified_at: string | null } | null;
  plan: { id: number; name: string; price: number; duration_months: number; requires_certification: boolean } | null;
  status: string;
  started_at: string;
  ends_at: string;
  days_left: number;
  auto_renew: boolean;
  suspension_reason: string | null;
  last_payment: { amount: number; method: string; paid_at: string } | null;
  total_paid: number;
};

/** Période de garde (GET /duty du back-office). */
export type DutyShiftRow = {
  id: number;
  starts_at: string;
  ends_at: string;
  note: string | null;
  current: boolean;
  published: boolean;
  created_by_name: string | null;
  shop_active: boolean;
  shop: { id: number; name: string } | null;
};
