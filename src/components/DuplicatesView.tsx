import React, { useState } from 'react';
import { CheckCircle2, GitMerge } from 'lucide-react';
import type { Contact, DuplicateCluster } from '../types/contact';
import { getInitials } from '../utils/contactEngine';

interface DuplicatesViewProps {
  clusters: DuplicateCluster[];
  onMergeCluster: (primaryId: string, secondaryIds: string[]) => void;
  onMergeAll: () => void;
}

const REASON_LABELS: Record<DuplicateCluster['reason'], string> = {
  email: 'E-mail idêntico',
  phone: 'Telefone semelhante',
  name: 'Nome idêntico',
};

export const DuplicatesView: React.FC<DuplicatesViewProps> = ({
  clusters,
  onMergeCluster,
  onMergeAll,
}) => {
  const [selectedPrimary, setSelectedPrimary] = useState<Record<string, string>>({});

  if (clusters.length === 0) {
    return (
      <div className="mx-auto max-w-2xl py-20 px-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#15803D]">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 font-display text-lg font-semibold text-[#0F172A]">
          Nenhuma duplicata encontrada
        </h2>
        <p className="mt-1.5 text-sm text-[#475569]">
          A análise inteligente verificou e-mails, telefones e nomes normalizados em todos os seus contatos.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#0F172A]">
            Revisão de duplicatas
          </h2>
          <p className="mt-1 text-sm text-[#475569] tabular-nums">
            {clusters.length} grupo(s) identificado(s) com possível sobreposição. Ao mesclar, telefones, etiquetas e notas são preservados.
          </p>
        </div>

        <button
          type="button"
          onClick={onMergeAll}
          className="inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
        >
          <GitMerge className="h-4 w-4" aria-hidden="true" />
          Mesclar todos ({clusters.length})
        </button>
      </div>

      <div className="space-y-4">
        {clusters.map((cluster) => {
          const primaryId = selectedPrimary[cluster.id] || cluster.contacts[0].id;
          return (
            <section
              key={cluster.id}
              className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
                <div className="text-xs text-[#475569]">
                  <span className="font-semibold text-[#0F172A]">{REASON_LABELS[cluster.reason]}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono">{cluster.matchValue}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="tabular-nums">{cluster.contacts.length} registros</span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const secondaryIds = cluster.contacts
                      .filter((c) => c.id !== primaryId)
                      .map((c) => c.id);
                    onMergeCluster(primaryId, secondaryIds);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#1D4ED8]/30 bg-white px-3 py-1.5 text-xs font-medium text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors whitespace-nowrap"
                >
                  <GitMerge className="h-3.5 w-3.5" aria-hidden="true" />
                  Mesclar grupo
                </button>
              </div>

              <div className="divide-y divide-[#E2E8F0]">
                {cluster.contacts.map((c: Contact) => {
                  const isPrimary = c.id === primaryId;
                  return (
                    <label
                      key={c.id}
                      className={`flex cursor-pointer items-center justify-between gap-4 px-5 py-3.5 transition-colors ${
                        isPrimary ? 'bg-[#EFF6FF]/40' : 'hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <input
                          type="radio"
                          name={`primary-${cluster.id}`}
                          checked={isPrimary}
                          onChange={() =>
                            setSelectedPrimary((prev) => ({ ...prev, [cluster.id]: c.id }))
                          }
                        />
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F1F5F9] text-xs font-semibold text-[#334155]">
                          {getInitials(c.fullName)}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-[#0F172A]">
                            {c.fullName}
                            {isPrimary && (
                              <span className="ml-2 text-xs font-normal text-[#1D4ED8]">
                                (principal)
                              </span>
                            )}
                          </div>
                          <div className="truncate text-xs text-[#64748B]">
                            {[c.company, c.group, c.tags.map((t) => `#${t}`).join(' ')]
                              .filter(Boolean)
                              .join(' · ') || 'Sem empresa'}
                          </div>
                        </div>
                      </div>

                      <div className="hidden text-right text-xs text-[#475569] sm:block shrink-0">
                        <div className="font-mono tabular-nums">{c.phone || '—'}</div>
                        <div className="text-[#64748B]">{c.email || '—'}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
