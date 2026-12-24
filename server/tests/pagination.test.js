import { describe, it, expect, vi } from "vitest";
import { fetchAllPages } from "../src/services/tms/pagination.js";

describe("fetchAllPages", () => {
  it("fetches multiple pages and stops when nextPage is null", async () => {
    const pages = {
      1: { items: [{ awb: "A1" }, { awb: "A2" }], nextPage: 2 },
      2: { items: [{ awb: "A3" }, { awb: "A4" }], nextPage: 3 },
      3: { items: [{ awb: "A5" }], nextPage: null },
    };
    const fetchPage = vi.fn(async (p) => pages[p]);

    const result = await fetchAllPages(fetchPage);
    expect(result.pagesFetched).toBe(3);
    expect(result.totalRecords).toBe(5);
    expect(result.records.map((r) => r.awb)).toEqual(["A1", "A2", "A3", "A4", "A5"]);
  });

  it("throws when a repeated page token is detected", async () => {
    const fetchPage = vi.fn(async (p) => ({
      items: [{ awb: `A${p}` }],
      nextPage: p === 1 ? 2 : 1,
    }));

    await expect(fetchAllPages(fetchPage)).rejects.toThrow(/Repeated pagination page token/);
  });

  it("throws when maxPages limit is exceeded", async () => {
    const fetchPage = vi.fn(async (p) => ({
      items: [{ awb: `A${p}` }],
      nextPage: p + 1,
    }));

    await expect(fetchAllPages(fetchPage, { maxPages: 2 })).rejects.toThrow(/Maximum pagination limit/);
  });
});
