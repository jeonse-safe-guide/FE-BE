import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FileText,
  Clock,
  AlertCircle,
  CheckCircle,
  ChevronRight,
  User,
  LogOut,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth"; // 전역 로그인 정보 및 로그아웃 함수

const MyPageMain = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // [1] 탭 상태 관리 (기본값: 분석 내역)
  // URL 파라미터(?tab=reports)로 제어하고 싶다면 useSearchParams를 사용할 수도 있습니다.
  const [activeTab, setActiveTab] = useState("analysis");

  // [2] 탭 메뉴 데이터
  const tabs = [
    { id: "analysis", label: "분석 내역" },
    { id: "reports", label: "신고 내역" },
    { id: "profile", label: "프로필" },
  ];

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="w-full max-w-[800px] animate-fade-in mx-auto pb-10">
      {/* --- 헤더 --- */}
      <h2 className="text-3xl font-bold text-gray-900 mb-6">마이페이지</h2>

      {/* --- 탭 네비게이션 --- */}
      <div className="flex border-b border-gray-200 mb-8 overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`
              px-6 py-3 font-bold text-sm transition-all whitespace-nowrap relative
              ${
                activeTab === tab.id
                  ? "text-primary"
                  : "text-gray-500 hover:text-gray-700 hover:bg-gray-50"
              }
            `}
          >
            {tab.label}
            {/* 활성 탭 하단 바 (애니메이션 효과) */}
            {activeTab === tab.id && (
              <div className="absolute bottom-0 left-0 w-full h-[3px] bg-primary rounded-t-full animate-scale-x-in origin-left"></div>
            )}
          </button>
        ))}
      </div>

      {/* --- 탭 컨텐츠 렌더링 --- */}
      <div className="min-h-[400px]">
        {activeTab === "analysis" && <AnalysisTab />}
        {activeTab === "reports" && <ReportsTab />}
        {activeTab === "profile" && (
          <ProfileTab user={user} onLogout={handleLogout} />
        )}
      </div>
    </div>
  );
};

// =================================================================
// [서브 컴포넌트 1] 분석 내역 탭 (이미지 13)
// =================================================================
const AnalysisTab = () => {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const loadHistory = async () => {
      try {
        setLoading(true);
        const { userApi } = await import("../../api/userApi");
        const data = await userApi.getMyAnalysis();
        setHistory(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error("분석 내역 로드 실패:", err);
        setError("분석 내역을 불러오는데 실패했습니다.");
        setHistory([]);
      } finally {
        setLoading(false);
      }
    };

    loadHistory();
  }, []);

  // 상태별 뱃지 UI 헬퍼
  const getStatusBadge = (status) => {
    switch (status) {
      case "danger":
        return (
          <span className="text-red-600 bg-red-100 px-3 py-1 rounded-md text-xs font-bold border border-red-200">
            위험
          </span>
        );
      case "warning":
        return (
          <span className="text-yellow-600 bg-yellow-100 px-3 py-1 rounded-md text-xs font-bold border border-yellow-200">
            주의
          </span>
        );
      case "safe":
        return (
          <span className="text-green-600 bg-green-100 px-3 py-1 rounded-md text-xs font-bold border border-green-200">
            안전
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* 안내 박스 */}
      <div className="bg-blue-50 border border-blue-100 p-4 rounded-xl flex items-start gap-3 mb-2">
        <FileText className="text-primary shrink-0 mt-0.5" size={20} />
        <div>
          <h4 className="font-bold text-blue-900 text-sm mb-1">
            분석 내역 안내
          </h4>
          <p className="text-blue-700 text-xs leading-relaxed">
            최근 분석한 등기부등본의 결과를 확인할 수 있습니다. 각 항목을
            클릭하면 상세한 분석 결과를 다시 볼 수 있습니다.
          </p>
        </div>
      </div>

      {/* 로딩 상태 */}
      {loading && (
        <div className="text-center py-20 text-gray-500">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-4"></div>
          <p>분석 내역을 불러오는 중...</p>
        </div>
      )}

      {/* 에러 상태 */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
          <p className="text-red-600">{error}</p>
        </div>
      )}

      {/* 빈 상태 */}
      {!loading && !error && history.length === 0 && (
        <div className="text-center py-20 text-gray-500 bg-gray-50 rounded-xl border border-dashed border-gray-300">
          분석한 내역이 없습니다.
        </div>
      )}

      {/* 리스트 아이템 */}
      {!loading &&
        history.map((item) => (
          <Link
            key={item.id}
            to={`/analysis/result?id=${item.id}`}
            className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm hover:border-primary hover:shadow-md cursor-pointer transition-all flex justify-between items-center group"
          >
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <FileText
                  size={18}
                  className="text-gray-400 group-hover:text-primary transition-colors"
                />
                <h3 className="font-bold text-gray-900 group-hover:text-primary transition-colors">
                  {item.name}
                </h3>
              </div>
              <p className="text-sm text-gray-600 mb-2">{item.address}</p>
              <p className="text-xs text-gray-400 flex items-center gap-1 font-medium">
                <Clock size={12} /> 분석일: {item.date}
              </p>
            </div>

            <div className="flex flex-col items-end gap-2">
              {getStatusBadge(item.status)}
              {item.status !== "safe" && (
                <span className="text-xs text-gray-500 flex items-center gap-1">
                  <AlertCircle size={12} /> 위험요소 {item.risks}개
                </span>
              )}
              {item.status === "safe" && (
                <span className="text-xs text-gray-500 flex items-center gap-1">
                  <CheckCircle size={12} /> 안전함
                </span>
              )}
            </div>
          </Link>
        ))}
    </div>
  );
};

// =================================================================
// [서브 컴포넌트 2] 신고 내역 탭 (이미지 14)
// =================================================================
const ReportsTab = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const loadReports = async () => {
      try {
        setLoading(true);
        const { userApi } = await import("../../api/userApi");
        const data = await userApi.getMyReports();
        setReports(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error("신고 내역 로드 실패:", err);
        setError("신고 내역을 불러오는데 실패했습니다.");
        setReports([]);
      } finally {
        setLoading(false);
      }
    };

    loadReports();
  }, []);

  return (
    <div className="flex flex-col gap-4">
      {/* 로딩 상태 */}
      {loading && (
        <div className="text-center py-20 text-gray-500">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-4"></div>
          <p>신고 내역을 불러오는 중...</p>
        </div>
      )}

      {/* 에러 상태 */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
          <p className="text-red-600">{error}</p>
        </div>
      )}

      {/* 빈 상태 */}
      {!loading && !error && reports.length === 0 && (
        <div className="text-center py-20 text-gray-500 bg-gray-50 rounded-xl border border-dashed border-gray-300">
          신고한 내역이 없습니다.
        </div>
      )}

      {/* 리스트 아이템 */}
      {!loading &&
        reports.map((item) => (
          <Link
            key={item.id}
            to={`/mypage/report/${item.id}`}
            className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-all block group"
          >
            <div className="flex justify-between items-start mb-3">
              <h3 className="font-bold text-gray-900 text-lg group-hover:text-primary transition-colors">
                {item.title}
              </h3>
              {item.status === "completed" ? (
                <span className="bg-blue-100 text-blue-600 px-3 py-1 rounded-md text-xs font-bold border border-blue-200">
                  접수 완료
                </span>
              ) : item.status === "rejected" ? (
                <span className="bg-red-100 text-red-600 px-3 py-1 rounded-md text-xs font-bold border border-red-200">
                  반려됨
                </span>
              ) : (
                <span className="bg-yellow-100 text-yellow-600 px-3 py-1 rounded-md text-xs font-bold border border-yellow-200">
                  검토 중
                </span>
              )}
            </div>

            <p className="text-sm text-gray-600 mb-4 font-medium">
              {item.location}
            </p>

            <div className="flex items-center gap-4 text-xs text-gray-500 pt-4 border-t border-gray-100">
              <span className="flex items-center gap-1">
                <Clock size={12} /> 신고일: {item.date}
              </span>
              <span className="font-bold text-gray-700">
                피해금액: {item.amount}
              </span>
            </div>
          </Link>
        ))}
    </div>
  );
};

// =================================================================
// [서브 컴포넌트 3] 프로필 탭 (이미지 16)
// =================================================================
const ProfileTab = ({ user, onLogout }) => {
  return (
    <div className="bg-white p-8 rounded-xl border border-gray-200 shadow-sm">
      <div className="flex items-center justify-between mb-8 pb-4 border-b border-gray-100">
        <h3 className="font-bold text-gray-900 text-lg flex items-center gap-2">
          <User className="text-primary" size={24} />
          프로필 정보
        </h3>
      </div>

      <div className="space-y-8 mb-10">
        <div className="grid grid-cols-[100px_1fr] items-center gap-4">
          <label className="text-sm font-bold text-gray-500">닉네임</label>
          <p className="text-gray-900 font-medium text-lg">
            {user?.nickname || "홍길동"}
          </p>
        </div>

        <div className="grid grid-cols-[100px_1fr] items-center gap-4">
          <label className="text-sm font-bold text-gray-500">이메일</label>
          <p className="text-gray-900 font-medium">
            {user?.email || "user@example.com"}
          </p>
        </div>

        <div className="grid grid-cols-[100px_1fr] items-center gap-4">
          <label className="text-sm font-bold text-gray-500">전화번호</label>
          <p className="text-gray-900 font-medium">
            {user?.phone || "010-1234-5678"}
          </p>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-3">
        <Link
          to="/mypage/edit"
          className="flex-1 bg-primary text-white py-3.5 rounded-lg font-bold text-center hover:bg-blue-600 transition-colors shadow-sm"
        >
          프로필 수정
        </Link>
        <button
          onClick={onLogout}
          className="flex-1 bg-gray-100 text-gray-600 py-3.5 rounded-lg font-bold hover:bg-gray-200 transition-colors flex items-center justify-center gap-2"
        >
          <LogOut size={18} /> 로그아웃
        </button>
      </div>

      <div className="mt-6 text-center">
        <button className="text-xs text-gray-400 underline hover:text-red-500 transition-colors">
          회원탈퇴
        </button>
      </div>
    </div>
  );
};

export default MyPageMain;
