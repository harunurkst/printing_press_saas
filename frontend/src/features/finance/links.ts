import type { ReportFigure } from "./types";

// A static export has no dynamic segments, so the figure and range go in the query (AGENTS.md).
export const reportsHref = (from: string, to: string) =>
  `/dashboard/reports/?from=${from}&to=${to}`;
export const reportDetailsHref = (
  figure: ReportFigure,
  from: string,
  to: string,
  category?: number,
) =>
  `/dashboard/reports/details/?figure=${figure}&from=${from}&to=${to}` +
  (category === undefined ? "" : `&category=${category}`);
