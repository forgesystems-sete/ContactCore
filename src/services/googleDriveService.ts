import type { DriveFileItem } from '../types/contact';

export class DriveAuthError extends Error {
  constructor(message = 'Sua sessão com o Google Drive expirou. Conecte novamente para continuar.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

const FOLDER_MIME = 'application/vnd.google-apps.folder';
const SHEET_MIME = 'application/vnd.google-apps.spreadsheet';
const DOC_MIME = 'application/vnd.google-apps.document';

export function isFolderMime(mimeType: string): boolean {
  return mimeType === FOLDER_MIME;
}

export function isSupportedContactFile(file: DriveFileItem): boolean {
  if (isFolderMime(file.mimeType)) return false;
  const lower = file.name.toLowerCase();
  if (
    lower.endsWith('.json') ||
    lower.endsWith('.csv') ||
    lower.endsWith('.vcf') ||
    lower.endsWith('.vcard') ||
    lower.endsWith('.txt')
  ) {
    return true;
  }
  return [
    'application/json',
    'text/csv',
    'text/vcard',
    'text/x-vcard',
    'text/plain',
    SHEET_MIME,
    DOC_MIME,
  ].includes(file.mimeType);
}

export function getDriveMimeLabel(file: DriveFileItem): string {
  if (isFolderMime(file.mimeType)) return 'Pasta';
  if (file.mimeType === SHEET_MIME) return 'Planilha Google';
  if (file.mimeType === DOC_MIME) return 'Documento Google';
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.json') || file.mimeType === 'application/json') return 'JSON';
  if (lower.endsWith('.csv') || file.mimeType === 'text/csv') return 'CSV';
  if (lower.endsWith('.vcf') || lower.endsWith('.vcard') || file.mimeType.includes('vcard')) return 'vCard';
  if (lower.endsWith('.txt') || file.mimeType === 'text/plain') return 'Texto';
  return 'Arquivo';
}

export async function listDriveFiles(
  accessToken: string,
  options: { query?: string; folderId?: string | null; pageSize?: number } = {},
): Promise<DriveFileItem[]> {
  const { query = '', folderId = null, pageSize = 60 } = options;
  const clauses: string[] = ['trashed = false'];

  if (query.trim()) {
    const escaped = query.trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    clauses.push(`name contains '${escaped}'`);
  } else if (folderId) {
    const escapedFolder = folderId.replace(/'/g, "\\'");
    clauses.push(`'${escapedFolder}' in parents`);
  } else {
    // Show folders and likely contact/data files at top level / recent
    clauses.push(
      `(mimeType = '${FOLDER_MIME}' or mimeType = 'application/json' or mimeType = 'text/csv' or mimeType = 'text/vcard' or mimeType = 'text/x-vcard' or mimeType = '${SHEET_MIME}' or mimeType = '${DOC_MIME}' or name contains '.json' or name contains '.csv' or name contains '.vcf')`,
    );
  }

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    fields: 'files(id, name, mimeType, modifiedTime, size, parents)',
    orderBy: 'folder,modifiedTime desc',
    pageSize: String(pageSize),
  });

  const response = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status === 401) {
    throw new DriveAuthError();
  }
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(
      `Não foi possível listar arquivos do Google Drive (erro ${response.status}).${text ? '' : ''}`,
    );
  }

  const data = (await response.json()) as { files?: DriveFileItem[] };
  return data.files || [];
}

export async function downloadDriveFileContent(
  accessToken: string,
  file: DriveFileItem,
): Promise<{ content: string; effectiveFileName: string }> {
  let url: string;
  let effectiveFileName = file.name;

  if (file.mimeType === SHEET_MIME) {
    url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text/csv`;
    if (!effectiveFileName.toLowerCase().endsWith('.csv')) {
      effectiveFileName = `${effectiveFileName}.csv`;
    }
  } else if (file.mimeType === DOC_MIME) {
    url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=text/plain`;
    if (!effectiveFileName.toLowerCase().endsWith('.txt')) {
      effectiveFileName = `${effectiveFileName}.txt`;
    }
  } else {
    url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`;
  }

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status === 401) {
    throw new DriveAuthError();
  }
  if (!response.ok) {
    throw new Error(`Falha ao ler o arquivo "${file.name}" no Google Drive (erro ${response.status}).`);
  }

  const content = await response.text();
  return { content, effectiveFileName };
}
