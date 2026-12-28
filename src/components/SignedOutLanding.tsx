import React from 'react';
import { AlertCircle, ArrowRight, FileJson, FolderKanban, Layers, ShieldCheck } from 'lucide-react';
import { GoogleSignInButton } from './GoogleSignInButton';

interface SignedOutLandingProps {
  onSignIn: () => void;
  onContinueLocal: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

export const SignedOutLanding: React.FC<SignedOutLandingProps> = ({
  onSignIn,
  onContinueLocal,
  isSigningIn,
  notice,
}) => {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="w-full border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <img
              src="/icon.svg"
              alt=""
              className="h-7 w-7 rounded-md shrink-0"
              referrerPolicy="no-referrer"
            />
            <span className="font-display text-lg font-bold tracking-tight text-[#0F172A]">
              ContactCore
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onContinueLocal}
              className="text-sm font-medium text-[#475569] hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              Usar modo local
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-6 py-12 lg:py-20">
        <div className="grid w-full grid-cols-1 items-stretch gap-12 lg:grid-cols-12">
          <div className="flex flex-col justify-center lg:col-span-7">
            <h1 className="font-display text-4xl font-bold leading-[1.12] tracking-tight text-[#0F172A] sm:text-5xl [text-wrap:balance]">
              Sua agenda de contatos unificada, inteligente e portátil.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#475569]">
              Conecte sua conta Google para localizar e importar o projeto de agenda do seu{' '}
              <strong className="font-medium text-[#0F172A]">Google Drive</strong> com leitura segura,
              organize contatos com detecção automática de duplicatas, importe ou exporte em{' '}
              <strong className="font-medium text-[#0F172A]">JSON</strong> e leve a mesma base para
              Android, iOS, Windows, Linux e macOS.
            </p>

            {notice && (
              <div
                role="alert"
                className="mt-6 flex max-w-xl items-start gap-2.5 rounded-lg border border-[#DC2626]/25 bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{notice}</span>
              </div>
            )}

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <GoogleSignInButton
                onClick={onSignIn}
                isLoading={isSigningIn}
                label="Conectar Google Drive"
              />
              <button
                type="button"
                onClick={onContinueLocal}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-5 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] whitespace-nowrap shrink-0"
              >
                Abrir modo local (JSON)
                <ArrowRight className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-6 flex items-center gap-2 text-xs text-[#64748B]">
              <ShieldCheck className="h-4 w-4 text-[#475569] shrink-0" aria-hidden="true" />
              <span>
                Acesso somente leitura ao Google Drive mediante sua permissão. Nenhum arquivo na nuvem é alterado.
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-center lg:col-span-5">
            <div className="rounded-xl border border-[#E2E8F0] bg-white divide-y divide-[#E2E8F0]">
              <div className="p-6">
                <div className="flex items-start gap-3.5">
                  <FolderKanban className="mt-0.5 h-5 w-5 text-[#1D4ED8] shrink-0" aria-hidden="true" />
                  <div>
                    <h2 className="text-sm font-semibold text-[#0F172A]">
                      Importação direta do Google Drive
                    </h2>
                    <p className="mt-1 text-sm leading-relaxed text-[#475569]">
                      Navegue pelas pastas do seu projeto e importe arquivos JSON, CSV, vCard,
                      Planilhas Google ou documentos de texto.
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-6">
                <div className="flex items-start gap-3.5">
                  <FileJson className="mt-0.5 h-5 w-5 text-[#1D4ED8] shrink-0" aria-hidden="true" />
                  <div>
                    <h2 className="text-sm font-semibold text-[#0F172A]">
                      JSON, CSV e vCard com mesclagem inteligente
                    </h2>
                    <p className="mt-1 text-sm leading-relaxed text-[#475569]">
                      Valide formatos automaticamente, identifique duplicatas por e-mail ou telefone
                      e exporte backups padronizados em um clique.
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-6">
                <div className="flex items-start gap-3.5">
                  <Layers className="mt-0.5 h-5 w-5 text-[#1D4ED8] shrink-0" aria-hidden="true" />
                  <div>
                    <h2 className="text-sm font-semibold text-[#0F172A]">
                      5 plataformas + código Kotlin Multiplatform
                    </h2>
                    <p className="mt-1 text-sm leading-relaxed text-[#475569]">
                      Use e instale no Android, iOS, Windows, Linux e macOS — e baixe o projeto
                      Compose Multiplatform pronto para compilar.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4 text-xs text-[#64748B]">
          <span>ContactCore</span>
          <span>Android · iOS · Windows · Linux · macOS</span>
        </div>
      </footer>
    </div>
  );
};
