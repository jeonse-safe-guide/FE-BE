const app = require("./src/app"); // app.js 불러오기
const pool = require("./src/config/db"); // DB 연결 확인용

const PORT = process.env.PORT || 8080;

// 서버 실행
app.listen(PORT, async () => {
  console.log(`\n🚀 Server running on http://localhost:${PORT}`);

  // 실행 시 DB 연결 상태 체크
  try {
    const connection = await pool.getConnection();
    console.log("✅ MySQL Database Connected Successfully!");
    connection.release();
  } catch (error) {
    console.error("❌ MySQL Connection Failed:", error.message);
  }
});
