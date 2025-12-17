import React, { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Upload as UploadIcon, FileText, CheckCircle, X } from "lucide-react";
import { performOcr } from "../../api/analysisApi";

const Upload = () => {
  const navigate = useNavigate();

  // [1] State 관리
  const [files, setFiles] = useState([]); // 선택된 파일 객체 배열
  const [isDragging, setIsDragging] = useState(false); // 드래그 중인지 여부 (스타일 변경용)
  const [inputPrice, setInputPrice] = useState(""); // 보증금 입력값
  const [isAnalyzing, setIsAnalyzing] = useState(false); // 분석 중 상태
  const fileInputRef = useRef(null); // input 태그 직접 제어용

  // [2] 파일 유효성 검사 및 설정
  const validateFile = (file) => {
    // 간단한 유효성 검사 (이미지)
    const validTypes = ["image/jpeg", "image/png", "image/jpg"];
    if (!validTypes.includes(file.type)) {
      return {
        valid: false,
        message: "이미지 파일만 업로드 가능합니다. (JPG, PNG)",
      };
    }

    // 용량 제한 (예: 10MB)
    if (file.size > 10 * 1024 * 1024) {
      return { valid: false, message: "파일 크기는 10MB 이하여야 합니다." };
    }

    return { valid: true };
  };

  const handleFileSelect = (selectedFiles) => {
    if (!selectedFiles || selectedFiles.length === 0) return;

    const fileArray = Array.from(selectedFiles);
    const validFiles = [];
    const errors = [];

    fileArray.forEach((file) => {
      const validation = validateFile(file);
      if (validation.valid) {
        validFiles.push(file);
      } else {
        errors.push(`${file.name}: ${validation.message}`);
      }
    });

    if (errors.length > 0) {
      alert(errors.join("\n"));
    }

    if (validFiles.length > 0) {
      // 기존 파일과 합치기 (중복 제거)
      setFiles((prevFiles) => {
        const newFiles = [...prevFiles];
        validFiles.forEach((file) => {
          // 같은 이름의 파일이 이미 있는지 확인
          if (
            !newFiles.some((f) => f.name === file.name && f.size === file.size)
          ) {
            newFiles.push(file);
          }
        });
        return newFiles;
      });
    }
  };

  // [3] Event Handlers (Input Change)
  const onInputChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFileSelect(e.target.files);
    }
  };

  // [4] Drag & Drop Handlers
  const onDragOver = (e) => {
    e.preventDefault(); // 브라우저가 파일을 여는 기본 동작 방지
    setIsDragging(true);
  };

  const onDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelect(e.dataTransfer.files);
    }
  };

  // [5] 파일 삭제 핸들러
  const handleRemoveFile = (e, indexToRemove) => {
    e.stopPropagation(); // 부모 클릭 이벤트 전파 방지
    setFiles((prevFiles) =>
      prevFiles.filter((_, index) => index !== indexToRemove)
    );
  };

  // 모든 파일 삭제
  const handleClearAllFiles = (e) => {
    e.stopPropagation();
    setFiles([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = ""; // input 초기화
    }
  };

  // [6] 보증금 입력값 포맷팅 (천 단위 콤마)
  const formatPrice = (value) => {
    // 숫자만 추출
    const numericValue = value.replace(/[^0-9]/g, "");
    // 천 단위 콤마 추가
    return numericValue.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  };

  const handlePriceChange = (e) => {
    const formatted = formatPrice(e.target.value);
    setInputPrice(formatted);
  };

  // [7] 분석 시작 핸들러 - OCR 먼저 수행
  const handleAnalyze = async () => {
    if (!files || files.length === 0) {
      alert("등기부등본 파일을 선택해주세요.");
      return;
    }

    if (!inputPrice || inputPrice.trim() === "") {
      alert("보증금을 입력해주세요.");
      return;
    }

    // 보증금에서 콤마 제거하여 숫자로 변환
    const priceValue = parseInt(inputPrice.replace(/,/g, ""), 10);
    if (isNaN(priceValue) || priceValue <= 0) {
      alert("올바른 보증금을 입력해주세요.");
      return;
    }

    // 로그인 확인
    const token = localStorage.getItem("accessToken");
    if (!token) {
      alert("로그인이 필요합니다. 로그인 페이지로 이동합니다.");
      navigate("/auth/login");
      return;
    }

    // 분석 중 상태로 변경
    setIsAnalyzing(true);

    try {
      // 즉시 대기 화면으로 이동
      navigate("/analysis/processing", {
        state: { isOcrProcessing: true },
      });

      // OCR만 먼저 수행
      const formData = new FormData();
      files.forEach((file) => {
        formData.append("documents", file);
      });

      const ocrResponse = await performOcr(formData);
      const ocrData = ocrResponse.data;

      // 서버에서 반환된 파일 URL 사용 (없으면 빈 배열)
      const fileUrls = ocrResponse.fileUrls || [];

      console.log("📥 OCR response:", ocrData);

      // OCR 결과 확인 페이지로 이동
      navigate("/analysis/ocr-review", {
        state: {
          ocrData,
          files,
          inputPrice: priceValue.toString(),
          fileUrls,
        },
        replace: true,
      });
    } catch (error) {
      console.error("❌ OCR failed:", error);

      let errorMessage = "OCR 처리 중 오류가 발생했습니다.";

      if (error?.status === 0) {
        errorMessage =
          "서버에 연결할 수 없습니다.\n\n확인 사항:\n1. 서버가 실행 중인지 확인 (http://localhost:8080)\n2. 브라우저 콘솔에서 자세한 에러 확인";
      } else if (error?.status === 401) {
        errorMessage = "로그인이 필요합니다. 로그인 페이지로 이동합니다.";
        alert(errorMessage);
        navigate("/auth/login");
        return;
      } else if (error?.status === 400) {
        errorMessage = error?.data?.message || "잘못된 요청입니다.";
      } else if (error?.status === 500) {
        errorMessage =
          error?.data?.message ||
          "서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.";
      } else if (error?.data?.message) {
        errorMessage = error.data.message;
      } else if (error?.message) {
        errorMessage = error.message;
      }

      alert(errorMessage);
      setIsAnalyzing(false);
      navigate("/analysis/upload", { replace: true });
    }
  };

  return (
    <div className="w-full max-w-[800px] text-center animate-fade-in mx-auto mt-12 md:mt-20">
      {/* --- 타이틀 영역 --- */}
      <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-3 leading-tight">
        등기부등본을 업로드하고
        <br />
        잠재적 위험을 확인하세요.
      </h2>
      <p className="text-sm text-gray-500 mb-10">
        AI가 서류를 분석하여 놓치기 쉬운 위험 요소를 알려드립니다.
      </p>

      {/* --- 메인 업로드 박스 --- */}
      <div className="bg-white p-8 md:p-12 rounded-2xl shadow-sm border border-gray-100 flex flex-col items-center justify-center min-h-[400px]">
        {/* 상단 아이콘 */}
        <div className="w-20 h-20 bg-blue-50 rounded-full flex items-center justify-center text-primary mb-6">
          <FileText size={40} />
        </div>

        <h3 className="text-lg font-bold text-gray-900 mb-2">등기부등본</h3>
        <p className="text-sm text-gray-400 mb-8">
          등기부등본 파일을 업로드 해주세요. (여러 장 가능)
        </p>

        {/* --- 드래그 앤 드롭 영역 --- */}
        <label
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          className={`
            w-full max-w-md border-2 border-dashed rounded-xl p-8 flex flex-col items-center cursor-pointer transition-all duration-200
            ${
              isDragging
                ? "border-primary bg-blue-50/50 scale-[1.02]"
                : "border-gray-300 hover:bg-gray-50 hover:border-gray-400"
            }
            ${files.length > 0 ? "border-primary bg-blue-50/30" : ""}
          `}
        >
          <input
            type="file"
            className="hidden"
            onChange={onInputChange}
            accept=".jpg,.jpeg,.png"
            multiple
            ref={fileInputRef}
          />

          {files.length > 0 ? (
            // [State 2] 파일이 선택되었을 때
            <div className="flex flex-col items-center text-primary w-full relative animate-scale-up">
              {/* 전체 삭제 버튼 - 파일 목록 위에 고정 */}
              {files.length > 1 && (
                <div className="w-full flex justify-end mb-2">
                  <button
                    onClick={handleClearAllFiles}
                    className="bg-gray-200 hover:bg-red-100 hover:text-red-500 text-gray-500 rounded-lg px-3 py-1.5 transition-colors text-xs font-medium shadow-sm z-10"
                    title="모든 파일 삭제"
                  >
                    전체 삭제
                  </button>
                </div>
              )}

              {/* 파일 목록 */}
              <div className="w-full space-y-2 max-h-[200px] overflow-y-auto">
                {files.map((file, index) => (
                  <div
                    key={`${file.name}-${index}`}
                    className="flex items-center gap-2 bg-white px-4 py-2 rounded-lg shadow-sm border border-blue-100 relative group"
                  >
                    <CheckCircle
                      size={18}
                      className="text-green-500 flex-shrink-0"
                    />
                    <span className="font-medium text-gray-900 truncate flex-1 text-sm">
                      {file.name}
                    </span>
                    <button
                      onClick={(e) => handleRemoveFile(e, index)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity bg-gray-200 hover:bg-red-100 hover:text-red-500 text-gray-500 rounded-full p-1 flex-shrink-0"
                      title="파일 삭제"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
              <span className="text-xs text-green-600 font-bold mt-3">
                ✓ {files.length}개 파일이 선택되었습니다
              </span>
            </div>
          ) : (
            // [State 1] 파일 선택 전
            <div className="flex items-center gap-2 text-gray-500">
              <UploadIcon size={20} />
              <span className="font-medium">파일 선택하기 (여러 개 가능)</span>
            </div>
          )}
        </label>

        <p className="mt-4 text-xs text-gray-400">
          지원 형식: JPG, PNG (최대 10MB, 최대 10개)
        </p>
      </div>

      {/* --- 보증금 입력 폼 --- */}
      <div className="w-full mt-6 bg-white p-6 rounded-xl shadow-sm border border-gray-100">
        <label
          htmlFor="inputPrice"
          className="block text-sm font-bold text-gray-900 mb-2"
        >
          보증금 (원)
        </label>
        <div className="relative">
          <input
            type="text"
            id="inputPrice"
            value={inputPrice}
            onChange={handlePriceChange}
            placeholder="예: 50,000,000"
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-lg"
          />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm">
            원
          </span>
        </div>
        <p className="mt-2 text-xs text-gray-400">
          계약하려는 전세 보증금을 입력해주세요.
        </p>
      </div>

      {/* --- 분석 시작 버튼 --- */}
      <button
        onClick={handleAnalyze}
        disabled={files.length === 0 || !inputPrice || isAnalyzing}
        className={`
          w-full mt-6 py-4 rounded-xl font-bold text-lg transition-all duration-300 transform
          ${
            files.length > 0 && inputPrice && !isAnalyzing
              ? "bg-primary text-white shadow-lg hover:bg-blue-600 hover:-translate-y-1 cursor-pointer"
              : "bg-gray-200 text-gray-400 cursor-not-allowed"
          }
        `}
      >
        {isAnalyzing ? (
          <>
            <span className="inline-block animate-spin mr-2">⏳</span>
            분석 준비 중...
          </>
        ) : (
          <>분석 시작하기 {files.length > 0 && `(${files.length}개 파일)`}</>
        )}
      </button>
    </div>
  );
};

export default Upload;
