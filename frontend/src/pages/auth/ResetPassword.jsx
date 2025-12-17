import React, { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { ChevronLeft, Eye, EyeOff } from "lucide-react";
import { authApi } from "../../api/authApi";

const ResetPassword = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [formData, setFormData] = useState({
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => {
    // location.state에서 email과 token 확인
    if (!location.state?.email) {
      alert("잘못된 접근입니다.");
      navigate("/auth/find-password");
    } else {
      setEmail(location.state.email);
    }
  }, [location, navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.password || !formData.confirmPassword) {
      setError("비밀번호를 모두 입력해주세요.");
      return;
    }

    if (formData.password.length < 6) {
      setError("비밀번호는 6자 이상이어야 합니다.");
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError("비밀번호가 일치하지 않습니다.");
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      await authApi.resetPassword({
        email: email,
        password: formData.password,
        token: location.state?.token,
      });

      alert(
        "비밀번호가 성공적으로 변경되었습니다. 로그인 페이지로 이동합니다."
      );
      navigate("/auth/login");
    } catch (error) {
      setError(
        error.response?.data?.message ||
          "비밀번호 변경에 실패했습니다. 다시 시도해주세요."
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
          to="/auth/find-password"
          className="inline-flex items-center text-sm text-gray-500 hover:text-gray-900 transition-colors group"
        >
          <div className="p-1 rounded-full group-hover:bg-gray-100 mr-1 transition-colors">
            <ChevronLeft size={20} />
          </div>
          비밀번호 찾기로 돌아가기
        </Link>
      </div>

      {/* 메인 카드 영역 */}
      <div className="bg-white p-10 rounded-2xl shadow-lg border border-gray-100 w-full max-w-[480px]">
        <h2 className="text-3xl font-bold text-center text-gray-900 mb-8">
          비밀번호 재설정
        </h2>

        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          {/* 이메일 표시 (읽기 전용) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              이메일
            </label>
            <input
              type="email"
              value={email}
              disabled
              className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 text-gray-500 cursor-not-allowed"
            />
          </div>

          {/* 새 비밀번호 입력 */}
          <div className="relative">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              새 비밀번호
            </label>
            <input
              type={showPassword ? "text" : "password"}
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="새 비밀번호를 입력하세요 (6자 이상)"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-4 top-[42px] text-gray-400 hover:text-gray-600"
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>

          {/* 비밀번호 확인 */}
          <div className="relative">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              비밀번호 확인
            </label>
            <input
              type={showConfirmPassword ? "text" : "password"}
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              placeholder="비밀번호를 다시 입력하세요"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all pr-12"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute right-4 top-[42px] text-gray-400 hover:text-gray-600"
            >
              {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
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
            {isLoading ? "변경 중..." : "비밀번호 변경"}
          </button>
        </form>

        {/* 하단 링크 */}
        <div className="mt-8 text-center text-sm text-gray-500 pt-6 border-t border-gray-100">
          비밀번호를 기억하셨나요?{" "}
          <Link
            to="/auth/login"
            className="text-primary font-bold hover:underline ml-2"
          >
            로그인
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;
