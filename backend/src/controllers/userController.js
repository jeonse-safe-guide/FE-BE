const userService = require("../services/userService");

// 내 정보 조회
exports.getMe = async (req, res) => {
  try {
    const user = await userService.getUserProfile(req.user.id);
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: "사용자 정보 조회 실패" });
  }
};

// 내 정보 수정
exports.updateMe = async (req, res) => {
  try {
    const updatedUser = await userService.updateUserProfile(
      req.user.id,
      req.body
    );
    res.json(updatedUser);
  } catch (error) {
    res.status(500).json({ message: "정보 수정 실패" });
  }
};

// 내 분석 이력
exports.getMyAnalysis = async (req, res) => {
  try {
    const history = await userService.getMyAnalysisHistory(req.user.id);
    res.json(history);
  } catch (error) {
    res.status(500).json({ message: "분석 이력 조회 실패" });
  }
};

// 내 신고 내역
exports.getMyReports = async (req, res) => {
  try {
    const reports = await userService.getMyReports(req.user.id);
    res.json(reports);
  } catch (error) {
    res.status(500).json({ message: "신고 내역 조회 실패" });
  }
};
