/** The shelf with one event moved a place up or down. */
export function moved(ids: readonly string[], id: string, by: -1 | 1): string[] {
  const order = [...ids];
  const from = order.indexOf(id);
  const to = from + by;

  if (from === -1 || to < 0 || to >= order.length) {
    return order;
  }

  [order[from], order[to]] = [order[to] ?? id, id];

  return order;
}
