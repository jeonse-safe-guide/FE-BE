//////////////////////////////////////////////
// 작성자 : 가천대학교 컴퓨터공학과 202337646 김호진
//////////////////////////////////////////////
import client from "./client";

export const reportApi = {
  // 목록 조회
  getList: async (params) => {
    // { page, limit, keyword, sort }
    const response = await client.request("/api/reports", {
      method: "GET",
      params,
    });
    return response;
  },
  // 작성
  create: async (data) => {
    const response = await client.request("/api/reports", {
      method: "POST",
      body: data,
    });
    return response;
  },
  // 상세 조회
  getDetail: async (id) => {
    const response = await client.request(`/api/reports/${id}`, {
      method: "GET",
    });
    return response;
  },
  // 수정
  update: async (id, data) => {
    const response = await client.request(`/api/reports/${id}`, {
      method: "PUT",
      body: data,
    });
    return response;
  },
  // 삭제
  delete: async (id) => {
    const response = await client.request(`/api/reports/${id}`, {
      method: "DELETE",
    });
    return response;
  },
  // 파일 업로드
  uploadFiles: async (formData) => {
    // FormData는 client.js에서 자동으로 처리됨 (Content-Type 제거)
    const response = await client.request("/api/reports/upload", {
      method: "POST",
      body: formData,
    });
    return response; // { urls: [...] }
  },
  // 비슷한 분석 결과 조회
  getSimilarAnalysis: async (reportId) => {
    const response = await client.request(
      `/api/reports/${reportId}/similar-analysis`,
      {
        method: "GET",
      }
    );
    return response;
  },
  // 댓글 조회
  getComments: async (reportId) => {
    const response = await client.request(`/api/reports/${reportId}/comments`, {
      method: "GET",
    });
    return response;
  },
  // 댓글 작성
  createComment: async (reportId, content) => {
    const response = await client.request(`/api/reports/${reportId}/comments`, {
      method: "POST",
      body: { content },
    });
    return response;
  },
  // 댓글 삭제
  deleteComment: async (commentId) => {
    const response = await client.request(
      `/api/reports/comments/${commentId}`,
      {
        method: "DELETE",
      }
    );
    return response;
  },
};

// 관리자용 함수들 (개별 export)
// 대기중 신고 조회 (관리자)
export const fetchPendingReports = async () => {
  const response = await client.request("/api/reports/admin/pending", {
    method: "GET",
  });
  return response.items || response; // 백엔드 응답 형식에 따라 조정
};

// 신고 승인 (관리자)
export const approveReport = async (id) => {
  const response = await client.request(`/api/reports/${id}/approve`, {
    method: "POST",
  });
  return response;
};

// 신고 반려 (관리자)
export const rejectReport = async (id, rejectReason) => {
  const response = await client.request(`/api/reports/${id}/reject`, {
    method: "POST",
    body: { rejectReason },
  });
  return response;
};

// 비슷한 분석 결과 조회
export const getSimilarAnalysis = async (reportId) => {
  const response = await client.request(
    `/api/reports/${reportId}/similar-analysis`,
    {
      method: "GET",
    }
  );
  return response;
};

// 댓글 조회
export const getComments = async (reportId) => {
  const response = await client.request(`/api/reports/${reportId}/comments`, {
    method: "GET",
  });
  return response;
};

// 댓글 작성
export const createComment = async (reportId, content) => {
  const response = await client.request(`/api/reports/${reportId}/comments`, {
    method: "POST",
    body: { content },
  });
  return response;
};

// 댓글 삭제
export const deleteComment = async (commentId) => {
  const response = await client.request(`/api/reports/comments/${commentId}`, {
    method: "DELETE",
  });
  return response;
};
