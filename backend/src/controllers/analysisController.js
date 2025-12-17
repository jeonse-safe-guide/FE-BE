const analysisService = require("../services/analysisService");

// 분석 결과 조회 (다른 사용자의 결과도 볼 수 있도록 userId를 항상 null로 전달)
exports.getResult = async (req, res) => {
  try {
    const { id } = req.params;
    // 다른 사용자의 결과도 볼 수 있도록 userId를 항상 null로 전달
    // 모든 사용자의 결과를 조회할 수 있도록 함
    const userId = null;

    console.log(
      `📤 분석 결과 조회: reportId=${id}, userId=${userId} (모든 사용자 결과 조회 가능)`
    );

    const result = await analysisService.getResult(id, userId);
    res.json(result);
  } catch (error) {
    if (error.message === "REPORT_NOT_FOUND") {
      return res.status(404).json({ message: "분석 결과를 찾을 수 없습니다." });
    }
    console.error(error);
    res.status(500).json({ message: "분석 결과 조회 중 오류가 발생했습니다." });
  }
};

// 비슷한 위험요소를 가진 다른 매물의 분석 결과 조회
exports.getSimilarReports = async (req, res) => {
  try {
    const { id } = req.params;
    const limit = parseInt(req.query.limit) || 5;

    console.log(`📤 비슷한 분석 결과 조회: reportId=${id}, limit=${limit}`);

    const similarReports = await analysisService.findSimilarReports(id, limit);
    res.json(similarReports);
  } catch (error) {
    console.error("비슷한 분석 결과 조회 오류:", error);
    res
      .status(500)
      .json({ message: "비슷한 분석 결과 조회 중 오류가 발생했습니다." });
  }
};

// OCR만 수행 (사용자 확인용)
exports.performOcr = async (req, res) => {
  try {
    const files = req.files;

    if (!files || files.length === 0) {
      return res.status(400).json({ message: "등기부등본 파일이 필요합니다." });
    }

    console.log(`📤 OCR 요청: ${files.length}개 파일`);

    // 파일 URL 생성 (서버에 저장된 파일의 URL)
    const fileUrls = files.map((file) => {
      // multer가 저장한 파일명을 사용하여 URL 생성
      return `/uploads/${file.filename}`;
    });

    console.log(`📤 생성된 파일 URL:`, fileUrls);

    const ocrData = await analysisService.performOcrOnly(files);

    res.json({
      message: "OCR 처리가 완료되었습니다.",
      data: ocrData,
      fileUrls: fileUrls, // 파일 URL 반환
    });
  } catch (error) {
    console.error("❌ OCR error:", error);
    res.status(500).json({
      message: "OCR 처리 중 오류가 발생했습니다.",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// 수정된 OCR 데이터로 분석 수행
exports.analyzeWithOcrData = async (req, res) => {
  try {
    const { ocrData, inputPrice, fileUrls } = req.body;

    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "로그인이 필요합니다." });
    }

    const userId = req.user.id;

    if (!ocrData) {
      return res.status(400).json({ message: "OCR 데이터가 필요합니다." });
    }

    if (!inputPrice) {
      return res
        .status(400)
        .json({ message: "보증금(inputPrice)을 입력해주세요." });
    }

    const priceValue = parseInt(inputPrice, 10);
    if (isNaN(priceValue) || priceValue <= 0) {
      return res.status(400).json({ message: "올바른 보증금을 입력해주세요." });
    }

    console.log(
      `📤 분석 요청: userId=${userId}, price=${priceValue}, fileUrls=${
        fileUrls?.length || 0
      }개`
    );

    const result = await analysisService.analyzeWithOcrData(
      ocrData,
      priceValue,
      userId,
      fileUrls || []
    );

    console.log(`✅ Analysis completed: reportId=${result.reportId}`);

    res.status(201).json({
      message: "분석이 완료되었습니다.",
      data: result,
    });
  } catch (error) {
    console.error("❌ Analysis error:", error);
    res.status(500).json({
      message: "서류 분석 중 오류가 발생했습니다.",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// 체크리스트 생성 (다른 사용자의 결과도 볼 수 있도록 userId를 null로 전달)
exports.getChecklist = async (req, res) => {
  try {
    const { reportId } = req.params;
    // 다른 사용자의 체크리스트도 볼 수 있도록 userId를 null로 전달
    const userId = null;

    console.log(
      `📤 체크리스트 조회: reportId=${reportId}, userId=${userId} (모든 사용자 체크리스트 조회 가능)`
    );

    const checklist = await analysisService.generateChecklist(reportId, userId);
    res.json(checklist);
  } catch (error) {
    if (error.message === "REPORT_NOT_FOUND") {
      return res.status(404).json({ message: "분석 결과를 찾을 수 없습니다." });
    }
    console.error(error);
    res
      .status(500)
      .json({ message: "체크리스트 생성 중 오류가 발생했습니다." });
  }
};

// 같은 매물에 대한 이전 분석 내역 검색
exports.searchPropertyReports = async (req, res) => {
  try {
    const { address, roadAddress, jibunAddress, dong, ho, sort } = req.body;

    // 주소가 하나라도 있어야 함
    if (!address?.trim() && !roadAddress?.trim() && !jibunAddress?.trim()) {
      return res.status(400).json({ message: "주소를 입력해주세요." });
    }

    // 도로명 주소 우선, 없으면 지번 주소, 둘 다 없으면 일반 주소 사용
    const searchAddress =
      roadAddress?.trim() || jibunAddress?.trim() || address?.trim();

    // 정렬 옵션 (기본값: 최신순)
    const sortOption = sort === "accuracy" ? "accuracy" : "recent";

    const results = await analysisService.searchPropertyReports(
      searchAddress,
      roadAddress?.trim() || null,
      jibunAddress?.trim() || null,
      dong ? dong.trim() : null,
      ho ? ho.trim() : null,
      sortOption
    );

    res.json(results);
  } catch (error) {
    console.error("❌ 매물 검색 오류:", error);
    res.status(500).json({
      message: "검색 중 오류가 발생했습니다.",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// 전세 위험도 예측
exports.predictRisk = async (req, res) => {
  try {
    const { road_address, jibun_address, building_name, deposit_won, area_m2, floor } = req.body;

    if (!road_address && !jibun_address) {
      return res.status(400).json({ message: "도로명주소 또는 지번주소가 필요합니다." });
    }

    if (!deposit_won || deposit_won <= 0) {
      return res.status(400).json({ message: "보증금(deposit_won)이 필요합니다." });
    }

    console.log(`📤 위험도 예측 요청: ${road_address || jibun_address}, ${deposit_won}원`);

    const result = await analysisService.predictRisk({
      road_address,
      jibun_address,
      building_name,
      deposit_won,
      area_m2,
      floor,
    });

    res.json(result);
  } catch (error) {
    console.error("❌ 위험도 예측 오류:", error);
    res.status(500).json({
      message: "위험도 예측 중 오류가 발생했습니다.",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};
