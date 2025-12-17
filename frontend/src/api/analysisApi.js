import client from "./client";

const PATH = {
  OCR: "/api/analysis/ocr",
  ANALYZE_WITH_OCR: "/api/analysis/analyze-with-ocr",
  GET_RESULT: (id) => `/api/analysis/result/${id}`,
  GET_SIMILAR_REPORTS: (id) => `/api/analysis/result/${id}/similar`,
};

export async function getResult(analysisId) {
  return client.request(PATH.GET_RESULT(analysisId), { method: "GET" });
}

export async function getSimilarReports(reportId, limit = 5) {
  const url = `${PATH.GET_SIMILAR_REPORTS(reportId)}?limit=${limit}`;
  return client.request(url, {
    method: "GET",
  });
}

export async function getChecklist(reportId) {
  return client.request(`/api/analysis/checklist/${reportId}`, {
    method: "GET",
  });
}

// OCR만 수행 (사용자 확인용)
export async function performOcr(formData) {
  const token = localStorage.getItem("accessToken");
  const baseURL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080";
  const url = baseURL + PATH.OCR;

  const opts = {
    method: "POST",
    headers: {},
  };

  if (token) {
    opts.headers["Authorization"] = `Bearer ${token}`;
  }

  try {
    const res = await fetch(url, { ...opts, body: formData });

    if (!res.ok) {
      const text = await res.text();
      let data = {};
      try {
        data = JSON.parse(text);
      } catch {
        data = { message: text };
      }

      const err = new Error(data.message || res.statusText || "OCR failed");
      err.status = res.status;
      err.data = data;
      throw err;
    }

    const result = await res.json();
    return result;
  } catch (error) {
    if (error.name === "TypeError" && error.message.includes("fetch")) {
      const networkErr = new Error(
        "서버에 연결할 수 없습니다. 서버가 실행 중인지 확인해주세요."
      );
      networkErr.status = 0;
      throw networkErr;
    }
    throw error;
  }
}

// 수정된 OCR 데이터로 분석 수행
export async function analyzeWithOcrData(ocrData, inputPrice, fileUrls) {
  return client.request(PATH.ANALYZE_WITH_OCR, {
    method: "POST",
    body: {
      ocrData,
      inputPrice,
      fileUrls,
    },
  });
}

// 같은 매물에 대한 이전 분석 내역 검색
export async function searchPropertyReports({
  address,
  roadAddress,
  jibunAddress,
  dong,
  ho,
  sort,
}) {
  return client.request("/api/analysis/search-property", {
    method: "POST",
    body: {
      address,
      roadAddress,
      jibunAddress,
      dong,
      ho,
      sort,
    },
  });
}

// 전세 위험도 예측 API
export async function predictRisk({
  road_address,
  jibun_address,
  building_name,
  deposit_won,
  area_m2,
  floor,
}) {
  return client.request("/api/analysis/predict-risk", {
    method: "POST",
    body: {
      road_address,
      jibun_address,
      building_name,
      deposit_won,
      area_m2,
      floor,
    },
  });
}

export default {
  performOcr,
  analyzeWithOcrData,
  getResult,
  getChecklist,
  searchPropertyReports,
  predictRisk,
};
