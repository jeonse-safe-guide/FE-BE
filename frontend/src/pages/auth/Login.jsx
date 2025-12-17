import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "../../hooks/useAuth"; // [변경] 훅만 사용

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth(); // [변경] Context에서 login 함수 가져옴

  const [formData, setFormData] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const from = location.state?.from?.pathname || "/";

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.email || !formData.password) {
      alert("이메일과 비밀번호를 모두 입력해주세요.");
      return;
    }

    setIsLoading(true);

    try {
      // [핵심 변경] 컴포넌트가 API를 직접 부르지 않고, 훅에게 위임함
      await login(formData.email, formData.password);

      // 성공하면 페이지 이동
      navigate(from, { replace: true });
    } catch (error) {
      // 실패 처리는 여기서 (Context가 에러를 throw 했으므로)
      alert(
        error.response?.data?.message ||
          "로그인에 실패했습니다. 이메일과 비밀번호를 확인해주세요."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[600px] py-12 animate-fade-in">
      <div className="bg-white p-10 rounded-2xl shadow-lg border border-gray-100 w-full max-w-[480px]">
        <h2 className="text-3xl font-bold text-center text-gray-900 mb-10">
          로그인
        </h2>

        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              이메일 또는 아이디
            </label>
            <input
              type="text"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="example@email.com"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
            />
          </div>

          <div className="relative">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              비밀번호
            </label>
            <input
              type={showPassword ? "text" : "password"}
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="비밀번호를 입력하세요"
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

          <div className="flex justify-end">
            <Link
              to="/auth/find-password"
              className="text-sm text-primary font-bold hover:underline"
            >
              비밀번호 찾기
            </Link>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className={`w-full py-4 rounded-lg font-bold text-lg mt-2 transition-all shadow-md ${
              isLoading
                ? "bg-gray-400 cursor-not-allowed"
                : "bg-primary text-white hover:bg-blue-600 active:scale-[0.98]"
            }`}
          >
            {isLoading ? "로그인 중..." : "로그인"}
          </button>
        </form>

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

export default Login;
