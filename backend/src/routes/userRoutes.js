const express = require("express");
const router = express.Router();
const userController = require("../controllers/userController");
const authMiddleware = require("../middlewares/authMiddleware");

// 모든 라우트에 인증 미들웨어 적용
router.use(authMiddleware.verifyToken);

router.get("/me", userController.getMe);
router.patch("/me", userController.updateMe);
router.get("/me/analysis", userController.getMyAnalysis);
router.get("/me/reports", userController.getMyReports);

module.exports = router;
