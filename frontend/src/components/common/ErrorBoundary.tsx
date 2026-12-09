import React from 'react';
import { ServerErrorView } from '../../views/errors/ServerErrorView';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage?: string;
}

/**
 * Uygulama kökünü beklenmeyen React çalışma zamanı hatalarına karşı koruyan sınır bileşeni.
 */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Beklenmeyen arayüz hatası oluştu.',
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('GEBZE-EKYS ErrorBoundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <ServerErrorView
          errorDetail={this.state.errorMessage}
          onReset={() => {
            this.setState({ hasError: false, errorMessage: undefined });
            window.location.assign('/dashboard');
          }}
        />
      );
    }
    return this.props.children;
  }
}
