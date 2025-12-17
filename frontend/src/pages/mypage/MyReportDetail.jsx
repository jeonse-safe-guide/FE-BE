import React, { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  ChevronLeft,
  FileText,
  Download,
  Calendar,
  MapPin,
  AlertCircle,
} from "lucide-react";

const MyReportDetail = () => {
  const { id } = useParams(); // URL에서 글 ID 가져오기 (예: /mypage/report/1)
  const navigate = useNavigate();
  const [report, setReport] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // [1] 데이터 로딩
  useEffect(() => {
    const fetchReport = async () => {
      try {
        setIsLoading(true);
        console.log(`📤 프론트엔드: 신고 상세 조회 시작, id=${id}`);
        const { reportApi } = await import("../../api/reportsApi");
        const data = await reportApi.getDetail(id);

        console.log(`📥 프론트엔드: API 응답 수신`, data);

        if (!data || !data.id) {
          console.error("❌ 프론트엔드: 데이터가 없거나 id가 없음", data);
          alert("신고 내역을 불러오는데 실패했습니다. 데이터가 없습니다.");
          navigate("/mypage");
          return;
        }

        // 백엔드 응답 형식에 맞게 변환
        const reportData = {
          id: data.id,
          type: data.damage_type,
          title: data.title || "신고 제목 없음",
          location: data.location || data.address || "위치 미확인",
          status:
            data.status === "VERIFIED" || data.status === "APPROVED"
              ? "completed"
              : data.status === "REJECTED"
              ? "rejected"
              : "reviewing",
          address: data.address || data.location || "주소 미확인",
          amount: data.damage_amount
            ? `${parseInt(data.damage_amount).toLocaleString()}원`
            : "0원",
          date: data.created_at
            ? new Date(data.created_at)
                .toLocaleDateString("ko-KR", {
                  year: "numeric",
                  month: "2-digit",
                  day: "2-digit",
                })
                .replace(/\./g, ".")
                .replace(/\s/g, "")
            : "날짜 없음",
          description: data.content || "상세 내용 없음",
          files: data.evidence_files
            ? (() => {
                try {
                  const fileUrls =
                    typeof data.evidence_files === "string"
                      ? JSON.parse(data.evidence_files)
                      : data.evidence_files;
                  return Array.isArray(fileUrls)
                    ? fileUrls.map((url, idx) => ({
                        name: url.split("/").pop() || `파일${idx + 1}`,
                        url: url,
                      }))
                    : [];
                } catch (e) {
                  console.error("파일 파싱 오류:", e);
                  return [];
                }
              })()
            : [],
        };

        console.log(`✅ 프론트엔드: 신고 데이터 변환 완료`, reportData);
        setReport(reportData);
      } catch (err) {
        console.error("❌ 프론트엔드: 신고 상세 조회 실패:", err);
        console.error("에러 상세:", {
          status: err?.status,
          message: err?.message,
          data: err?.data,
        });

        const errorMessage =
          err?.response?.data?.message ||
          err?.data?.message ||
          err?.message ||
          "신고 내역을 불러오는데 실패했습니다.";

        if (err?.status === 404) {
          alert("신고를 찾을 수 없습니다.");
        } else {
          alert(errorMessage);
        }
        navigate("/mypage");
      } finally {
        setIsLoading(false);
      }
    };

    if (id) {
      fetchReport();
    } else {
      console.error("❌ 프론트엔드: id가 없음");
      alert("신고 ID가 없습니다.");
      navigate("/mypage");
    }
  }, [id, navigate]);

  // [2] 삭제 핸들러
  const handleDelete = async () => {
    // 승인된 신고는 삭제 불가
    if (report && report.status === "completed") {
      alert("승인된 신고는 삭제할 수 없습니다.");
      return;
    }

    if (!window.confirm("정말로 이 신고 내역을 삭제하시겠습니까?")) {
      return;
    }

    try {
      const { reportApi } = await import("../../api/reportsApi");
      await reportApi.delete(id);
      alert("신고가 삭제되었습니다.");
      navigate("/mypage");
    } catch (err) {
      console.error("❌ 신고 삭제 실패:", err);
      const errorMessage =
        err?.data?.message ||
        err?.message ||
        "신고 삭제 중 오류가 발생했습니다.";

      if (err?.status === 403) {
        alert("삭제 권한이 없습니다.");
      } else if (err?.status === 400) {
        alert(errorMessage);
      } else {
        alert(errorMessage);
      }
    }
  };

  // [3] 수정 핸들러
  const handleEdit = () => {
    // 승인된 신고는 수정 불가
    if (report.status === "completed") {
      alert("승인된 신고는 수정할 수 없습니다.");
      return;
    }
    navigate(`/mypage/report/${id}/edit`);
  };

  if (isLoading) {
    return (
      <div className="w-full max-w-[800px] mx-auto animate-fade-in pb-10">
        <div className="text-center py-20 text-gray-500">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-4"></div>
          <p>내역을 불러오는 중...</p>
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="w-full max-w-[800px] mx-auto animate-fade-in pb-10">
        <div className="text-center py-20">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">
            신고를 찾을 수 없습니다
          </h2>
          <p className="text-gray-500 mb-6">
            요청하신 신고 내역이 존재하지 않거나 삭제되었습니다.
          </p>
          <Link
            to="/mypage"
            className="inline-block px-6 py-3 bg-primary text-white rounded-lg hover:bg-blue-600 transition-colors"
          >
            마이페이지로 돌아가기
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[800px] mx-auto animate-fade-in pb-10">
      {/* --- 상단 네비게이션 --- */}
      <Link
        to="/mypage"
        className="inline-flex items-center gap-1 text-sm text-gray-500 mb-6 hover:text-gray-900 transition-colors group"
      >
        <div className="p-1 rounded-full group-hover:bg-gray-200 transition-colors">
          <ChevronLeft size={18} />
        </div>
        마이페이지로 돌아가기
      </Link>

      {/* --- 메인 컨텐츠 카드 --- */}
      <div className="bg-white p-8 md:p-10 rounded-2xl border border-gray-200 shadow-sm">
        {/* 1. 헤더 영역 (제목 + 상태) */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4 border-b border-gray-100 pb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h2 className="text-2xl font-bold text-gray-900">
                {report.title}
              </h2>
              {report.status === "completed" ? (
                <span className="bg-blue-100 text-blue-600 px-3 py-1 rounded-md text-xs font-bold border border-blue-200">
                  접수 완료
                </span>
              ) : (
                <span className="bg-yellow-100 text-yellow-600 px-3 py-1 rounded-md text-xs font-bold border border-yellow-200">
                  검토 중
                </span>
              )}
            </div>
            <p className="text-gray-500 flex items-center gap-1">
              <MapPin size={16} /> {report.location}
            </p>
          </div>

          <div className="text-sm text-gray-400 flex items-center gap-1 bg-gray-50 px-3 py-1.5 rounded-lg">
            <Calendar size={14} /> 신고일: {report.date}
          </div>
        </div>

        {/* 2. 상세 정보 영역 */}
        <div className="space-y-8">
          {/* 주소 */}
          <div>
            <label className="text-sm font-bold text-gray-500 mb-1.5 block">
              주소
            </label>
            <p className="text-gray-900 text-lg">{report.address}</p>
          </div>

          {/* 피해 금액 */}
          <div>
            <label className="text-sm font-bold text-gray-500 mb-1.5 block">
              피해 금액
            </label>
            <p className="text-gray-900 text-lg font-bold flex items-center gap-2">
              <AlertCircle size={18} className="text-red-500" />
              {report.amount}
            </p>
          </div>

          {/* 피해 상세 내용 */}
          <div>
            <label className="text-sm font-bold text-gray-500 mb-2 block">
              피해 상세 내용
            </label>
            <div className="bg-gray-50 p-6 rounded-xl text-sm text-gray-700 leading-relaxed border border-gray-100 whitespace-pre-wrap">
              {report.description}
            </div>
          </div>

          {/* 첨부 파일 */}
          <div>
            <label className="text-sm font-bold text-gray-500 mb-2 block">
              첨부 파일
            </label>
            {report.files && report.files.length > 0 ? (
              <div className="space-y-3">
                {report.files.map((file, idx) => (
                  <div
                    key={idx}
                    className="w-full bg-white border border-gray-200 p-4 rounded-lg flex items-center justify-between hover:bg-gray-50 transition-colors group cursor-pointer"
                    onClick={() => {
                      if (file.url) {
                        const fullUrl = file.url.startsWith("http")
                          ? file.url
                          : `${
                              import.meta.env.VITE_API_BASE_URL ||
                              "http://localhost:8080"
                            }${file.url}`;
                        window.open(fullUrl, "_blank");
                      }
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <div className="bg-red-50 p-2 rounded text-red-500">
                        <FileText size={20} />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-gray-700 group-hover:text-primary transition-colors">
                          {file.name}
                        </p>
                        {file.size && (
                          <p className="text-xs text-gray-400">{file.size}</p>
                        )}
                      </div>
                    </div>
                    <Download
                      size={18}
                      className="text-gray-400 group-hover:text-gray-700"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-400 bg-gray-50 rounded-xl border border-dashed border-gray-300">
                첨부된 파일이 없습니다.
              </div>
            )}
          </div>
        </div>

        {/* 3. 하단 액션 버튼 */}
        <div className="flex gap-4 mt-10 pt-8 border-t border-gray-100">
          <button
            onClick={handleEdit}
            className="flex-1 bg-gray-100 text-gray-700 py-3.5 rounded-lg font-bold hover:bg-gray-200 transition-colors border border-gray-200"
          >
            수정하기
          </button>
          <button
            onClick={handleDelete}
            className="flex-1 bg-white text-red-500 py-3.5 rounded-lg font-bold hover:bg-red-50 transition-colors border border-red-200"
          >
            삭제하기
          </button>
        </div>
      </div>
    </div>
  );
};

export default MyReportDetail;
