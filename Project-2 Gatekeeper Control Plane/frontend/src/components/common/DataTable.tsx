import type { ReactNode } from 'react'

export interface Column<T> {
  key: string
  header: string
  render?: (row: T) => ReactNode
  width?: string
  className?: string
}

interface DataTableProps<T> {
  columns: Column<T>[]
  rows: T[]
  keyField?: keyof T
  emptyMessage?: string
  onRowClick?: (row: T) => void
  caption?: string
}

export function DataTable<T extends object>({
  columns,
  rows,
  keyField,
  emptyMessage = 'No data available.',
  onRowClick,
  caption,
}: DataTableProps<T>) {
  if (rows.length === 0) {
    return <div className="table-empty">{emptyMessage}</div>
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTableRowElement>, row: T) => {
    if (!onRowClick) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onRowClick(row)
    }
  }

  const handleRowClick = (event: React.MouseEvent<HTMLTableRowElement>, row: T) => {
    if (!onRowClick) return
    const target = event.target as HTMLElement
    if (target.closest('button, a, input, select, textarea, [role="menu"]')) return
    onRowClick(row)
  }

  return (
    <div className="table-wrapper">
      <table className="data-table">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={c.className}
                style={c.width ? { width: c.width } : undefined}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr
              key={
                keyField
                  ? String((row as Record<string, unknown>)[keyField as string] ?? idx)
                  : idx
              }
              onClick={onRowClick ? (e) => handleRowClick(e, row) : undefined}
              onKeyDown={onRowClick ? (e) => handleKeyDown(e, row) : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              className={onRowClick ? 'clickable' : ''}
            >
              {columns.map((c) => (
                <td key={c.key} className={c.className}>
                  {c.render
                    ? c.render(row)
                    : ((row as Record<string, unknown>)[c.key] as ReactNode)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
