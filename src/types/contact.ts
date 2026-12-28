export type ContactSource = 'manual' | 'json' | 'csv' | 'vcard' | 'google_drive';

export interface Contact {
  id: string;
  fullName: string;
  phone: string;
  secondaryPhone: string;
  email: string;
  company: string;
  jobTitle: string;
  group: string;
  tags: string[];
  notes: string;
  address: string;
  birthday: string;
  website: string;
  favorite: boolean;
  source: ContactSource;
  createdAt: string;
  updatedAt: string;
}

export interface ContactInput {
  fullName: string;
  phone?: string;
  secondaryPhone?: string;
  email?: string;
  company?: string;
  jobTitle?: string;
  group?: string;
  tags?: string[];
  notes?: string;
  address?: string;
  birthday?: string;
  website?: string;
  favorite?: boolean;
  source?: ContactSource;
}

export interface ContactCoreExportEnvelope {
  app: 'ContactCore';
  schemaVersion: '1.0';
  exportedAt: string;
  totalContacts: number;
  contacts: Contact[];
}

export type ImportFormat = 'contactcore_json' | 'generic_json' | 'csv' | 'vcard';

export interface ParseResult {
  contacts: Contact[];
  skipped: number;
  detectedFormat: ImportFormat;
  warnings: string[];
}

export type DuplicateReason = 'email' | 'phone' | 'name';

export interface DuplicateCluster {
  id: string;
  reason: DuplicateReason;
  matchValue: string;
  contacts: Contact[];
}

export type ContactSortOption =
  | 'name_asc'
  | 'name_desc'
  | 'updated_desc'
  | 'company_asc'
  | 'completeness_asc';

export type SmartFilter =
  | 'all'
  | 'favorites'
  | 'incomplete'
  | 'recent'
  | `group:${string}`
  | `tag:${string}`;

export interface ContactFilterCriteria {
  query: string;
  filter: SmartFilter;
  sortBy: ContactSortOption;
}

export type ImportDuplicateStrategy = 'skip' | 'merge' | 'keep_both';

export type AppView = 'contacts' | 'duplicates' | 'kmp';

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  parents?: string[];
}
