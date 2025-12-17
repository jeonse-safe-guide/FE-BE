const express = require("express");
const router = express.Router();
const multer = require("multer");
const analysisController = require("../controllers/analysisController");
const authMiddleware = require("../middlewares/authMiddleware");

// 파일 저장소 설정 (로컬 저장소 사용)
const path = require("path");
const fs = require("fs");

// uploads 디렉토리 생성 (없으면)
const uploadsDir = path.join(__dirname, "../../uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// 디스크 저장소 사용 (파일을 로컬에 저장)
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    // 파일명: timestamp_originalname
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    const name = path.basename(file.originalname, ext);
    cb(null, `${uniqueSuffix}_${name}${ext}`);
  },
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB 제한
});

// POST /api/analysis/ocr - OCR만 수행 (사용자 확인용)
router.post(
  "/ocr",
  authMiddleware.verifyToken,
  upload.array("documents", 10),
  analysisController.performOcr
);

// POST /api/analysis/analyze-with-ocr - 수정된 OCR 데이터로 분석
router.post(
  "/analyze-with-ocr",
  authMiddleware.verifyToken,
  analysisController.analyzeWithOcrData
);

// 분석 결과 조회는 로그인 없이도 볼 수 있도록 변경 (다른 사용자의 결과 확인용)
// 하지만 선택적으로 토큰이 있으면 사용자 정보 활용
router.get(
  "/result/:id",
  authMiddleware.verifyTokenOptional,
  analysisController.getResult
);

// 비슷한 위험요소를 가진 다른 매물의 분석 결과 조회
router.get(
  "/result/:id/similar",
  authMiddleware.verifyTokenOptional,
  analysisController.getSimilarReports
);

// 체크리스트 생성 (다른 사용자의 체크리스트도 볼 수 있도록 선택적 인증)
router.get(
  "/checklist/:reportId",
  authMiddleware.verifyTokenOptional,
  analysisController.getChecklist
);

// 같은 매물에 대한 이전 분석 내역 검색
router.post(
  "/search-property",
  authMiddleware.verifyToken,
  analysisController.searchPropertyReports
);

// 전세 위험도 예측
router.post(
  "/predict-risk",
  authMiddleware.verifyTokenOptional,
  analysisController.predictRisk
);

module.exports = router;
