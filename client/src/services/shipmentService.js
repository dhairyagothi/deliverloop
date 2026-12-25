import api from "./api";

export const shipmentService = {
  getAll: async (params = {}) => {
    const { data } = await api.get("/api/shipments", { params });
    return data;
  },
  getByAwb: async (awb, live = false) => {
    const { data } = await api.get(`/api/shipments/${encodeURIComponent(awb)}`, {
      params: live ? { live: "true" } : undefined,
    });
    return data;
  },
  getTimeline: async (awb) => {
    const { data } = await api.get(`/api/shipments/${encodeURIComponent(awb)}/timeline`);
    return data;
  },
  getActions: async (awb) => {
    const { data } = await api.get(`/api/shipments/${encodeURIComponent(awb)}/actions`);
    return data;
  },
  syncNdr: async (maxPages = 1) => {
    const { data } = await api.post("/api/sync/ndr", { maxPages, perPage: 50 });
    return data;
  },
};
