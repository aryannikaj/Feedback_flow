import { CalendarDays, ChevronLeft, ChevronRight, Search, Inbox, LoaderCircle } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { ranges } from '../utils/metrics'
export function PageHeader({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children?: ReactNode
}) {
  return (
    <div className="flex justify-between items-center gap-4 flex-wrap mb-6">
      <div>
        <h1>{title}</h1>
        <p className="muted mt-1">{description}</p>
      </div>
      <div className="flex flex-wrap gap-3">{children}</div>
    </div>
  )
}
export function Select({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly string[]
  value: string
  onChange: (v: string) => void
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  )
}
export function Range({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="range relative">
      <CalendarDays size={16} />
      <Select label="Date range" options={ranges} value={value} onChange={onChange} />
    </div>
  )
}
export function SearchInput({
  value,
  change,
  label,
}: {
  value: string
  change: (v: string) => void
  label: string
}) {
  return (
    <label className="search">
      <Search size={17} />
      <input
        type="search"
        maxLength={5000}
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  )
}
export function Empty({ text = 'No matching feedback' }: { text?: string }) {
  return (
    <div role="status" className="py-12 text-center muted">
      <Inbox size={28} className="mx-auto mb-2" />
      {text}
    </div>
  )
}
export function Loading() {
  return (
    <div role="status" className="p-10">
      <LoaderCircle className="animate-spin" />
      Loading workspace…
    </div>
  )
}
export function Pagination({
  page,
  total,
  totalPages,
  set,
}: {
  page: number
  total: number
  totalPages: number
  set: (p: number) => void
}) {
  const pages = Math.max(1, totalPages)
  return (
    <div className="flex gap-3 items-center justify-end p-4">
      <span className="mr-auto">
        {total} {total === 1 ? 'result' : 'results'}
      </span>
      <button
        className="btn"
        disabled={page <= 1}
        onClick={() => set(page - 1)}
        aria-label="Previous page"
      >
        <ChevronLeft />
      </button>
      {page} / {pages}
      <button
        className="btn"
        disabled={page >= pages}
        onClick={() => set(page + 1)}
        aria-label="Next page"
      >
        <ChevronRight />
      </button>
    </div>
  )
}
export function Modal({
  title,
  close,
  children,
  drawer = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  drawer?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
      className={drawer ? 'drawer' : ''}
    >
      <div>{children}</div>
    </dialog>
  )
}
