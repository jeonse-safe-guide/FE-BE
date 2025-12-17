import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Check } from "lucide-react";
import { useAuth } from "../../hooks/useAuth"; // [변경] 훅만 사용

const Signup = () => {
  const navigate = useNavigate();
  const { signup } = useAuth(); // [변경] Context에서 signup 함수 가져옴

  const [formData, setFormData] = useState({
    email: "",
    password: "",
    confirmPassword: "",
    nickname: "",
    phone: "",
  });
  const [agreed, setAgreed] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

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
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    // (유효성 검사 로직 동일 - 생략 가능하나 안전을 위해 유지)
    const { email, password, confirmPassword, nickname, phone } = formData;
    if (!email || !password || !confirmPassword || !nickname || !phone)
      return alert("모든 정보를 입력해주세요.");
    if (password !== confirmPassword)
      return alert("비밀번호가 일치하지 않습니다.");
    if (!agreed) return alert("약관에 동의해주세요.");

    setIsLoading(true);

    try {
      // [핵심 변경] 훅을 통해 회원가입 요청
      await signup({ email, password, nickname, phone });

      alert("회원가입이 완료되었습니다! 로그인 페이지로 이동합니다.");
      navigate("/auth/login");
    } catch (error) {
      alert(
        error.response?.data?.message || "회원가입 중 오류가 발생했습니다."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[700px] py-12 animate-fade-in">
      <div className="bg-white p-10 rounded-2xl shadow-lg border border-gray-100 w-full max-w-[480px]">
        <h2 className="text-2xl font-bold text-center text-gray-900 mb-8">
          회원가입
        </h2>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* ... (입력 필드 UI는 기존과 100% 동일하므로 그대로 사용) ... */}

          {/* 이메일 */}
          <div>
            <label className="block text-sm text-gray-600 mb-1">이메일</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="example@email.com"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:border-primary outline-none"
            />
          </div>

          {/* 비밀번호 & 확인 */}
          <div className="relative">
            <label className="block text-sm text-gray-600 mb-1">비밀번호</label>
            <input
              type={showPassword ? "text" : "password"}
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="비밀번호"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:border-primary outline-none pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-4 top-[35px] text-gray-400"
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
          <div className="relative">
            <label className="block text-sm text-gray-600 mb-1">
              비밀번호 확인
            </label>
            <input
              type={showConfirmPassword ? "text" : "password"}
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              placeholder="비밀번호 확인"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:border-primary outline-none pr-12"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute right-4 top-[35px] text-gray-400"
            >
              {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>

          {/* 닉네임 & 전화번호 */}
          <div>
            <label className="block text-sm text-gray-600 mb-1">닉네임</label>
            <input
              type="text"
              name="nickname"
              value={formData.nickname}
              onChange={handleChange}
              placeholder="닉네임"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:border-primary outline-none"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">전화번호</label>
            <input
              type="text"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              placeholder="010-1234-5678"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:border-primary outline-none"
            />
          </div>

          {/* 약관 동의 */}
          <div
            className="flex items-center gap-2 mt-2 cursor-pointer"
            onClick={() => setAgreed(!agreed)}
          >
            <div
              className={`w-5 h-5 border rounded flex items-center justify-center ${
                agreed
                  ? "bg-gray-800 border-gray-800"
                  : "border-gray-300 bg-white"
              }`}
            >
              {agreed && <Check size={14} className="text-white" />}
            </div>
            <label className="text-sm text-gray-600 cursor-pointer select-none">
              이용약관 및 개인정보처리방침에 동의합니다
            </label>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className={`w-full py-4 rounded-lg font-bold mt-4 transition-all shadow-md ${
              isLoading
                ? "bg-gray-400"
                : "bg-primary text-white hover:bg-blue-600"
            }`}
          >
            {isLoading ? "가입 처리 중..." : "회원가입"}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-gray-500">
          이미 계정이 있으신가요?{" "}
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

export default Signup;
