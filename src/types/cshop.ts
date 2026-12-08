export type ThemePreference = 'system' | 'light' | 'dark';
export type Language = 'bn' | 'en';
export type UserRole = 'super_admin' | 'shop_owner' | 'staff';

export interface UserAccount {
  uid: string;
  shopId?: string;
  role: UserRole;
  name: string;
  mobile?: string;
  email: string;
  photoUrl?: string;
  themePreference: ThemePreference;
  language: Language;
  status: 'active' | 'suspended' | 'banned';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Shop {
  id: string;
  ownerId: string;
  name: string;
  address?: string;
  phone?: string;
  logoUrl?: string;
  status: 'active' | 'suspended' | 'banned' | 'pending_delete';
  planId: string;
  subscriptionStatus: 'trial' | 'active' | 'expired';
  trialEndsAt?: unknown;
  subscriptionEndsAt?: unknown;
  storageUsedBytes: number;
  staffEmails?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Customer {
  id: string;
  shopId: string;
  ownerId: string;
  name: string;
  mobile: string;
  address?: string;
  note?: string;
  totalDue: number;
  lastJobTitle?: string;
  lastVisitAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ServiceItem {
  id: string;
  shopId: string;
  name: string;
  unit: string;
  defaultPrice: number;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JobLineItem {
  serviceId?: string;
  name: string;
  unit: string;
  qty: number;
  unitPrice: number;
  subtotal: number;
}

export type JobStatus = 'pending' | 'in_progress' | 'ready' | 'delivered' | 'cancelled';

export interface Job {
  id: string;
  shopId: string;
  jobNumber: string;
  customerId: string;
  customerName: string;
  items: JobLineItem[];
  total: number;
  paid: number;
  due: number;
  deliveryNote?: string;
  status: JobStatus;
  deliveredAt?: unknown;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type WorkCategory =
  | 'photo'
  | 'signature'
  | 'document'
  | 'cv'
  | 'converted'
  | 'pdf'
  | 'upload';

export interface WorkOutput {
  id: string;
  shopId: string;
  customerId?: string;
  jobId?: string;
  toolKey: string;
  category: WorkCategory;
  title: string;
  fileName?: string;
  mimeType?: string;
  sizeBytes: number;
  previewDataUrl?: string;
  textPayload?: string;
  metadata?: Record<string, unknown>;
  createdBy: string;
  createdAt?: unknown;
}

export interface ShopTemplate {
  id: string;
  shopId: string;
  name: string;
  categoryKey: string;
  layoutData: Record<string, unknown>;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FeatureUsage {
  shopId: string;
  toolKey: string;
  count: number;
  updatedAt?: unknown;
}

export interface Plan {
  id: string;
  name: string;
  targetAudience?: string;
  price6m: number;
  price1y: number;
  discountPercent: number;
  maxStaff: number;
  maxStorageMb: number;
  maxJobsPerMonth: number;
  maxCustomers: number;
  supportLevel?: string;
  active: boolean;
  displayOrder: number;
  updatedAt?: unknown;
}

export interface PaymentMethod {
  id: string;
  name: string;
  receivingNumber: string;
  instructions?: string;
  enabled: boolean;
  displayOrder: number;
  updatedAt?: unknown;
}

export interface PaymentSubmission {
  id: string;
  shopId: string;
  shopName: string;
  ownerId: string;
  planId: string;
  planName: string;
  duration: '6m' | '1y';
  amount: number;
  method: string;
  senderNumber: string;
  transactionId: string;
  status: 'pending' | 'confirmed' | 'rejected';
  rejectionReason?: string;
  verifiedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ToolRegistryEntry {
  key: string;
  nameEn: string;
  nameBn: string;
  descriptionEn?: string;
  descriptionBn?: string;
  iconLibrary: 'lucide' | 'fontawesome';
  iconName: string;
  route: string;
  type: 'builtin' | 'link';
  linkUrl?: string;
  openInNewTab?: boolean;
  displayOrder: number;
  published: boolean;
  plansIncluded: string[];
  availableInTrial: boolean;
  updatedAt?: unknown;
}

export interface SystemTemplate {
  id: string;
  categoryKey: string;
  title: string;
  description?: string;
  layoutData: Record<string, unknown>;
  active: boolean;
  displayOrder: number;
  updatedAt?: unknown;
}

export interface GlobalSettings {
  id: string;
  trialDays: number;
  trialFeatureCap: number;
  currency: string;
  supportWhatsapp?: string;
  supportEmail?: string;
  maintenanceMode: boolean;
  maxBatchFiles?: number;
  maxPdfSizeMb?: number;
  staffCanViewMoney?: boolean;
  staffCanDelete?: boolean;
  updatedAt?: unknown;
}

export interface Notice {
  id: string;
  shopId: string;
  type: 'announcement' | 'ban' | 'suspend' | 'delete' | 'payment';
  title: string;
  reason: string;
  effectiveDate?: string;
  active: boolean;
  createdAt?: unknown;
}

export interface ActivityLog {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  target: string;
  detail?: string;
  createdAt?: unknown;
}
