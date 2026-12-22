import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected interface error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F9F7] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E5EBE7] rounded-xl p-8 text-center">
            <div className="mx-auto w-11 h-11 rounded-lg bg-[#DC4545]/10 text-[#DC4545] flex items-center justify-center mb-4">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h1 className="text-lg font-semibold text-[#17231F]">
              Unable to render this view
            </h1>
            <p className="text-sm text-[#66736D] mt-2 leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
              className="mt-6 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#123B32] text-white text-sm font-medium hover:bg-[#1D5B4A] transition-colors"
            >
              <RefreshCw className="h-4 w-4" />
              Return to MediSlot Home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
