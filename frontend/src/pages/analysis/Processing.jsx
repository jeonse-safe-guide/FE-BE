import React, { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { BarChart3, Lightbulb } from "lucide-react";

const Processing = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [progress, setProgress] = useState(0);

  // Upload 페이지에서 전달받은 reportId 또는 업로드 중 상태
  const reportId = location.state?.reportId;
  const isUploading = location.state?.isUploading;
  const isOcrProcessing = location.state?.isOcrProcessing;
  const isAnalyzing = location.state?.isAnalyzing;

  // [1] 분석 완료 확인 로직
  // reportId가 있으면 실제 분석 완료를 확인하고, 없으면 시뮬레이션
  useEffect(() => {
    // OCR 처리 중일 때는 아무것도 하지 않고 대기 화면만 표시
    if (isOcrProcessing) {
      return; // OCR 처리 중이면 폴링하지 않고 그냥 대기
    }

    // reportId가 없으면 업로드 완료를 기다림
    if (!reportId) {
      // 업로드 중이면 잠시 대기 (Upload.jsx에서 API 응답 후 reportId와 함께 navigate됨)
      if (isUploading) {
        // 1초마다 location.state 확인 (navigate로 업데이트될 때까지)
        const checkUploadComplete = setInterval(() => {
          const currentReportId = location.state?.reportId;
          if (currentReportId) {
            clearInterval(checkUploadComplete);
            // reportId가 있으면 useEffect가 다시 실행됨
          }
        }, 1000);

        // 최대 10초 대기
        const timeout = setTimeout(() => {
          clearInterval(checkUploadComplete);
          console.warn("⚠️ reportId를 받지 못했습니다. 시뮬레이션 모드로 전환");
        }, 10000);

        return () => {
          clearInterval(checkUploadComplete);
          clearTimeout(timeout);
        };
      } else {
        // reportId도 없고 업로드 중도 아니고 OCR 처리 중도 아니면
        // 아무것도 하지 않음 (잘못된 접근 방지)
        console.warn("⚠️ reportId가 없고 처리 중 상태도 아닙니다. 대기 중...");
        return;
      }
    }

    // reportId가 있으면 실제 분석 완료를 폴링으로 확인
    let retryCount = 0;
    const maxRetries = 15; // 최대 30초 (2초 * 15)
    let interval = null;
    let timeout = null;

    const checkAnalysisComplete = async () => {
      try {
        const { getResult } = await import("../../api/analysisApi");
        const result = await getResult(reportId);

        // 분석이 완료되면 결과 페이지로 이동
        if (result && result.id) {
          console.log("✅ 분석 완료 확인, 결과 페이지로 이동");
          if (interval) clearInterval(interval);
          if (timeout) clearTimeout(timeout);
          navigate(`/analysis/result?id=${reportId}`);
          return true;
        }
      } catch (error) {
        // 아직 분석이 완료되지 않았거나 오류 발생
        retryCount++;
        console.log(`분석 진행 중... (재시도 ${retryCount}/${maxRetries})`);

        if (retryCount >= maxRetries) {
          // 최대 재시도 횟수 초과 시에도 결과 페이지로 이동
          console.log("⏱️ 최대 재시도 횟수 초과, 결과 페이지로 이동");
          if (interval) clearInterval(interval);
          if (timeout) clearTimeout(timeout);
          navigate(`/analysis/result?id=${reportId}`);
          return true;
        }
      }
      return false;
    };

    // 즉시 한 번 확인
    checkAnalysisComplete().then((completed) => {
      if (!completed) {
        // 2초마다 확인
        interval = setInterval(async () => {
          const completed = await checkAnalysisComplete();
          if (completed && interval) {
            clearInterval(interval);
          }
        }, 2000);

        // 최대 30초 후 타임아웃
        timeout = setTimeout(() => {
          if (interval) clearInterval(interval);
          console.log("⏱️ 타임아웃, 결과 페이지로 이동");
          navigate(`/analysis/result?id=${reportId}`);
        }, 30000);
      }
    });

    return () => {
      if (interval) clearInterval(interval);
      if (timeout) clearTimeout(timeout);
    };
  }, [navigate, reportId, isUploading, isOcrProcessing, location.state]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] text-center animate-fade-in px-4">
      {/* --- 로딩 애니메이션 영역 --- */}
      <div className="relative w-24 h-24 mb-8">
        {/* 1. 바깥쪽 회전하는 파란색 테두리 (Spinner) */}
        <div className="absolute inset-0 border-[6px] border-blue-100 rounded-full"></div>
        <div
          className="absolute inset-0 border-[6px] border-primary border-t-transparent rounded-full animate-spin"
          style={{ animationDuration: "1.5s" }}
        ></div>

        {/* 2. 중앙 고정 아이콘 */}
        <div className="absolute inset-0 flex items-center justify-center text-primary bg-white rounded-full m-2 shadow-sm">
          <BarChart3 size={32} />
        </div>
      </div>

      {/* --- 텍스트 영역 --- */}
      <h2 className="text-2xl font-bold text-gray-900 mb-3">
        {isOcrProcessing
          ? "OCR 처리 중입니다"
          : isAnalyzing
          ? "서류를 분석하고 있습니다"
          : "서류를 분석하고 있습니다"}
      </h2>
      <p className="text-gray-500 mb-12 leading-relaxed">
        {isOcrProcessing
          ? "등기부등본에서 텍스트를 추출하고 있습니다.\n잠시만 기다려주세요."
          : "AI가 등기부등본을 분석하여\n잠재적 위험을 확인하고 있습니다. 잠시만 기다려주세요."}
      </p>

      {/* --- 팁 박스 영역 (이미지 하단 내용) --- */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 max-w-[500px] w-full shadow-sm relative overflow-hidden">
        {/* 장식용 배경 원 (은은한 효과) */}
        <div className="absolute top-0 right-0 w-24 h-24 bg-blue-50 rounded-bl-full -mr-4 -mt-4 opacity-50 pointer-events-none"></div>

        <div className="flex items-start gap-4 text-left relative z-10">
          <div className="bg-blue-100 p-2 rounded-full text-primary shrink-0 mt-0.5">
            <Lightbulb
              size={20}
              fill="currentColor"
              className="text-primary/20"
            />
          </div>
          <div>
            <h4 className="font-bold text-gray-900 mb-1.5 text-sm flex items-center gap-2">
              알고 계셨나요?
            </h4>
            <p className="text-xs text-gray-600 leading-relaxed text-justify">
              전세 계약 시 <strong>'확정일자'</strong>를 받는 것은 매우
              중요합니다. 확정일자를 받아두면, 임차주택이 경매로 넘어갈 경우
              보증금을 후순위 권리자보다 우선적으로 변제받을 수 있는{" "}
              <strong>'우선변제권'</strong>이 생깁니다. 주민센터 방문 또는
              온라인으로 간편하게 신청할 수 있습니다.
            </p>
          </div>
        </div>
      </div>

      {/* (Optional) 진행률 텍스트 표시 */}
      {/* <p className="mt-4 text-xs font-bold text-primary">{progress}%</p> */}
    </div>
  );
};

export default Processing;
