////////////////////////////////////////////////
// 작성자 : 가천대학교 컴퓨터공학과 202337646 김호진
///////////////////////////////////////////////
const express = require("express");
const cors = require("cors");
require("dotenv").config();

// 라우터 파일 가져오기
const authRoutes = require("./routes/authRoutes");
const analysisRoutes = require("./routes/analysisRoutes");
const reportRoutes = require("./routes/reportRoutes");
const userRoutes = require("./routes/userRoutes");

const app = express();

// ==========================================
// 1. 미들웨어 설정
// ==========================================
app.use(
  cors({
    origin: "http://localhost:5173", // 프론트엔드 주소
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 정적 파일 제공 (uploads 디렉토리)
const path = require("path");
const uploadsPath = path.join(process.cwd(), "uploads");
app.use("/uploads", express.static(uploadsPath));

// ==========================================
// 2. 라우트 연결
// ==========================================
app.get("/", (req, res) => {
  res.send("🚀 Jeonse Safe Guide API is Running!");
});

// DB 연결 테스트 엔드포인트 (개발용)
app.get("/test-db", async (req, res) => {
  const pool = require("./config/db");
  try {
    const conn = await pool.getConnection();
    const [rows] = await conn.query("SELECT 1 as test");
    conn.release();
    res.json({
      status: "success",
      message: "Database connection successful",
      test: rows[0],
      env: {
        host: process.env.DB_HOST || "NOT SET",
        database: process.env.DB_NAME || "NOT SET",
        user: process.env.DB_USER || "NOT SET",
        port: process.env.DB_PORT || "3306",
      },
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: "Database connection failed",
      error: {
        code: error.code,
        message: error.message,
        sqlState: error.sqlState,
      },
      env: {
        host: process.env.DB_HOST || "NOT SET",
        database: process.env.DB_NAME || "NOT SET",
        user: process.env.DB_USER || "NOT SET",
        port: process.env.DB_PORT || "3306",
      },
    });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/analysis", analysisRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/users", userRoutes);

// ==========================================
// 3. 글로벌 에러 핸들러
// ==========================================
app.use((err, req, res, next) => {
  console.error("❌ [Global Error]", err.stack);
  res.status(500).json({
    status: "error",
    message: err.message || "Internal Server Error",
  });
});

module.exports = app;
