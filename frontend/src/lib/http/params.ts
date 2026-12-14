/** Drop empty filter values so they don't reach the API as `?mobile=`. */
export function cleanParams(params: object): Record<string, string | number | boolean> {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== "" && value !== false,
    ),
  ) as Record<string, string | number | boolean>;
}
