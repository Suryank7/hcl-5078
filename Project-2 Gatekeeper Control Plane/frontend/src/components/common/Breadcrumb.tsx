import { Link } from 'react-router-dom'

interface BreadcrumbItem {
  label: string
  href?: string
}

interface BreadcrumbProps {
  items: BreadcrumbItem[]
  separator?: string
}

export function Breadcrumb({ items, separator = '/' }: BreadcrumbProps) {
  return (
    <nav aria-label="Breadcrumb" className="breadcrumb">
      <ol className="breadcrumb__list">
        {items.map((item, idx) => (
          <li key={`${item.label}-${idx}`} className="breadcrumb__item">
            {idx > 0 && <span className="breadcrumb__separator" aria-hidden="true">{separator}</span>}
            {item.href ? (
              item.href.startsWith('/') ? (
                <Link to={item.href} className="breadcrumb__link">{item.label}</Link>
              ) : (
                <a href={item.href} className="breadcrumb__link">{item.label}</a>
              )
            ) : (
              <span className="breadcrumb__current" aria-current="page">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}
