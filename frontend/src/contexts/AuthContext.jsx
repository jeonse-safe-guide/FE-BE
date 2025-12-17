import React, { createContext, useState, useEffect, useCallback } from "react";
import { authApi } from "../api/authApi"; // API 모듈 import

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // [1] 초기화: 새로고침 시 로컬 스토리지 확인 및 사용자 정보 복구
  useEffect(() => {
    const initAuth = async () => {
      try {
        const token = localStorage.getItem("accessToken");
        if (token) {
          // 토큰이 있으면 내 정보 조회 API 호출하여 유저 상태 복구
          // (만약 토큰이 만료되었다면 axios interceptor가 처리하거나 에러 발생)
          try {
            const userData = await authApi.getMe();
            setUser(userData);
          } catch (apiError) {
            // API 호출 실패 시 토큰 제거 (만료되었거나 유효하지 않음)
            console.warn(
              "Token validation failed, clearing storage:",
              apiError
            );
            localStorage.removeItem("accessToken");
            localStorage.removeItem("refreshToken");
            setUser(null);
          }
        } else {
          setUser(null);
        }
      } catch (error) {
        console.error("Auth initialization error:", error);
        localStorage.removeItem("accessToken");
        localStorage.removeItem("refreshToken");
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    initAuth();
  }, []);

  // [2] 로그인 액션 (API 호출 + 상태 업데이트 + 토큰 저장)
  const login = async (email, password) => {
    try {
      const data = await authApi.login(email, password);

      // 토큰 저장
      localStorage.setItem("accessToken", data.accessToken);
      localStorage.setItem("refreshToken", data.refreshToken);

      // 유저 정보 저장 (API 응답에 user 객체가 있다고 가정)
      // 만약 응답에 user가 없다면 getMe()를 추가로 호출해야 함
      setUser(data.user);
      return data.user; // 성공 시 유저 정보 반환
    } catch (error) {
      console.error("Login Error:", error);
      throw error; // 컴포넌트에서 에러 메시지를 띄울 수 있게 throw
    }
  };

  // [3] 회원가입 액션
  const signup = async (signupData) => {
    try {
      await authApi.signup(signupData);
      // 회원가입 후 자동 로그인 처리를 할지, 로그인 페이지로 보낼지는 기획에 따름
      // 여기서는 성공 여부만 반환
      return true;
    } catch (error) {
      console.error("Signup Error:", error);
      throw error;
    }
  };

  // [4] 로그아웃 액션
  const logout = useCallback(async () => {
    try {
      // 1. 서버에 로그아웃 요청 (선택 사항이지만 권장)
      // 토큰이 유효할 때만 보낼 수 있으므로 try-catch 감싸기
      await authApi.logout();
    } catch (error) {
      console.warn("Server logout failed, clearing local state anyway.");
    } finally {
      // 2. 클라이언트 상태 정리 (이게 진짜 로그아웃)
      setUser(null);
      localStorage.removeItem("accessToken");
      localStorage.removeItem("refreshToken");
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, isLoggedIn: !!user, loading, login, signup, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
};
