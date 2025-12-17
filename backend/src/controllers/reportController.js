const reportService = require("../services/reportService");
const fileService = require("../services/fileService");
const analysisService = require("../services/analysisService");

// 목록 조회
exports.getReports = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      keyword,
      sort,
      type,
      location,
      amount,
    } = req.query;
    const result = await reportService.getReports({
      page,
      limit,
      keyword,
      sort,
      type,
      location,
      amount,
    });
    res.json(result);
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "신고 목록을 불러오는 중 오류가 발생했습니다." });
  }
};

// 파일 업로드 (글 작성 전 선행)
exports.uploadFiles = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.json({ urls: [] });
    }

    // 로컬 저장소에 저장된 파일들의 URL 생성
    const urls = req.files.map((file) => {
      // 파일 경로를 URL로 변환
      const relativePath = `/uploads/evidence/${file.filename}`;
      return relativePath;
    });

    console.log(`📤 신고 증빙 파일 업로드 완료: ${urls.length}개`);
    res.json({ urls });
  } catch (error) {
    console.error("❌ 파일 업로드 오류:", error);
    res.status(500).json({ message: "파일 업로드 실패" });
  }
};

// 신고 작성
exports.createReport = async (req, res) => {
  try {
    const userId = req.user.id;
    const { fileUrls, ...data } = req.body; // fileUrls는 클라이언트가 보낸 URL 배열

    const reportId = await reportService.createReport(userId, data, fileUrls);
    res.status(201).json({ message: "신고가 접수되었습니다.", id: reportId });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "신고 등록 실패" });
  }
};

// 상세 조회
exports.getReportDetail = async (req, res) => {
  try {
    const report = await reportService.getReportDetail(req.params.id);
    if (!report)
      return res.status(404).json({ message: "글을 찾을 수 없습니다." });
    res.json(report);
  } catch (error) {
    res.status(500).json({ message: "상세 조회 실패" });
  }
};

// 신고내역 주소 및 피해유형 기반 비슷한 분석 결과 검색
exports.getSimilarAnalysis = async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`📤 신고 기반 유사 분석 결과 조회 요청: reportId=${id}`);
    const report = await reportService.getReportDetail(id);
    
    if (!report) {
      console.log(`❌ 신고를 찾을 수 없음: reportId=${id}`);
      return res.status(404).json({ message: "신고를 찾을 수 없습니다." });
    }

    // 신고내역의 주소와 피해유형으로 비슷한 분석 결과 검색
    const address = report.address || report.location || "";
    const damageType = report.damage_type || "";
    console.log(`📍 신고 주소: ${address}, 피해유형: ${damageType}`);
    
    const similarReports = await analysisService.findSimilarReportsByReport(
      address,
      damageType,
      5
    );
    console.log(`✅ 유사 분석 결과 조회 완료: ${similarReports.items?.length || 0}건`);
    res.json(similarReports);
  } catch (error) {
    console.error("❌ 비슷한 분석 결과 조회 오류:", error);
    console.error("   오류 상세:", {
      message: error.message,
      stack: error.stack,
    });
    res.status(500).json({ 
      message: "비슷한 분석 결과 조회 중 오류가 발생했습니다.",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// 관리자: 대기중인 신고 조회
exports.getPendingReports = async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const result = await reportService.getPendingReports({ page, limit });
    res.json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "대기중인 신고 목록을 불러오는 중 오류가 발생했습니다.",
    });
  }
};

// 관리자: 신고 승인 처리
exports.approveReport = async (req, res) => {
  try {
    const reportId = req.params.id;
    const result = await reportService.approveReport(reportId);
    res.json({ message: "신고가 승인되었습니다.", data: result });
  } catch (error) {
    console.error(error);
    if (error.message === "REPORT_NOT_FOUND") {
      return res.status(404).json({ message: "신고를 찾을 수 없습니다." });
    }
    res.status(500).json({ message: "신고 승인 중 오류가 발생했습니다." });
  }
};

// 관리자: 신고 반려 처리
exports.rejectReport = async (req, res) => {
  try {
    const reportId = req.params.id;
    const { rejectReason } = req.body;
    const result = await reportService.rejectReport(reportId, rejectReason);
    res.json({ message: "신고가 반려되었습니다.", data: result });
  } catch (error) {
    console.error(error);
    if (error.message === "REPORT_NOT_FOUND") {
      return res.status(404).json({ message: "신고를 찾을 수 없습니다." });
    }
    res.status(500).json({ message: "신고 반려 중 오류가 발생했습니다." });
  }
};

// 신고 삭제
exports.deleteReport = async (req, res) => {
  try {
    const reportId = req.params.id;
    const userId = req.user.id;

    const result = await reportService.deleteReport(reportId, userId);
    res.json({ message: "신고가 삭제되었습니다.", data: result });
  } catch (error) {
    console.error(error);
    if (error.message === "REPORT_NOT_FOUND") {
      return res.status(404).json({ message: "신고를 찾을 수 없습니다." });
    }
    if (error.message === "UNAUTHORIZED") {
      return res.status(403).json({ message: "삭제 권한이 없습니다." });
    }
    if (error.message === "CANNOT_DELETE_VERIFIED") {
      return res
        .status(400)
        .json({ message: "승인된 신고는 삭제할 수 없습니다." });
    }
    res.status(500).json({ message: "신고 삭제 중 오류가 발생했습니다." });
  }
};

// 신고 수정
exports.updateReport = async (req, res) => {
  try {
    const reportId = req.params.id;
    const userId = req.user.id;
    const { fileUrls, ...data } = req.body;

    const result = await reportService.updateReport(
      reportId,
      userId,
      data,
      fileUrls
    );
    res.json({ message: "신고가 수정되었습니다.", data: result });
  } catch (error) {
    console.error(error);
    if (error.message === "REPORT_NOT_FOUND") {
      return res.status(404).json({ message: "신고를 찾을 수 없습니다." });
    }
    if (error.message === "UNAUTHORIZED") {
      return res.status(403).json({ message: error.message });
    }
    if (error.message === "CANNOT_EDIT_VERIFIED") {
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({ message: "신고 수정 중 오류가 발생했습니다." });
  }
};
