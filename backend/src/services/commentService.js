const pool = require("../config/db");

// 1. 댓글 목록 조회
exports.getComments = async (reportId) => {
  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.query(
      `SELECT c.*, u.nickname as writer_name
       FROM report_comments c
       JOIN users u ON c.user_id = u.id
       WHERE c.report_id = ? AND c.deleted_at IS NULL
       ORDER BY c.created_at ASC`,
      [reportId]
    );

    return rows.map((row) => ({
      id: row.id,
      reportId: row.report_id,
      userId: row.user_id,
      writerName: row.writer_name,
      content: row.content,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  } catch (error) {
    console.error(`❌ 댓글 목록 조회 오류:`, error);
    throw error;
  } finally {
    conn.release();
  }
};

// 2. 댓글 작성
exports.createComment = async (reportId, userId, content) => {
  const conn = await pool.getConnection();
  try {
    if (!content || !content.trim()) {
      throw new Error("댓글 내용을 입력해주세요.");
    }

    console.log(`📤 댓글 작성 서비스: reportId=${reportId}, userId=${userId}, content=${content.substring(0, 50)}...`);

    // reportId와 userId가 유효한지 확인
    if (!reportId || !userId) {
      throw new Error("신고 ID 또는 사용자 ID가 없습니다.");
    }

    const [result] = await conn.query(
      `INSERT INTO report_comments (report_id, user_id, content)
       VALUES (?, ?, ?)`,
      [reportId, userId, content.trim()]
    );

    console.log(`✅ 댓글 INSERT 성공: insertId=${result.insertId}`);

    // 작성된 댓글 조회
    const [rows] = await conn.query(
      `SELECT c.*, u.nickname as writer_name
       FROM report_comments c
       JOIN users u ON c.user_id = u.id
       WHERE c.id = ?`,
      [result.insertId]
    );

    if (rows.length === 0) {
      throw new Error("댓글 작성 후 조회 실패");
    }

    const row = rows[0];
    return {
      id: row.id,
      reportId: row.report_id,
      userId: row.user_id,
      writerName: row.writer_name,
      content: row.content,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  } catch (error) {
    console.error(`❌ 댓글 작성 오류:`, error);
    console.error(`   오류 상세:`, {
      message: error.message,
      code: error.code,
      sqlMessage: error.sqlMessage,
      errno: error.errno,
      sqlState: error.sqlState,
    });
    throw error;
  } finally {
    conn.release();
  }
};

// 3. 댓글 삭제
exports.deleteComment = async (commentId, userId) => {
  const conn = await pool.getConnection();
  try {
    // 댓글 작성자 확인
    const [rows] = await conn.query(
      `SELECT user_id FROM report_comments WHERE id = ? AND deleted_at IS NULL`,
      [commentId]
    );

    if (rows.length === 0) {
      throw new Error("COMMENT_NOT_FOUND");
    }

    if (rows[0].user_id !== userId) {
      throw new Error("FORBIDDEN");
    }

    // Soft delete
    await conn.query(
      `UPDATE report_comments SET deleted_at = NOW() WHERE id = ?`,
      [commentId]
    );

    return { id: commentId };
  } catch (error) {
    console.error(`❌ 댓글 삭제 오류:`, error);
    throw error;
  } finally {
    conn.release();
  }
};

