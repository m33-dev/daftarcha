import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import type { Language } from '../types';

interface ChunkErrorBoundaryProps {
  children: ReactNode;
  language?: Language;
  resetKey?: string;
}

interface ChunkErrorBoundaryState {
  hasError: boolean;
  retryCount: number;
}

export class ChunkErrorBoundary extends Component<
  ChunkErrorBoundaryProps,
  ChunkErrorBoundaryState
> {
  state: ChunkErrorBoundaryState = {
    hasError: false,
    retryCount: 0,
  };

  static getDerivedStateFromError(): Partial<ChunkErrorBoundaryState> {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: ChunkErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Handled gracefully by fallback UI
  }

  private handleRetry = () => {
    if (this.state.retryCount >= 1) {
      // Reloading picks up fresh chunk manifests after a new deployment
      window.location.reload();
      return;
    }
    this.setState((prev) => ({
      hasError: false,
      retryCount: prev.retryCount + 1,
    }));
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isRu = this.props.language === 'ru';
    const title = isRu
      ? 'Не удалось загрузить раздел — проверьте интернет'
      : 'Боргирии бахш номуваффақ шуд — интернетро санҷед';
    const btnLabel = isRu ? 'Повторить' : 'Такрор кардан';

    return (
      <div className="mx-auto flex min-h-[55dvh] w-full max-w-lg flex-col items-center justify-center px-4 py-10">
        <div className="app-card flex w-full flex-col items-center rounded-3xl px-6 py-8 text-center">
          <span className="mb-3 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--danger-soft)] text-[var(--danger-ink)]">
            <WifiOff className="h-7 w-7" aria-hidden="true" />
          </span>
          <p className="max-w-[28ch] text-sm font-bold leading-relaxed text-[var(--text)]">
            {title}
          </p>
          <button
            type="button"
            onClick={this.handleRetry}
            className="mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[var(--color-accent)] px-6 text-sm font-bold text-[var(--accent-text)] shadow-sm transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>{btnLabel}</span>
          </button>
        </div>
      </div>
    );
  }
}
