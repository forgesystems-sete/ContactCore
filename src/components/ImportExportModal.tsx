import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileJson,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import type { Contact, ImportDuplicateStrategy, ParseResult } from '../types/contact';
import {
  findDuplicateContact,
  parseContactsFromText,
  serializeContactsToCsv,
  serializeContactsToJson,
  serializeContactsToVCard,
} from '../utils/contactEngine';
import { downloadTextFile } from '../services/contactStorage';

interface ImportExportModalProps {
  open: boolean;
  initialTab: 'import' | 'export';
  contacts: Contact[];
  selectedContacts: Contact[];
  onClose: () => void;
  onImport: (incoming: Contact[], strategy: ImportDuplicateStrategy) => void;
}

const FORMAT_LABELS: Record<ParseResult['detectedFormat'], string> = {
  contactcore_json: 'JSON ContactCore v1.0',
  generic_json: 'JSON genérico',
  csv: 'Planilha CSV',
  vcard: 'vCard (.vcf)',
};

export const ImportExportModal: React.FC<ImportExportModalProps> = ({
  open,
  initialTab,
  contacts,
  selectedContacts,
  onClose,
  onImport,
}) => {
  const [tab, setTab] = useState<'import' | 'export'>(initialTab);
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState('');
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [strategy, setStrategy] = useState<ImportDuplicateStrategy>('merge');
  const [exportOnlySelected, setExportOnlySelected] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (open) {
      setTab(initialTab);
      setParseError(null);
      setCopied(false);
      setExportOnlySelected(selectedContacts.length > 0);
    }
  }, [open, initialTab, selectedContacts.length]);

  const exportTarget = useMemo(() => {
    if (exportOnlySelected && selectedContacts.length > 0) return selectedContacts;
    return contacts;
  }, [contacts, selectedContacts, exportOnlySelected]);

  const previewJson = useMemo(() => serializeContactsToJson(exportTarget, true), [exportTarget]);

  const duplicateCount = useMemo(() => {
    if (!parseResult) return 0;
    const seen: Contact[] = [...contacts];
    let dups = 0;
    for (const candidate of parseResult.contacts) {
      if (findDuplicateContact(seen, candidate)) {
        dups++;
      } else {
        seen.push(candidate);
      }
    }
    return dups;
  }, [parseResult, contacts]);

  if (!open) return null;

  const analyzeInput = (text: string, name: string) => {
    setRawText(text);
    setFileName(name);
    setParseError(null);
    if (!text.trim()) {
      setParseResult(null);
      return;
    }
    try {
      const result = parseContactsFromText(text, name, 'json');
      setParseResult(result);
    } catch (err) {
      setParseResult(null);
      setParseError(err instanceof Error ? err.message : 'Erro ao interpretar arquivo.');
    }
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    analyzeInput(text, file.name);
  };

  const handleConfirmImport = () => {
    if (!parseResult || parseResult.contacts.length === 0) return;
    onImport(parseResult.contacts, strategy);
    setRawText('');
    setFileName('');
    setParseResult(null);
    setParseError(null);
    onClose();
  };

  const handleDownloadJson = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(previewJson, `contactcore-contatos-${dateStamp}.json`, 'application/json;charset=utf-8');
  };

  const handleDownloadCsv = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(serializeContactsToCsv(exportTarget), `contactcore-contatos-${dateStamp}.csv`, 'text/csv;charset=utf-8');
  };

  const handleDownloadVCard = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(serializeContactsToVCard(exportTarget), `contactcore-contatos-${dateStamp}.vcf`, 'text/vcard;charset=utf-8');
  };

  const handleCopyJson = async () => {
    await navigator.clipboard.writeText(previewJson);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-export-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xl">
        <div className="flex items-center justify-between gap-4 border-b border-[#E2E8F0] px-6 py-4">
          <h2 id="import-export-title" className="text-base font-semibold text-[#0F172A]">
            Importar e exportar dados
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de importação e exportação"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-[#E2E8F0] px-6 pt-3">
          <div className="inline-flex items-center gap-1 rounded-lg bg-[#F1F5F9] p-1 mb-3" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'import'}
              onClick={() => setTab('import')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'import'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Importar (JSON / CSV / vCard)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'export'}
              onClick={() => setTab('export')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'export'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Exportar contatos
            </button>
          </div>
        </div>

        {tab === 'import' ? (
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                void handleFileSelected(e.dataTransfer.files?.[0]);
              }}
              className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-6 text-center transition-colors ${
                isDragging
                  ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                  : 'border-[#CBD5E1] bg-[#F8FAFC]'
              }`}
            >
              <Upload className="h-6 w-6 text-[#475569]" aria-hidden="true" />
              <p className="mt-2.5 text-sm font-medium text-[#0F172A]">
                Arraste um arquivo .json, .csv ou .vcf aqui
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Compatível com backups ContactCore, exports do Google Contatos e planilhas
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.csv,.vcf,.vcard,.txt,application/json,text/csv,text/vcard"
                className="hidden"
                aria-hidden="true"
                tabIndex={-1}
                onChange={(e) => void handleFileSelected(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] transition-colors"
              >
                Selecionar arquivo
              </button>
              {fileName && (
                <p className="mt-2 text-xs text-[#1D4ED8] font-medium">Arquivo: {fileName}</p>
              )}
            </div>

            <div>
              <label htmlFor="import-raw-json" className="block text-xs font-medium text-[#334155]">
                Ou cole o conteúdo JSON / CSV / vCard diretamente
              </label>
              <textarea
                id="import-raw-json"
                rows={6}
                value={rawText}
                onChange={(e) => analyzeInput(e.target.value, fileName || 'colado.json')}
                placeholder='[{"nome": "Ana Souza", "telefone": "11987654321", "email": "ana@exemplo.com"}]'
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 font-mono text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
              />
            </div>

            {parseError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-[#DC2626]/25 bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{parseError}</span>
              </div>
            )}

            {parseResult && (
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div className="font-medium text-[#0F172A] tabular-nums">
                    {parseResult.contacts.length} contato(s) encontrado(s)
                  </div>
                  <div className="text-xs text-[#64748B]">
                    {FORMAT_LABELS[parseResult.detectedFormat]}
                    {duplicateCount > 0 ? ` · ${duplicateCount} possível(is) duplicata(s)` : ''}
                  </div>
                </div>

                {parseResult.warnings.length > 0 && (
                  <p className="text-xs text-[#B45309]">{parseResult.warnings.join(' ')}</p>
                )}

                {parseResult.contacts.length > 0 && (
                  <div className="max-h-36 overflow-y-auto divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-white">
                    {parseResult.contacts.slice(0, 6).map((c) => (
                      <div key={c.id} className="flex items-center justify-between gap-4 px-3 py-2 text-xs">
                        <span className="font-medium text-[#0F172A] truncate">{c.fullName}</span>
                        <span className="text-[#64748B] truncate tabular-nums">
                          {c.email || c.phone || 'Sem e-mail ou telefone'}
                        </span>
                      </div>
                    ))}
                    {parseResult.contacts.length > 6 && (
                      <div className="px-3 py-1.5 text-center text-xs text-[#64748B]">
                        + {parseResult.contacts.length - 6} contato(s) adicional(is)
                      </div>
                    )}
                  </div>
                )}

                {duplicateCount > 0 && (
                  <fieldset className="space-y-2">
                    <legend className="text-xs font-medium text-[#334155]">
                      Como tratar duplicatas detectadas:
                    </legend>
                    <div className="flex flex-wrap gap-4 text-xs text-[#475569]">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="dup-strategy"
                          checked={strategy === 'merge'}
                          onChange={() => setStrategy('merge')}
                        />
                        Mesclar automaticamente
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="dup-strategy"
                          checked={strategy === 'skip'}
                          onChange={() => setStrategy('skip')}
                        />
                        Ignorar duplicatas
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="dup-strategy"
                          checked={strategy === 'keep_both'}
                          onChange={() => setStrategy('keep_both')}
                        />
                        Manter ambos
                      </label>
                    </div>
                  </fieldset>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {selectedContacts.length > 0 && (
              <label className="flex items-center gap-2 text-sm text-[#334155] cursor-pointer">
                <input
                  type="checkbox"
                  checked={exportOnlySelected}
                  onChange={(e) => setExportOnlySelected(e.target.checked)}
                />
                <span>
                  Exportar apenas os <strong className="tabular-nums">{selectedContacts.length}</strong>{' '}
                  contato(s) selecionado(s)
                </span>
              </label>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <button
                type="button"
                onClick={handleDownloadJson}
                disabled={exportTarget.length === 0}
                className="flex flex-col items-start gap-1.5 rounded-lg border border-[#1D4ED8]/30 bg-[#EFF6FF]/60 p-4 text-left transition-colors hover:bg-[#EFF6FF] disabled:opacity-50"
              >
                <FileJson className="h-5 w-5 text-[#1D4ED8]" aria-hidden="true" />
                <span className="text-sm font-semibold text-[#0F172A]">Exportar JSON</span>
                <span className="text-xs text-[#475569]">Padrão ContactCore v1.0</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadCsv}
                disabled={exportTarget.length === 0}
                className="flex flex-col items-start gap-1.5 rounded-lg border border-[#E2E8F0] bg-white p-4 text-left transition-colors hover:bg-[#F8FAFC] disabled:opacity-50"
              >
                <FileSpreadsheet className="h-5 w-5 text-[#475569]" aria-hidden="true" />
                <span className="text-sm font-semibold text-[#0F172A]">Exportar CSV</span>
                <span className="text-xs text-[#64748B]">Excel e Google Planilhas</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadVCard}
                disabled={exportTarget.length === 0}
                className="flex flex-col items-start gap-1.5 rounded-lg border border-[#E2E8F0] bg-white p-4 text-left transition-colors hover:bg-[#F8FAFC] disabled:opacity-50"
              >
                <Download className="h-5 w-5 text-[#475569]" aria-hidden="true" />
                <span className="text-sm font-semibold text-[#0F172A]">Exportar vCard</span>
                <span className="text-xs text-[#64748B]">Android, iOS e macOS</span>
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-[#334155]">
                  Prévia JSON (<span className="tabular-nums">{exportTarget.length}</span> contato(s))
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyJson()}
                  disabled={exportTarget.length === 0}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] disabled:opacity-50"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copiar JSON
                    </>
                  )}
                </button>
              </div>
              <pre className="max-h-60 overflow-auto rounded-lg border border-[#E2E8F0] bg-[#0F172A] p-4 font-mono text-xs leading-relaxed text-[#E2E8F0]">
                {previewJson}
              </pre>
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
          {tab === 'import' && (
            <button
              type="button"
              onClick={handleConfirmImport}
              disabled={!parseResult || parseResult.contacts.length === 0}
              className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E40AF] disabled:opacity-50 whitespace-nowrap"
            >
              Importar {parseResult && parseResult.contacts.length > 0 ? `(${parseResult.contacts.length})` : ''}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
