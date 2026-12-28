import type {
  Contact,
  ContactCoreExportEnvelope,
  ContactFilterCriteria,
  ContactInput,
  ContactSource,
  DuplicateCluster,
  DuplicateReason,
  ImportDuplicateStrategy,
  ImportFormat,
  ParseResult,
} from '../types/contact';

export const DEFAULT_GROUPS = ['Pessoal', 'Trabalho', 'Clientes', 'Fornecedores', 'Família', 'Outros'] as const;

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `cc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

export function normalizePhoneDigits(phone: string): string {
  return phone.replace(/\D+/g, '');
}

export function canonicalPhoneKey(phone: string): string {
  const digits = normalizePhoneDigits(phone);
  if (digits.length < 7) return '';
  // Match Brazilian/international numbers reliably ignoring leading country/0 code variations
  if (digits.length >= 12 && digits.startsWith('55')) {
    return digits.slice(2);
  }
  if (digits.length >= 10 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function formatPhoneSmart(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const hasPlus = trimmed.startsWith('+');
  const digits = normalizePhoneDigits(trimmed);

  if (digits.length === 0) return trimmed;

  // Brazilian mobile with country code: +55 11 98765-4321
  if (digits.length === 13 && digits.startsWith('55')) {
    return `+55 (${digits.slice(2, 4)}) ${digits.slice(4, 9)}-${digits.slice(9)}`;
  }
  // Brazilian landline with country code: +55 11 3456-7890
  if (digits.length === 12 && digits.startsWith('55')) {
    return `+55 (${digits.slice(2, 4)}) ${digits.slice(4, 8)}-${digits.slice(8)}`;
  }
  // Brazilian mobile without country code: (11) 98765-4321
  if (!hasPlus && digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  // Brazilian landline without country code: (11) 3456-7890
  if (!hasPlus && digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  // Local 9-digit or 8-digit
  if (!hasPlus && digits.length === 9) {
    return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  }
  if (!hasPlus && digits.length === 8) {
    return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  }
  return hasPlus ? `+${digits}` : trimmed;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  const cleaned = email.trim();
  if (!cleaned) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned);
}

export function validateContactInput(input: ContactInput): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = (input.fullName || '').trim();
  const phone = (input.phone || '').trim();
  const email = (input.email || '').trim();
  const website = (input.website || '').trim();

  if (!name) {
    errors.fullName = 'Informe o nome completo do contato.';
  } else if (name.length > 140) {
    errors.fullName = 'O nome deve ter no máximo 140 caracteres.';
  }

  if (email && !isValidEmail(email)) {
    errors.email = 'Informe um endereço de e-mail válido.';
  }

  if (phone && normalizePhoneDigits(phone).length < 4) {
    errors.phone = 'Informe um número de telefone válido.';
  }

  if (website && !/^(https?:\/\/)?[\w.-]+\.[a-z]{2,}(\/.*)?$/i.test(website)) {
    errors.website = 'Informe uma URL válida (ex: empresa.com.br).';
  }

  return errors;
}

export function createContact(input: ContactInput, nowIso = new Date().toISOString()): Contact {
  const cleanTags = Array.from(
    new Set(
      (input.tags || [])
        .map((t) => t.trim())
        .filter((t) => t.length > 0 && t.length <= 40),
    ),
  ).slice(0, 12);

  return {
    id: generateId(),
    fullName: input.fullName.trim(),
    phone: formatPhoneSmart(input.phone || ''),
    secondaryPhone: formatPhoneSmart(input.secondaryPhone || ''),
    email: normalizeEmail(input.email || ''),
    company: (input.company || '').trim(),
    jobTitle: (input.jobTitle || '').trim(),
    group: (input.group || 'Pessoal').trim() || 'Pessoal',
    tags: cleanTags,
    notes: (input.notes || '').trim(),
    address: (input.address || '').trim(),
    birthday: (input.birthday || '').trim(),
    website: (input.website || '').trim(),
    favorite: Boolean(input.favorite),
    source: input.source || 'manual',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function computeCompleteness(contact: Contact): { percent: number; missing: string[] } {
  const checks: { label: string; filled: boolean }[] = [
    { label: 'Telefone', filled: Boolean(contact.phone.trim()) },
    { label: 'E-mail', filled: Boolean(contact.email.trim()) },
    { label: 'Empresa', filled: Boolean(contact.company.trim()) },
    { label: 'Cargo', filled: Boolean(contact.jobTitle.trim()) },
    { label: 'Endereço', filled: Boolean(contact.address.trim()) },
    { label: 'Notas', filled: Boolean(contact.notes.trim()) },
  ];

  const completed = checks.filter((c) => c.filled).length;
  const missing = checks.filter((c) => !c.filled).map((c) => c.label);
  const percent = Math.round((completed / checks.length) * 100);
  return { percent, missing };
}

export function isContactIncomplete(contact: Contact): boolean {
  return !contact.phone.trim() || !contact.email.trim();
}

export function getInitials(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function coerceString(val: unknown): string {
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number') return String(val);
  return '';
}

function pickFirstString(record: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const val = record[key];
    if (typeof val === 'string' && val.trim()) return val.trim();
    if (typeof val === 'number') return String(val);
    if (Array.isArray(val) && val.length > 0) {
      const first = val[0];
      if (typeof first === 'string' && first.trim()) return first.trim();
      if (first && typeof first === 'object') {
        const obj = first as Record<string, unknown>;
        const nested = coerceString(obj.value ?? obj.canonicalForm ?? obj.number ?? obj.email ?? obj.address);
        if (nested) return nested;
      }
    }
  }
  return '';
}

function pickTags(record: Record<string, unknown>): string[] {
  const raw = record.tags ?? record.labels ?? record.etiquetas ?? record.categories;
  if (Array.isArray(raw)) {
    return raw
      .map((item) => {
        if (typeof item === 'string') return item.trim();
        if (item && typeof item === 'object') {
          return coerceString((item as Record<string, unknown>).name ?? (item as Record<string, unknown>).label);
        }
        return '';
      })
      .filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim()) {
    return raw
      .split(/[;,]/)
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
}

function mapRawObjectToContact(
  raw: Record<string, unknown>,
  source: ContactSource,
  nowIso: string,
): Contact | null {
  const firstName = pickFirstString(raw, ['firstName', 'givenName', 'primeiroNome', 'nome_proprio']);
  const lastName = pickFirstString(raw, ['lastName', 'familyName', 'sobrenome']);
  const combinedFromParts = [firstName, lastName].filter(Boolean).join(' ').trim();

  let fullName = pickFirstString(raw, [
    'fullName',
    'full_name',
    'displayName',
    'display_name',
    'name',
    'nome',
    'nomeCompleto',
    'nome_completo',
    'contato',
    'title',
  ]);

  if (!fullName && combinedFromParts) {
    fullName = combinedFromParts;
  }

  // Handle Google People API nested names[] shape
  if (!fullName && Array.isArray(raw.names) && raw.names.length > 0) {
    const n = raw.names[0] as Record<string, unknown>;
    fullName = coerceString(n.displayName || n.unstructuredName || `${coerceString(n.givenName)} ${coerceString(n.familyName)}`.trim());
  }

  let phone = pickFirstString(raw, [
    'phone',
    'phoneNumber',
    'phone_number',
    'telefone',
    'celular',
    'mobile',
    'whatsapp',
    'tel',
    'fone',
    'numero',
    'phoneNumbers',
  ]);
  let secondaryPhone = pickFirstString(raw, [
    'secondaryPhone',
    'secondary_phone',
    'phone2',
    'telefone2',
    'workPhone',
    'homePhone',
  ]);

  if (!secondaryPhone && Array.isArray(raw.phoneNumbers) && raw.phoneNumbers.length > 1) {
    const second = raw.phoneNumbers[1] as Record<string, unknown>;
    secondaryPhone = coerceString(second?.value ?? second?.canonicalForm ?? second);
  }

  let email = pickFirstString(raw, [
    'email',
    'emailAddress',
    'email_address',
    'e-mail',
    'mail',
    'emailAddresses',
  ]);

  let company = pickFirstString(raw, ['company', 'empresa', 'organization', 'org', 'organizacao']);
  let jobTitle = pickFirstString(raw, ['jobTitle', 'job_title', 'role', 'cargo', 'position', 'funcao']);

  if ((!company || !jobTitle) && Array.isArray(raw.organizations) && raw.organizations.length > 0) {
    const org = raw.organizations[0] as Record<string, unknown>;
    if (!company) company = coerceString(org.name);
    if (!jobTitle) jobTitle = coerceString(org.title);
  }

  if (!fullName && (email || phone)) {
    fullName = email ? email.split('@')[0] : phone;
  }

  if (!fullName) return null;

  const group = pickFirstString(raw, ['group', 'grupo', 'category', 'categoria', 'list']) || 'Pessoal';
  const notes = pickFirstString(raw, ['notes', 'note', 'notas', 'observacoes', 'observacao', 'obs', 'description', 'biographies']);
  const address = pickFirstString(raw, ['address', 'endereco', 'location', 'cidade', 'city', 'addresses']);
  const birthday = pickFirstString(raw, ['birthday', 'aniversario', 'birthDate', 'birth_date', 'dataNascimento']);
  const website = pickFirstString(raw, ['website', 'site', 'url', 'urls', 'linkedin']);
  const favoriteRaw = raw.favorite ?? raw.favorito ?? raw.starred ?? raw.isFavorite;
  const favorite = favoriteRaw === true || favoriteRaw === 'true' || favoriteRaw === 1 || favoriteRaw === '1';

  const idCandidate = coerceString(raw.id);
  const createdAt = coerceString(raw.createdAt ?? raw.created_at) || nowIso;
  const updatedAt = coerceString(raw.updatedAt ?? raw.updated_at) || nowIso;

  return {
    id: idCandidate && idCandidate.length <= 120 ? idCandidate : generateId(),
    fullName,
    phone: formatPhoneSmart(phone),
    secondaryPhone: formatPhoneSmart(secondaryPhone),
    email: normalizeEmail(email),
    company,
    jobTitle,
    group,
    tags: pickTags(raw),
    notes,
    address,
    birthday,
    website,
    favorite,
    source,
    createdAt,
    updatedAt,
  };
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCsvText(rawText: string, source: ContactSource, nowIso: string): ParseResult {
  const cleaned = rawText.replace(/^\uFEFF/, '');
  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return {
      contacts: [],
      skipped: lines.length,
      detectedFormat: 'csv',
      warnings: ['O arquivo CSV precisa ter pelo menos uma linha de cabeçalho e uma linha de dados.'],
    };
  }

  const headerLine = lines[0];
  const semicolons = (headerLine.match(/;/g) || []).length;
  const commas = (headerLine.match(/,/g) || []).length;
  const delimiter = semicolons > commas ? ';' : ',';

  const headers = splitCsvLine(headerLine, delimiter).map((h) => h.trim());
  const contacts: Contact[] = [];
  let skipped = 0;

  for (let i = 1; i < lines.length; i++) {
    const values = splitCsvLine(lines[i], delimiter);
    const record: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      if (values[idx] !== undefined && values[idx] !== '') {
        record[h] = values[idx];
      }
    });
    const contact = mapRawObjectToContact(record, source, nowIso);
    if (contact) {
      contacts.push(contact);
    } else {
      skipped++;
    }
  }

  return {
    contacts,
    skipped,
    detectedFormat: 'csv',
    warnings: [],
  };
}

function parseVCardText(rawText: string, source: ContactSource, nowIso: string): ParseResult {
  // Unfold folded vCard lines (RFC 2426 / 6350)
  const unfolded = rawText.replace(/\r?\n[ \t]/g, '');
  const blocks = unfolded.split(/BEGIN:VCARD/i).slice(1);
  const contacts: Contact[] = [];
  let skipped = 0;

  for (const block of blocks) {
    const body = block.split(/END:VCARD/i)[0] || '';
    const lines = body.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const phones: string[] = [];
    const emails: string[] = [];
    const raw: Record<string, unknown> = {};

    for (const line of lines) {
      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) continue;
      const keyPart = line.slice(0, colonIdx).toUpperCase();
      const value = line.slice(colonIdx + 1).replace(/\\n/gi, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';').trim();
      if (!value) continue;

      const baseKey = keyPart.split(';')[0];
      if (baseKey === 'FN') raw.fullName = value;
      else if (baseKey === 'N' && !raw.fullName) {
        const parts = value.split(';');
        raw.fullName = [parts[1], parts[0]].filter(Boolean).join(' ').trim();
      } else if (baseKey === 'TEL') phones.push(value);
      else if (baseKey === 'EMAIL') emails.push(value);
      else if (baseKey === 'ORG') raw.company = value.split(';')[0].trim();
      else if (baseKey === 'TITLE') raw.jobTitle = value;
      else if (baseKey === 'NOTE') raw.notes = value;
      else if (baseKey === 'URL') raw.website = value;
      else if (baseKey === 'BDAY') raw.birthday = value;
      else if (baseKey === 'CATEGORIES') raw.tags = value.split(',').map((t) => t.trim()).filter(Boolean);
      else if (baseKey === 'ADR') {
        raw.address = value.split(';').filter(Boolean).join(', ');
      }
    }

    if (phones[0]) raw.phone = phones[0];
    if (phones[1]) raw.secondaryPhone = phones[1];
    if (emails[0]) raw.email = emails[0];

    const contact = mapRawObjectToContact(raw, source, nowIso);
    if (contact) contacts.push(contact);
    else skipped++;
  }

  return {
    contacts,
    skipped,
    detectedFormat: 'vcard',
    warnings: [],
  };
}

export function parseContactsFromText(
  rawText: string,
  fileName = '',
  source: ContactSource = 'json',
  nowIso = new Date().toISOString(),
): ParseResult {
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    throw new Error('O conteúdo está vazio. Cole ou selecione um arquivo JSON, CSV ou vCard.');
  }

  const lowerName = fileName.toLowerCase();

  // Detect vCard
  if (lowerName.endsWith('.vcf') || /^BEGIN:VCARD/i.test(trimmed)) {
    return parseVCardText(trimmed, source === 'json' ? 'vcard' : source, nowIso);
  }

  // Detect JSON first if file ends with .json or starts with { / [
  if (lowerName.endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('JSON inválido. Verifique a formatação de chaves, vírgulas e aspas.');
    }

    let items: unknown[] = [];
    let detectedFormat: ImportFormat = 'generic_json';

    if (Array.isArray(parsed)) {
      items = parsed;
    } else if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      if (obj.app === 'ContactCore' && Array.isArray(obj.contacts)) {
        detectedFormat = 'contactcore_json';
        items = obj.contacts;
      } else {
        const listKey = ['contacts', 'contatos', 'items', 'data', 'records', 'connections', 'people', 'agenda'].find((k) =>
          Array.isArray(obj[k]),
        );
        if (listKey) {
          items = obj[listKey] as unknown[];
        } else {
          // Single contact object
          items = [obj];
        }
      }
    } else {
      throw new Error('O JSON deve conter um contato, uma lista de contatos ou um objeto com a propriedade "contacts".');
    }

    const contacts: Contact[] = [];
    let skipped = 0;
    const warnings: string[] = [];

    for (const item of items) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        skipped++;
        continue;
      }
      const mapped = mapRawObjectToContact(item as Record<string, unknown>, source, nowIso);
      if (mapped) {
        contacts.push(mapped);
      } else {
        skipped++;
      }
    }

    if (skipped > 0) {
      warnings.push(`${skipped} registro(s) ignorado(s) por não conterem nome, e-mail ou telefone válido.`);
    }

    return {
      contacts,
      skipped,
      detectedFormat,
      warnings,
    };
  }

  // Fallback CSV
  return parseCsvText(trimmed, source === 'json' ? 'csv' : source, nowIso);
}

export function mergeContacts(primary: Contact, secondary: Contact, nowIso = new Date().toISOString()): Contact {
  const mergedTags = Array.from(new Set([...primary.tags, ...secondary.tags])).slice(0, 12);
  const phones = [primary.phone, primary.secondaryPhone, secondary.phone, secondary.secondaryPhone]
    .map((p) => formatPhoneSmart(p))
    .filter(Boolean);

  const uniquePhones: string[] = [];
  const seenPhoneKeys = new Set<string>();
  for (const p of phones) {
    const key = canonicalPhoneKey(p) || p;
    if (!seenPhoneKeys.has(key)) {
      seenPhoneKeys.add(key);
      uniquePhones.push(p);
    }
  }

  const combinedNotes = [primary.notes, secondary.notes]
    .map((n) => n.trim())
    .filter(Boolean);
  const uniqueNotes = Array.from(new Set(combinedNotes)).join('\n---\n');

  return {
    ...primary,
    fullName: primary.fullName || secondary.fullName,
    phone: uniquePhones[0] || '',
    secondaryPhone: uniquePhones[1] || '',
    email: primary.email || secondary.email,
    company: primary.company || secondary.company,
    jobTitle: primary.jobTitle || secondary.jobTitle,
    group: primary.group !== 'Pessoal' ? primary.group : secondary.group,
    tags: mergedTags,
    notes: uniqueNotes,
    address: primary.address || secondary.address,
    birthday: primary.birthday || secondary.birthday,
    website: primary.website || secondary.website,
    favorite: primary.favorite || secondary.favorite,
    updatedAt: nowIso,
  };
}

export function findDuplicateContact(existing: Contact[], candidate: Contact): Contact | null {
  const candEmail = normalizeEmail(candidate.email);
  const candPhoneKey = canonicalPhoneKey(candidate.phone);
  const candName = normalizeText(candidate.fullName);

  for (const item of existing) {
    if (item.id === candidate.id) return item;
    if (candEmail && normalizeEmail(item.email) === candEmail) return item;
    if (candPhoneKey && candPhoneKey.length >= 8) {
      const itemPhoneKey = canonicalPhoneKey(item.phone);
      const itemSecKey = canonicalPhoneKey(item.secondaryPhone);
      if (itemPhoneKey === candPhoneKey || itemSecKey === candPhoneKey) return item;
    }
    if (candName && candName.length >= 3 && normalizeText(item.fullName) === candName) {
      // Same exact normalized name with matching phone/email absence or overlap
      return item;
    }
  }
  return null;
}

export function applyImportWithStrategy(
  existing: Contact[],
  incoming: Contact[],
  strategy: ImportDuplicateStrategy,
): { next: Contact[]; added: number; merged: number; skipped: number } {
  const next = [...existing];
  let added = 0;
  let merged = 0;
  let skipped = 0;

  for (const candidate of incoming) {
    const match = findDuplicateContact(next, candidate);
    if (!match) {
      const uniqueCandidate = next.some((c) => c.id === candidate.id)
        ? { ...candidate, id: generateId() }
        : candidate;
      next.unshift(uniqueCandidate);
      added++;
      continue;
    }

    if (strategy === 'skip') {
      skipped++;
    } else if (strategy === 'merge') {
      const idx = next.findIndex((c) => c.id === match.id);
      if (idx !== -1) {
        next[idx] = mergeContacts(next[idx], candidate);
        merged++;
      }
    } else {
      next.unshift({ ...candidate, id: generateId() });
      added++;
    }
  }

  return { next, added, merged, skipped };
}

export function findDuplicateClusters(contacts: Contact[]): DuplicateCluster[] {
  const clusters: DuplicateCluster[] = [];
  const clusteredPairs = new Set<string>();

  function addGroups(
    keyFn: (c: Contact) => string,
    reason: DuplicateReason,
    labelFn: (c: Contact) => string,
  ) {
    const buckets = new Map<string, Contact[]>();
    for (const contact of contacts) {
      const key = keyFn(contact);
      if (!key) continue;
      const list = buckets.get(key) || [];
      list.push(contact);
      buckets.set(key, list);
    }

    for (const [key, list] of buckets.entries()) {
      if (list.length < 2) continue;
      const signature = list.map((c) => c.id).sort().join('|');
      if (clusteredPairs.has(signature)) continue;
      clusteredPairs.add(signature);
      clusters.push({
        id: `${reason}:${key}`,
        reason,
        matchValue: labelFn(list[0]),
        contacts: list,
      });
    }
  }

  addGroups(
    (c) => normalizeEmail(c.email),
    'email',
    (c) => c.email,
  );
  addGroups(
    (c) => {
      const key = canonicalPhoneKey(c.phone);
      return key.length >= 8 ? key : '';
    },
    'phone',
    (c) => c.phone,
  );
  addGroups(
    (c) => {
      const name = normalizeText(c.fullName);
      return name.length >= 4 ? name : '';
    },
    'name',
    (c) => c.fullName,
  );

  return clusters;
}

export function extractGroups(contacts: Contact[]): { name: string; count: number }[] {
  const map = new Map<string, number>();
  for (const c of contacts) {
    const group = c.group.trim() || 'Pessoal';
    map.set(group, (map.get(group) || 0) + 1);
  }
  return Array.from(map.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pt-BR'));
}

export function extractTags(contacts: Contact[]): { name: string; count: number }[] {
  const map = new Map<string, number>();
  for (const c of contacts) {
    for (const tag of c.tags) {
      const clean = tag.trim();
      if (!clean) continue;
      map.set(clean, (map.get(clean) || 0) + 1);
    }
  }
  return Array.from(map.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pt-BR'));
}

export function filterAndSortContacts(contacts: Contact[], criteria: ContactFilterCriteria): Contact[] {
  const queryNorm = normalizeText(criteria.query);
  const queryDigits = normalizePhoneDigits(criteria.query);
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

  const filtered = contacts.filter((c) => {
    if (criteria.filter === 'favorites' && !c.favorite) return false;
    if (criteria.filter === 'incomplete' && !isContactIncomplete(c)) return false;
    if (criteria.filter === 'recent') {
      const ts = Date.parse(c.updatedAt || c.createdAt);
      if (Number.isNaN(ts) || ts < sevenDaysAgo) return false;
    }
    if (criteria.filter.startsWith('group:')) {
      const groupName = criteria.filter.slice(6);
      if (c.group !== groupName) return false;
    }
    if (criteria.filter.startsWith('tag:')) {
      const tagName = criteria.filter.slice(4);
      if (!c.tags.includes(tagName)) return false;
    }

    if (!queryNorm) return true;

    const haystack = normalizeText(
      [
        c.fullName,
        c.email,
        c.company,
        c.jobTitle,
        c.group,
        c.notes,
        c.address,
        c.tags.join(' '),
      ].join(' '),
    );

    if (haystack.includes(queryNorm)) return true;
    if (queryDigits.length >= 3) {
      const phoneDigits = normalizePhoneDigits(`${c.phone} ${c.secondaryPhone}`);
      if (phoneDigits.includes(queryDigits)) return true;
    }
    return false;
  });

  return [...filtered].sort((a, b) => {
    switch (criteria.sortBy) {
      case 'name_desc':
        return b.fullName.localeCompare(a.fullName, 'pt-BR');
      case 'updated_desc':
        return (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0);
      case 'company_asc':
        return (a.company || 'zzz').localeCompare(b.company || 'zzz', 'pt-BR') || a.fullName.localeCompare(b.fullName, 'pt-BR');
      case 'completeness_asc':
        return computeCompleteness(a).percent - computeCompleteness(b).percent || a.fullName.localeCompare(b.fullName, 'pt-BR');
      case 'name_asc':
      default:
        return a.fullName.localeCompare(b.fullName, 'pt-BR');
    }
  });
}

export function serializeContactsToJson(contacts: Contact[], pretty = true): string {
  const envelope: ContactCoreExportEnvelope = {
    app: 'ContactCore',
    schemaVersion: '1.0',
    exportedAt: new Date().toISOString(),
    totalContacts: contacts.length,
    contacts,
  };
  return JSON.stringify(envelope, null, pretty ? 2 : 0);
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n;]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function serializeContactsToCsv(contacts: Contact[]): string {
  const headers = [
    'fullName',
    'phone',
    'secondaryPhone',
    'email',
    'company',
    'jobTitle',
    'group',
    'tags',
    'address',
    'birthday',
    'website',
    'favorite',
    'notes',
  ];
  const rows = contacts.map((c) =>
    [
      c.fullName,
      c.phone,
      c.secondaryPhone,
      c.email,
      c.company,
      c.jobTitle,
      c.group,
      c.tags.join('; '),
      c.address,
      c.birthday,
      c.website,
      c.favorite ? 'true' : 'false',
      c.notes,
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  return `\uFEFF${[headers.join(','), ...rows].join('\r\n')}`;
}

export function serializeContactsToVCard(contacts: Contact[]): string {
  return contacts
    .map((c) => {
      const lines = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${c.fullName}`];
      if (c.phone) lines.push(`TEL;TYPE=CELL:${c.phone}`);
      if (c.secondaryPhone) lines.push(`TEL;TYPE=WORK:${c.secondaryPhone}`);
      if (c.email) lines.push(`EMAIL:${c.email}`);
      if (c.company) lines.push(`ORG:${c.company}`);
      if (c.jobTitle) lines.push(`TITLE:${c.jobTitle}`);
      if (c.address) lines.push(`ADR:;;${c.address};;;;`);
      if (c.birthday) lines.push(`BDAY:${c.birthday}`);
      if (c.website) lines.push(`URL:${c.website}`);
      if (c.tags.length > 0) lines.push(`CATEGORIES:${c.tags.join(',')}`);
      if (c.notes) lines.push(`NOTE:${c.notes.replace(/\r?\n/g, '\\n')}`);
      lines.push('END:VCARD');
      return lines.join('\r\n');
    })
    .join('\r\n');
}
