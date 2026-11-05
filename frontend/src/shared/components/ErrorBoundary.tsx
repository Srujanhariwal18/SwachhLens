import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';
import { Button } from '@/shared/ui/Button';

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Civic Portal Uncaught React Error:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: undefined });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background p-6">
          <div className="max-w-md w-full p-6 rounded-2xl border border-border bg-card shadow-xl text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Something went wrong
            </h2>
            <p className="text-xs text-muted-foreground">
              An unexpected render error occurred in this module. Your data is safe in PostgreSQL.
            </p>
            {this.state.error?.message && (
              <div className="p-3 rounded-lg bg-secondary/50 border border-border text-left font-mono text-[11px] text-muted-foreground overflow-auto max-h-32">
                {this.state.error.message}
              </div>
            )}
            <div className="flex gap-2 justify-center pt-2">
              <Button variant="outline" size="sm" onClick={() => (window.location.href = '/')}>
                <Home className="w-3.5 h-3.5 mr-1.5" /> Return Home
              </Button>
              <Button size="sm" onClick={this.handleReset}>
                <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> Refresh Module
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

