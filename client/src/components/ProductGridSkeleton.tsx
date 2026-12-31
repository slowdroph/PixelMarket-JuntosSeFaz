const DEFAULT_CARD_COUNT = 6;

interface ProductGridSkeletonProps {
  count?: number;
}

export function ProductGridSkeleton({
  count = DEFAULT_CARD_COUNT,
}: ProductGridSkeletonProps) {
  const placeholders = Array.from({ length: count }, (_, index) => index);

  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Carregando produtos…</span>
      <div
        aria-hidden="true"
        className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
      >
        {placeholders.map((placeholder) => (
          <div
            key={placeholder}
            className="overflow-hidden rounded-3xl border border-line bg-surface shadow-card"
          >
            <div className="aspect-[4/3] animate-pulse bg-paper-deep motion-reduce:animate-none" />
            <div className="space-y-3 p-6">
              <div className="h-3 w-24 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
              <div className="h-7 w-4/5 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
              <div className="h-4 w-full animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
              <div className="h-4 w-2/3 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
              <div className="flex items-center justify-between pt-5">
                <div className="h-5 w-16 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
                <div className="h-4 w-24 animate-pulse rounded-full bg-paper-deep motion-reduce:animate-none" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
