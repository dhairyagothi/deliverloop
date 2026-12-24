/**
 * Generic page-based pagination helper matching Dellivery TMS:
 *   GET /v1/ndr?status=open&page=1&per_page=50
 *   Response: { data: [...], page, per_page, total, next_page }
 *
 * `fetchPage(page)` must return `{ items: Array, nextPage: number | string | null }`.
 */
export async function fetchAllPages(
  fetchPage,
  { startPage = 1, maxPages = 1000, stopAtMaxPages = false, onPage } = {}
) {
  const records = [];
  const seenPages = new Set();
  let pageToken = startPage;
  let pagesFetched = 0;

  while (pageToken !== null && pageToken !== undefined) {
    if (pagesFetched >= maxPages) {
      if (stopAtMaxPages) {
        break;
      }
      throw new Error(`Maximum pagination limit (${maxPages}) exceeded`);
    }
    if (seenPages.has(pageToken)) {
      throw new Error(`Repeated pagination page token detected: ${pageToken}`);
    }
    seenPages.add(pageToken);

    const page = await fetchPage(pageToken);
    if (!page || !Array.isArray(page.items)) {
      throw new Error("Invalid paginated response: expected { items: Array, nextPage }");
    }

    records.push(...page.items);
    pagesFetched += 1;

    if (onPage) {
      await onPage({ pageToken, items: page.items, nextPage: page.nextPage, pagesFetched });
    }

    const nextPage = page.nextPage ?? null;
    if (nextPage === null) {
      break;
    }
    if (seenPages.has(nextPage)) {
      throw new Error(`Repeated pagination page token detected: ${nextPage}`);
    }
    pageToken = nextPage;
  }

  return {
    records,
    pagesFetched,
    totalRecords: records.length,
  };
}
