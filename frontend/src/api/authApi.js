import client from "./client";

export const authApi = {
  // 회원가입
  signup: async (data) => {
    const response = await client.post("/api/auth/signup", data);
    return response;
  },
  // 로그인
  login: async (email, password) => {
    const response = await client.post("/api/auth/login", { email, password });
    return response; // { accessToken, refreshToken, user }
  },
  // 로그아웃
  logout: async () => {
    const response = await client.post("/api/auth/logout");
    return response;
  },
  // 내 정보 조회
  getMe: async () => {
    const response = await client.get("/api/users/me");
    return response;
  },
  // 비밀번호 찾기 (이메일, 전화번호 확인)
  findPassword: async (data) => {
    const response = await client.post("/api/auth/find-password", data);
    return response;
  },
  // 비밀번호 재설정
  resetPassword: async (data) => {
    const response = await client.post("/api/auth/reset-password", data);
    return response;
  },
};
