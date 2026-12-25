import api from "./api";

export const analyticsService = {
  getOverview: async () => {
    const { data } = await api.get("/api/analytics/overview");
    return data;
  },
  getNdrBreakdown: async () => {
    const { data } = await api.get("/api/analytics/ndr-breakdown");
    return data;
  },
  getRecoveryTrends: async () => {
    const { data } = await api.get("/api/analytics/recovery-trends");
    return data;
  },
  getRecentActivity: async (limit = 15) => {
    const { data } = await api.get("/api/analytics/recent-activity", { params: { limit } });
    return data;
  },
  getSystemHealth: async () => {
    const { data } = await api.get("/api/analytics/system-health");
    return data;
  },
  getSettings: async () => {
    const { data } = await api.get("/api/settings");
    return data;
  },
  saveSettings: async (settings) => {
    const { data } = await api.put("/api/settings", settings);
    return data;
  },
};
