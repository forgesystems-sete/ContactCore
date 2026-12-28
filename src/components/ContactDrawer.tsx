import React, { useEffect, useState } from 'react';
import {
  Building2,
  Calendar,
  Globe,
  Mail,
  MapPin,
  Phone,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { Contact, ContactInput } from '../types/contact';
import {
  DEFAULT_GROUPS,
  computeCompleteness,
  formatPhoneSmart,
  getInitials,
  validateContactInput,
} from '../utils/contactEngine';

interface ContactDrawerProps {
  open: boolean;
  contact: Contact | null; // null = creating new contact
  onClose: () => void;
  onSave: (input: ContactInput, existingId?: string) => void;
  onRequestDelete?: (contact: Contact) => void;
}

const SOURCE_LABELS: Record<Contact['source'], string> = {
  manual: 'Cadastro manual',
  json: 'Importação JSON',
  csv: 'Importação CSV',
  vcard: 'Importação vCard',
  google_drive: 'Google Drive',
};

function buildInitialDraft(contact: Contact | null): ContactInput {
  if (!contact) {
    return {
      fullName: '',
      phone: '',
      secondaryPhone: '',
      email: '',
      company: '',
      jobTitle: '',
      group: 'Pessoal',
      tags: [],
      notes: '',
      address: '',
      birthday: '',
      website: '',
      favorite: false,
      source: 'manual',
    };
  }
  return {
    fullName: contact.fullName,
    phone: contact.phone,
    secondaryPhone: contact.secondaryPhone,
    email: contact.email,
    company: contact.company,
    jobTitle: contact.jobTitle,
    group: contact.group,
    tags: [...contact.tags],
    notes: contact.notes,
    address: contact.address,
    birthday: contact.birthday,
    website: contact.website,
    favorite: contact.favorite,
    source: contact.source,
  };
}

export const ContactDrawer: React.FC<ContactDrawerProps> = ({
  open,
  contact,
  onClose,
  onSave,
  onRequestDelete,
}) => {
  const [draft, setDraft] = useState<ContactInput>(() => buildInitialDraft(contact));
  const [tagInput, setTagInput] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      setDraft(buildInitialDraft(contact));
      setTagInput('');
      setErrors({});
    }
  }, [open, contact]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isEditing = Boolean(contact);
  const completeness = contact ? computeCompleteness({ ...contact, ...draft, tags: draft.tags || [] }) : null;

  const updateField = <K extends keyof ContactInput>(field: K, value: ContactInput[K]) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleAddTag = () => {
    const clean = tagInput.trim();
    if (!clean) return;
    const current = draft.tags || [];
    if (!current.includes(clean) && current.length < 12) {
      updateField('tags', [...current, clean]);
    }
    setTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    updateField(
      'tags',
      (draft.tags || []).filter((t) => t !== tagToRemove),
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateContactInput(draft);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }
    onSave(draft, contact?.id);
  };

  const phoneHref = draft.phone?.trim() ? `tel:${draft.phone.replace(/[^\d+]/g, '')}` : null;
  const emailHref = draft.email?.trim() ? `mailto:${draft.email.trim()}` : null;

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-[#0F172A]/30"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-contact-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[#E2E8F0] bg-white shadow-xl">
        <div className="flex items-center justify-between gap-4 border-b border-[#E2E8F0] px-6 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] font-display text-sm font-semibold text-[#1D4ED8]">
              {getInitials(draft.fullName || '?')}
            </div>
            <div className="min-w-0">
              <h2 id="drawer-contact-title" className="truncate text-base font-semibold text-[#0F172A]">
                {isEditing ? contact?.fullName : 'Novo contato'}
              </h2>
              {isEditing && contact && (
                <p className="text-xs text-[#64748B]">
                  {SOURCE_LABELS[contact.source]}
                  {completeness ? ` · ${completeness.percent}% completo` : ''}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => updateField('favorite', !draft.favorite)}
              aria-label={draft.favorite ? 'Remover dos favoritos' : 'Marcar como favorito'}
              aria-pressed={Boolean(draft.favorite)}
              className={`rounded-lg p-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                draft.favorite
                  ? 'bg-[#FEF3C7] text-[#B45309]'
                  : 'text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
              }`}
            >
              <Star className={`h-4 w-4 ${draft.favorite ? 'fill-[#B45309]' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar painel do contato"
              className="rounded-lg p-2 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {isEditing && (phoneHref || emailHref) && (
          <div className="flex items-center gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-2.5">
            {phoneHref && (
              <a
                href={phoneHref}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap"
              >
                <Phone className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
                Ligar
              </a>
            )}
            {emailHref && (
              <a
                href={emailHref}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap"
              >
                <Mail className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
                Enviar e-mail
              </a>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden" noValidate>
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            <div>
              <label htmlFor="contact-fullName" className="block text-xs font-medium text-[#334155]">
                Nome completo *
              </label>
              <input
                id="contact-fullName"
                type="text"
                value={draft.fullName}
                onChange={(e) => updateField('fullName', e.target.value)}
                placeholder="Ex: Ana Paula Ferreira"
                autoFocus={!isEditing}
                className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 ${
                  errors.fullName
                    ? 'border-[#DC2626] focus:ring-[#DC2626]/20'
                    : 'border-[#CBD5E1] focus:border-[#1D4ED8] focus:ring-[#1D4ED8]/15'
                }`}
              />
              {errors.fullName && (
                <p role="alert" className="mt-1 text-xs text-[#DC2626]">
                  {errors.fullName}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="contact-phone" className="block text-xs font-medium text-[#334155]">
                  Telefone principal
                </label>
                <input
                  id="contact-phone"
                  type="tel"
                  value={draft.phone || ''}
                  onChange={(e) => updateField('phone', e.target.value)}
                  onBlur={() => updateField('phone', formatPhoneSmart(draft.phone || ''))}
                  placeholder="(11) 98765-4321"
                  className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] placeholder:font-sans placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 ${
                    errors.phone
                      ? 'border-[#DC2626] focus:ring-[#DC2626]/20'
                      : 'border-[#CBD5E1] focus:border-[#1D4ED8] focus:ring-[#1D4ED8]/15'
                  }`}
                />
                {errors.phone && (
                  <p role="alert" className="mt-1 text-xs text-[#DC2626]">
                    {errors.phone}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="contact-secondaryPhone" className="block text-xs font-medium text-[#334155]">
                  Telefone secundário
                </label>
                <input
                  id="contact-secondaryPhone"
                  type="tel"
                  value={draft.secondaryPhone || ''}
                  onChange={(e) => updateField('secondaryPhone', e.target.value)}
                  onBlur={() =>
                    updateField('secondaryPhone', formatPhoneSmart(draft.secondaryPhone || ''))
                  }
                  placeholder="(11) 3456-7890"
                  className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] placeholder:font-sans placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                />
              </div>
            </div>

            <div>
              <label htmlFor="contact-email" className="block text-xs font-medium text-[#334155]">
                E-mail
              </label>
              <input
                id="contact-email"
                type="email"
                value={draft.email || ''}
                onChange={(e) => updateField('email', e.target.value)}
                placeholder="nome@empresa.com.br"
                className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 ${
                  errors.email
                    ? 'border-[#DC2626] focus:ring-[#DC2626]/20'
                    : 'border-[#CBD5E1] focus:border-[#1D4ED8] focus:ring-[#1D4ED8]/15'
                }`}
              />
              {errors.email && (
                <p role="alert" className="mt-1 text-xs text-[#DC2626]">
                  {errors.email}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="contact-company" className="block text-xs font-medium text-[#334155]">
                  Empresa
                </label>
                <div className="relative mt-1.5">
                  <Building2
                    className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#94A3B8]"
                    aria-hidden="true"
                  />
                  <input
                    id="contact-company"
                    type="text"
                    value={draft.company || ''}
                    onChange={(e) => updateField('company', e.target.value)}
                    placeholder="Nome da empresa"
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white pl-9 pr-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="contact-jobTitle" className="block text-xs font-medium text-[#334155]">
                  Cargo
                </label>
                <input
                  id="contact-jobTitle"
                  type="text"
                  value={draft.jobTitle || ''}
                  onChange={(e) => updateField('jobTitle', e.target.value)}
                  placeholder="Ex: Engenheiro de Software"
                  className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="contact-group" className="block text-xs font-medium text-[#334155]">
                  Grupo
                </label>
                <select
                  id="contact-group"
                  value={draft.group || 'Pessoal'}
                  onChange={(e) => updateField('group', e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                >
                  {DEFAULT_GROUPS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                  {draft.group && !DEFAULT_GROUPS.includes(draft.group as (typeof DEFAULT_GROUPS)[number]) && (
                    <option value={draft.group}>{draft.group}</option>
                  )}
                </select>
              </div>

              <div>
                <label htmlFor="contact-birthday" className="block text-xs font-medium text-[#334155]">
                  Aniversário
                </label>
                <div className="relative mt-1.5">
                  <Calendar
                    className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#94A3B8]"
                    aria-hidden="true"
                  />
                  <input
                    id="contact-birthday"
                    type="date"
                    value={draft.birthday || ''}
                    onChange={(e) => updateField('birthday', e.target.value)}
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white pl-9 pr-3 py-2 text-sm tabular-nums text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                  />
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="contact-tag-input" className="block text-xs font-medium text-[#334155]">
                Etiquetas
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="contact-tag-input"
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                  placeholder="Adicionar etiqueta e pressionar Enter"
                  className="flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                />
                <button
                  type="button"
                  onClick={handleAddTag}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Adicionar
                </button>
              </div>
              {(draft.tags || []).length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-[#475569]">
                  {(draft.tags || []).map((tag) => (
                    <span key={tag} className="inline-flex items-center gap-1">
                      <span className="font-medium text-[#334155]">#{tag}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        aria-label={`Remover etiqueta ${tag}`}
                        className="text-[#94A3B8] hover:text-[#DC2626]"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="contact-address" className="block text-xs font-medium text-[#334155]">
                Endereço
              </label>
              <div className="relative mt-1.5">
                <MapPin
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#94A3B8]"
                  aria-hidden="true"
                />
                <input
                  id="contact-address"
                  type="text"
                  value={draft.address || ''}
                  onChange={(e) => updateField('address', e.target.value)}
                  placeholder="Rua, cidade, estado"
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white pl-9 pr-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                />
              </div>
            </div>

            <div>
              <label htmlFor="contact-website" className="block text-xs font-medium text-[#334155]">
                Site ou LinkedIn
              </label>
              <div className="relative mt-1.5">
                <Globe
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#94A3B8]"
                  aria-hidden="true"
                />
                <input
                  id="contact-website"
                  type="text"
                  value={draft.website || ''}
                  onChange={(e) => updateField('website', e.target.value)}
                  placeholder="https://empresa.com.br"
                  className={`w-full rounded-lg border bg-white pl-9 pr-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 ${
                    errors.website
                      ? 'border-[#DC2626] focus:ring-[#DC2626]/20'
                      : 'border-[#CBD5E1] focus:border-[#1D4ED8] focus:ring-[#1D4ED8]/15'
                  }`}
                />
              </div>
              {errors.website && (
                <p role="alert" className="mt-1 text-xs text-[#DC2626]">
                  {errors.website}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="contact-notes" className="block text-xs font-medium text-[#334155]">
                Observações
              </label>
              <textarea
                id="contact-notes"
                rows={4}
                value={draft.notes || ''}
                onChange={(e) => updateField('notes', e.target.value)}
                placeholder="Contexto do contato, projetos em comum, preferências..."
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 resize-y"
              />
            </div>

            {isEditing && completeness && completeness.missing.length > 0 && (
              <div className="border-t border-[#E2E8F0] pt-4 text-xs text-[#64748B]">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-medium text-[#475569]">Completude do cadastro</span>
                  <span className="font-mono tabular-nums text-[#0F172A]">{completeness.percent}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                  <div
                    className="h-full rounded-full bg-[#1D4ED8] transition-all"
                    style={{ width: `${completeness.percent}%` }}
                  />
                </div>
                <p className="mt-1.5">Campos pendentes: {completeness.missing.join(' · ')}</p>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
            {isEditing && contact && onRequestDelete ? (
              <button
                type="button"
                onClick={() => onRequestDelete(contact)}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-[#DC2626] hover:bg-[#FEF2F2] transition-colors whitespace-nowrap"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Excluir
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                {isEditing ? 'Salvar alterações' : 'Criar contato'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
