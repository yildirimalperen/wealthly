import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '../../lib/utils'

const badgeVariants = cva(
  'inline-flex items-center rounded-lg px-2.5 py-0.5 text-xs font-semibold transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/30',
        success: 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/30',
        destructive: 'bg-rose-600/20 text-rose-400 border border-rose-500/30',
        warning: 'bg-amber-600/20 text-amber-400 border border-amber-500/30',
        secondary: 'bg-slate-700 text-slate-300 border border-slate-600'
      }
    },
    defaultVariants: {
      variant: 'default'
    }
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
