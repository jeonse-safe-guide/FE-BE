const jwt = require("jsonwebtoken");
require("dotenv").config();

const verifyToken = (req, res, next) => {
  // 1. 헤더에서 토큰 추출 (Authorization: Bearer <token>)
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: "Access Token이 없습니다." });
  }

  try {
    // 2. 토큰 검증
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 3. 검증된 사용자 정보를 req.user에 담아서 다음 단계로 전달
    req.user = decoded;
    next();
  } catch (error) {
    console.error("Token Verification Failed:", error.message);
    if (error.name === "TokenExpiredError") {
      return res
        .status(401)
        .json({ message: "토큰이 만료되었습니다.", code: "TOKEN_EXPIRED" });
    }
    return res.status(403).json({ message: "유효하지 않은 토큰입니다." });
  }
};

// 선택적 토큰 검증 (토큰이 있으면 검증, 없으면 통과)
const verifyTokenOptional = (req, res, next) => {
  try {
    const authHeader = req.headers["authorization"];
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      // 토큰이 없으면 req.user를 설정하지 않고 통과
      return next();
    }

    const token = authHeader.substring(7);
    if (!token) {
      return next();
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    // 토큰 검증 실패해도 통과 (선택적이므로)
    next();
  }
};

module.exports = {
  verifyToken,
  verifyTokenOptional,
};
