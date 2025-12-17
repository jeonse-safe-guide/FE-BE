//////////////////////////////////////////////
// 작성자 : 가천대학교 컴퓨터공학과 202337646 김호진
//////////////////////////////////////////////
import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

// [1] Context Provider (전역 상태 관리)
import { AuthProvider } from "./contexts/AuthContext";
import { useAuth } from "./hooks/useAuth";

// [2] Layout & Route Guard
import Layout from "./components/Layout";
import PrivateRoute from "./components/PrivateRoute";

// [3] Pages - Home
import Home from "./pages/Home";

// [4] Pages - Auth Domain (인증)
import Login from "./pages/auth/Login";
import Signup from "./pages/auth/Signup";
import FindPassword from "./pages/auth/FindPassword";
import ResetPassword from "./pages/auth/ResetPassword";

// [5] Pages - Analysis Domain (분석)
import Upload from "./pages/analysis/Upload";
import Processing from "./pages/analysis/Processing";
import Result from "./pages/analysis/Result";
import Checklist from "./pages/analysis/Checklist";
import OcrReview from "./pages/analysis/OcrReview";
import PropertySearch from "./pages/analysis/PropertySearch";

// [6] Pages - Reports Domain (신고)
import ReportList from "./pages/reports/ReportList";
import ReportWrite from "./pages/reports/ReportWrite";
import ReportEdit from "./pages/reports/ReportEdit";
import ReportDetail from "./pages/reports/ReportDetail";

// [7] Pages - MyPage Domain (마이페이지)
import MyPageMain from "./pages/mypage/MyPageMain";
import EditProfile from "./pages/mypage/EditProfile";
import MyReportDetail from "./pages/mypage/MyReportDetail";
import AdminPanel from "./pages/admin/AdminPanel";

function AppContent() {
  const { loading } = useAuth();

  // 초기 로딩 중일 때는 로딩 화면 표시
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA]">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4"></div>
          <p className="text-gray-500">로딩 중...</p>
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        {/* 모든 페이지는 Layout(헤더+푸터) 안에 렌더링 됩니다. */}
        <Route path="/" element={<Layout />}>
          {/* --- Public Routes (누구나 접근 가능) --- */}
          <Route index element={<Home />} />

          {/* 인증 관련 */}
          <Route path="auth">
            <Route path="login" element={<Login />} />
            <Route path="signup" element={<Signup />} />
            <Route path="find-password" element={<FindPassword />} />
            <Route path="reset-password" element={<ResetPassword />} />
          </Route>

          {/* 분석 서비스 관련 (일단 공개로 설정, 필요시 PrivateRoute로 감싸기) */}
          <Route path="analysis">
            <Route path="search" element={<PropertySearch />} />
            <Route path="upload" element={<Upload />} />
            <Route path="ocr-review" element={<OcrReview />} />
            <Route path="processing" element={<Processing />} />
            <Route path="result" element={<Result />} />
            <Route path="checklist" element={<Checklist />} />
          </Route>

          {/* 신고 내역 조회 (목록과 상세는 공개) */}
          <Route path="reports">
            <Route index element={<ReportList />} />
            <Route path=":id" element={<ReportDetail />} />
          </Route>

          {/* --- Protected Routes (로그인 필요) --- */}
          {/* PrivateRoute 컴포넌트가 로그인 여부를 체크하고 튕겨냅니다. */}

          <Route element={<PrivateRoute />}>
            {/* 신고하기 기능은 로그인한 유저만 (특정 경로를 먼저 정의) */}
            <Route path="reports/write" element={<ReportWrite />} />

            {/* 마이페이지 전체는 로그인한 유저만 */}
            <Route path="mypage">
              <Route index element={<MyPageMain />} />
              <Route path="edit" element={<EditProfile />} />
              <Route path="report/:id" element={<MyReportDetail />} />
              <Route path="report/:id/edit" element={<ReportEdit />} />
            </Route>

            {/* 관리자 전용 페이지 (로그인 후 role 체크는 컴포넌트 내부에서 수행) */}
            <Route path="admin" element={<AdminPanel />} />
          </Route>

          {/* --- 404 Not Found (없는 페이지 처리) --- */}
          <Route
            path="*"
            element={
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <h2 className="text-4xl font-bold text-gray-300 mb-4">404</h2>
                <p className="text-gray-500 mb-6">페이지를 찾을 수 없습니다.</p>
                <a href="/" className="text-primary hover:underline">
                  홈으로 돌아가기
                </a>
              </div>
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
