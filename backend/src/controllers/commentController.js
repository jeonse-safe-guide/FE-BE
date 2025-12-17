const commentService = require("../services/commentService");

// 댓글 목록 조회
exports.getComments = async (req, res) => {
  try {
    const { reportId } = req.params;
    const comments = await commentService.getComments(reportId);
    res.json(comments);
  } catch (error) {
    console.error("댓글 목록 조회 오류:", error);
    res.status(500).json({ message: "댓글 목록을 불러오는 중 오류가 발생했습니다." });
  }
};

// 댓글 작성
exports.createComment = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }

    const { reportId } = req.params;
    const { content } = req.body;

    console.log(`📤 댓글 작성 요청: reportId=${reportId}, userId=${req.user.id}, content=${content?.substring(0, 50)}...`);

    if (!content || !content.trim()) {
      return res.status(400).json({ message: "댓글 내용을 입력해주세요." });
    }

    const comment = await commentService.createComment(reportId, req.user.id, content);
    console.log(`✅ 댓글 작성 성공: commentId=${comment.id}`);
    res.status(201).json(comment);
  } catch (error) {
    console.error("❌ 댓글 작성 오류:", error);
    console.error("   오류 상세:", {
      message: error.message,
      code: error.code,
      sqlMessage: error.sqlMessage,
      stack: error.stack,
    });
    if (error.message === "댓글 내용을 입력해주세요.") {
      return res.status(400).json({ message: error.message });
    }
    // 데이터베이스 오류 상세 정보 포함
    const errorMessage = error.sqlMessage || error.message || "댓글 작성 중 오류가 발생했습니다.";
    res.status(500).json({ 
      message: errorMessage,
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// 댓글 삭제
exports.deleteComment = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }

    const { commentId } = req.params;
    await commentService.deleteComment(commentId, req.user.id);
    res.json({ message: "댓글이 삭제되었습니다." });
  } catch (error) {
    console.error("댓글 삭제 오류:", error);
    if (error.message === "COMMENT_NOT_FOUND") {
      return res.status(404).json({ message: "댓글을 찾을 수 없습니다." });
    }
    if (error.message === "FORBIDDEN") {
      return res.status(403).json({ message: "댓글 삭제 권한이 없습니다." });
    }
    res.status(500).json({ message: "댓글 삭제 중 오류가 발생했습니다." });
  }
};

