import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Laptop, Smartphone } from 'lucide-react';
import type { Contact } from '../types/contact';
import { buildKmpProjectFiles, downloadKmpProjectZip } from '../utils/kmpBlueprint';

interface KmpExportViewProps {
  contacts: Contact[];
}

const PLATFORMS = [
  { name: 'Android', target: 'APK / AAB nativo', icon: 'mobile' },
  { name: 'iOS', target: 'Framework Xcode', icon: 'mobile' },
  { name: 'Windows', target: 'Instalador .msi', icon: 'desktop' },
  { name: 'Linux', target: '.deb e .AppImage', icon: 'desktop' },
  { name: 'macOS', target: 'Instalador .dmg', icon: 'desktop' },
] as const;

export const KmpExportView: React.FC<KmpExportViewProps> = ({ contacts }) => {
  const files = useMemo(() => buildKmpProjectFiles(contacts), [contacts]);
  const [selectedPath, setSelectedPath] = useState(
    'composeApp/src/commonMain/kotlin/com/contactcore/model/Contact.kt',
  );
  const [isDownloading, setIsDownloading] = useState(false);
  const [copied, setCopied] = useState(false);

  const activeFile = files.find((f) => f.path === selectedPath) || files[0];

  const handleDownloadZip = async () => {
    setIsDownloading(true);
    try {
      await downloadKmpProjectZip(contacts);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleCopyCode = async () => {
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-6 py-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-5">
        <div className="max-w-2xl">
          <h2 className="font-display text-xl font-semibold text-[#0F172A]">
            Projeto Kotlin Multiplatform (5 plataformas)
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
            Código-fonte estruturado em <strong>Compose Multiplatform</strong> compartilhando o modelo{' '}
            <code className="font-mono text-xs text-[#0F172A]">Contact</code>, serialização JSON
            compatível v1.0, detector de duplicatas e UI entre Android, iOS, Windows, Linux e macOS.
            {contacts.length > 0 && (
              <>
                {' '}
                Seus <strong className="tabular-nums">{contacts.length}</strong> contato(s) atuais
                são incluídos automaticamente em <code className="font-mono text-xs">seed_contacts.json</code>.
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleDownloadZip()}
          disabled={isDownloading}
          className="inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E40AF] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          {isDownloading ? 'Gerando ZIP...' : 'Baixar projeto (.zip)'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {PLATFORMS.map((platform) => (
          <div
            key={platform.name}
            className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-3"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
              {platform.icon === 'mobile' ? (
                <Smartphone className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
              ) : (
                <Laptop className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
              )}
              {platform.name}
            </div>
            <p className="mt-1 text-xs text-[#64748B]">{platform.target}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white lg:grid-cols-12">
        <aside className="border-b border-[#E2E8F0] bg-[#F8FAFC] lg:col-span-4 lg:border-b-0 lg:border-r">
          <div className="border-b border-[#E2E8F0] px-4 py-3 text-xs font-semibold text-[#334155]">
            Arquivos do projeto ({files.length})
          </div>
          <ul className="max-h-[460px] overflow-y-auto divide-y divide-[#E2E8F0]/70">
            {files.map((file) => {
              const active = file.path === activeFile.path;
              return (
                <li key={file.path}>
                  <button
                    type="button"
                    onClick={() => setSelectedPath(file.path)}
                    className={`w-full px-4 py-2.5 text-left transition-colors ${
                      active
                        ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'text-[#334155] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    <div className="truncate font-mono text-xs font-medium">{file.label}</div>
                    <div className="truncate text-[11px] text-[#64748B]">{file.path}</div>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        <div className="flex flex-col bg-[#0F172A] lg:col-span-8">
          <div className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-2.5">
            <span className="truncate font-mono text-xs text-[#CBD5E1]">{activeFile.path}</span>
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-2.5 py-1 text-xs font-medium text-[#E2E8F0] hover:bg-white/10 whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Copiado
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copiar
                </>
              )}
            </button>
          </div>
          <pre className="max-h-[460px] flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed text-[#E2E8F0]">
            {activeFile.content}
          </pre>
        </div>
      </div>

      <div className="rounded-lg border border-[#E2E8F0] bg-white px-5 py-4 text-xs leading-relaxed text-[#475569]">
        <strong className="text-[#0F172A]">Nota sobre compilação nativa:</strong>{' '}
        Este ambiente executa e publica o ContactCore como aplicativo web instalável (PWA) nas 5 plataformas.
        Para gerar os instaladores nativos finais (<code className="font-mono">.apk</code>, <code className="font-mono">.ipa</code>,{' '}
        <code className="font-mono">.msi</code>, <code className="font-mono">.deb</code>, <code className="font-mono">.dmg</code>),
        abra o arquivo <code className="font-mono">ContactCore-KMP.zip</code> no Android Studio, IntelliJ IDEA ou Xcode seguindo os comandos do <code className="font-mono">README.md</code>.
      </div>
    </div>
  );
};
