import type { LucideIcon } from 'lucide-react'
import type { State } from '../types/status'

interface Props {
  icon: LucideIcon
  title: string
  tech: string
  state: State
}

export default function Service({ icon: Icon, title, tech, state }: Props) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex justify-between items-center">
        <span className="rounded-xl bg-indigo-50 text-indigo-600 p-3">
          <Icon size={23} />
        </span>
        <span className={'badge ' + state}>{state}</span>
      </div>
      <h3 className="text-lg font-semibold mt-5">{title}</h3>
      <p className="text-sm text-slate-500 mt-1">{tech}</p>
    </article>
  )
}
