//////////////////////////////////////////////
// 작성자 : 가천대학교 컴퓨터공학과 202337646 김호진
//////////////////////////////////////////////
import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Search, Building2, FileText } from "lucide-react";
import { searchPropertyReports } from "../../api/analysisApi";

const PropertySearch = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // sessionStorage에서 상태 복원
  const getStoredState = (key, defaultValue) => {
    try {
      const stored = sessionStorage.getItem(`propertySearch_${key}`);
      return stored ? JSON.parse(stored) : defaultValue;
    } catch {
      return defaultValue;
    }
  };

  const saveState = (key, value) => {
    try {
      sessionStorage.setItem(`propertySearch_${key}`, JSON.stringify(value));
    } catch (e) {
      console.warn("sessionStorage 저장 실패:", e);
    }
  };

  const clearStoredState = () => {
    try {
      sessionStorage.removeItem("propertySearch_address");
      sessionStorage.removeItem("propertySearch_roadAddress");
      sessionStorage.removeItem("propertySearch_jibunAddress");
      sessionStorage.removeItem("propertySearch_dong");
      sessionStorage.removeItem("propertySearch_ho");
      sessionStorage.removeItem("propertySearch_searchResults");
    } catch (e) {
      console.warn("sessionStorage 초기화 실패:", e);
    }
  };

  // 홈에서 직접 들어온 경우인지 확인
  // location.state.from이 "/"인 경우만 홈에서 직접 들어온 것으로 간주
  // state가 없거나 "/analysis/search"에서 온 경우는 뒤로가기로 간주하여 상태 유지
  const isFromHome = location.state?.from === "/";

  // 초기 상태 설정 (홈에서 직접 들어온 경우에만 초기화)
  const [address, setAddress] = useState(() => {
    if (isFromHome) {
      clearStoredState();
      return "";
    }
    return getStoredState("address", "");
  });
  const [roadAddress, setRoadAddress] = useState(() => {
    if (isFromHome) return "";
    return getStoredState("roadAddress", "");
  });
  const [jibunAddress, setJibunAddress] = useState(() => {
    if (isFromHome) return "";
    return getStoredState("jibunAddress", "");
  });
  const [dong, setDong] = useState(() => {
    if (isFromHome) return "";
    return getStoredState("dong", "");
  });
  const [ho, setHo] = useState(() => {
    if (isFromHome) return "";
    return getStoredState("ho", "");
  });
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState(() => {
    if (isFromHome) return null;
    return getStoredState("searchResults", null);
  });
  const [sortOption, setSortOption] = useState("recent"); // 정렬 옵션: "recent" | "accuracy"
  const [error, setError] = useState("");

  // 뒤로가기로 돌아온 경우 상태 복원 (컴포넌트 마운트 시 한 번만 실행)
  React.useEffect(() => {
    // location.state가 없거나 "/analysis/search"에서 온 경우는 뒤로가기로 간주
    // 홈에서 직접 들어온 경우가 아니고, 상태가 비어있으면 sessionStorage에서 복원
    if (!isFromHome) {
      const storedAddress = getStoredState("address", "");
      const storedRoadAddress = getStoredState("roadAddress", "");
      const storedJibunAddress = getStoredState("jibunAddress", "");
      const storedDong = getStoredState("dong", "");
      const storedHo = getStoredState("ho", "");
      const storedSearchResults = getStoredState("searchResults", null);

      // 상태가 비어있고 sessionStorage에 값이 있으면 복원
      if (!address && storedAddress) {
        setAddress(storedAddress);
      }
      if (!roadAddress && storedRoadAddress) {
        setRoadAddress(storedRoadAddress);
      }
      if (!jibunAddress && storedJibunAddress) {
        setJibunAddress(storedJibunAddress);
      }
      if (!dong && storedDong) {
        setDong(storedDong);
      }
      if (!ho && storedHo) {
        setHo(storedHo);
      }
      if (!searchResults && storedSearchResults) {
        setSearchResults(storedSearchResults);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // 컴포넌트 마운트 시 한 번만 실행

  // 상태 변경 시 sessionStorage에 저장
  React.useEffect(() => {
    saveState("address", address);
  }, [address]);

  React.useEffect(() => {
    saveState("roadAddress", roadAddress);
  }, [roadAddress]);

  React.useEffect(() => {
    saveState("jibunAddress", jibunAddress);
  }, [jibunAddress]);

  React.useEffect(() => {
    saveState("dong", dong);
  }, [dong]);

  React.useEffect(() => {
    saveState("ho", ho);
  }, [ho]);

  React.useEffect(() => {
    saveState("searchResults", searchResults);
  }, [searchResults]);

  // 다음 주소 API 스크립트 로드
  React.useEffect(() => {
    const script = document.createElement("script");
    script.src =
      "https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";
    script.async = true;
    document.body.appendChild(script);

    return () => {
      document.body.removeChild(script);
    };
  }, []);

  // 주소 검색 핸들러 (도로명과 지번 주소 모두 저장)
  const handleAddressSearch = () => {
    if (window.daum && window.daum.Postcode) {
      new window.daum.Postcode({
        oncomplete: function (data) {
          // 주소 타입에 따라 처리
          let addr = ""; // 표시용 주소
          let extraAddr = ""; // 참고항목 변수

          // 도로명 주소와 지번 주소 모두 저장
          const roadAddr = data.roadAddress || "";
          const jibunAddr = data.jibunAddress || "";

          // 사용자가 선택한 주소 타입에 따라 표시용 주소 설정
          if (data.userSelectedType === "R") {
            // 사용자가 도로명 주소를 선택했을 경우
            addr = roadAddr;
          } else {
            // 사용자가 지번 주소를 선택했을 경우(J)
            addr = jibunAddr;
          }

          // 사용자가 선택한 주소가 도로명 타입일때 참고항목을 조합한다.
          if (data.userSelectedType === "R") {
            // 법정동명이 있을 경우 추가한다. (법정리는 제외)
            // 법정동의 경우 마지막 문자가 "동/로/가"로 끝난다.
            if (data.bname !== "" && /[동|로|가]$/g.test(data.bname)) {
              extraAddr += data.bname;
            }
            // 건물명이 있고, 공동주택일 경우 추가한다.
            if (data.buildingName !== "" && data.apartment === "Y") {
              extraAddr +=
                extraAddr !== "" ? ", " + data.buildingName : data.buildingName;
            }
            // 표시할 참고항목이 있을 경우, 괄호까지 추가한 최종 문자열을 만든다.
            if (extraAddr !== "") {
              extraAddr = " (" + extraAddr + ")";
            }
          }

          // 상태 업데이트 (sessionStorage에도 즉시 저장)
          setRoadAddress(roadAddr);
          setJibunAddress(jibunAddr);
          setAddress(addr + extraAddr);

          // sessionStorage에 즉시 저장 (useEffect 대기 없이)
          saveState("roadAddress", roadAddr);
          saveState("jibunAddress", jibunAddr);
          saveState("address", addr + extraAddr);
        },
      }).open();
    } else {
      alert("주소 검색 서비스를 불러오는 중입니다. 잠시 후 다시 시도해주세요.");
    }
  };

  // 검색 핸들러 (도로명과 지번 주소 모두 전달)
  const handleSearch = async (customSort = null, keepResults = false) => {
    if (!address.trim() && !roadAddress.trim() && !jibunAddress.trim()) {
      setError("주소를 검색해주세요.");
      return;
    }

    setIsSearching(true);
    setError("");

    // 정렬 옵션 변경 시에는 기존 결과를 유지
    if (!keepResults) {
      setSearchResults(null);
    }

    try {
      // 도로명 주소 우선, 없으면 지번 주소, 둘 다 없으면 표시용 주소 사용
      const searchAddress =
        roadAddress.trim() || jibunAddress.trim() || address.trim();

      // 정렬 옵션 (함수 파라미터로 전달된 경우 사용, 없으면 state 사용)
      const currentSort = customSort || sortOption;

      const results = await searchPropertyReports({
        address: searchAddress,
        roadAddress: roadAddress.trim() || null,
        jibunAddress: jibunAddress.trim() || null,
        dong: dong.trim() || null,
        ho: ho.trim() || null,
        sort: currentSort,
      });
      setSearchResults(results);
    } catch (err) {
      console.error("검색 오류:", err);
      setError(
        err?.data?.message || "검색 중 오류가 발생했습니다. 다시 시도해주세요."
      );
      // 에러 발생 시에도 기존 결과를 유지하지 않음
      if (!keepResults) {
        setSearchResults(null);
      }
    } finally {
      setIsSearching(false);
    }
  };

  // 분석 결과 상세 보기
  const handleViewResult = (reportId) => {
    // 현재 탭에서 열기 (뒤로가기 시 상태 유지)
    // state를 전달하여 뒤로가기 시 PropertySearch로 돌아왔음을 표시
    navigate(`/analysis/result?id=${reportId}`, {
      state: { from: "/analysis/search" },
    });
  };

  // 업로드 페이지로 이동
  const handleContinueUpload = () => {
    navigate("/analysis/upload", {
      state: { address, dong, ho },
    });
  };

  // 날짜 포맷팅
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  };

  // 위험등급 색상
  const getRiskGradeColor = (grade) => {
    switch (grade) {
      case "DANGER":
        return "bg-red-100 text-red-700 border-red-300";
      case "WARNING":
        return "bg-yellow-100 text-yellow-700 border-yellow-300";
      case "SAFE":
        return "bg-green-100 text-green-700 border-green-300";
      default:
        return "bg-gray-100 text-gray-700 border-gray-300";
    }
  };

  // 위험등급 한글
  const getRiskGradeLabel = (grade) => {
    switch (grade) {
      case "DANGER":
        return "위험";
      case "WARNING":
        return "주의";
      case "SAFE":
        return "안전";
      default:
        return "미분류";
    }
  };

  return (
    <div className="w-full max-w-[900px] mx-auto mt-12 md:mt-20 animate-fade-in">
      {/* 타이틀 */}
      <h2 className="text-2xl md:text-3xl font-bold text-gray-900 mb-3 leading-tight text-center">
        분석 내역 조회
      </h2>
      <p className="text-sm text-gray-500 mb-10 text-center">
        같은 매물에 대한 이전 분석 내역을 확인하거나 새로운 분석을 시작하세요.
      </p>

      {/* 검색 폼 */}
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 mb-6">
        <div className="space-y-4">
          {/* 주소 입력 */}
          <div>
            <label className="block text-sm font-bold text-gray-900 mb-2">
              주소 <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="주소 검색 버튼을 클릭하여 주소를 검색해주세요"
                className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent bg-gray-50"
                readOnly
              />
              <button
                onClick={handleAddressSearch}
                className="px-6 py-3 bg-primary text-white rounded-lg hover:bg-blue-600 transition-colors font-medium"
              >
                주소 검색
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              주소 검색 버튼을 클릭하여 도로명 주소 또는 지번 주소를
              검색해주세요.
            </p>
          </div>

          {/* 동, 호수 입력 */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-gray-900 mb-2">
                동 (선택)
              </label>
              <input
                type="text"
                value={dong}
                onChange={(e) => setDong(e.target.value)}
                placeholder="예: 101"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-900 mb-2">
                호수 (선택)
              </label>
              <input
                type="text"
                value={ho}
                onChange={(e) => setHo(e.target.value)}
                placeholder="예: 101"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
              />
            </div>
          </div>

          {/* 에러 메시지 */}
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              {error}
            </div>
          )}

          {/* 검색 버튼 */}
          <button
            onClick={() => handleSearch()}
            disabled={
              (!address.trim() &&
                !roadAddress.trim() &&
                !jibunAddress.trim()) ||
              isSearching
            }
            className={`
              w-full py-4 rounded-xl font-bold text-lg transition-all duration-300 transform
              ${
                (address.trim() || roadAddress.trim() || jibunAddress.trim()) &&
                !isSearching
                  ? "bg-primary text-white shadow-lg hover:bg-blue-600 hover:-translate-y-1 cursor-pointer"
                  : "bg-gray-200 text-gray-400 cursor-not-allowed"
              }
            `}
          >
            {isSearching ? (
              <>
                <span className="inline-block animate-spin mr-2">⏳</span>
                검색 중...
              </>
            ) : (
              <>
                <Search className="inline-block mr-2" size={20} />
                이전 분석 내역 검색
              </>
            )}
          </button>
        </div>
      </div>

      {/* 검색 결과 */}
      {searchResults && (
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-bold text-gray-900">
              검색 결과 ({searchResults.totalCount}건)
            </h3>
            {/* 정렬 옵션 */}
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600">정렬:</span>
              <button
                onClick={() => {
                  // 이미 선택된 옵션이면 재검색하지 않음
                  if (sortOption === "recent") return;

                  const newSort = "recent";
                  setSortOption(newSort);
                  // 정렬 옵션 변경 시 재검색 (기존 결과 유지)
                  if (address || roadAddress || jibunAddress) {
                    handleSearch(newSort, true);
                  }
                }}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  sortOption === "recent"
                    ? "bg-primary text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                최신순
              </button>
              <button
                onClick={() => {
                  // 이미 선택된 옵션이면 재검색하지 않음
                  if (sortOption === "accuracy") return;

                  const newSort = "accuracy";
                  setSortOption(newSort);
                  // 정렬 옵션 변경 시 재검색 (기존 결과 유지)
                  if (address || roadAddress || jibunAddress) {
                    handleSearch(newSort, true);
                  }
                }}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  sortOption === "accuracy"
                    ? "bg-primary text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                정확도순
              </button>
            </div>
          </div>

          {searchResults.items.length === 0 ? (
            <div className="text-center py-12">
              <Building2 size={48} className="mx-auto text-gray-300 mb-4" />
              <p className="text-gray-500 mb-6">
                해당 매물에 대한 이전 분석 내역이 없습니다.
              </p>
              <button
                onClick={handleContinueUpload}
                className="px-6 py-3 bg-primary text-white rounded-lg hover:bg-blue-600 transition-colors font-medium"
              >
                새로운 분석 시작하기
              </button>
            </div>
          ) : (
            <>
              <div
                className={`space-y-4 mb-6 ${
                  searchResults.items.length > 5
                    ? "max-h-[600px] overflow-y-auto pr-2"
                    : ""
                }`}
                style={
                  searchResults.items.length > 5
                    ? {
                        scrollbarWidth: "thin",
                        scrollbarColor: "#cbd5e1 #f1f5f9",
                      }
                    : {}
                }
              >
                {searchResults.items.map((item) => (
                  <div
                    key={item.id}
                    className="border border-gray-200 rounded-lg p-5 hover:shadow-md transition-shadow cursor-pointer"
                    onClick={() => handleViewResult(item.id)}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <FileText size={18} className="text-gray-400" />
                          <span className="text-sm text-gray-500">
                            {formatDate(item.createdAt)}
                          </span>
                        </div>
                        <h4 className="font-bold text-gray-900 mb-1">
                          {item.address}
                          {item.dong &&
                            item.ho &&
                            ` ${item.dong}동 ${item.ho}호`}
                        </h4>
                        {item.buildingName && (
                          <p className="text-sm text-gray-600 mb-2">
                            {item.buildingName}
                          </p>
                        )}
                        <p className="text-sm text-gray-500">
                          보증금: {item.inputPrice?.toLocaleString()}원
                        </p>
                      </div>
                      <div
                        className={`px-3 py-1 rounded-lg border text-sm font-bold ${getRiskGradeColor(
                          item.riskGrade
                        )}`}
                      >
                        {getRiskGradeLabel(item.riskGrade)}
                      </div>
                    </div>
                    {item.riskCount > 0 && (
                      <div className="mt-3 pt-3 border-t border-gray-100">
                        <p className="text-xs text-gray-500">
                          위험 요소 {item.riskCount}개 발견
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex gap-3">
                <button
                  onClick={handleContinueUpload}
                  className="flex-1 px-6 py-3 bg-primary text-white rounded-lg hover:bg-blue-600 transition-colors font-medium"
                >
                  새로운 분석 시작하기
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* 검색 전 안내 */}
      {!searchResults && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <p className="text-m text-blue-800 mb-2 text-center">
            등기부등본의 내용이 변경되었을 수 있으니 참고용으로 사용하세요.
          </p>
          <p className="text-sm text-blue-600 text-center mb-4">
            최신 등기부등본을 업로드하고 분석을 시작하세요.
          </p>
          <div className="text-center">
            <button
              onClick={handleContinueUpload}
              className="px-6 py-3 bg-primary text-white rounded-lg hover:bg-blue-600 transition-colors font-medium"
            >
              새로운 분석 시작하기
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PropertySearch;
