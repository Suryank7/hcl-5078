interface LoadingSkeletonProps {
  rows?: number
  height?: number
}

export function LoadingSkeleton({ rows = 3, height = 16 }: LoadingSkeletonProps) {
  return (
    <div className="skeleton" aria-busy="true" aria-live="polite" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton__line" style={{ height }} />
      ))}
    </div>
  )
}
