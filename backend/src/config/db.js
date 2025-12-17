const mysql = require("mysql2/promise");
require("dotenv").config();

// 데이터베이스 연결 풀 생성
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  // 날짜 타입 처리 (DATETIME -> JS Date 객체로 자동 변환)
  dateStrings: ["DATE", "DATETIME"],
});

// 연결 테스트
pool
  .getConnection()
  .then((conn) => {
    console.log("✅ MySQL Database Connected Successfully!");
    console.log(`   Host: ${process.env.DB_HOST || "localhost"}`);
    console.log(`   Database: ${process.env.DB_NAME || "jeonse_safe_guide"}`);
    conn.release();
  })
  .catch((err) => {
    console.error("❌ MySQL Connection Failed:");
    console.error("   Error Code:", err.code);
    console.error("   Error Message:", err.message);
    console.error("   Please check your .env file:");
    console.error("   - DB_HOST:", process.env.DB_HOST || "NOT SET");
    console.error("   - DB_USER:", process.env.DB_USER || "NOT SET");
    console.error("   - DB_NAME:", process.env.DB_NAME || "NOT SET");
    console.error("   - DB_PORT:", process.env.DB_PORT || "3306");
  });

module.exports = pool;
