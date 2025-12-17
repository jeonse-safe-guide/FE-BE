const express = require("express");
const router = express.Router();
const multer = require("multer");
const reportController = require("../controllers/reportController");
const commentController = require("../controllers/commentController");
const authMiddleware = require("../middlewares/authMiddleware");

// 파일 저장소 설정 (로컬 저장소 사용)
const path = require("path");
const fs = require("fs");

// uploads/evidence 디렉토리 생성 (없으면)
const uploadsDir = path.join(__dirname, "../../uploads/evidence");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// 디스크 저장소 사용 (파일을 로컬에 저장)
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + "-" + file.originalname);
  },
});

const upload = multer({ storage: storage });

// 파일 업로드 API (다중 파일)
router.post(
  "/upload",
  authMiddleware.verifyToken,
  upload.array("files", 5),
  reportController.uploadFiles
);

// 게시글 CRUD
router.get("/", reportController.getReports);
router.post("/", authMiddleware.verifyToken, reportController.createReport);

// 관리자 라우트 (특정 경로를 먼저 정의)
router.get(
  "/admin/pending",
  authMiddleware.verifyToken,
  reportController.getPendingReports
);

// 댓글 삭제 라우트 (가장 구체적인 경로를 먼저 정의)
router.delete(
  "/comments/:commentId",
  authMiddleware.verifyToken,
  commentController.deleteComment
);

// 댓글 라우트 (동적 라우트보다 먼저 정의해야 함)
router.get("/:reportId/comments", commentController.getComments);
router.post(
  "/:reportId/comments",
  authMiddleware.verifyToken,
  commentController.createComment
);

// 비슷한 분석 결과 조회 (동적 라우트보다 먼저 정의)
router.get("/:id/similar-analysis", reportController.getSimilarAnalysis);

// 동적 라우트는 나중에 정의
router.get("/:id", reportController.getReportDetail);
router.put("/:id", authMiddleware.verifyToken, reportController.updateReport);
router.delete(
  "/:id",
  authMiddleware.verifyToken,
  reportController.deleteReport
);
router.post(
  "/:id/approve",
  authMiddleware.verifyToken,
  reportController.approveReport
);
router.post(
  "/:id/reject",
  authMiddleware.verifyToken,
  reportController.rejectReport
);

module.exports = router;
