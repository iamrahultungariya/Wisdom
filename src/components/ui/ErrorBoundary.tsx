import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from './Button'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
  message: string
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected rendering error occurred.',
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Wisdom UI ErrorBoundary caught:', error, info)
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' })
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAFAFF] text-[#1C1C1C] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-[12px] border border-[#DADDD8] bg-[#EEF0F2] p-6 surface-specular">
            <p className="text-xs font-medium uppercase tracking-wider text-[#BE123C]">
              Runtime Error
            </p>
            <h1 className="mt-2 text-lg font-semibold tracking-[-0.02em] text-[#1C1C1C]">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-[#575754] leading-[1.6]">
              {this.state.message}
            </p>
            <div className="mt-5 flex items-center gap-2">
              <Button variant="primary" size="sm" onClick={this.handleReset}>
                Try again
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => window.location.reload()}
              >
                Reload page
              </Button>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
