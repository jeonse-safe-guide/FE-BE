import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft, Eye, EyeOff } from "lucide-react";
import { useAuth } from "../../hooks/useAuth"; // 현재 로그인한 정보 가져오기

const EditProfile = () => {
  const navigate = useNavigate();
  const { user } = useAuth(); // 전역 상태에서 현재 유저 정보 가져옴

  // [1] 폼 데이터 상태 관리
  // 초기값은 로그인한 유저 정보(user)가 있으면 그것을, 없으면 빈 문자열 사용
  const [formData, setFormData] = useState({
    nickname: "",
    phone: "",
    currentPassword: "",
    newPassword: "",
    confirmNewPassword: "",
  });

  // [2] 비밀번호 보이기/숨기기 상태 (3개 필드 각각 관리)
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  const [isLoading, setIsLoading] = useState(false);

  // 컴포넌트 마운트 시 초기 데이터 설정
  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        ...prev,
        nickname: user.nickname || "홍길동", // 기본값 예시
        phone: user.phone || "010-1234-5678",
      }));
    }
  }, [user]);

  // 입력 핸들러
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // 비밀번호 토글 핸들러
  const toggleVisibility = (field) => {
    setShowPasswords((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  // [3] 저장 핸들러
  const handleSubmit = async (e) => {
    e.preventDefault();

    // 유효성 검사: 새 비밀번호를 입력했다면 확인란도 필수
    if (
      formData.newPassword &&
      formData.newPassword !== formData.confirmNewPassword
    ) {
      alert("새 비밀번호가 일치하지 않습니다.");
      return;
    }

    if (formData.newPassword && !formData.currentPassword) {
      alert("비밀번호를 변경하려면 현재 비밀번호를 입력해야 합니다.");
      return;
    }

    setIsLoading(true);

    try {
      // ----------------------------------------------------------------
      // [BACKEND connection] 프로필 수정 API 호출
      // ----------------------------------------------------------------
      /*
        const payload = {
          nickname: formData.nickname,
          phone: formData.phone,
          // 비밀번호 필드가 비어있지 않을 때만 전송
          ...(formData.newPassword && { 
              currentPassword: formData.currentPassword, 
              newPassword: formData.newPassword 
          })
        };
        await userApi.updateProfile(payload);
      */

      // 더미 딜레이
      await new Promise((resolve) => setTimeout(resolve, 1000));

      alert("프로필이 성공적으로 수정되었습니다.");
      navigate("/mypage"); // 저장 후 마이페이지로 이동
    } catch (error) {
      console.error("Update failed:", error);
      alert("프로필 수정 중 오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-[600px] mx-auto animate-fade-in pb-10">
      {/* --- 상단 네비게이션 --- */}
      <Link
        to="/mypage"
        className="inline-flex items-center gap-1 text-sm text-gray-500 mb-6 hover:text-gray-900 transition-colors group"
      >
        <div className="p-1 rounded-full group-hover:bg-gray-200 transition-colors">
          <ChevronLeft size={18} />
        </div>
        마이페이지로 돌아가기
      </Link>

      {/* --- 메인 카드 --- */}
      <div className="bg-white p-8 md:p-10 rounded-2xl border border-gray-200 shadow-sm">
        <h2 className="text-2xl font-bold text-gray-900 mb-8 pb-4 border-b border-gray-100">
          프로필 수정
        </h2>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 1. 기본 정보 섹션 */}
          <div className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                닉네임
              </label>
              <input
                type="text"
                name="nickname"
                value={formData.nickname}
                onChange={handleChange}
                placeholder="닉네임"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                전화번호
              </label>
              <input
                type="text"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder="010-1234-5678"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
              />
            </div>
          </div>

          {/* 2. 비밀번호 변경 섹션 (구분선으로 분리) */}
          <div className="border-t border-gray-100 pt-8 mt-4">
            <h3 className="font-bold text-gray-900 mb-6">비밀번호 변경</h3>

            <div className="space-y-5">
              {/* 현재 비밀번호 */}
              <div className="relative">
                <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wide">
                  현재 비밀번호
                </label>
                <input
                  type={showPasswords.current ? "text" : "password"}
                  name="currentPassword"
                  value={formData.currentPassword}
                  onChange={handleChange}
                  placeholder="현재 비밀번호를 입력하세요"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all pr-12"
                />
                <button
                  type="button"
                  onClick={() => toggleVisibility("current")}
                  className="absolute right-4 top-[35px] text-gray-400 hover:text-gray-600"
                >
                  {showPasswords.current ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>

              {/* 새 비밀번호 */}
              <div className="relative">
                <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wide">
                  새 비밀번호
                </label>
                <input
                  type={showPasswords.new ? "text" : "password"}
                  name="newPassword"
                  value={formData.newPassword}
                  onChange={handleChange}
                  placeholder="변경할 비밀번호를 입력하세요"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all pr-12"
                />
                <button
                  type="button"
                  onClick={() => toggleVisibility("new")}
                  className="absolute right-4 top-[35px] text-gray-400 hover:text-gray-600"
                >
                  {showPasswords.new ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              {/* 새 비밀번호 확인 */}
              <div className="relative">
                <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wide">
                  새 비밀번호 확인
                </label>
                <input
                  type={showPasswords.confirm ? "text" : "password"}
                  name="confirmNewPassword"
                  value={formData.confirmNewPassword}
                  onChange={handleChange}
                  placeholder="변경할 비밀번호를 다시 입력하세요"
                  className={`w-full px-4 py-3 border rounded-lg outline-none transition-all pr-12
                    ${
                      formData.confirmNewPassword &&
                      formData.newPassword !== formData.confirmNewPassword
                        ? "border-red-300 focus:border-red-500 bg-red-50"
                        : "border-gray-300 focus:border-primary focus:ring-1 focus:ring-primary"
                    }`}
                />
                <button
                  type="button"
                  onClick={() => toggleVisibility("confirm")}
                  className="absolute right-4 top-[35px] text-gray-400 hover:text-gray-600"
                >
                  {showPasswords.confirm ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
                {/* 불일치 메시지 */}
                {formData.confirmNewPassword &&
                  formData.newPassword !== formData.confirmNewPassword && (
                    <p className="text-xs text-red-500 mt-1">
                      비밀번호가 일치하지 않습니다.
                    </p>
                  )}
              </div>
            </div>
          </div>

          {/* 저장 버튼 */}
          <button
            type="submit"
            disabled={isLoading}
            className={`
              w-full py-4 rounded-lg font-bold text-lg mt-4 transition-all shadow-md
              ${
                isLoading
                  ? "bg-gray-400 cursor-not-allowed"
                  : "bg-primary text-white hover:bg-blue-600 active:scale-[0.98] hover:shadow-lg"
              }
            `}
          >
            {isLoading ? "저장 중..." : "저장하기"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default EditProfile;
