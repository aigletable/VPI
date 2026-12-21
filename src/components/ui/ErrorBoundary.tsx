import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  scopeLabel?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Erreur inattendue dans l’interface.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Journalisation locale uniquement (aucune télémétrie externe)
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetView = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen w-full bg-[#F6F4EF] text-[#1A2230] flex items-center justify-center p-6">
        <div
          role="alert"
          className="w-full max-w-lg rounded-2xl bg-white border border-[#E6E1D8] shadow-sm p-6 space-y-5"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#FDEEEE] text-[#C23B3B] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h1 className="text-lg font-semibold text-[#1A2230]">
                Une erreur d’affichage est survenue
                {this.props.scopeLabel ? ` (${this.props.scopeLabel})` : ''}
              </h1>
              <p className="text-sm text-[#535E70] leading-relaxed">
                Vos données locales (séances, PDF, élèves et évaluations) sont intactes sur votre
                ordinateur. Vous pouvez essayer de réafficher la vue ou recharger l’application.
              </p>
            </div>
          </div>

          <details className="rounded-xl bg-[#FBF9F5] border border-[#E6E1D8] px-3.5 py-2.5 text-xs text-[#535E70]">
            <summary className="font-medium cursor-pointer text-[#1A2230]">
              Détails techniques
            </summary>
            <pre className="mt-2 whitespace-pre-wrap break-words font-mono text-[11px] text-[#C23B3B]">
              {this.state.errorMessage}
            </pre>
          </details>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleResetView}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-[#D1C9BC] bg-white hover:bg-[#EFECE5] text-sm font-medium text-[#1A2230] cursor-pointer transition-colors"
            >
              Réessayer
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2451B2] hover:bg-[#1D4294] text-sm font-medium text-white flex items-center gap-2 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Recharger l’application</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
