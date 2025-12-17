import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft, Mail, Phone } from "lucide-react";
import { authApi } from "../../api/authApi";

const FindPassword = () => {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    email: "",
    phone: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  // 전화번호 자동 포맷팅 함수
  const formatPhoneNumber = (value) => {
    // 숫자만 추출
    const numbers = value.replace(/[^\d]/g, "");

    // 길이에 따라 하이픈 추가
    if (numbers.length <= 3) {
      return numbers;
    } else if (numbers.length <= 7) {
      return `${numbers.slice(0, 3)}-${numbers.slice(3)}`;
    } else if (numbers.length <= 11) {
      return `${numbers.slice(0, 3)}-${numbers.slice(3, 7)}-${numbers.slice(
        7
      )}`;
    } else {
      // 11자리 초과 시 자르기
      return `${numbers.slice(0, 3)}-${numbers.slice(3, 7)}-${numbers.slice(
        7,
        11
      )}`;
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    // 전화번호 필드인 경우 자동 포맷팅
    if (name === "phone") {
      const formatted = formatPhoneNumber(value);
      setFormData((prev) => ({ ...prev, [name]: formatted }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.email || !formData.phone) {
      setError("이메일과 전화번호를 모두 입력해주세요.");
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      const response = await authApi.findPassword({
        email: formData.email,
        phone: formData.phone,
      });

      // 성공 시 비밀번호 재설정 페이지로 이동
      navigate("/auth/reset-password", {
        state: { email: formData.email, token: response.data?.token },
      });
    } catch (error) {
      setError(
        error.response?.data?.message ||
          "이메일 또는 전화번호가 일치하지 않습니다."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[600px] py-12 animate-fade-in">
      {/* 상단 뒤로가기 링크 */}
      <div className="w-full max-w-[480px] mb-6">
        <Link
          to="/auth/login"
          className="inline-flex items-center text-sm text-gray-500 hover:text-gray-900 transition-colors group"
        >
          <div className="p-1 rounded-full group-hover:bg-gray-100 mr-1 transition-colors">
            <ChevronLeft size={20} />
          </div>
          로그인으로 돌아가기
        </Link>
      </div>

      {/* 메인 카드 영역 */}
      <div className="bg-white p-10 rounded-2xl shadow-lg border border-gray-100 w-full max-w-[480px]">
        <h2 className="text-3xl font-bold text-center text-gray-900 mb-8">
          비밀번호 찾기
        </h2>

        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          {/* 이메일 입력 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              이메일
            </label>
            <div className="relative">
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="가입 시 사용한 이메일"
                className="w-full pl-11 pr-4 py-3 border border-gray-300 rounded-lg focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all placeholder:text-gray-400"
              />
              <Mail
                className="absolute left-4 top-3.5 text-gray-400"
                size={18}
              />
            </div>
          </div>

          {/* 전화번호 입력 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              전화번호
            </label>
            <div className="relative">
              <input
                type="text"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                placeholder="010-1234-5678"
                className="w-full pl-11 pr-4 py-3 border border-gray-300 rounded-lg focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all placeholder:text-gray-400"
              />
              <Phone
                className="absolute left-4 top-3.5 text-gray-400"
                size={18}
              />
            </div>
          </div>

          {/* 에러 메시지 */}
          {error && (
            <div className="text-red-500 text-sm text-center">{error}</div>
          )}

          {/* 제출 버튼 */}
          <button
            type="submit"
            disabled={isLoading}
            className={`w-full bg-primary text-white py-4 rounded-lg font-bold text-lg mt-2 transition-all shadow-md hover:shadow-lg ${
              isLoading
                ? "bg-gray-400 cursor-not-allowed"
                : "hover:bg-blue-600 active:scale-[0.98]"
            }`}
          >
            {isLoading ? "확인 중..." : "확인"}
          </button>
        </form>

        {/* 하단 링크 */}
        <div className="mt-8 text-center text-sm text-gray-500 pt-6 border-t border-gray-100">
          계정이 없으신가요?{" "}
          <Link
            to="/auth/signup"
            className="text-primary font-bold hover:underline ml-2"
          >
            회원가입
          </Link>
        </div>
      </div>
    </div>
  );
};

export default FindPassword;
