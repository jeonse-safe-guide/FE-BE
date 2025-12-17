import { useState, useCallback } from "react";

/**
 * Custom Hook: useAnalysis
 * 서류 업로드 및 분석 요청 관련 로직을 관리합니다.
 */
export const useAnalysis = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [analysisResult, setAnalysisResult] = useState(null);

  /**
   * 문서를 서버로 전송하고 분석을 요청하는 함수
   * @param {File} file - 업로드할 파일 객체
   */
  const analyzeDocument = useCallback(async (file) => {
    setIsLoading(true);
    setError(null);

    try {
      // ----------------------------------------------------------------
      // [BACKEND connection] 실제 API 호출 구간
      // ----------------------------------------------------------------
      /*
        const formData = new FormData();
        formData.append('document', file);
        
        // 1. 파일 업로드 API 호출
        const uploadRes = await client.post('/analysis/upload', formData, {
           headers: { 'Content-Type': 'multipart/form-data' }
        });

        // 2. 분석 결과 대기 (Polling 또는 Socket) 또는 바로 결과 수신
        // const resultRes = await client.get(`/analysis/result/${uploadRes.data.id}`);
        // setAnalysisResult(resultRes.data);
      */

      // ----------------------------------------------------------------
      // [MOCK] 분석 시뮬레이션 (2초 딜레이)
      // ----------------------------------------------------------------
      await new Promise((resolve) => setTimeout(resolve, 2000));

      // 가짜 분석 결과 데이터 (Result.jsx에서 사용하는 구조와 동일)
      const mockResult = {
        grade: "DANGER", // SAFE, WARNING, DANGER
        riskCount: 2,
        summary: "2개의 위험 요소가 발견되었습니다.",
        risks: [
          {
            id: 1,
            title: "과도한 선순위 근저당권",
            severity: "high",
            description:
              "해당 부동산에 과도한 근저당권이 설정되어 있어, 부동산 가치의 70%를 초과할 수 있습니다. 경매 발생 시 보증금을 전액 보호받지 못할 수 있습니다.",
            recommendation:
              "부동산 중개인이나 법률 전문가와 상담하여 보증금의 안전 마진을 확인하세요. 보증금을 낮추거나 추가적인 보증을 확보하는 것을 고려해보세요.",
          },
          {
            id: 2,
            title: "소유자 정보 불일치",
            severity: "medium",
            description:
              "등기부등본상의 소유자와 계약하려는 임대인의 정보가 일치하지 않을 가능성이 있습니다. 신분증 위조 등의 위험이 있을 수 있습니다.",
            recommendation:
              "임대인의 신분증 진위 여부를 확인하고(정부24), 대리인 계약 시 위임장과 인감증명서를 반드시 대조 확인하세요.",
          },
        ],
      };

      setAnalysisResult(mockResult);
      return mockResult; // 컴포넌트에서 즉시 사용할 수 있도록 반환
    } catch (err) {
      console.error("Analysis failed:", err);
      setError(err.message || "분석 중 오류가 발생했습니다.");
      throw err; // 컴포넌트 단에서 에러 처리를 할 수 있도록 throw
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * 분석 상태 초기화 (다시하기 등)
   */
  const resetAnalysis = useCallback(() => {
    setAnalysisResult(null);
    setError(null);
    setIsLoading(false);
  }, []);

  return {
    analyzeDocument,
    resetAnalysis,
    analysisResult,
    isLoading,
    error,
  };
};
