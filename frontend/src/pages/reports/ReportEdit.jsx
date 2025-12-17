import React, { useState, useRef, useEffect } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import {
  Upload,
  X,
  Check,
  Calendar,
  MapPin,
  Search,
  ChevronLeft,
  FileText,
} from "lucide-react";

const ReportEdit = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const fileInputRef = useRef(null);

  // [1] 폼 데이터 상태
  const [formData, setFormData] = useState({
    title: "", // 제목
    type: "",
    date: "",
    amount: "", // 화면 표시용 (콤마 포함)
    description: "",
    location: "", // 시/도, 시/군/구
    address: "", // 상세 주소
  });

  // [2] 별도 상태 관리 (파일, 동의 여부, 기존 파일)
  const [files, setFiles] = useState([]); // 새로 추가할 파일
  const [existingFiles, setExistingFiles] = useState([]); // 기존 파일 목록
  const [agreed, setAgreed] = useState(true); // 수정 시에는 기본값 true
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(true);

  // [3] 다음 주소 API 스크립트 로드
  useEffect(() => {
    const script = document.createElement("script");
    script.src =
      "https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";
    script.async = true;
    document.body.appendChild(script);

    return () => {
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
    };
  }, []);

  // [4] 기존 신고 데이터 로드
  useEffect(() => {
    const loadReportData = async () => {
      try {
        setIsLoadingData(true);
        const { reportApi } = await import("../../api/reportsApi");
        const data = await reportApi.getDetail(id);

        // 날짜 형식 변환 (YYYY-MM-DD)
        const dateStr = data.created_at
          ? new Date(data.created_at).toISOString().split("T")[0]
          : "";

        setFormData({
          title: data.title || "",
          type: data.damage_type || "",
          date: dateStr,
          amount: data.damage_amount
            ? parseInt(data.damage_amount).toLocaleString()
            : "",
          description: data.content || "",
          location: data.location || "",
          address: data.address || "",
        });

        // 기존 파일 목록 설정
        if (data.evidence_files) {
          try {
            const fileUrls =
              typeof data.evidence_files === "string"
                ? JSON.parse(data.evidence_files)
                : data.evidence_files;

            setExistingFiles(
              fileUrls.map((url, idx) => ({
                id: idx,
                url: url,
                name: url.split("/").pop() || `파일${idx + 1}`,
              }))
            );
          } catch (e) {
            console.error("기존 파일 파싱 실패:", e);
          }
        }
      } catch (err) {
        console.error("신고 데이터 로드 실패:", err);
        alert("신고 내역을 불러오는데 실패했습니다.");
        navigate("/mypage");
      } finally {
        setIsLoadingData(false);
      }
    };

    if (id) {
      loadReportData();
    }
  }, [id, navigate]);

  // [5] 주소 검색 핸들러 (다음 주소 API)
  const handleAddressSearch = () => {
    if (window.daum && window.daum.Postcode) {
      new window.daum.Postcode({
        oncomplete: function (data) {
          let addr = "";
          let extraAddr = "";

          if (data.userSelectedType === "R") {
            addr = data.roadAddress;
          } else {
            addr = data.jibunAddress;
          }

          if (data.userSelectedType === "R") {
            if (data.bname !== "" && /[동|로|가]$/g.test(data.bname)) {
              extraAddr += data.bname;
            }
            if (data.buildingName !== "" && data.apartment === "Y") {
              extraAddr +=
                extraAddr !== "" ? ", " + data.buildingName : data.buildingName;
            }
            if (extraAddr !== "") {
              extraAddr = " (" + extraAddr + ")";
            }
          }

          const location = `${data.sido} ${data.sigungu}`;

          setFormData((prev) => ({
            ...prev,
            location: location,
            address: addr + extraAddr,
          }));
        },
      }).open();
    } else {
      alert("주소 검색 서비스를 불러오는 중입니다. 잠시 후 다시 시도해주세요.");
    }
  };

  // [6] 핸들러: 텍스트 입력
  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === "amount") {
      const numericValue = value.replace(/[^0-9]/g, "");
      const formattedValue = numericValue.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
      setFormData((prev) => ({ ...prev, [name]: formattedValue }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  // [7] 핸들러: 파일 선택
  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      const newFiles = Array.from(e.target.files);
      setFiles((prev) => [...prev, ...newFiles]);
    }
  };

  // 핸들러: 새 파일 삭제
  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  // 핸들러: 기존 파일 삭제
  const removeExistingFile = (fileId) => {
    setExistingFiles((prev) => prev.filter((file) => file.id !== fileId));
  };

  // [8] 제출 핸들러
  const handleSubmit = async (e) => {
    e.preventDefault();

    // 유효성 검사
    if (
      !formData.title ||
      !formData.type ||
      !formData.date ||
      !formData.amount ||
      !formData.description ||
      !formData.location ||
      !formData.address
    ) {
      alert("모든 필수 정보를 입력해주세요.");
      return;
    }

    if (!agreed) {
      alert("개인정보 수집 및 이용에 동의해야 합니다.");
      return;
    }

    setIsLoading(true);

    try {
      // 새 파일 업로드 (파일이 있는 경우)
      let newFileUrls = [];
      if (files.length > 0) {
        const { reportApi } = await import("../../api/reportsApi");
        const uploadFormData = new FormData();
        files.forEach((file) => {
          uploadFormData.append("files", file);
        });
        const uploadResult = await reportApi.uploadFiles(uploadFormData);
        newFileUrls = uploadResult.urls || [];
      }

      // 기존 파일 URL 유지
      const existingFileUrls = existingFiles.map((file) => file.url);

      // 신고 데이터 수정
      const { reportApi } = await import("../../api/reportsApi");
      const submitData = {
        title: formData.title, // 제목
        type: formData.type,
        date: formData.date,
        amount: formData.amount.replace(/,/g, ""), // 콤마 제거 후 전송
        description: formData.description,
        location: formData.location,
        address: formData.address,
        fileUrls: [...existingFileUrls, ...newFileUrls], // 기존 파일 + 새 파일
      };

      await reportApi.update(id, submitData);

      alert("신고가 성공적으로 수정되었습니다.");
      navigate(`/mypage/report/${id}`); // 수정 후 상세 페이지로 이동
    } catch (error) {
      console.error("Report update failed:", error);
      const errorMessage =
        error?.response?.data?.message ||
        error?.message ||
        "신고 수정 중 오류가 발생했습니다.";
      alert(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoadingData) {
    return (
      <div className="w-full max-w-[800px] mx-auto animate-fade-in pb-10">
        <div className="text-center py-20 text-gray-500">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-4"></div>
          <p>신고 내역을 불러오는 중...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[800px] mx-auto animate-fade-in pb-10">
      {/* --- Header --- */}
      <div className="mb-8">
        <Link
          to={`/mypage/report/${id}`}
          className="inline-flex items-center gap-1 text-sm text-gray-500 mb-4 hover:text-gray-900 transition-colors group"
        >
          <div className="p-1 rounded-full group-hover:bg-gray-200 transition-colors">
            <ChevronLeft size={18} />
          </div>
          신고 상세로 돌아가기
        </Link>
        <h2 className="text-3xl font-bold text-gray-900">신고 수정하기</h2>
      </div>

      {/* --- Main Form Card --- */}
      <div className="bg-white p-8 md:p-10 rounded-2xl shadow-sm border border-gray-200">
        <form onSubmit={handleSubmit} className="flex flex-col gap-8">
          {/* 0. 제목 */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              제목 <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder="예: 보증금 미반환 피해 신고"
              className="w-full border border-gray-300 rounded-lg px-4 py-3.5 focus:border-primary focus:ring-1 focus:ring-primary outline-none text-gray-700 transition-all placeholder:text-gray-400"
            />
          </div>

          {/* 1. 피해 유형 */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              피해 유형
            </label>
            <select
              name="type"
              value={formData.type}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded-lg px-4 py-3.5 focus:border-primary focus:ring-1 focus:ring-primary outline-none text-gray-700 bg-white transition-all cursor-pointer hover:border-gray-400"
            >
              <option value="">유형을 선택하세요</option>
              <option value="deposit">보증금 미반환</option>
              <option value="dual">이중계약</option>
              <option value="trust">신탁사기</option>
              <option value="illegal">불법 건축물</option>
              <option value="other">기타</option>
            </select>
          </div>

          {/* 2. 피해 발생일 */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              피해 발생일
            </label>
            <div className="relative">
              <input
                type="date"
                name="date"
                value={formData.date}
                onChange={handleChange}
                className="w-full border border-gray-300 rounded-lg px-4 py-3.5 focus:border-primary focus:ring-1 focus:ring-primary outline-none text-gray-700 transition-all placeholder:text-gray-400"
              />
              <Calendar
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                size={20}
              />
            </div>
          </div>

          {/* 3. 피해 금액 */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              피해 금액
            </label>
            <div className="relative">
              <input
                type="text"
                name="amount"
                value={formData.amount}
                onChange={handleChange}
                placeholder="예: 150,000,000"
                className="w-full border border-gray-300 rounded-lg pl-4 pr-12 py-3.5 focus:border-primary focus:ring-1 focus:ring-primary outline-none text-gray-700 transition-all placeholder:text-gray-400"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 font-bold">
                원
              </span>
            </div>
          </div>

          {/* 4. 주소 입력 */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              피해 발생 주소 <span className="text-red-500">*</span>
            </label>
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleAddressSearch}
                className="w-full flex items-center justify-center gap-2 border border-gray-300 rounded-lg px-4 py-3.5 bg-white hover:bg-gray-50 hover:border-primary transition-all text-gray-700 font-medium"
              >
                <Search size={18} className="text-primary" />
                <span>주소 검색</span>
              </button>

              {formData.location && (
                <div className="space-y-2">
                  <div className="relative">
                    <MapPin
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                      size={18}
                    />
                    <input
                      type="text"
                      value={formData.location}
                      readOnly
                      className="w-full border border-gray-300 rounded-lg pl-11 pr-4 py-3.5 bg-gray-50 text-gray-700 cursor-not-allowed"
                      placeholder="시/도, 시/군/구"
                    />
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      value={formData.address}
                      readOnly
                      className="w-full border border-gray-300 rounded-lg px-4 py-3.5 bg-gray-50 text-gray-700 cursor-not-allowed"
                      placeholder="상세 주소"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFormData((prev) => ({
                        ...prev,
                        location: "",
                        address: "",
                      }));
                    }}
                    className="text-sm text-gray-500 hover:text-red-500 transition-colors"
                  >
                    주소 다시 선택하기
                  </button>
                </div>
              )}

              {!formData.location && (
                <p className="text-xs text-gray-500">
                  주소 검색 버튼을 클릭하여 피해가 발생한 부동산의 주소를
                  입력해주세요.
                </p>
              )}
            </div>
          </div>

          {/* 5. 피해 상세 내용 */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              피해 상세 내용
            </label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              className="w-full h-48 border border-gray-300 rounded-lg px-4 py-3.5 focus:border-primary focus:ring-1 focus:ring-primary outline-none resize-none text-gray-700 transition-all placeholder:text-gray-400 leading-relaxed"
              placeholder="피해 상황을 자세히 기술해주세요. (계약 시점, 임대인과의 대화 내용, 현재 상황 등)"
            ></textarea>
          </div>

          {/* 6. 증빙 서류 첨부 */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-2">
              증빙 서류 첨부
            </label>

            {/* 기존 파일 목록 */}
            {existingFiles.length > 0 && (
              <div className="mb-4 space-y-2">
                <p className="text-xs text-gray-500 mb-2">기존 파일</p>
                {existingFiles.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center justify-between bg-gray-50 px-4 py-3 rounded-lg border border-gray-200"
                  >
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <FileText
                        size={16}
                        className="text-gray-400 flex-shrink-0"
                      />
                      <span className="text-sm text-gray-700 truncate">
                        {file.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeExistingFile(file.id)}
                      className="text-gray-400 hover:text-red-500 transition-colors p-1 flex-shrink-0"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* 새 파일 업로드 */}
            <div
              onClick={() => fileInputRef.current.click()}
              className="border border-dashed border-gray-300 rounded-lg p-8 flex flex-col justify-center items-center cursor-pointer hover:bg-gray-50 hover:border-primary transition-all group"
            >
              <div className="bg-blue-50 p-3 rounded-full mb-3 group-hover:bg-blue-100 transition-colors">
                <Upload size={24} className="text-primary" />
              </div>
              <span className="text-gray-600 font-medium group-hover:text-primary transition-colors">
                클릭하여 파일 추가
              </span>
              <span className="text-xs text-gray-400 mt-1">
                또는 파일을 여기로 드래그하세요
              </span>
              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                multiple
                onChange={handleFileChange}
              />
            </div>

            {/* 새로 선택된 파일 목록 */}
            {files.length > 0 && (
              <div className="mt-4 space-y-2">
                <p className="text-xs text-gray-500 mb-2">추가할 파일</p>
                {files.map((file, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between bg-blue-50 px-4 py-3 rounded-lg border border-blue-200"
                  >
                    <span className="text-sm text-gray-700 truncate max-w-[80%]">
                      {file.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeFile(index)}
                      className="text-gray-400 hover:text-red-500 transition-colors p-1"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 7. 개인정보 동의 */}
          <div
            className="flex items-start gap-3 p-4 bg-gray-50 rounded-lg border border-gray-100 cursor-pointer hover:bg-gray-100 transition-colors"
            onClick={() => setAgreed(!agreed)}
          >
            <div
              className={`mt-0.5 w-5 h-5 border rounded flex items-center justify-center transition-colors shrink-0 ${
                agreed
                  ? "bg-primary border-primary"
                  : "border-gray-300 bg-white"
              }`}
            >
              {agreed && (
                <Check size={14} className="text-white" strokeWidth={3} />
              )}
            </div>
            <div className="text-sm text-gray-600 select-none">
              <span className="font-bold text-gray-800">
                개인정보 수집 및 이용에 동의합니다.
              </span>
              <p className="text-xs text-gray-500 mt-1">
                수집된 정보는 신고 처리 및 사실 확인 목적으로만 사용되며, 관련
                법령에 따라 안전하게 보호됩니다.
              </p>
            </div>
          </div>

          {/* 제출 버튼 */}
          <button
            type="submit"
            disabled={isLoading}
            className={`
              w-full py-4 rounded-xl font-bold text-lg shadow-sm transition-all
              ${
                isLoading
                  ? "bg-gray-400 cursor-not-allowed"
                  : "bg-primary text-white hover:bg-blue-600 active:scale-[0.98] hover:shadow-lg"
              }
            `}
          >
            {isLoading ? "수정 중..." : "수정 완료"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default ReportEdit;
