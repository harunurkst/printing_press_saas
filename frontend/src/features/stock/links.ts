// Filters live in the query string (static export: no dynamic segments, see AGENTS.md).
export const stockMovementsHref = (itemId?: number) =>
  itemId === undefined
    ? "/dashboard/stock/movements/"
    : `/dashboard/stock/movements/?item=${itemId}`;
