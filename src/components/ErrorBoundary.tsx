import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  public render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let friendly = this.state.message;
    try {
      const parsed = JSON.parse(this.state.message) as { error?: string; path?: string };
      if (parsed?.error) {
        friendly = `Cloud save error (${parsed.path || 'account'}): ${parsed.error}`;
      }
    } catch {
      // plain text error message
    }

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080D18] p-6 text-[#F5EFE6]">
        <div className="max-w-md w-full rounded-2xl border border-[#D4A853]/35 bg-[#0F1729] p-6 shadow-2xl space-y-4">
          <div className="flex items-center gap-3 text-[#D96B27]">
            <AlertTriangle className="w-6 h-6 shrink-0" />
            <h1 className="font-display text-lg font-bold text-white">
              Swarajya Account Sync Interrupted
            </h1>
          </div>
          <p className="text-xs text-[#F5EFE6]/80 leading-relaxed break-words">{friendly}</p>
          <button
            onClick={() => window.location.reload()}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#D96B27] hover:bg-[#E57933] text-white text-sm font-semibold cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Reload Game
          </button>
        </div>
      </div>
    );
  }
}
