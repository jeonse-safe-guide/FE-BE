////////////////////////////////////////////////
// 작성자 : 가천대학교 컴퓨터공학과 202337646 김호진
///////////////////////////////////////////////
const pool = require("../config/db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
require("dotenv").config();

// 비밀번호 해싱 (암호화)
const hashPassword = async (password) => {
  const salt = await bcrypt.genSalt(10);
  return await bcrypt.hash(password, salt);
};

// 토큰 생성 유틸리티
const generateTokens = (user) => {
  const payload = {
    id: user.id,
    email: user.email,
    role: user.role || "USER",
  };

  const accessToken = jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: "1h",
  }); // 1시간
  const refreshToken = jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: "14d",
  }); // 14일

  return { accessToken, refreshToken };
};

// ==========================================
// 1. 회원가입 로직
// ==========================================
exports.signup = async ({ email, password, nickname, phone }) => {
  const conn = await pool.getConnection();
  try {
    // 이메일 중복 체크
    const [existing] = await conn.query(
      "SELECT id FROM users WHERE email = ?",
      [email]
    );
    if (existing.length > 0) {
      throw new Error("ALREADY_EXISTS");
    }

    // 비밀번호 암호화
    const hashedPassword = await hashPassword(password);

    // 관리자 이메일 목록 (환경변수 또는 하드코딩)
    // 환경변수에서 관리자 이메일 목록을 가져오거나, 기본값 사용
    const adminEmails = process.env.ADMIN_EMAILS
      ? process.env.ADMIN_EMAILS.split(",").map((e) => e.trim())
      : ["admin@example.com", "admin@jeonse-safe.com"]; // 기본 관리자 이메일

    // 특정 이메일로 가입하는 경우 관리자 권한 부여
    const role = adminEmails.includes(email.toLowerCase()) ? "admin" : "USER";

    // DB 저장
    const [result] = await conn.query(
      "INSERT INTO users (email, password, nickname, phone, role) VALUES (?, ?, ?, ?, ?)",
      [email, hashedPassword, nickname, phone, role]
    );

    console.log(`✅ User created: ${email} with role: ${role}`);

    return { id: result.insertId, email, nickname, role };
  } catch (err) {
    console.error("❌ Signup error:", err);
    // DB 연결 에러인지 확인
    if (
      err.code === "ECONNREFUSED" ||
      err.code === "PROTOCOL_CONNECTION_LOST"
    ) {
      console.error(
        "❌ Database connection error. Please check your .env file and MySQL service."
      );
      throw new Error("DATABASE_CONNECTION_ERROR");
    }
    throw err;
  } finally {
    conn.release();
  }
};

// ==========================================
// 2. 로그인 로직
// ==========================================
exports.login = async (email, password) => {
  const conn = await pool.getConnection();
  try {
    // 사용자 조회
    const [users] = await conn.query("SELECT * FROM users WHERE email = ?", [
      email,
    ]);
    const user = users[0];

    if (!user) {
      throw new Error("USER_NOT_FOUND");
    }

    // 비밀번호 비교
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      throw new Error("INVALID_PASSWORD");
    }

    // 토큰 발급
    const tokens = generateTokens(user);

    // (선택사항) Refresh Token을 DB나 Redis에 저장하는 로직이 여기에 들어갈 수 있음

    return {
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
        nickname: user.nickname,
        role: user.role,
      },
    };
  } catch (err) {
    throw err;
  } finally {
    conn.release();
  }
};

// ==========================================
// 3. 토큰 갱신 로직
// ==========================================
exports.refresh = async (refreshToken) => {
  try {
    // 토큰 검증
    const decoded = jwt.verify(refreshToken, process.env.JWT_SECRET);

    // 새로운 토큰 세트 발급
    // (실무에서는 DB에서 유저 상태를 한 번 더 확인하는 것이 좋습니다)
    const user = { id: decoded.id, email: decoded.email, role: decoded.role };
    const tokens = generateTokens(user);

    return { accessToken: tokens.accessToken };
  } catch (err) {
    throw new Error("INVALID_REFRESH_TOKEN");
  }
};

// ==========================================
// 4. 비밀번호 찾기 로직 (이메일, 전화번호 확인)
// ==========================================
exports.findPassword = async (email, phone) => {
  const conn = await pool.getConnection();
  try {
    // 사용자 조회 (이메일과 전화번호 일치 확인)
    const [users] = await conn.query(
      "SELECT id, email FROM users WHERE email = ? AND phone = ?",
      [email, phone]
    );

    if (users.length === 0) {
      throw new Error("USER_NOT_FOUND");
    }

    const user = users[0];

    // 임시 토큰 생성 (비밀번호 재설정용, 10분 유효)
    const resetToken = jwt.sign(
      { id: user.id, email: user.email, type: "password_reset" },
      process.env.JWT_SECRET,
      { expiresIn: "10m" }
    );

    console.log(`✅ 비밀번호 찾기 확인 완료: ${email}`);

    return { token: resetToken, email: user.email };
  } catch (err) {
    if (err.message === "USER_NOT_FOUND") {
      throw err;
    }
    console.error("❌ Find password error:", err);
    throw err;
  } finally {
    conn.release();
  }
};

// ==========================================
// 5. 비밀번호 재설정 로직
// ==========================================
exports.resetPassword = async (email, newPassword, resetToken) => {
  const conn = await pool.getConnection();
  try {
    // 토큰 검증
    let decoded;
    try {
      decoded = jwt.verify(resetToken, process.env.JWT_SECRET);
    } catch (err) {
      throw new Error("INVALID_TOKEN");
    }

    // 토큰 타입 확인
    if (decoded.type !== "password_reset") {
      throw new Error("INVALID_TOKEN");
    }

    // 이메일 일치 확인
    if (decoded.email !== email) {
      throw new Error("EMAIL_MISMATCH");
    }

    // 사용자 조회
    const [users] = await conn.query("SELECT id FROM users WHERE email = ?", [
      email,
    ]);

    if (users.length === 0) {
      throw new Error("USER_NOT_FOUND");
    }

    // 새 비밀번호 암호화
    const hashedPassword = await hashPassword(newPassword);

    // 비밀번호 업데이트
    await conn.query("UPDATE users SET password = ? WHERE email = ?", [
      hashedPassword,
      email,
    ]);

    console.log(`✅ 비밀번호 재설정 완료: ${email}`);

    return { message: "비밀번호가 성공적으로 변경되었습니다." };
  } catch (err) {
    if (
      err.message === "INVALID_TOKEN" ||
      err.message === "EMAIL_MISMATCH" ||
      err.message === "USER_NOT_FOUND"
    ) {
      throw err;
    }
    console.error("❌ Reset password error:", err);
    throw err;
  } finally {
    conn.release();
  }
};
