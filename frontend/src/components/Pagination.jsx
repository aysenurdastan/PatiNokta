import { ChevronLeft, ChevronRight } from 'lucide-react';

function buildPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = new Set([1, totalPages, currentPage]);
  if (currentPage > 1) pages.add(currentPage - 1);
  if (currentPage < totalPages) pages.add(currentPage + 1);

  const sorted = Array.from(pages).sort((a, b) => a - b);
  const result = [];

  for (let i = 0; i < sorted.length; i += 1) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      result.push(`ellipsis-${i}`);
    }
    result.push(sorted[i]);
  }

  return result;
}

export default function Pagination({
  pagination,
  onPageChange,
  itemLabel = 'besleme noktası',
  itemLabelFrom = 'noktadan',
}) {
  if (!pagination || pagination.total === 0) {
    return null;
  }

  const { page, per_page: perPage, total, pages, has_prev: hasPrev, has_next: hasNext } =
    pagination;

  const startItem = (page - 1) * perPage + 1;
  const endItem = Math.min(page * perPage, total);

  if (pages <= 1) {
    return (
      <div className="mt-6 flex items-center justify-center text-sm text-slate-500">
        Toplam <span className="mx-1 font-semibold text-slate-700">{total}</span>{' '}
        {itemLabel} gösteriliyor.
      </div>
    );
  }

  const pageNumbers = buildPageNumbers(page, pages);

  return (
    <nav
      aria-label="Sayfalama"
      className="mt-8 flex flex-col items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-card sm:flex-row sm:px-5"
    >
      <p className="text-sm text-slate-600">
        Toplam <span className="font-semibold text-slate-900">{total}</span> {itemLabelFrom}{' '}
        <span className="font-semibold text-slate-900">
          {startItem}–{endItem}
        </span>{' '}
        arası gösteriliyor
      </p>

      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          disabled={!hasPrev}
          onClick={() => onPageChange(page - 1)}
          aria-label="Önceki sayfa"
          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Önceki</span>
        </button>

        {pageNumbers.map((item) => {
          if (typeof item === 'string') {
            return (
              <span
                key={item}
                className="inline-flex min-h-[44px] min-w-[32px] items-center justify-center text-sm text-slate-400"
                aria-hidden="true"
              >
                …
              </span>
            );
          }

          const isCurrent = item === page;
          return (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-current={isCurrent ? 'page' : undefined}
              aria-label={`Sayfa ${item}`}
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-sm font-semibold transition-colors ${
                isCurrent
                  ? 'bg-[#15803D] text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {item}
            </button>
          );
        })}

        <button
          type="button"
          disabled={!hasNext}
          onClick={() => onPageChange(page + 1)}
          aria-label="Sonraki sayfa"
          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span className="hidden sm:inline">Sonraki</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
