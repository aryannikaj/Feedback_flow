// Adapted from shadcn/ui Card (new-york-v4, MIT)
import type { ComponentProps } from 'react'
export function Card({ className = '', ...props }: ComponentProps<'div'>) {
  return (
    <div data-slot="card" className={'card rounded-xl border shadow-xs ' + className} {...props} />
  )
}
export function CardTitle({ className = '', ...props }: ComponentProps<'h2'>) {
  return <h2 data-slot="card-title" className={'font-semibold ' + className} {...props} />
}
