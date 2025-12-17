const authService = require("../services/authService");

// 회원가입 컨트롤러
exports.signup = async (req, res) => {
  try {
    const { email, password, nickname, phone } = req.body;

    if (!email || !password || !nickname) {
      return res.status(400).json({ message: "필수 입력값이 누락되었습니다." });
    }

    const result = await authService.signup({
      email,
      password,
      nickname,
      phone,
    });
    res.status(201).json({ message: "회원가입 성공", data: result });
  } catch (error) {
    if (error.message === "ALREADY_EXISTS") {
      return res.status(409).json({ message: "이미 가입된 이메일입니다." });
    }
    if (error.message === "DATABASE_CONNECTION_ERROR") {
      console.error("❌ Database connection failed during signup");
      return res.status(500).json({
        message:
          "데이터베이스 연결에 실패했습니다. 서버 관리자에게 문의하세요.",
      });
    }
    console.error("❌ Signup error:", error);
    res.status(500).json({
      message: "회원가입 중 오류가 발생했습니다.",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// 로그인 컨트롤러
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const result = await authService.login(email, password);
    res.status(200).json(result);
  } catch (error) {
    if (
      error.message === "USER_NOT_FOUND" ||
      error.message === "INVALID_PASSWORD"
    ) {
      return res
        .status(401)
        .json({ message: "이메일 또는 비밀번호가 일치하지 않습니다." });
    }
    console.error(error);
    res.status(500).json({ message: "로그인 처리 중 오류가 발생했습니다." });
  }
};

// 토큰 갱신 컨트롤러
exports.refresh = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ message: "Refresh Token이 필요합니다." });
    }

    const result = await authService.refresh(refreshToken);
    res.status(200).json(result);
  } catch (error) {
    res.status(403).json({ message: "유효하지 않거나 만료된 토큰입니다." });
  }
};

// 로그아웃 컨트롤러
exports.logout = async (req, res) => {
  try {
    res.status(200).json({ message: "로그아웃 되었습니다." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "로그아웃 중 오류가 발생했습니다." });
  }
};

// 토큰 검증 컨트롤러
exports.verifyToken = async (req, res) => {
  try {
    // authMiddleware.verifyToken이 이미 토큰을 검증했으므로
    // req.user에 사용자 정보가 담겨있음
    res.status(200).json({
      message: "토큰이 유효합니다.",
      user: req.user,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "토큰 검증 중 오류가 발생했습니다." });
  }
};

// 비밀번호 찾기 컨트롤러
exports.findPassword = async (req, res) => {
  try {
    const { email, phone } = req.body;

    if (!email || !phone) {
      return res
        .status(400)
        .json({ message: "이메일과 전화번호를 모두 입력해주세요." });
    }

    const result = await authService.findPassword(email, phone);
    res.status(200).json({
      message: "이메일과 전화번호가 확인되었습니다.",
      data: result,
    });
  } catch (error) {
    if (error.message === "USER_NOT_FOUND") {
      return res.status(404).json({
        message: "이메일 또는 전화번호가 일치하지 않습니다.",
      });
    }
    console.error("❌ Find password error:", error);
    res.status(500).json({
      message: "비밀번호 찾기 중 오류가 발생했습니다.",
    });
  }
};

// 비밀번호 재설정 컨트롤러
exports.resetPassword = async (req, res) => {
  try {
    const { email, password, token } = req.body;

    if (!email || !password || !token) {
      return res.status(400).json({
        message: "이메일, 비밀번호, 토큰이 모두 필요합니다.",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "비밀번호는 6자 이상이어야 합니다.",
      });
    }

    const result = await authService.resetPassword(email, password, token);
    res.status(200).json(result);
  } catch (error) {
    if (
      error.message === "INVALID_TOKEN" ||
      error.message === "EMAIL_MISMATCH"
    ) {
      return res.status(403).json({
        message: "유효하지 않거나 만료된 토큰입니다. 다시 시도해주세요.",
      });
    }
    if (error.message === "USER_NOT_FOUND") {
      return res.status(404).json({
        message: "사용자를 찾을 수 없습니다.",
      });
    }
    console.error("❌ Reset password error:", error);
    res.status(500).json({
      message: "비밀번호 재설정 중 오류가 발생했습니다.",
    });
  }
};
