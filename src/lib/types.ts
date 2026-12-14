export type Role = 'owner' | 'admin';
export type DealerStatus = 'pending' | 'active' | 'inactive' | 'suspended';

export interface Admin {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt?: string;
  hasPassword?: boolean;
  dealerCount?: number;
}

export interface Dealer {
  id: string;
  dealerCode: string;
  fullName: string;
  contactPerson: string;
  mobile: string;
  email: string;
  hasPhoto: boolean;
  businessName: string;
  businessType: string;
  registrationNumber: string | null;
  gstNumber: string | null;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  country: string;
  status: DealerStatus;
  statusReason: string | null;
  statusChangedAt: string | null;
  hasPassword: boolean;
  mustChangePassword: boolean;
  assignedAdminId: string | null;
  assignedAdminName: string | null;
  lastLoginAt: string | null;
  activatedAt: string | null;
  notes: string | null;
  internalRemarks: string | null;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
}

/** The editable part of a dealer, as held by forms (all strings). */
export interface DealerFormValues {
  fullName: string;
  contactPerson: string;
  mobile: string;
  email: string;
  businessName: string;
  businessType: string;
  registrationNumber: string;
  gstNumber: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  country: string;
  notes: string;
  internalRemarks: string;
  assignedAdminId: string;
}

export type Credentials =
  | { mode: 'invite' | 'reset_link'; link: string; expiresAt: string; emailed: boolean }
  | { mode: 'temporary_password'; temporaryPassword: string };

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AuditEntry {
  id: string;
  actorType: 'admin' | 'dealer' | 'system';
  actorLabel: string | null;
  action: string;
  actionLabel?: string;
  summary: string;
  changes: Record<string, unknown> | null;
  ip?: string | null;
  dealerId?: string | null;
  dealerCode?: string | null;
  dealerName?: string | null;
  createdAt: string;
}

export interface Facets {
  states: string[];
  cities: { city: string; state: string }[];
  admins: { id: string; name: string; role: Role }[];
  statusCounts: Record<DealerStatus, number>;
  businessTypes: string[];
}

export interface DealerDocument {
  id: string;
  kind: 'document' | 'attachment';
  label: string | null;
  originalName: string;
  mime: string;
  sizeBytes: number;
  uploadedByName: string | null;
  createdAt: string;
}

export interface PriceListSummary {
  id: string;
  listNumber: string;
  title: string | null;
  company: string | null;
  effectiveFrom: string;
  status: 'draft' | 'published';
  sourceFilename: string | null;
  sourceSheet: string | null;
  sectionCount: number;
  itemCount: number;
  createdByName: string | null;
  createdAt: string;
  publishedAt: string | null;
  publishedByName: string | null;
}

export interface PriceItem {
  id: string;
  kind: 'item' | 'heading';
  code: string | null;
  name: string;
  prices: Record<string, number | string>;
}

export interface PriceList extends PriceListSummary {
  terms: string[];
  sections: { id: string; title: string; description: string | null; packSizes: string[]; items: PriceItem[] }[];
}

export interface StatusCounts extends Record<DealerStatus, number> {
  total: number;
}
