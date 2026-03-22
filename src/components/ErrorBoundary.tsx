import { Component, type ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Button } from './ui/button'

interface Props {
  children: ReactNode
  fallbackTitle?: string
}

interface State {
  hasError: boolean
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('WealthOS Error Boundary caught:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center h-full text-center p-8">
          <div className="w-16 h-16 rounded-2xl bg-rose-600/10 flex items-center justify-center mb-4">
            <AlertTriangle size={28} className="text-rose-400" />
          </div>
          <h3 className="text-white font-semibold text-lg mb-2">
            {this.props.fallbackTitle ?? 'Bir hata oluştu'}
          </h3>
          <p className="text-slate-400 text-sm mb-2 max-w-sm">
            Bu bölüm yüklenirken beklenmeyen bir hata oluştu.
          </p>
          {this.state.error && (
            <p className="text-slate-600 text-xs font-mono mb-6 max-w-sm break-all">
              {this.state.error.message}
            </p>
          )}
          <Button
            variant="outline"
            onClick={() => this.setState({ hasError: false, error: null })}
          >
            Tekrar Dene
          </Button>
        </div>
      )
    }

    return this.props.children
  }
}
