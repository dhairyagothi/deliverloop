import api from "./api";

export const conversationService = {
  getAll: async (params = {}) => {
    const { data } = await api.get("/api/conversations", { params });
    return data;
  },
  getById: async (id) => {
    const { data } = await api.get(`/api/conversations/${encodeURIComponent(id)}`);
    return data;
  },
  start: async (awb, language) => {
    const { data } = await api.post("/api/conversations", { awb, language });
    return data;
  },
  sendCustomerMessage: async (id, text) => {
    const { data } = await api.post(`/api/conversations/${encodeURIComponent(id)}/messages`, { text });
    return data;
  },
  sendQuickReply: async (id, optionId, requestId, address) => {
    const { data } = await api.post(
      `/api/conversations/${encodeURIComponent(id)}/quick-replies`,
      { optionId, requestId, ...(address ? { address } : {}) }
    );
    return data;
  },
  takeover: async (id, reason, operatorId = "ops_gurugram") => {
    const { data } = await api.post(`/api/conversations/${encodeURIComponent(id)}/takeover`, {
      reason,
      operatorId,
    });
    return data;
  },
  release: async (id) => {
    const { data } = await api.post(`/api/conversations/${encodeURIComponent(id)}/release`);
    return data;
  },
  sendOperatorMessage: async (id, text, operatorId = "ops_gurugram") => {
    const { data } = await api.post(
      `/api/conversations/${encodeURIComponent(id)}/operator-messages`,
      { text, operatorId }
    );
    return data;
  },
};
