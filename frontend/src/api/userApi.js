import client from "./client";

export const userApi = {
  // 내 정보 조회
  getMe: async () => {
    return client.request("/api/users/me", { method: "GET" });
  },

  // 내 정보 수정
  updateProfile: async (data) => {
    return client.request("/api/users/me", {
      method: "PUT",
      body: data,
    });
  },

  // 내 분석 이력 조회
  getMyAnalysis: async () => {
    return client.request("/api/users/me/analysis", { method: "GET" });
  },

  // 내 신고 내역 조회
  getMyReports: async () => {
    return client.request("/api/users/me/reports", { method: "GET" });
  },
};

export default userApi;



