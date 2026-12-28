import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronRight,
  FileJson,
  FileSpreadsheet,
  FileText,
  Folder,
  Loader2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import type {
  Contact,
  DriveFileItem,
  ImportDuplicateStrategy,
  ParseResult,
} from '../types/contact';
import {
  DriveAuthError,
  downloadDriveFileContent,
  getDriveMimeLabel,
  isFolderMime,
  isSupportedContactFile,
  listDriveFiles,
} from '../services/googleDriveService';
import { findDuplicateContact, parseContactsFromText } from '../utils/contactEngine';
import { GoogleSignInButton } from './GoogleSignInButton';

interface GoogleDriveModalProps {
  open: boolean;
  accessToken: string | null;
  isSigningIn: boolean;
  existingContacts: Contact[];
  onClose: () => void;
  onRequestGoogleSignIn: () => Promise<string | null>;
  onImport: (incoming: Contact[], strategy: ImportDuplicateStrategy, sourceFileName: string) => void;
}

interface Breadcrumb {
  id: string | null;
  name: string;
}

export const GoogleDriveModal: React.FC<GoogleDriveModalProps> = ({
  open,
  accessToken,
  isSigningIn,
  existingContacts,
  onClose,
  onRequestGoogleSignIn,
  onImport,
}) => {
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [breadcrumbs, setBreadcrumbs] = useState<Breadcrumb[]>([{ id: null, name: 'Meu Drive' }]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [readingFileId, setReadingFileId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [authExpired, setAuthExpired] = useState(false);

  const [selectedFile, setSelectedFile] = useState<DriveFileItem | null>(null);
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [strategy, setStrategy] = useState<ImportDuplicateStrategy>('merge');

  const currentFolderId = breadcrumbs[breadcrumbs.length - 1]?.id ?? null;

  const loadFiles = useCallback(
    async (token: string, folderId: string | null, query: string) => {
      setIsLoading(true);
      setError(null);
      setAuthExpired(false);
      try {
        const result = await listDriveFiles(token, { folderId, query });
        setFiles(result);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          setAuthExpired(true);
          setError(err.message);
        } else {
          setError(err instanceof Error ? err.message : 'Erro ao consultar o Google Drive.');
        }
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (open && accessToken && !selectedFile) {
      void loadFiles(accessToken, currentFolderId, searchQuery);
    }
  }, [open, accessToken, currentFolderId, selectedFile, loadFiles]);

  if (!open) return null;

  const handleOpenItem = async (file: DriveFileItem) => {
    if (isFolderMime(file.mimeType)) {
      setSearchQuery('');
      setBreadcrumbs((prev) => [...prev, { id: file.id, name: file.name }]);
      return;
    }

    if (!accessToken) return;
    setReadingFileId(file.id);
    setError(null);
    try {
      const { content, effectiveFileName } = await downloadDriveFileContent(accessToken, file);
      const parsed = parseContactsFromText(content, effectiveFileName, 'google_drive');
      if (parsed.contacts.length === 0) {
        setError(
          `O arquivo "${file.name}" foi lido, mas nenhum contato reconhecível foi encontrado (nome, telefone ou e-mail).`,
        );
        return;
      }
      setSelectedFile(file);
      setParseResult(parsed);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setAuthExpired(true);
        setError(err.message);
      } else {
        setError(
          err instanceof Error
            ? err.message
            : `Não foi possível interpretar o arquivo "${file.name}".`,
        );
      }
    } finally {
      setReadingFileId(null);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    void loadFiles(accessToken, currentFolderId, searchQuery);
  };

  const handleReconnect = async () => {
    setError(null);
    const newToken = await onRequestGoogleSignIn();
    if (newToken) {
      setAuthExpired(false);
      void loadFiles(newToken, currentFolderId, searchQuery);
    }
  };

  const duplicateCount = parseResult
    ? parseResult.contacts.filter((c) => Boolean(findDuplicateContact(existingContacts, c))).length
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drive-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xl">
        <div className="flex items-center justify-between gap-4 border-b border-[#E2E8F0] px-6 py-4">
          <div>
            <h2 id="drive-modal-title" className="text-base font-semibold text-[#0F172A]">
              Importar do Google Drive
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Localize seu projeto de agenda (JSON, CSV, vCard ou Planilha Google)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar navegador do Google Drive"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!accessToken || authExpired ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
              <Folder className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-[#0F172A]">
              {authExpired ? 'Reconecte sua conta Google' : 'Conecte seu Google Drive'}
            </h3>
            <p className="mt-1.5 max-w-sm text-sm text-[#475569]">
              {error ||
                'Autorize o acesso somente leitura ao Google Drive para navegar nas pastas do seu projeto de agenda e importar os contatos diretamente.'}
            </p>
            <div className="mt-6">
              <GoogleSignInButton
                onClick={() => void handleReconnect()}
                isLoading={isSigningIn}
                label={authExpired ? 'Reconectar Google Drive' : 'Conectar Google Drive'}
              />
            </div>
          </div>
        ) : selectedFile && parseResult ? (
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    setParseResult(null);
                  }}
                  className="text-xs font-medium text-[#1D4ED8] hover:underline"
                >
                  Voltar aos arquivos
                </button>
                <h3 className="mt-1.5 text-sm font-semibold text-[#0F172A]">{selectedFile.name}</h3>
                <p className="mt-0.5 text-xs text-[#64748B] tabular-nums">
                  {parseResult.contacts.length} contato(s) pronto(s) para importar
                  {duplicateCount > 0 ? ` · ${duplicateCount} duplicata(s) detectada(s)` : ''}
                </p>
              </div>
            </div>

            <div className="max-h-56 overflow-y-auto divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
              {parseResult.contacts.slice(0, 12).map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-4 px-3.5 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-[#0F172A]">{c.fullName}</div>
                    {c.company && <div className="truncate text-[#64748B]">{c.company}</div>}
                  </div>
                  <div className="shrink-0 font-mono text-[#475569] tabular-nums">
                    {c.phone || c.email || '—'}
                  </div>
                </div>
              ))}
              {parseResult.contacts.length > 12 && (
                <div className="px-3.5 py-2 text-center text-xs text-[#64748B]">
                  + {parseResult.contacts.length - 12} contato(s) adicional(is)
                </div>
              )}
            </div>

            <fieldset className="space-y-2">
              <legend className="text-xs font-medium text-[#334155]">Estratégia para duplicatas</legend>
              <div className="flex flex-wrap gap-4 text-xs text-[#475569]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="drive-dup-strategy"
                    checked={strategy === 'merge'}
                    onChange={() => setStrategy('merge')}
                  />
                  Mesclar automaticamente
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="drive-dup-strategy"
                    checked={strategy === 'skip'}
                    onChange={() => setStrategy('skip')}
                  />
                  Ignorar duplicatas
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="drive-dup-strategy"
                    checked={strategy === 'keep_both'}
                    onChange={() => setStrategy('keep_both')}
                  />
                  Manter ambos
                </label>
              </div>
            </fieldset>
          </div>
        ) : (
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="border-b border-[#E2E8F0] px-6 py-3 space-y-2.5 bg-[#F8FAFC]">
              <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#94A3B8]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar por nome do arquivo ou projeto..."
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white pl-9 pr-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] whitespace-nowrap"
                >
                  Buscar
                </button>
                <button
                  type="button"
                  onClick={() => void loadFiles(accessToken, currentFolderId, searchQuery)}
                  aria-label="Atualizar lista do Google Drive"
                  className="rounded-lg border border-[#CBD5E1] bg-white p-2 text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                >
                  <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
                </button>
              </form>

              <nav aria-label="Pastas do Google Drive" className="flex flex-wrap items-center gap-1 text-xs text-[#64748B]">
                {breadcrumbs.map((crumb, idx) => (
                  <React.Fragment key={crumb.id ?? 'root'}>
                    {idx > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setBreadcrumbs((prev) => prev.slice(0, idx + 1));
                      }}
                      className={`hover:text-[#0F172A] ${
                        idx === breadcrumbs.length - 1 ? 'font-semibold text-[#0F172A]' : ''
                      }`}
                    >
                      {crumb.name}
                    </button>
                  </React.Fragment>
                ))}
              </nav>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              {error && (
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2.5 rounded-lg border border-[#DC2626]/25 bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              {isLoading ? (
                <div className="space-y-2.5 py-2">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="h-12 animate-pulse rounded-lg bg-[#F1F5F9]" />
                  ))}
                </div>
              ) : files.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-sm font-medium text-[#0F172A]">Nenhum arquivo encontrado</p>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Tente buscar pelo nome da pasta ou arquivo do seu projeto de agenda.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
                  {files.map((file) => {
                    const folder = isFolderMime(file.mimeType);
                    const supported = folder || isSupportedContactFile(file);
                    const reading = readingFileId === file.id;
                    const mimeLabel = getDriveMimeLabel(file);

                    return (
                      <li key={file.id}>
                        <button
                          type="button"
                          onClick={() => void handleOpenItem(file)}
                          disabled={!supported || reading}
                          className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-[#F8FAFC] disabled:opacity-50"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {folder ? (
                              <Folder className="h-4 w-4 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
                            ) : mimeLabel === 'JSON' ? (
                              <FileJson className="h-4 w-4 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
                            ) : mimeLabel === 'CSV' || mimeLabel === 'Planilha Google' ? (
                              <FileSpreadsheet className="h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
                            ) : (
                              <FileText className="h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />
                            )}
                            <div className="min-w-0">
                              <div className="truncate text-sm font-medium text-[#0F172A]">
                                {file.name}
                              </div>
                              <div className="text-xs text-[#64748B]">
                                {mimeLabel}
                                {file.modifiedTime
                                  ? ` · Atualizado em ${new Date(file.modifiedTime).toLocaleDateString('pt-BR')}`
                                  : ''}
                              </div>
                            </div>
                          </div>

                          <div className="shrink-0 text-xs font-medium text-[#1D4ED8]">
                            {reading ? (
                              <Loader2 className="h-4 w-4 animate-spin" aria-label="Lendo arquivo" />
                            ) : folder ? (
                              'Abrir'
                            ) : supported ? (
                              'Importar'
                            ) : (
                              <span className="text-[#94A3B8]">Não suportado</span>
                            )}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F1F5F9]"
          >
            Fechar
          </button>
          {selectedFile && parseResult && (
            <button
              type="button"
              onClick={() => {
                onImport(parseResult.contacts, strategy, selectedFile.name);
                setSelectedFile(null);
                setParseResult(null);
                onClose();
              }}
              className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E40AF] whitespace-nowrap"
            >
              Confirmar importação ({parseResult.contacts.length})
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
