import React from 'react';
import { AlertTriangle, RotateCcw, ArrowLeft } from 'lucide-react';
import { t } from '../../i18n';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  onBack?: () => void;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || t('Beklenmeyen bir render hatası oluştu.'),
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ErrorBoundary caught error:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh bg-chess-dark text-gray-100 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-chess-card border border-red-500/40 rounded-2xl p-6 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-full bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-white">
              {this.props.fallbackTitle || t('Ekran yüklenirken bir hata oluştu')}
            </h2>
            <p className="text-xs text-gray-400 break-words font-mono bg-chess-surface p-2.5 rounded-lg border border-chess-border">
              {this.state.errorMessage}
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              {this.props.onBack && (
                <button
                  type="button"
                  onClick={() => {
                    this.handleReset();
                    this.props.onBack?.();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-chess-surface hover:bg-chess-cardHover border border-chess-border text-xs font-semibold text-gray-200 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{t('Geri Dön')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-chess-accent hover:bg-chess-accentHover text-chess-dark font-bold text-xs cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('Tekrar Dene')}</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
