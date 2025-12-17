//////////////////////////////////////////////
// 작성자 : 가천대학교 컴퓨터공학과 202337646 김호진
//////////////////////////////////////////////
import React, { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ZoomIn,
  ZoomOut,
  FileText,
  CheckCircle,
  ArrowLeft,
} from "lucide-react";
import { getResult, getSimilarReports, predictRisk } from "../../api/analysisApi";
import { useNavigate } from "react-router-dom";

const Result = () => {
  const [searchParams] = useSearchParams();
  const reportId = searchParams.get("id");
  const previousReportId = searchParams.get("from"); // 이전 분석 결과 ID
  const originalReportId =
    searchParams.get("original") || previousReportId || reportId; // 원본 분석 결과 ID

  // [1] 아코디언 상태 관리 (기본적으로 첫 번째 항목 열기)
  const [expandedId, setExpandedId] = useState(null);
  const [analysisData, setAnalysisData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [similarReports, setSimilarReports] = useState([]);
  const [imageZoom, setImageZoom] = useState({}); // 각 이미지의 확대/축소 상태 { index: scale }
  const [imagePosition, setImagePosition] = useState({}); // 각 이미지의 위치 상태 { index: { x, y } }
  const [isDragging, setIsDragging] = useState({}); // 각 이미지의 드래그 상태 { index: boolean }
  const [dragStart, setDragStart] = useState({}); // 드래그 시작 위치 { index: { x, y } }
  const navigate = useNavigate();

  // [2] API에서 분석 결과 로드
  useEffect(() => {
    const loadResult = async () => {
      if (!reportId) {
        setError("분석 결과 ID가 없습니다.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const data = await getResult(reportId);

        // 백엔드 응답 형식에 맞게 변환
        const risks = (data.risks || []).map((risk, index) => ({
          id: index + 1,
          title: risk.msg || risk.code,
          severity:
            risk.severity === "DANGER" ||
            risk.code === "HIGH_RATIO" ||
            risk.code === "MORTGAGE_HIGH" ||
            risk.code === "RESTRICTION" ||
            risk.code === "AUCTION"
              ? "high"
              : "medium",
          description: risk.msg || risk.description || "",
        }));

        // 주소 정보 추출
        const addressRoad = data.addressRoad || data.address || "";
        const dong = data.dong || "";
        const ho = data.ho || "";

        // 제목 생성: 도로명주소 동 호수
        let pageTitle = addressRoad;
        if (dong) {
          pageTitle += ` ${dong}동`;
        }
        if (ho) {
          pageTitle += ` ${ho}호`;
        }
        if (!pageTitle || pageTitle.trim() === "") {
          pageTitle = data.address || "서류 분석 결과";
        }

        setAnalysisData({
          grade: data.grade || "SAFE",
          riskCount: risks.length,
          risks: risks,
          address: data.address,
          addressRoad: addressRoad,
          dong: dong,
          ho: ho,
          pageTitle: pageTitle,
          inputPrice: data.inputPrice,
          fileUrls: data.fileUrls || data.file_urls || [], // 파일 URL 추가 (하위 호환성)
          parsedData: data.parsedData, // parsedData 추가
        });

        // 전세 위험도 예측 API 호출
        try {
          const area_m2 = data.parsedData?.title?.exclusive_area || 84.0; // 기본값 84.0
          const floor = data.parsedData?.title?.floor || parseInt(ho) || 7; // 기본값 7

          const prediction = await predictRisk({
            road_address: addressRoad,
            jibun_address: data.addressJibun || data.address,
            building_name: data.buildingName || "",
            deposit_won: data.inputPrice,
            area_m2: area_m2,
            floor: floor,
          });

          if (prediction.risk_label !== null) {
            // API 결과에 따라 grade 업데이트
            const predictedGrade = prediction.risk_label === 1 ? "DANGER" : "SAFE";
            setAnalysisData(prev => ({
              ...prev,
              grade: predictedGrade,
            }));
          }
        } catch (error) {
          console.error("위험도 예측 API 호출 실패:", error);
          // API 실패 시 기존 grade 유지
        }

        // 첫 번째 항목 자동 열기
        if (risks.length > 0) {
          setExpandedId(1);
        }

        // 비슷한 분석 결과 로드
        loadSimilarReports(reportId);
      } catch (err) {
        console.error("분석 결과 로드 실패:", err);
        setError(err?.data?.message || "분석 결과를 불러오는데 실패했습니다.");
      } finally {
        setLoading(false);
      }
    };

    const loadSimilarReports = async (reportId) => {
      try {
        const data = await getSimilarReports(reportId, 5);
        setSimilarReports(data.items || []);
      } catch (err) {
        console.error("비슷한 분석 결과 로드 실패:", err);
        // 에러가 발생해도 메인 결과는 표시되도록 함
      }
    };

    loadResult();
  }, [reportId]);

  const toggleAccordion = (id) => {
    setExpandedId(expandedId === id ? null : id);
  };

  // 이미지 확대/축소 핸들러
  const handleZoomIn = (index) => {
    setImageZoom((prev) => ({
      ...prev,
      [index]: (prev[index] || 1) + 0.25, // 25%씩 확대
    }));
  };

  const handleZoomOut = (index) => {
    setImageZoom((prev) => {
      const currentScale = prev[index] || 1;
      const newScale = Math.max(0.25, currentScale - 0.25); // 최소 25%까지 축소
      return {
        ...prev,
        [index]: newScale,
      };
    });
  };

  const handleResetZoom = (index) => {
    setImageZoom((prev) => {
      const newState = { ...prev };
      delete newState[index];
      return newState;
    });
    // 위치도 초기화
    setImagePosition((prev) => {
      const newState = { ...prev };
      delete newState[index];
      return newState;
    });
  };

  // 이미지 드래그 핸들러
  const handleMouseDown = (index, e) => {
    const currentScale = imageZoom[index] || 1;
    // 확대된 상태에서만 드래그 가능
    if (currentScale > 1) {
      setIsDragging((prev) => ({ ...prev, [index]: true }));
      setDragStart((prev) => ({
        ...prev,
        [index]: {
          x: e.clientX - (imagePosition[index]?.x || 0),
          y: e.clientY - (imagePosition[index]?.y || 0),
        },
      }));
      e.preventDefault();
    }
  };

  // 전역 마우스 이벤트로 드래그 개선
  useEffect(() => {
    const handleGlobalMouseMove = (e) => {
      // 드래그 중인 이미지가 있는지 확인
      const draggingIndex = Object.keys(isDragging).find(
        (idx) => isDragging[idx]
      );
      if (draggingIndex !== undefined) {
        const index = parseInt(draggingIndex);
        const newX = e.clientX - dragStart[index].x;
        const newY = e.clientY - dragStart[index].y;
        setImagePosition((prev) => ({
          ...prev,
          [index]: { x: newX, y: newY },
        }));
      }
    };

    const handleGlobalMouseUp = () => {
      // 모든 드래그 상태 해제
      setIsDragging({});
    };

    if (Object.values(isDragging).some((dragging) => dragging)) {
      document.addEventListener("mousemove", handleGlobalMouseMove);
      document.addEventListener("mouseup", handleGlobalMouseUp);
    }

    return () => {
      document.removeEventListener("mousemove", handleGlobalMouseMove);
      document.removeEventListener("mouseup", handleGlobalMouseUp);
    };
  }, [isDragging, dragStart]);

  // 로딩 상태
  if (loading) {
    return (
      <div className="w-full h-full animate-fade-in pb-10 flex items-center justify-center py-20">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4"></div>
          <p className="text-gray-500">분석 결과를 불러오는 중...</p>
        </div>
      </div>
    );
  }

  // 에러 상태
  if (error || !analysisData) {
    return (
      <div className="w-full h-full animate-fade-in pb-10">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
          <p className="text-red-600">
            {error || "분석 결과를 불러올 수 없습니다."}
          </p>
        </div>
      </div>
    );
  }

  // 위험 등급별 스타일
  const getGradeStyle = (grade) => {
    switch (grade) {
      case "DANGER":
        return {
          text: "위험",
          bg: "bg-red-50",
          border: "border-red-100",
          textColor: "text-red-600",
          icon: <AlertCircle className="text-red-600" size={28} />,
        };
      case "WARNING":
        return {
          text: "주의",
          bg: "bg-yellow-50",
          border: "border-yellow-100",
          textColor: "text-yellow-600",
          icon: <AlertTriangle className="text-yellow-600" size={28} />,
        };
      default:
        return {
          text: "안전",
          bg: "bg-green-50",
          border: "border-green-100",
          textColor: "text-green-600",
          icon: <CheckCircle className="text-green-600" size={28} />,
        };
    }
  };

  const gradeStyle = getGradeStyle(analysisData.grade);

  return (
    <div className="w-full h-full animate-fade-in pb-10">
      {/* --- Header Area --- */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <div className="flex items-center gap-3">
          {originalReportId && originalReportId !== reportId && (
            <button
              onClick={() =>
                navigate(`/analysis/result?id=${originalReportId}`)
              }
              className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              title="원본 분석 결과로 돌아가기"
            >
              <ArrowLeft size={18} />
              돌아가기
            </button>
          )}
          <h2 className="text-2xl font-bold text-gray-900">
            {analysisData?.pageTitle || "서류 분석 결과"}
          </h2>
        </div>

        {/* 탭 네비게이션 (Result vs Checklist) */}
        <div className="flex gap-2 self-end md:self-auto">
          <button
            className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-bold shadow-sm transition-transform active:scale-95"
            disabled
          >
            위험요소 확인
          </button>
          {reportId && (
            <Link
              to={`/analysis/checklist?id=${reportId}`}
              className="bg-white border border-gray-300 text-gray-600 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              맞춤 체크리스트
            </Link>
          )}
        </div>
      </div>

      {/* --- Main Content Grid --- */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-[calc(100vh-200px)] min-h-[600px]">
        {/* [Left Column] Document Viewer */}
        <div className="bg-gray-200 rounded-xl overflow-hidden relative shadow-inner border border-gray-300 flex items-center justify-center group">
          {analysisData.fileUrls && analysisData.fileUrls.length > 0 ? (
            // 업로드한 이미지 표시
            <div className="w-full h-full overflow-auto p-4">
              {analysisData.fileUrls.map((url, index) => {
                // URL 처리: 절대 경로, 상대 경로, 파일명 등 다양한 형식 지원
                const apiBase =
                  import.meta.env.VITE_API_BASE_URL || "http://localhost:8080";
                let imageUrl = url;

                // 1. 이미 http:// 또는 https://로 시작하는 경우 (S3 등)
                if (url.startsWith("http://") || url.startsWith("https://")) {
                  imageUrl = url;
                }
                // 2. /uploads/로 시작하는 경우 (서버 정적 파일)
                else if (url.startsWith("/uploads/")) {
                  imageUrl = `${apiBase}${url}`;
                }
                // 3. uploads/로 시작하는 경우 (상대 경로)
                else if (url.startsWith("uploads/")) {
                  imageUrl = `${apiBase}/${url}`;
                }
                // 4. 파일명만 있는 경우 (기본적으로 /uploads/ 추가)
                else {
                  imageUrl = `${apiBase}/uploads/${url}`;
                }

                // URL 인코딩 (공백/특수문자 파일명 대응)
                imageUrl = encodeURI(imageUrl);

                const currentScale = imageZoom[index] || 1;
                const isZoomed = currentScale !== 1;

                return (
                  <div
                    key={index}
                    className="mb-4 last:mb-0 relative group/image"
                  >
                    {/* 확대/축소 버튼 컨트롤 */}
                    <div className="absolute top-2 right-2 z-10 flex gap-2 opacity-0 group-hover/image:opacity-100 transition-opacity">
                      <button
                        onClick={() => handleZoomIn(index)}
                        className="bg-white/90 hover:bg-white border border-gray-300 rounded-lg p-2 shadow-md transition-all hover:scale-110"
                        title="확대"
                        aria-label="이미지 확대"
                      >
                        <ZoomIn size={18} className="text-gray-700" />
                      </button>
                      <button
                        onClick={() => handleZoomOut(index)}
                        className="bg-white/90 hover:bg-white border border-gray-300 rounded-lg p-2 shadow-md transition-all hover:scale-110"
                        title="축소"
                        aria-label="이미지 축소"
                      >
                        <ZoomOut size={18} className="text-gray-700" />
                      </button>
                      {isZoomed && (
                        <button
                          onClick={() => handleResetZoom(index)}
                          className="bg-white/90 hover:bg-white border border-gray-300 rounded-lg px-3 py-2 shadow-md transition-all hover:scale-110 text-xs font-medium text-gray-700"
                          title="원래 크기로"
                          aria-label="이미지 원래 크기로"
                        >
                          리셋
                        </button>
                      )}
                    </div>
                    {/* 확대/축소 비율 표시 */}
                    {isZoomed && (
                      <div className="absolute top-2 left-2 z-10 bg-black/70 text-white text-xs px-2 py-1 rounded">
                        {Math.round(currentScale * 100)}%
                      </div>
                    )}
                    <div
                      className="w-full h-auto flex items-center justify-center overflow-hidden"
                      style={{
                        cursor: isZoomed
                          ? isDragging[index]
                            ? "grabbing"
                            : "grab"
                          : "default",
                      }}
                      onMouseDown={(e) => handleMouseDown(index, e)}
                    >
                      <div
                        style={{
                          transform: `scale(${currentScale}) translate(${
                            (imagePosition[index]?.x || 0) / currentScale
                          }px, ${
                            (imagePosition[index]?.y || 0) / currentScale
                          }px)`,
                          transformOrigin: "center center",
                          transition: isDragging[index]
                            ? "none"
                            : "transform 0.2s ease-in-out",
                        }}
                      >
                        <img
                          src={imageUrl}
                          alt={`등기부등본 ${index + 1}`}
                          className="w-full h-auto object-contain rounded-lg shadow-md select-none"
                          draggable={false}
                          style={{
                            maxWidth: isZoomed ? "none" : "100%",
                            pointerEvents: "none", // 이미지 자체의 드래그 방지
                          }}
                          onError={(e) => {
                            console.error(
                              "이미지 로드 실패:",
                              imageUrl,
                              "원본 URL:",
                              url
                            );
                            // 에러 발생 시 placeholder 표시
                            e.target.style.display = "none";
                            const parent =
                              e.target.parentElement?.parentElement;
                            if (
                              parent &&
                              !parent.querySelector(".error-placeholder")
                            ) {
                              const placeholder = document.createElement("div");
                              placeholder.className =
                                "error-placeholder text-center py-8 text-gray-400";
                              placeholder.innerHTML = `
                              <div class="flex flex-col items-center">
                                <svg class="w-8 h-8 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                                </svg>
                                <p class="text-sm">이미지를 불러올 수 없습니다</p>
                                <p class="text-xs mt-1 text-gray-500">${url}</p>
                              </div>
                            `;
                              parent.appendChild(placeholder);
                            }
                          }}
                          onLoad={() => {
                            console.log("✅ 이미지 로드 성공:", imageUrl);
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            // 이미지가 없을 때 Placeholder
            <div className="text-center opacity-40 select-none">
              <FileText size={64} className="mx-auto mb-2" />
              <p className="font-bold text-xl">등기부등본 미리보기</p>
              <p className="text-sm mt-2">이미지가 없습니다</p>
            </div>
          )}
        </div>

        {/* [Right Column] Analysis Report */}
        <div className="flex flex-col gap-4 overflow-y-auto pr-2 custom-scrollbar">
          {/* 1. Risk Grade Card */}
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 flex justify-between items-center shrink-0">
            <div>
              <h3 className="text-lg font-bold text-gray-900">위험등급</h3>
              <p className="text-xs text-gray-500 mt-1">
                AI 분석 기반 종합 평가
              </p>
            </div>
            <div
              className={`flex items-center gap-3 ${gradeStyle.bg} px-4 py-2 rounded-lg border ${gradeStyle.border}`}
            >
              <span className={`text-2xl font-bold ${gradeStyle.textColor}`}>
                {gradeStyle.text}
              </span>
              {gradeStyle.icon}
            </div>
          </div>

          {/* 2. Risk Details Accordion */}
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 flex-1">
            <div className="flex items-center gap-2 mb-6 pb-4 border-b border-gray-100">
              <h4 className="font-bold text-gray-900">분석 결과 요약</h4>
              <span className="bg-gray-100 text-gray-600 text-xs px-2 py-0.5 rounded-full font-bold">
                {analysisData.riskCount}건 발견
              </span>
            </div>

            <div className="flex flex-col gap-4">
              {analysisData.risks.length > 0 ? (
                analysisData.risks.map((risk) => (
                  <RiskAccordion
                    key={risk.id}
                    data={risk}
                    isOpen={expandedId === risk.id}
                    onToggle={() => toggleAccordion(risk.id)}
                  />
                ))
              ) : (
                <div className="text-center py-8 text-gray-400">
                  <CheckCircle
                    size={32}
                    className="mx-auto mb-2 text-green-500"
                  />
                  <p className="text-sm">발견된 위험 요소가 없습니다.</p>
                </div>
              )}
            </div>
          </div>

          {/* 3. Similar Reports Recommendation */}
          {similarReports.length > 0 && (
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 shrink-0">
              <div className="flex items-center gap-2 mb-4 pb-4 border-b border-gray-100">
                <FileText size={20} className="text-primary" />
                <h4 className="font-bold text-gray-900">
                  {analysisData.risks.length > 0
                    ? "비슷한 위험요소를 가진 다른 매물"
                    : "유사한 주소지에 대한 분석 결과"}
                </h4>
              </div>
              <div className="flex flex-col gap-3">
                {similarReports.map((report) => (
                  <button
                    key={report.reportId}
                    onClick={() =>
                      navigate(
                        `/analysis/result?id=${report.reportId}&from=${reportId}&original=${originalReportId}`
                      )
                    }
                    className="text-left p-4 rounded-lg border border-gray-200 hover:border-primary hover:bg-primary/5 transition-all group"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-sm font-semibold text-gray-900 truncate">
                            {report.address || "주소 정보 없음"}
                          </span>
                          <span
                            className={`text-xs px-2 py-0.5 rounded font-bold ${
                              report.grade === "DANGER"
                                ? "bg-red-100 text-red-600"
                                : report.grade === "WARNING"
                                ? "bg-yellow-100 text-yellow-600"
                                : "bg-green-100 text-green-600"
                            }`}
                          >
                            {report.grade === "DANGER"
                              ? "위험"
                              : report.grade === "WARNING"
                              ? "주의"
                              : "안전"}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-gray-500">
                          <span>유사도: {report.similarityScore}%</span>
                          <span>•</span>
                          <span>공통 위험요소: {report.commonRiskCount}개</span>
                          {report.inputPrice && (
                            <>
                              <span>•</span>
                              <span>
                                보증금: {report.inputPrice.toLocaleString()}원
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <ChevronUp
                        size={16}
                        className="text-gray-400 group-hover:text-primary transition-colors rotate-90 shrink-0"
                      />
                    </div>
                  </button>
                ))}
              </div>
              <p className="text-xs text-gray-500 mt-4 pt-4 border-t border-gray-100">
                💡 비슷한 위험요소를 가진 다른 매물의 분석 결과를 참고하세요.
              </p>
            </div>
          )}

          {/* OCR 결과 데이터는 개발자용이므로 프론트엔드에서 제거 */}
          {/* 백엔드 콘솔 로그 또는 DB에서 확인 가능 */}
        </div>
      </div>
    </div>
  );
};

// --- Helper Component: Risk Item Accordion ---
const RiskAccordion = ({ data, isOpen, onToggle }) => {
  const isHigh = data.severity === "high";

  // 스타일링 분기 처리
  const styles = isHigh
    ? {
        border: isOpen ? "border-red-200" : "border-gray-200",
        bg: isOpen ? "bg-red-50/30" : "bg-white",
        badge: "bg-red-100 text-red-600",
        icon: <AlertCircle className="text-red-500 shrink-0" size={20} />,
      }
    : {
        border: isOpen ? "border-yellow-200" : "border-gray-200",
        bg: isOpen ? "bg-yellow-50/30" : "bg-white",
        badge: "bg-yellow-100 text-yellow-600",
        icon: <AlertTriangle className="text-yellow-500 shrink-0" size={20} />,
      };

  return (
    <div
      className={`border rounded-xl transition-all duration-300 ${styles.border} ${styles.bg}`}
    >
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between p-4 text-left outline-none"
      >
        <div className="flex items-center gap-3">
          {styles.icon}
          <span className="font-bold text-gray-900 text-sm md:text-base">
            {data.title}
          </span>
          <span
            className={`text-[10px] px-2 py-0.5 rounded font-bold ${styles.badge}`}
          >
            {isHigh ? "높은 위험" : "중간 위험"}
          </span>
        </div>
        {isOpen ? (
          <ChevronUp size={18} className="text-gray-400" />
        ) : (
          <ChevronDown size={18} className="text-gray-400" />
        )}
      </button>

      {/* Accordion Content */}
      <div
        className={`overflow-hidden transition-all duration-300 ease-in-out ${
          isOpen ? "max-h-[500px] opacity-100" : "max-h-0 opacity-0"
        }`}
      >
        <div className="px-4 pb-4 md:px-5 md:pb-5 pt-0">
          <p className="text-sm text-gray-700 leading-relaxed border-t border-gray-200/50 pt-3">
            {data.description}
          </p>
        </div>
      </div>
    </div>
  );
};

// OCR 데이터는 백엔드 콘솔 로그 또는 DB에서 확인 가능
// 개발자용이므로 프론트엔드에서 제거됨
// 자세한 내용은 OCR_DEBUG_GUIDE.md 참고

export default Result;
