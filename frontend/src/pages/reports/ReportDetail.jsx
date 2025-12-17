//////////////////////////////////////////////
// 작성자 : 가천대학교 컴퓨터공학과 202337646 김호진
//////////////////////////////////////////////
import React, { useEffect, useState, useContext } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { AuthContext } from "../../contexts/AuthContext";
import {
  ChevronLeft,
  FileText,
  Download,
  Calendar,
  MapPin,
  AlertCircle,
  User,
  MessageSquare,
  Send,
  Trash2,
  ChevronUp,
} from "lucide-react";

const ReportDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const [report, setReport] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [similarAnalysis, setSimilarAnalysis] = useState([]);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState("");
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [isLoadingComments, setIsLoadingComments] = useState(false);

  // [1] 데이터 로딩
  useEffect(() => {
    const fetchReport = async () => {
      try {
        setIsLoading(true);
        setError(null);
        console.log(`📤 공개 신고 상세 조회 시작, id=${id}`);
        const { reportApi } = await import("../../api/reportsApi");
        const data = await reportApi.getDetail(id);

        console.log(`📥 공개 신고 상세 API 응답 수신`, data);

        if (!data || !data.id) {
          console.error("❌ 데이터가 없거나 id가 없음", data);
          setError("신고를 찾을 수 없습니다.");
          return;
        }

        // 승인된 신고만 표시 (VERIFIED 상태)
        if (data.status !== "VERIFIED" && data.status !== "APPROVED") {
          setError("이 신고는 아직 승인되지 않았습니다.");
          return;
        }

        // 백엔드 응답 형식에 맞게 변환
        const reportData = {
          id: data.id,
          type: data.damage_type,
          title: data.title || "신고 제목 없음",
          location: data.location || data.address || "위치 미확인",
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
          writer_name: data.writer_name || "작성자",
          views: data.view_count || 0,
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

        console.log(`✅ 공개 신고 데이터 변환 완료`, reportData);
        setReport(reportData);

        // 비슷한 분석 결과 및 댓글 로드
        loadSimilarAnalysis(id);
        loadComments(id);
      } catch (err) {
        console.error("❌ 공개 신고 상세 조회 실패:", err);
        console.error("에러 상세:", {
          status: err?.status,
          message: err?.message,
          data: err?.data,
        });

        if (err?.status === 404) {
          setError("신고를 찾을 수 없습니다.");
        } else {
          setError(
            err?.response?.data?.message ||
              err?.data?.message ||
              err?.message ||
              "신고 내역을 불러오는데 실패했습니다."
          );
        }
      } finally {
        setIsLoading(false);
      }
    };

    if (id) {
      fetchReport();
    } else {
      setError("신고 ID가 없습니다.");
      setIsLoading(false);
    }
  }, [id]);

  // 관련 분석 결과 로드 (신고 주소 기반)
  const loadSimilarAnalysis = async (reportId) => {
    try {
      console.log(`📤 관련 분석 결과 조회 시작: reportId=${reportId}`);
      const { reportApi } = await import("../../api/reportsApi");
      const data = await reportApi.getSimilarAnalysis(reportId);
      console.log("📥 관련 분석 결과 응답:", data);
      console.log("📥 items:", data?.items);
      console.log("📥 items.length:", data?.items?.length);
      setSimilarAnalysis(data?.items || []);
    } catch (err) {
      console.error("❌ 관련 분석 결과 로드 실패:", err);
      console.error("❌ 에러 상세:", {
        status: err?.status,
        message: err?.message,
        data: err?.data,
        response: err?.response,
      });
      setSimilarAnalysis([]);
    }
  };

  // 댓글 로드
  const loadComments = async (reportId) => {
    try {
      setIsLoadingComments(true);
      const { reportApi } = await import("../../api/reportsApi");
      const data = await reportApi.getComments(reportId);
      setComments(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("댓글 로드 실패:", err);
      setComments([]);
    } finally {
      setIsLoadingComments(false);
    }
  };

  // 댓글 작성
  const handleSubmitComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;

    const token = localStorage.getItem("accessToken");
    if (!token) {
      alert("로그인이 필요합니다.");
      navigate("/auth/login");
      return;
    }

    try {
      setIsSubmittingComment(true);
      const { reportApi } = await import("../../api/reportsApi");
      await reportApi.createComment(id, commentText);
      setCommentText("");
      loadComments(id);
    } catch (err) {
      console.error("댓글 작성 실패:", err);
      if (err?.status === 401) {
        alert("로그인이 필요합니다.");
        navigate("/auth/login");
      } else {
        alert(err?.data?.message || "댓글 작성 중 오류가 발생했습니다.");
      }
    } finally {
      setIsSubmittingComment(false);
    }
  };

  // 댓글 삭제
  const handleDeleteComment = async (commentId) => {
    if (!window.confirm("댓글을 삭제하시겠습니까?")) return;

    try {
      const { reportApi } = await import("../../api/reportsApi");
      await reportApi.deleteComment(commentId);
      loadComments(id);
    } catch (err) {
      console.error("댓글 삭제 실패:", err);
      alert(err?.data?.message || "댓글 삭제 중 오류가 발생했습니다.");
    }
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

  if (error || !report) {
    return (
      <div className="w-full max-w-[800px] mx-auto animate-fade-in pb-10">
        <Link
          to="/reports"
          className="inline-flex items-center gap-1 text-sm text-gray-500 mb-6 hover:text-gray-900 transition-colors group"
        >
          <div className="p-1 rounded-full group-hover:bg-gray-200 transition-colors">
            <ChevronLeft size={18} />
          </div>
          신고 목록으로 돌아가기
        </Link>
        <div className="text-center py-20 bg-white rounded-xl border border-gray-200">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">
            {error || "신고를 찾을 수 없습니다"}
          </h2>
          <p className="text-gray-500 mb-6">
            요청하신 신고 내역이 존재하지 않거나 삭제되었습니다.
          </p>
          <Link
            to="/reports"
            className="inline-block px-6 py-3 bg-primary text-white rounded-lg hover:bg-blue-600 transition-colors"
          >
            신고 목록으로 돌아가기
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[800px] mx-auto animate-fade-in pb-10">
      {/* --- 상단 네비게이션 --- */}
      <Link
        to="/reports"
        className="inline-flex items-center gap-1 text-sm text-gray-500 mb-6 hover:text-gray-900 transition-colors group"
      >
        <div className="p-1 rounded-full group-hover:bg-gray-200 transition-colors">
          <ChevronLeft size={18} />
        </div>
        신고 목록으로 돌아가기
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
              <span className="bg-blue-100 text-blue-600 px-3 py-1 rounded-md text-xs font-bold border border-blue-200">
                접수 완료
              </span>
            </div>
            <div className="flex items-center gap-4 text-sm text-gray-500">
              <p className="flex items-center gap-1">
                <MapPin size={16} /> {report.location}
              </p>
              <p className="flex items-center gap-1">
                <User size={16} /> {report.writer_name}
              </p>
            </div>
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

        {/* 관련 위험요소를 가진 매물 */}
        {similarAnalysis.length > 0 && (
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 mt-6">
            <div className="flex items-center gap-2 mb-4 pb-4 border-b border-gray-100">
              <FileText size={20} className="text-primary" />
              <h3 className="font-bold text-gray-900">
                관련 위험요소를 가진 매물
              </h3>
            </div>
            {report?.address && (
              <div className="mb-4 p-3 bg-blue-50 rounded-lg border border-blue-100">
                <p className="text-xs text-blue-600 font-medium mb-1">
                  검색 주소
                </p>
                <p className="text-sm text-gray-900">{report.address}</p>
              </div>
            )}
            <div className="flex flex-col gap-3">
              {similarAnalysis.map((analysis) => (
                <button
                  key={analysis.reportId}
                  onClick={() =>
                    navigate(`/analysis/result?id=${analysis.reportId}`)
                  }
                  className="text-left p-4 rounded-lg border border-gray-200 hover:border-primary hover:bg-primary/5 transition-all group"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-semibold text-gray-900 truncate">
                          {analysis.address || "주소 정보 없음"}
                        </span>
                        <span
                          className={`text-xs px-2 py-0.5 rounded font-bold ${
                            analysis.grade === "DANGER"
                              ? "bg-red-100 text-red-600"
                              : analysis.grade === "WARNING"
                              ? "bg-yellow-100 text-yellow-600"
                              : "bg-green-100 text-green-600"
                          }`}
                        >
                          {analysis.grade === "DANGER"
                            ? "위험"
                            : analysis.grade === "WARNING"
                            ? "주의"
                            : "안전"}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-gray-500">
                        <span>위험요소: {analysis.riskCount}개</span>
                        {analysis.inputPrice && (
                          <>
                            <span>•</span>
                            <span>
                              보증금: {analysis.inputPrice.toLocaleString()}원
                            </span>
                          </>
                        )}
                        {analysis.createdAt && (
                          <>
                            <span>•</span>
                            <span>
                              {new Date(analysis.createdAt).toLocaleDateString(
                                "ko-KR",
                                {
                                  year: "numeric",
                                  month: "2-digit",
                                  day: "2-digit",
                                }
                              )}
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

        {/* 댓글 섹션 */}
        <div className="bg-white p-6 md:p-8 rounded-xl border border-gray-200 shadow-sm mt-6">
          <div className="flex items-center gap-2 mb-4 pb-4 border-b border-gray-100">
            <MessageSquare size={20} className="text-primary" />
            <h3 className="font-bold text-gray-900">댓글</h3>
            <span className="text-sm text-gray-500">({comments.length})</span>
          </div>

          {/* 댓글 작성 폼 */}
          <form onSubmit={handleSubmitComment} className="mb-6">
            <div className="flex gap-2">
              <textarea
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="댓글을 입력하세요..."
                className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent resize-none"
                rows={3}
              />
              <button
                type="submit"
                disabled={!commentText.trim() || isSubmittingComment}
                className="px-6 py-3 bg-primary text-white rounded-lg hover:bg-blue-600 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center gap-2"
              >
                <Send size={18} />
                {isSubmittingComment ? "작성 중..." : "작성"}
              </button>
            </div>
          </form>

          {/* 댓글 목록 */}
          {isLoadingComments ? (
            <div className="text-center py-8 text-gray-500">
              <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-primary mb-2"></div>
              <p className="text-sm">댓글을 불러오는 중...</p>
            </div>
          ) : comments.length > 0 ? (
            <div className="space-y-4">
              {comments.map((comment) => (
                <div
                  key={comment.id}
                  className="p-4 bg-gray-50 rounded-lg border border-gray-200"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="font-semibold text-gray-900 text-sm">
                          {comment.writerName}
                        </span>
                        <span className="text-xs text-gray-400">
                          {new Date(comment.createdAt).toLocaleDateString(
                            "ko-KR",
                            {
                              year: "numeric",
                              month: "2-digit",
                              day: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                            }
                          )}
                        </span>
                      </div>
                      <p className="text-sm text-gray-700 whitespace-pre-wrap">
                        {comment.content}
                      </p>
                    </div>
                    {user && comment.userId === user.id && (
                      <button
                        onClick={() => handleDeleteComment(comment.id)}
                        className="text-gray-400 hover:text-red-500 transition-colors"
                        title="댓글 삭제"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-400">
              <MessageSquare size={32} className="mx-auto mb-2 opacity-50" />
              <p className="text-sm">아직 댓글이 없습니다.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ReportDetail;
