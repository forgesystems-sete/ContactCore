import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  Clock,
  Download,
  FileJson,
  FolderKanban,
  GitMerge,
  Layers,
  Loader2,
  LogOut,
  Menu,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type {
  AppView,
  Contact,
  ContactInput,
  ContactSortOption,
  ImportDuplicateStrategy,
  SmartFilter,
} from './types/contact';
import {
  applyImportWithStrategy,
  createContact,
  extractGroups,
  extractTags,
  filterAndSortContacts,
  findDuplicateClusters,
  formatPhoneSmart,
  getInitials,
  isContactIncomplete,
  mergeContacts,
  normalizeEmail,
} from './utils/contactEngine';
import {
  clearCachedAccessToken,
  initAuth,
  signInWithGoogleDrive,
  signOutGoogle,
} from './services/googleAuth';
import { loadContactsFromStorage, saveContactsToStorage } from './services/contactStorage';
import { SignedOutLanding } from './components/SignedOutLanding';
import { ContactDrawer } from './components/ContactDrawer';
import { ImportExportModal } from './components/ImportExportModal';
import { GoogleDriveModal } from './components/GoogleDriveModal';
import { DuplicatesView } from './components/DuplicatesView';
import { KmpExportView } from './components/KmpExportView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'error';
}

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [localMode, setLocalMode] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const storageScope = user?.uid ? `user_${user.uid}` : 'local';

  const [contacts, setContacts] = useState<Contact[]>([]);
  const [storageReady, setStorageReady] = useState(false);

  const [activeView, setActiveView] = useState<AppView>('contacts');
  const [smartFilter, setSmartFilter] = useState<SmartFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<ContactSortOption>('name_asc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Overlays
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [importExportOpen, setImportExportOpen] = useState(false);
  const [importExportTab, setImportExportTab] = useState<'import' | 'export'>('import');
  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{ ids: string[]; label: string } | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = (text: string, tone: ToastMessage['tone'] = 'info') => {
    setToast({ id: Date.now(), text, tone });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Allow direct local entry via URL param only when explicitly requested
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('local') === '1') {
      setLocalMode(true);
      setNeedsAuth(false);
      setIsCheckingAuth(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
        setNeedsAuth(false);
        setLocalMode(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setAccessToken(null);
        setIsCheckingAuth(false);
        setNeedsAuth((prev) => (localMode ? false : prev || true));
      },
    );
    return unsubscribe;
  }, [localMode]);

  // Load contacts scoped to current user / local mode
  useEffect(() => {
    if (needsAuth && !localMode) return;
    const loaded = loadContactsFromStorage(storageScope);
    setContacts(loaded);
    setSelectedIds([]);
    setStorageReady(true);
  }, [storageScope, needsAuth, localMode]);

  // Persist changes whenever contacts mutate after initial load
  useEffect(() => {
    if (!storageReady) return;
    saveContactsToStorage(storageScope, contacts);
  }, [contacts, storageScope, storageReady]);

  const handleGoogleSignIn = async (): Promise<string | null> => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await signInWithGoogleDrive();
      setUser(result.user);
      setAccessToken(result.accessToken);
      setNeedsAuth(false);
      setLocalMode(false);
      showToast('Google Drive conectado com sucesso.', 'success');
      return result.accessToken;
    } catch (err) {
      console.error('Google Sign-In error:', err);
      const message =
        'O login foi cancelado ou bloqueado pelo navegador. Permita pop-ups e tente novamente.';
      setAuthNotice(message);
      showToast(message, 'error');
      return null;
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleContinueLocal = () => {
    setLocalMode(true);
    setNeedsAuth(false);
    setAuthNotice(null);
  };

  const handleSignOut = async () => {
    clearCachedAccessToken();
    setAccessToken(null);
    setUser(null);
    setLocalMode(false);
    setNeedsAuth(true);
    setStorageReady(false);
    setContacts([]);
    setSelectedIds([]);
    try {
      await signOutGoogle();
    } catch {
      // Safe fallback when user was in offline local mode
    }
  };

  const visibleContacts = useMemo(
    () =>
      filterAndSortContacts(contacts, {
        query: searchQuery,
        filter: smartFilter,
        sortBy,
      }),
    [contacts, searchQuery, smartFilter, sortBy],
  );

  const duplicateClusters = useMemo(() => findDuplicateClusters(contacts), [contacts]);
  const groups = useMemo(() => extractGroups(contacts), [contacts]);
  const tags = useMemo(() => extractTags(contacts), [contacts]);

  const favoritesCount = useMemo(() => contacts.filter((c) => c.favorite).length, [contacts]);
  const incompleteCount = useMemo(
    () => contacts.filter((c) => isContactIncomplete(c)).length,
    [contacts],
  );
  const recentCount = useMemo(() => {
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return contacts.filter((c) => (Date.parse(c.updatedAt || c.createdAt) || 0) >= sevenDaysAgo)
      .length;
  }, [contacts]);

  const selectedContacts = useMemo(
    () => contacts.filter((c) => selectedIds.includes(c.id)),
    [contacts, selectedIds],
  );

  const allVisibleSelected =
    visibleContacts.length > 0 && visibleContacts.every((c) => selectedIds.includes(c.id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleContacts.some((c) => c.id === id)));
    } else {
      setSelectedIds((prev) =>
        Array.from(new Set([...prev, ...visibleContacts.map((c) => c.id)])),
      );
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSaveContact = (input: ContactInput, existingId?: string) => {
    const nowIso = new Date().toISOString();
    if (existingId) {
      setContacts((prev) =>
        prev.map((c) =>
          c.id === existingId
            ? {
                ...c,
                fullName: input.fullName.trim(),
                phone: formatPhoneSmart(input.phone || ''),
                secondaryPhone: formatPhoneSmart(input.secondaryPhone || ''),
                email: normalizeEmail(input.email || ''),
                company: (input.company || '').trim(),
                jobTitle: (input.jobTitle || '').trim(),
                group: (input.group || 'Pessoal').trim() || 'Pessoal',
                tags: Array.from(new Set((input.tags || []).map((t) => t.trim()).filter(Boolean))),
                notes: (input.notes || '').trim(),
                address: (input.address || '').trim(),
                birthday: (input.birthday || '').trim(),
                website: (input.website || '').trim(),
                favorite: Boolean(input.favorite),
                updatedAt: nowIso,
              }
            : c,
        ),
      );
      showToast(`Contato "${input.fullName.trim()}" atualizado.`, 'success');
    } else {
      const created = createContact({ ...input, source: 'manual' }, nowIso);
      setContacts((prev) => [created, ...prev]);
      showToast(`Contato "${created.fullName}" criado.`, 'success');
    }
    setDrawerOpen(false);
    setEditingContact(null);
  };

  const handleToggleFavorite = (id: string) => {
    const nowIso = new Date().toISOString();
    setContacts((prev) =>
      prev.map((c) => (c.id === id ? { ...c, favorite: !c.favorite, updatedAt: nowIso } : c)),
    );
  };

  const handleImportContacts = (
    incoming: Contact[],
    strategy: ImportDuplicateStrategy,
    originLabel?: string,
  ) => {
    const { next, added, merged, skipped } = applyImportWithStrategy(contacts, incoming, strategy);
    setContacts(next);
    setActiveView('contacts');
    const summaryParts: string[] = [];
    if (added > 0) summaryParts.push(`${added} adicionado(s)`);
    if (merged > 0) summaryParts.push(`${merged} mesclado(s)`);
    if (skipped > 0) summaryParts.push(`${skipped} ignorado(s)`);
    const prefix = originLabel ? `Importado de "${originLabel}": ` : 'Importação concluída: ';
    showToast(`${prefix}${summaryParts.join(', ')}.`, 'success');
  };

  const handleMergeCluster = (primaryId: string, secondaryIds: string[]) => {
    setContacts((prev) => {
      const primary = prev.find((c) => c.id === primaryId);
      if (!primary) return prev;
      let merged = primary;
      for (const secId of secondaryIds) {
        const secondary = prev.find((c) => c.id === secId);
        if (secondary) {
          merged = mergeContacts(merged, secondary);
        }
      }
      const removeSet = new Set(secondaryIds);
      return prev
        .filter((c) => !removeSet.has(c.id))
        .map((c) => (c.id === primaryId ? merged : c));
    });
    setSelectedIds([]);
    showToast('Contatos duplicados mesclados sem perda de dados.', 'success');
  };

  const handleMergeAllDuplicates = () => {
    setContacts((prev) => {
      let current = [...prev];
      const clusters = findDuplicateClusters(current);
      for (const cluster of clusters) {
        const present = cluster.contacts
          .map((c) => current.find((item) => item.id === c.id))
          .filter((item): item is Contact => Boolean(item));
        if (present.length < 2) continue;
        let merged = present[0];
        for (let i = 1; i < present.length; i++) {
          merged = mergeContacts(merged, present[i]);
        }
        const removeIds = new Set(present.slice(1).map((c) => c.id));
        current = current
          .filter((c) => !removeIds.has(c.id))
          .map((c) => (c.id === merged.id ? merged : c));
      }
      return current;
    });
    setSelectedIds([]);
    showToast('Todas as duplicatas foram mescladas.', 'success');
  };

  const handleExecuteDelete = () => {
    if (!confirmDelete) return;
    const removeSet = new Set(confirmDelete.ids);
    setContacts((prev) => prev.filter((c) => !removeSet.has(c.id)));
    setSelectedIds((prev) => prev.filter((id) => !removeSet.has(id)));
    if (editingContact && removeSet.has(editingContact.id)) {
      setDrawerOpen(false);
      setEditingContact(null);
    }
    showToast(`${confirmDelete.ids.length} contato(s) removido(s).`, 'info');
    setConfirmDelete(null);
  };

  const handleBulkFavorite = () => {
    if (selectedIds.length === 0) return;
    const idSet = new Set(selectedIds);
    const nowIso = new Date().toISOString();
    setContacts((prev) =>
      prev.map((c) => (idSet.has(c.id) ? { ...c, favorite: true, updatedAt: nowIso } : c)),
    );
    showToast(`${selectedIds.length} contato(s) marcado(s) como favorito.`, 'success');
  };

  const openImportModal = (tab: 'import' | 'export') => {
    setImportExportTab(tab);
    setImportExportOpen(true);
  };

  const selectFilter = (filter: SmartFilter) => {
    setActiveView('contacts');
    setSmartFilter(filter);
    setMobileMenuOpen(false);
  };

  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <div className="flex items-center gap-3 text-sm text-[#475569]">
          <Loader2 className="h-5 w-5 animate-spin text-[#1D4ED8]" aria-hidden="true" />
          <span>Verificando sessão...</span>
        </div>
      </div>
    );
  }

  if (needsAuth && !localMode) {
    return (
      <SignedOutLanding
        onSignIn={() => void handleGoogleSignIn()}
        onContinueLocal={handleContinueLocal}
        isSigningIn={isSigningIn}
        notice={authNotice}
      />
    );
  }

  const filterTitle =
    activeView === 'duplicates'
      ? 'Duplicatas'
      : activeView === 'kmp'
        ? 'Kotlin Multiplatform'
        : smartFilter === 'all'
          ? 'Todos os contatos'
          : smartFilter === 'favorites'
            ? 'Favoritos'
            : smartFilter === 'incomplete'
              ? 'Cadastro incompleto'
              : smartFilter === 'recent'
                ? 'Atualizados recentemente'
                : smartFilter.startsWith('group:')
                  ? smartFilter.slice(6)
                  : `#${smartFilter.slice(4)}`;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#F1F5F9] text-[#0F172A]">
      <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-[#E2E8F0]">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/icon.svg"
            alt=""
            className="h-7 w-7 rounded-md shrink-0"
            referrerPolicy="no-referrer"
          />
          <span className="font-display text-base font-bold tracking-tight text-[#0F172A] truncate">
            ContactCore
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Fechar menu"
          className="rounded-lg p-1 text-[#64748B] hover:bg-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6" aria-label="Navegação principal">
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => selectFilter('all')}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              activeView === 'contacts' && smartFilter === 'all'
                ? 'bg-white text-[#1D4ED8] shadow-sm'
                : 'text-[#334155] hover:bg-white/70'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
              Todos os contatos
            </span>
            <span className="font-mono text-xs tabular-nums text-[#64748B]">{contacts.length}</span>
          </button>

          <button
            type="button"
            onClick={() => selectFilter('favorites')}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              activeView === 'contacts' && smartFilter === 'favorites'
                ? 'bg-white text-[#1D4ED8] shadow-sm'
                : 'text-[#334155] hover:bg-white/70'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Star className="h-4 w-4 shrink-0" aria-hidden="true" />
              Favoritos
            </span>
            <span className="font-mono text-xs tabular-nums text-[#64748B]">{favoritesCount}</span>
          </button>

          <button
            type="button"
            onClick={() => selectFilter('recent')}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              activeView === 'contacts' && smartFilter === 'recent'
                ? 'bg-white text-[#1D4ED8] shadow-sm'
                : 'text-[#334155] hover:bg-white/70'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              Recentes
            </span>
            <span className="font-mono text-xs tabular-nums text-[#64748B]">{recentCount}</span>
          </button>

          <button
            type="button"
            onClick={() => selectFilter('incomplete')}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              activeView === 'contacts' && smartFilter === 'incomplete'
                ? 'bg-white text-[#1D4ED8] shadow-sm'
                : 'text-[#334155] hover:bg-white/70'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              Incompletos
            </span>
            <span className="font-mono text-xs tabular-nums text-[#64748B]">
              {incompleteCount}
            </span>
          </button>
        </div>

        <div className="space-y-0.5">
          <div className="px-3 pb-1 text-xs font-medium text-[#64748B]">Ferramentas</div>
          <button
            type="button"
            onClick={() => {
              setActiveView('duplicates');
              setMobileMenuOpen(false);
            }}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              activeView === 'duplicates'
                ? 'bg-white text-[#1D4ED8] shadow-sm'
                : 'text-[#334155] hover:bg-white/70'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <GitMerge className="h-4 w-4 shrink-0" aria-hidden="true" />
              Duplicatas
            </span>
            <span
              className={`font-mono text-xs tabular-nums ${
                duplicateClusters.length > 0 ? 'font-semibold text-[#B45309]' : 'text-[#64748B]'
              }`}
            >
              {duplicateClusters.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDriveModalOpen(true);
              setMobileMenuOpen(false);
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#334155] transition-colors hover:bg-white/70"
          >
            <FolderKanban className="h-4 w-4 shrink-0" aria-hidden="true" />
            Google Drive
          </button>

          <button
            type="button"
            onClick={() => {
              openImportModal('import');
              setMobileMenuOpen(false);
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#334155] transition-colors hover:bg-white/70"
          >
            <FileJson className="h-4 w-4 shrink-0" aria-hidden="true" />
            Importar / Exportar JSON
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveView('kmp');
              setMobileMenuOpen(false);
            }}
            className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              activeView === 'kmp'
                ? 'bg-white text-[#1D4ED8] shadow-sm'
                : 'text-[#334155] hover:bg-white/70'
            }`}
          >
            <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
            Kotlin Multiplatform
          </button>
        </div>

        {groups.length > 0 && (
          <div className="space-y-0.5">
            <div className="px-3 pb-1 text-xs font-medium text-[#64748B]">Grupos</div>
            {groups.map((g) => (
              <button
                key={g.name}
                type="button"
                onClick={() => selectFilter(`group:${g.name}`)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-sm transition-colors ${
                  activeView === 'contacts' && smartFilter === `group:${g.name}`
                    ? 'bg-white font-medium text-[#1D4ED8] shadow-sm'
                    : 'text-[#475569] hover:bg-white/70 hover:text-[#0F172A]'
                }`}
              >
                <span className="truncate">{g.name}</span>
                <span className="font-mono text-xs tabular-nums text-[#64748B]">{g.count}</span>
              </button>
            ))}
          </div>
        )}

        {tags.length > 0 && (
          <div className="space-y-0.5">
            <div className="px-3 pb-1 text-xs font-medium text-[#64748B]">Etiquetas</div>
            {tags.slice(0, 8).map((t) => (
              <button
                key={t.name}
                type="button"
                onClick={() => selectFilter(`tag:${t.name}`)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-sm transition-colors ${
                  activeView === 'contacts' && smartFilter === `tag:${t.name}`
                    ? 'bg-white font-medium text-[#1D4ED8] shadow-sm'
                    : 'text-[#475569] hover:bg-white/70 hover:text-[#0F172A]'
                }`}
              >
                <span className="truncate">#{t.name}</span>
                <span className="font-mono text-xs tabular-nums text-[#64748B]">{t.count}</span>
              </button>
            ))}
          </div>
        )}
      </nav>

      <div className="border-t border-[#E2E8F0] px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-[#0F172A]">
              {user ? user.displayName || user.email : 'Modo local'}
            </div>
            <div className="truncate text-[11px] text-[#64748B]">
              {accessToken ? 'Google Drive conectado' : 'Armazenamento neste dispositivo'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            aria-label="Sair da conta"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-white hover:text-[#0F172A] shrink-0"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-[#F8FAFC]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[#E2E8F0] lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu de navegação"
        >
          <div
            className="fixed inset-0 bg-[#0F172A]/30"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-[#E2E8F0] shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu de navegação"
              className="rounded-lg p-2 text-[#475569] hover:bg-[#F1F5F9] lg:hidden shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate font-display text-lg font-semibold text-[#0F172A]">
              {filterTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => openImportModal('export')}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] transition-colors hover:bg-[#F1F5F9] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
              Exportar JSON
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingContact(null);
                setDrawerOpen(true);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] whitespace-nowrap shrink-0 ${
                activeView === 'contacts'
                  ? 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]'
                  : 'border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F1F5F9]'
              }`}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Novo contato
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          {activeView === 'duplicates' ? (
            <DuplicatesView
              clusters={duplicateClusters}
              onMergeCluster={handleMergeCluster}
              onMergeAll={handleMergeAllDuplicates}
            />
          ) : activeView === 'kmp' ? (
            <KmpExportView contacts={contacts} />
          ) : (
            <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 space-y-4">
              {/* Search & Sort Toolbar */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search
                    className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#94A3B8]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar nome, telefone, e-mail..."
                    aria-label="Buscar contatos"
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white pl-9 pr-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                  />
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <label htmlFor="sort-contacts" className="text-xs text-[#64748B] whitespace-nowrap">
                    Ordenar:
                  </label>
                  <select
                    id="sort-contacts"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as ContactSortOption)}
                    className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                  >
                    <option value="name_asc">Nome (A–Z)</option>
                    <option value="name_desc">Nome (Z–A)</option>
                    <option value="updated_desc">Mais recentes</option>
                    <option value="company_asc">Empresa (A–Z)</option>
                    <option value="completeness_asc">Menos completos</option>
                  </select>
                </div>
              </div>

              {/* Bulk Selection Toolbar */}
              {selectedIds.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#1D4ED8]/25 bg-[#EFF6FF] px-4 py-2.5 text-xs">
                  <span className="font-medium text-[#1E3A8A] tabular-nums">
                    {selectedIds.length} contato(s) selecionado(s)
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openImportModal('export')}
                      className="rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 font-medium text-[#0F172A] hover:bg-[#F8FAFC] whitespace-nowrap"
                    >
                      Exportar JSON
                    </button>
                    <button
                      type="button"
                      onClick={handleBulkFavorite}
                      className="rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 font-medium text-[#0F172A] hover:bg-[#F8FAFC] whitespace-nowrap"
                    >
                      Favoritar
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({
                          ids: selectedIds,
                          label: `${selectedIds.length} contato(s) selecionado(s)`,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-md bg-[#DC2626] px-3 py-1.5 font-medium text-white hover:bg-[#B91C1C] whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Excluir
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedIds([])}
                      className="px-2 py-1.5 text-[#475569] hover:text-[#0F172A]"
                    >
                      Limpar
                    </button>
                  </div>
                </div>
              )}

              {/* Duplicate alert inline bar */}
              {duplicateClusters.length > 0 && activeView === 'contacts' && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#F59E0B]/30 bg-[#FFFBEB] px-4 py-2.5 text-xs text-[#92400E]">
                  <span className="tabular-nums">
                    <strong>{duplicateClusters.length}</strong> possível(is) grupo(s) de duplicatas detectado(s).
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveView('duplicates')}
                    className="font-semibold text-[#B45309] underline-offset-2 hover:underline whitespace-nowrap"
                  >
                    Revisar e mesclar
                  </button>
                </div>
              )}

              {/* Empty State (no contacts yet) */}
              {contacts.length === 0 ? (
                <div className="rounded-xl border border-[#E2E8F0] bg-white px-6 py-16 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
                    <Users className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h2 className="mt-4 font-display text-lg font-semibold text-[#0F172A]">
                    Sua agenda ContactCore está vazia
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-[#475569]">
                    Importe os contatos do seu projeto no Google Drive, carregue um arquivo JSON / CSV / vCard ou cadastre o primeiro contato manualmente.
                  </p>
                  <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setDriveModalOpen(true)}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
                    >
                      <FolderKanban className="h-4 w-4" aria-hidden="true" />
                      Importar do Google Drive
                    </button>
                    <button
                      type="button"
                      onClick={() => openImportModal('import')}
                      className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-medium text-[#0F172A] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap"
                    >
                      <Upload className="h-4 w-4 text-[#475569]" aria-hidden="true" />
                      Importar JSON / CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingContact(null);
                        setDrawerOpen(true);
                      }}
                      className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2.5 text-sm font-medium text-[#0F172A] hover:bg-[#F1F5F9] transition-colors whitespace-nowrap"
                    >
                      <Plus className="h-4 w-4 text-[#475569]" aria-hidden="true" />
                      Novo contato
                    </button>
                  </div>
                </div>
              ) : visibleContacts.length === 0 ? (
                <div className="rounded-xl border border-[#E2E8F0] bg-white px-6 py-14 text-center">
                  <h2 className="text-base font-semibold text-[#0F172A]">
                    Nenhum contato corresponde ao filtro atual
                  </h2>
                  <p className="mt-1 text-sm text-[#64748B]">
                    Tente ajustar a busca ou limpar o filtro selecionado.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSmartFilter('all');
                    }}
                    className="mt-4 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9]"
                  >
                    Limpar filtros
                  </button>
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
                  {/* Desktop table */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                        <tr>
                          <th className="w-10 px-4 py-2.5">
                            <input
                              type="checkbox"
                              checked={allVisibleSelected}
                              onChange={toggleSelectAllVisible}
                              aria-label="Selecionar todos os contatos visíveis"
                            />
                          </th>
                          <th className="px-3 py-2.5">Nome</th>
                          <th className="px-3 py-2.5">Telefone</th>
                          <th className="px-3 py-2.5">E-mail</th>
                          <th className="px-3 py-2.5">Grupo / Empresa</th>
                          <th className="w-24 px-4 py-2.5 text-right">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {visibleContacts.map((contact) => {
                          const selected = selectedIds.includes(contact.id);
                          return (
                            <tr
                              key={contact.id}
                              className={`transition-colors ${
                                selected ? 'bg-[#EFF6FF]/40' : 'hover:bg-[#F8FAFC]'
                              }`}
                            >
                              <td className="px-4 py-2.5">
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  onChange={() => toggleSelectOne(contact.id)}
                                  aria-label={`Selecionar ${contact.fullName}`}
                                />
                              </td>
                              <td className="px-3 py-2.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingContact(contact);
                                    setDrawerOpen(true);
                                  }}
                                  className="flex items-center gap-3 text-left group min-w-0"
                                >
                                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-xs font-semibold text-[#1D4ED8]">
                                    {getInitials(contact.fullName)}
                                  </span>
                                  <span className="min-w-0">
                                    <span className="block truncate font-medium text-[#0F172A] group-hover:text-[#1D4ED8]">
                                      {contact.fullName}
                                    </span>
                                    {contact.tags.length > 0 && (
                                      <span className="block truncate text-xs text-[#64748B]">
                                        {contact.tags.slice(0, 3).map((t) => `#${t}`).join(' · ')}
                                      </span>
                                    )}
                                  </span>
                                </button>
                              </td>
                              <td className="px-3 py-2.5 font-mono text-xs tabular-nums text-[#334155] whitespace-nowrap">
                                {contact.phone || '—'}
                              </td>
                              <td className="px-3 py-2.5 text-xs text-[#475569] max-w-[220px] truncate">
                                {contact.email || '—'}
                              </td>
                              <td className="px-3 py-2.5 text-xs text-[#475569] max-w-[200px] truncate">
                                {contact.company ? (
                                  <>
                                    <span className="text-[#0F172A]">{contact.company}</span>
                                    <span aria-hidden="true"> · </span>
                                    <span>{contact.group}</span>
                                  </>
                                ) : (
                                  contact.group
                                )}
                              </td>
                              <td className="px-4 py-2.5 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleFavorite(contact.id)}
                                  aria-label={
                                    contact.favorite
                                      ? `Remover ${contact.fullName} dos favoritos`
                                      : `Adicionar ${contact.fullName} aos favoritos`
                                  }
                                  className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[#F1F5F9] hover:text-[#B45309]"
                                >
                                  <Star
                                    className={`h-4 w-4 ${
                                      contact.favorite ? 'fill-[#B45309] text-[#B45309]' : ''
                                    }`}
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmDelete({
                                      ids: [contact.id],
                                      label: contact.fullName,
                                    })
                                  }
                                  aria-label={`Excluir ${contact.fullName}`}
                                  className="ml-1 rounded-md p-1.5 text-[#94A3B8] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile stacked list */}
                  <ul className="divide-y divide-[#E2E8F0] md:hidden">
                    {visibleContacts.map((contact) => (
                      <li key={contact.id} className="flex items-center justify-between gap-3 px-4 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingContact(contact);
                            setDrawerOpen(true);
                          }}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-xs font-semibold text-[#1D4ED8]">
                            {getInitials(contact.fullName)}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium text-[#0F172A]">
                              {contact.fullName}
                            </span>
                            <span className="block truncate font-mono text-xs tabular-nums text-[#64748B]">
                              {contact.phone || contact.email || contact.group}
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleFavorite(contact.id)}
                          aria-label={
                            contact.favorite
                              ? `Remover ${contact.fullName} dos favoritos`
                              : `Favoritar ${contact.fullName}`
                          }
                          className="rounded-lg p-2 text-[#94A3B8]"
                        >
                          <Star
                            className={`h-4 w-4 ${
                              contact.favorite ? 'fill-[#B45309] text-[#B45309]' : ''
                            }`}
                          />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {contacts.length > 0 && (
                <div className="flex items-center justify-between text-xs text-[#64748B] px-1 tabular-nums">
                  <span>
                    Exibindo {visibleContacts.length} de {contacts.length} contato(s)
                  </span>
                  <span className="hidden sm:inline">
                    Android · iOS · Windows · Linux · macOS
                  </span>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Drawers & Modals */}
      <ContactDrawer
        open={drawerOpen}
        contact={editingContact}
        onClose={() => {
          setDrawerOpen(false);
          setEditingContact(null);
        }}
        onSave={handleSaveContact}
        onRequestDelete={(contact) =>
          setConfirmDelete({ ids: [contact.id], label: contact.fullName })
        }
      />

      <ImportExportModal
        open={importExportOpen}
        initialTab={importExportTab}
        contacts={contacts}
        selectedContacts={selectedContacts}
        onClose={() => setImportExportOpen(false)}
        onImport={(incoming, strategy) => handleImportContacts(incoming, strategy)}
      />

      <GoogleDriveModal
        open={driveModalOpen}
        accessToken={accessToken}
        isSigningIn={isSigningIn}
        existingContacts={contacts}
        onClose={() => setDriveModalOpen(false)}
        onRequestGoogleSignIn={handleGoogleSignIn}
        onImport={(incoming, strategy, sourceFileName) =>
          handleImportContacts(incoming, strategy, sourceFileName)
        }
      />

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Excluir contato(s)"
        description={
          confirmDelete
            ? `Tem certeza de que deseja remover ${confirmDelete.label}? Essa ação não pode ser desfeita (faça um backup JSON antes se desejar).`
            : ''
        }
        confirmLabel="Excluir"
        destructive
        onConfirm={handleExecuteDelete}
        onCancel={() => setConfirmDelete(null)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 right-4 z-50 flex max-w-sm items-center gap-2.5 rounded-lg border px-4 py-3 text-sm shadow-lg ${
            toast.tone === 'success'
              ? 'border-[#16A34A]/25 bg-[#F0FDF4] text-[#166534]'
              : toast.tone === 'error'
                ? 'border-[#DC2626]/25 bg-[#FEF2F2] text-[#991B1B]'
                : 'border-[#CBD5E1] bg-white text-[#0F172A]'
          }`}
        >
          <span className="leading-snug">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Fechar notificação"
            className="text-current/60 hover:text-current"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <OfflineBanner />
    </div>
  );
}
