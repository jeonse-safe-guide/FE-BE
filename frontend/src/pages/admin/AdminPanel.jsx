import React, { useEffect, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import {
  fetchPendingReports,
  approveReport,
  rejectReport,
} from "../../api/reportsApi";
import { X, FileText, MapPin, Calendar, DollarSign, User } from "lucide-react";

const AdminPanel = () => {
  const { user } = useAuth();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedReport, setSelectedReport] = useState(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPendingReports();
      // 백엔드 응답 형식: { totalCount, items }
      setReports(data?.items || data || []);
    } catch (err) {
      console.error("신고 목록 로드 실패:", err);
      setError(err?.data?.message || err.message || "불러오기 실패");
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id) => {
    if (!confirm("해당 신고를 승인하시겠습니까?")) return;
    try {
      await approveReport(id);
      // 간단히 리스트를 갱신
      setReports((prev) => prev.filter((r) => r.id !== id));
      alert("승인 처리되었습니다.");
    } catch (err) {
      alert("승인 실패: " + (err?.data?.message || err.message || "오류"));
    }
  };

  const handleReject = async () => {
    if (!rejectReason.trim()) {
      alert("반려 사유를 입력해주세요.");
      return;
    }

    if (!confirm("해당 신고를 반려하시겠습니까?")) return;

    try {
      await rejectReport(selectedReport.id, rejectReason);
      setReports((prev) => prev.filter((r) => r.id !== selectedReport.id));
      setShowRejectModal(false);
      setRejectReason("");
      setSelectedReport(null);
      alert("반려 처리되었습니다.");
    } catch (err) {
      alert("반려 실패: " + (err?.data?.message || err.message || "오류"));
    }
  };

  const openRejectModal = (report) => {
    setSelectedReport(report);
    setShowRejectModal(true);
    setRejectReason("");
  };

  const openDetailModal = async (reportId) => {
    try {
      const { reportApi } = await import("../../api/reportsApi");
      const data = await reportApi.getDetail(reportId);

      // 파일 URL 파싱
      let files = [];
      if (data.evidence_files) {
        try {
          const fileUrls =
            typeof data.evidence_files === "string"
              ? JSON.parse(data.evidence_files)
              : data.evidence_files;
          files = fileUrls.map((url, idx) => ({
            id: idx,
            url: url,
            name: url.split("/").pop() || `파일${idx + 1}`,
          }));
        } catch (e) {
          console.error("파일 파싱 실패:", e);
        }
      }

      const damageTypeMap = {
        deposit: "보증금 미반환",
        dual: "이중계약",
        trust: "신탁사기",
        illegal: "불법 건축물",
        other: "기타",
      };

      setSelectedReport({
        ...data,
        damage_type_label: damageTypeMap[data.damage_type] || data.damage_type,
        files: files,
        amount: data.damage_amount
          ? `${parseInt(data.damage_amount).toLocaleString()}원`
          : "0원",
        date: new Date(data.created_at)
          .toLocaleDateString("ko-KR", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
          })
          .replace(/\./g, ".")
          .replace(/\s/g, ""),
      });
    } catch (err) {
      console.error("신고 상세 조회 실패:", err);
      alert("신고 상세 정보를 불러오는데 실패했습니다.");
    }
  };

  // 관리자 권한 체크
  if (!user || user.role !== "admin") {
    return (
      <div className="max-w-4xl mx-auto py-20 text-center">
        <h2 className="text-2xl font-bold mb-4">권한 없음</h2>
        <p className="text-gray-500">관리자만 접근할 수 있는 페이지입니다.</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-10">
      <h2 className="text-2xl font-bold mb-6">관리자: 신고 승인 대기</h2>

      {loading && (
        <div className="text-center py-20">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-4"></div>
          <p className="text-gray-500">로딩 중...</p>
        </div>
      )}
      {error && <p className="text-red-500">에러: {String(error)}</p>}

      {reports.length === 0 && !loading ? (
        <div className="p-6 bg-gray-50 rounded-md">
          승인 대기 중인 신고가 없습니다.
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {reports.map((r) => (
            <div
              key={r.id}
              className="p-6 border rounded-lg shadow-sm hover:shadow-md transition-shadow bg-white"
            >
              <div className="flex flex-col md:flex-row gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="font-bold text-lg text-gray-900">
                      {r.title || `신고 #${r.id}`}
                    </h3>
                    <span className="text-sm text-gray-500 flex items-center gap-1">
                      <Calendar size={14} />
                      {r.date || "-"}
                    </span>
                  </div>

                  <div className="flex items-center gap-4 mb-3">
                    <button
                      onClick={() => openDetailModal(r.id)}
                      className="text-primary hover:text-blue-600 font-medium text-sm flex items-center gap-1 transition-colors"
                    >
                      <span className="px-3 py-1 bg-blue-50 rounded-md border border-blue-200">
                        {r.damage_type_label || r.damage_type || "피해 유형"}
                      </span>
                    </button>
                    <span className="text-sm text-gray-500 flex items-center gap-1">
                      <User size={14} />
                      {r.writer_name || "작성자"}
                    </span>
                  </div>

                  <p className="text-sm text-gray-600 line-clamp-2">
                    {r.summary || r.content || "상세 내용 없음"}
                  </p>
                </div>

                <div className="flex items-center gap-2 md:flex-col">
                  <button
                    onClick={() => handleApprove(r.id)}
                    className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors font-medium whitespace-nowrap"
                  >
                    승인
                  </button>
                  <button
                    onClick={() => openRejectModal(r)}
                    className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors font-medium whitespace-nowrap"
                  >
                    반려
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 신고 상세 모달 */}
      {selectedReport && !showRejectModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <h3 className="text-xl font-bold text-gray-900">
                신고 상세 내용
              </h3>
              <button
                onClick={() => setSelectedReport(null)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X size={24} />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* 기본 정보 */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-bold text-gray-500 mb-1 block">
                    제목
                  </label>
                  <p className="text-gray-900 font-medium">
                    {selectedReport.title}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-bold text-gray-500 mb-1 block">
                    피해 유형
                  </label>
                  <p className="text-gray-900">
                    {selectedReport.damage_type_label ||
                      selectedReport.damage_type}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-bold text-gray-500 mb-1 block">
                    작성자
                  </label>
                  <p className="text-gray-900">
                    {selectedReport.writer_name || "작성자 정보 없음"}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-bold text-gray-500 mb-1 block">
                    신고일
                  </label>
                  <p className="text-gray-900">{selectedReport.date}</p>
                </div>
              </div>

              {/* 주소 */}
              {(selectedReport.location || selectedReport.address) && (
                <div>
                  <label className="text-sm font-bold text-gray-500 mb-1 block flex items-center gap-1">
                    <MapPin size={14} />
                    주소
                  </label>
                  <p className="text-gray-900">
                    {selectedReport.location && selectedReport.address
                      ? `${selectedReport.location} ${selectedReport.address}`
                      : selectedReport.location || selectedReport.address}
                  </p>
                </div>
              )}

              {/* 피해 금액 */}
              {selectedReport.amount && (
                <div>
                  <label className="text-sm font-bold text-gray-500 mb-1 block flex items-center gap-1">
                    <DollarSign size={14} />
                    피해 금액
                  </label>
                  <p className="text-gray-900 font-bold text-lg">
                    {selectedReport.amount}
                  </p>
                </div>
              )}

              {/* 상세 내용 */}
              <div>
                <label className="text-sm font-bold text-gray-500 mb-2 block">
                  피해 상세 내용
                </label>
                <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 whitespace-pre-wrap text-gray-700">
                  {selectedReport.content || "상세 내용 없음"}
                </div>
              </div>

              {/* 첨부 파일 */}
              {selectedReport.files && selectedReport.files.length > 0 && (
                <div>
                  <label className="text-sm font-bold text-gray-500 mb-2 block flex items-center gap-1">
                    <FileText size={14} />
                    첨부 파일
                  </label>
                  <div className="space-y-2">
                    {selectedReport.files.map((file) => (
                      <div
                        key={file.id}
                        className="flex items-center justify-between bg-gray-50 px-4 py-2 rounded-lg border border-gray-200"
                      >
                        <span className="text-sm text-gray-700">
                          {file.name}
                        </span>
                        <button
                          onClick={() => {
                            const fullUrl = file.url.startsWith("http")
                              ? file.url
                              : `${
                                  import.meta.env.VITE_API_BASE_URL ||
                                  "http://localhost:8080"
                                }${file.url}`;
                            window.open(fullUrl, "_blank");
                          }}
                          className="text-primary hover:text-blue-600 text-sm font-medium"
                        >
                          열기
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 액션 버튼 */}
              <div className="flex gap-3 pt-4 border-t border-gray-200">
                <button
                  onClick={() => handleApprove(selectedReport.id)}
                  className="flex-1 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors font-medium"
                >
                  승인
                </button>
                <button
                  onClick={() => {
                    setShowRejectModal(true);
                  }}
                  className="flex-1 px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors font-medium"
                >
                  반려
                </button>
                <button
                  onClick={() => setSelectedReport(null)}
                  className="px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 transition-colors font-medium"
                >
                  닫기
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 반려 모달 */}
      {showRejectModal && selectedReport && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full shadow-2xl">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-900">신고 반려</h3>
              <button
                onClick={() => {
                  setShowRejectModal(false);
                  setRejectReason("");
                }}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">
                  반려 사유 <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="반려 사유를 입력해주세요."
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:border-primary focus:ring-1 focus:ring-primary outline-none resize-none"
                  rows={4}
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={handleReject}
                  className="flex-1 px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors font-medium"
                >
                  반려 처리
                </button>
                <button
                  onClick={() => {
                    setShowRejectModal(false);
                    setRejectReason("");
                  }}
                  className="px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 transition-colors font-medium"
                >
                  취소
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPanel;
