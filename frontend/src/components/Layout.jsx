import React from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Home, User, LogOut, Menu } from "lucide-react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

// [1] 커스텀 훅: 아직 파일이 없다면 에러가 날 수 있습니다. 다음 단계에서 작성할 예정입니다.
import { useAuth } from "../hooks/useAuth";

// [2] 유틸리티 함수: 클래스 이름을 조건부로 합칠 때 사용 (Tailwind 충돌 방지)
function cn(...inputs) {
  return twMerge(clsx(inputs));
}

// --- Header Component ---
const Header = () => {
  const location = useLocation();
  const navigate = useNavigate();

  // [3] 전역 상태에서 로그인 정보와 로그아웃 함수를 가져옵니다.
  const { isLoggedIn, logout, user } = useAuth();

  // 현재 경로와 링크 경로가 일치하는지 확인하는 함수 (메뉴 활성화 표시용)
  const isActive = (path) => location.pathname.startsWith(path);

  const handleLogout = () => {
    // [BACKEND connection]
    // 실제 연동 시: await authApi.logout(); (서버 세션/쿠키 삭제 요청)
    logout();
    navigate("/"); // 로그아웃 후 홈으로 이동
  };

  return (
    <header className="w-full h-[60px] border-b border-gray-200 bg-white flex items-center justify-between px-4 md:px-6 sticky top-0 z-50">
      {/* 로고 영역 */}
      <Link
        to="/"
        className="flex items-center gap-2 text-lg font-bold text-gray-900 group"
      >
        <div className="bg-primary text-white p-1 rounded-md group-hover:bg-blue-700 transition-colors">
          <Home size={18} />
        </div>
        <span>전세 안심 길잡이</span>
      </Link>

      {/* 우측 사용자 메뉴: 네비게이션을 로그인 버튼 옆으로 옮김 (데스크탑에서 표시) */}
      <div className="flex items-center gap-3">
        <nav className="hidden md:flex items-center gap-1">
          <NavItem to="/analysis/search" active={isActive("/analysis")}>
            서류 분석
          </NavItem>
          <NavItem to="/reports" active={isActive("/reports")}>
            신고내역 조회
          </NavItem>
        </nav>
        {isLoggedIn ? (
          <div className="flex items-center gap-3">
            {/* [BACKEND connection] 추후 user.nickname 등을 표시할 수 있습니다. */}
            <span className="text-sm text-gray-500 hidden sm:block">
              반갑습니다,{" "}
              <span className="font-bold text-gray-900">
                {user?.nickname || "사용자"}
              </span>
              님
            </span>

            <Link
              to="/mypage"
              className={cn(
                "flex items-center gap-1 border px-3 py-1.5 rounded-md text-sm font-medium transition-colors",
                isActive("/mypage")
                  ? "border-primary text-primary bg-blue-50"
                  : "border-gray-300 text-gray-700 hover:bg-gray-50"
              )}
            >
              <User size={16} />
              <span className="hidden sm:inline">마이페이지</span>
            </Link>

            <button
              onClick={handleLogout}
              className="text-gray-400 hover:text-red-500 p-1.5 rounded-md hover:bg-red-50 transition-colors"
              title="로그아웃"
            >
              <LogOut size={18} />
            </button>
          </div>
        ) : (
          <Link
            to="/auth/login"
            className="border border-gray-300 px-4 py-1.5 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
          >
            로그인
          </Link>
        )}

        {/* 모바일 메뉴 버튼 (기능 구현은 생략, UI만 배치) */}
        <button className="md:hidden text-gray-500 hover:text-gray-900">
          <Menu size={24} />
        </button>
      </div>
    </header>
  );
};

// --- NavItem Helper Component (코드 중복 제거) ---
const NavItem = ({ to, active, children }) => (
  <Link
    to={to}
    className={cn(
      "px-4 py-2 text-sm font-medium rounded-md transition-colors",
      active
        ? "text-primary bg-blue-50"
        : "text-gray-600 hover:text-primary hover:bg-gray-50"
    )}
  >
    {children}
  </Link>
);

// --- Footer Component ---
const Footer = () => (
  <footer className="w-full py-8 border-t border-gray-200 bg-white text-center text-xs text-gray-500 mt-auto">
    <div className="flex justify-center gap-4 mb-2 font-medium">
      <Link to="#" className="hover:text-gray-900">
        서비스 소개
      </Link>
      <Link to="#" className="hover:text-gray-900">
        이용약관
      </Link>
      <Link to="#" className="hover:text-gray-900">
        개인정보처리방침
      </Link>
    </div>
    <p>© 2025 전세 안심 길잡이. All rights reserved.</p>
  </footer>
);

// --- Main Layout Component ---
const Layout = () => {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA]">
      <Header />

      {/* [4] Outlet: 
        자식 라우트(페이지)들이 렌더링되는 위치입니다.
        flex-1을 주어 내용이 적어도 푸터가 바닥에 붙도록 합니다.
      */}
      <main className="flex-1 w-full max-w-[1200px] mx-auto p-4 md:p-6 flex flex-col">
        <Outlet />
      </main>

      <Footer />
    </div>
  );
};

export default Layout;
