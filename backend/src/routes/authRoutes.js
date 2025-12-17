const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const authMiddleware = require("../middlewares/authMiddleware");

// 공개 라우트
router.post("/signup", authController.signup);
router.post("/login", authController.login);
router.post("/logout", authMiddleware.verifyToken, authController.logout);
router.post("/find-password", authController.findPassword);
router.post("/reset-password", authController.resetPassword);

// 보호된 라우트
router.get("/verify", authMiddleware.verifyToken, authController.verifyToken);

module.exports = router;
