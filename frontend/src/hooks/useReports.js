//////////////////////////////////////////////
// 작성자 : 가천대학교 컴퓨터공학과 202337646 김호진
//////////////////////////////////////////////
import { useState, useCallback } from "react";
import { reportApi } from "../api/reportsApi";

export const useReports = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [totalCount, setTotalCount] = useState(0);

  // 목록 조회 함수 (검색어, 정렬 등 파라미터 받음)
  const getReports = useCallback(
    async ({
      keyword = "",
      sort = "latest",
      page = 1,
      limit = 10,
      location,
      type,
      amount,
    } = {}) => {
      setLoading(true);
      setError(null);
      try {
        console.log(
          `📤 신고 목록 조회 요청: keyword=${keyword}, sort=${sort}, page=${page}, limit=${limit}, location=${location}, type=${type}, amount=${amount}`
        );
        const data = await reportApi.getList({
          keyword,
          sort,
          page,
          limit,
          location,
          type,
          amount,
        });

        console.log(`📥 신고 목록 응답:`, data);
        console.log(
          `📥 items 개수: ${data?.items?.length || 0}, totalCount: ${
            data?.totalCount || 0
          }`
        );

        // 백엔드 응답 구조에 맞춰 데이터 설정 ({ items: [], totalCount: 0 })
        const items = data.items || [];
        const total = data.totalCount || 0;

        console.log(`✅ 신고 목록 설정: ${items.length}개 항목`);
        setReports(items);
        setTotalCount(total);
      } catch (err) {
        console.error("❌ 신고 목록 조회 실패:", err);
        setError(err);
        setReports([]);
        setTotalCount(0);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  return {
    reports,
    totalCount,
    loading,
    error,
    getReports, // 컴포넌트에서 이 함수를 호출해서 데이터 갱신
  };
};
