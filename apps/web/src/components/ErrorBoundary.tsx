'use client';

import React from 'react';

interface Props {
  children: React.ReactNode;
  label?: string;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error',
    };
  }

  componentDidCatch(error: Error) {
    if (typeof console !== 'undefined') {
      console.error(`[KalaSetu ErrorBoundary${this.props.label ? `:${this.props.label}` : ''}]`, error);
    }
    if (typeof window !== 'undefined') {
      fetch('/api/telemetry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'component_error',
          source: this.props.label || 'Component',
          message: error?.message || 'Component render error',
        }),
      }).catch(() => undefined);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="my-4 p-5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-[#241610] space-y-2">
          <div className="font-bold text-sm text-[#9C3D24]">
            {this.props.label ? `${this.props.label} could not load` : 'This section encountered an error'}
          </div>
          <p className="text-[#6F5E53]">
            Other parts of KalaSetu continue working normally. You can retry this section below.
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="px-3.5 py-1.5 rounded-xl bg-[#9C3D24] text-white font-semibold"
          >
            Retry Section
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
