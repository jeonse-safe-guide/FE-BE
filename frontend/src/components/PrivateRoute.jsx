import React from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

const PrivateRoute = () => {
  const { isLoggedIn } = useAuth(); // 전역 상태에서 로그인 여부 확인
  const location = useLocation(); // 현재 사용자가 접근하려던 경로 저장

  // [1] 로그인이 안 되어 있다면?
  if (!isLoggedIn) {
    // 로그인 페이지로 리다이렉트합니다.
    // state={{ from: location }}을 넘겨주어, 로그인 성공 후 원래 가려던 페이지로 돌아오게 할 수 있습니다.
    // replace: 뒤로가기 눌렀을 때 다시 이 보호된 페이지로 와서 무한 루프 도는 것을 방지합니다.
    return <Navigate to="/auth/login" state={{ from: location }} replace />;
  }

  // [2] 로그인이 되어 있다면?
  // 자식 컴포넌트(Outlet)를 그대로 보여줍니다.
  return <Outlet />;
};

export default PrivateRoute;
