import React, { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(readable);
      if (parsed && typeof parsed.error === 'string') {
        readable = `Sync error (${parsed.operationType}): ${parsed.error}`;
      }
    } catch {
      // Non-JSON error message
    }
    return { hasError: true, message: readable };
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen darkroom-grid-bg flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#141820] border border-white/10 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold tracking-wide text-amber-400">
              Connection Interrupted
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm rounded-lg transition-colors whitespace-nowrap"
            >
              Reload Darkroom
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
