//////////////////////////////////////////////
// 작성자 : 가천대학교 컴퓨터공학과 202337646 김호진
//////////////////////////////////////////////
import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Search,
  MapPin,
  Calendar,
  Eye,
  AlertTriangle,
  PenTool,
  Filter,
  DollarSign,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useReports } from "../../hooks/useReports"; // [NEW] 커스텀 훅 사용

const ReportList = () => {
  // [1] State 관리
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState("latest");
  const [selectedLocation, setSelectedLocation] = useState("전체");
  const [selectedType, setSelectedType] = useState("전체");
  const [selectedAmount, setSelectedAmount] = useState("전체");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // [2] 커스텀 훅 사용 (로직 분리)
  const { reports, loading, totalCount, getReports } = useReports();

  // [3] 필터/검색 변경 시 페이지를 1로 리셋
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, sortBy, selectedLocation, selectedType, selectedAmount]);

  // [4] 데이터 불러오기 (검색어/정렬/필터/페이지 변경 시 훅 호출)
  useEffect(() => {
    // 디바운싱 적용 (타이핑 멈추면 0.3초 뒤 요청)
    const timer = setTimeout(() => {
      getReports({
        keyword: searchTerm,
        sort: sortBy,
        page: currentPage,
        limit: itemsPerPage,
        location: selectedLocation !== "전체" ? selectedLocation : undefined,
        type: selectedType !== "전체" ? selectedType : undefined,
        amount: selectedAmount !== "전체" ? selectedAmount : undefined,
      });
    }, 300);

    return () => clearTimeout(timer);
  }, [
    searchTerm,
    sortBy,
    selectedLocation,
    selectedType,
    selectedAmount,
    currentPage,
    getReports,
  ]);

  // 태그 스타일 헬퍼
  const getTagStyle = (type) => {
    switch (type) {
      case "danger":
        return "bg-red-50 text-red-500 border-red-100";
      case "location":
        return "bg-blue-50 text-blue-500 border-blue-100";
      case "warning":
        return "bg-purple-50 text-purple-500 border-purple-100";
      default:
        return "bg-gray-50 text-gray-500 border-gray-100";
    }
  };

  // 페이지네이션 계산
  const totalPages = Math.ceil(totalCount / itemsPerPage);
  const startPage = Math.max(1, currentPage - 2);
  const endPage = Math.min(totalPages, currentPage + 2);

  // 페이지 번호 배열 생성
  const getPageNumbers = () => {
    const pages = [];
    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }
    return pages;
  };

  // 페이지 변경 핸들러
  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <div className="w-full max-w-[1000px] animate-fade-in mx-auto pb-10">
      {/* --- Header Section --- */}
      <div className="mb-8 text-center md:text-left">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">
          전세 사기 피해사례
        </h2>
        <p className="text-gray-500">
          다른 사용자들의 전세 피해 사례를 검색하고 확인하여 안전한 계약을
          준비하세요.
        </p>
      </div>

      {/* --- Search & Filter Bar --- */}
      <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm mb-6">
        {/* 검색창 */}
        <div className="relative mb-5">
          <Search
            className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
            size={20}
          />
          <input
            type="text"
            placeholder="건물명, 지역명 등 특정 단어를 검색해보세요"
            className="w-full pl-12 pr-4 py-3.5 border border-gray-300 rounded-lg focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all text-sm md:text-base"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* 필터 UI */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex flex-wrap gap-2 w-full md:w-auto">
            {/* 지역 필터 */}
            <div className="relative group">
              <MapPin
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none z-10"
              />
              <select
                className="appearance-none pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-700 focus:outline-none focus:border-primary hover:bg-gray-50 cursor-pointer bg-white"
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
              >
                <option value="전체">지역: 전체</option>
                <option value="서울">서울</option>
                <option value="부산">부산</option>
                <option value="대구">대구</option>
                <option value="인천">인천</option>
                <option value="광주">광주</option>
                <option value="대전">대전</option>
                <option value="울산">울산</option>
                <option value="세종">세종</option>
                <option value="경기">경기</option>
                <option value="강원">강원</option>
                <option value="충북">충북</option>
                <option value="충남">충남</option>
                <option value="전북">전북</option>
                <option value="전남">전남</option>
                <option value="경북">경북</option>
                <option value="경남">경남</option>
                <option value="제주">제주</option>
              </select>
            </div>

            {/* 피해 유형 필터 */}
            <div className="relative group">
              <AlertTriangle
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none z-10"
              />
              <select
                className="appearance-none pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-700 focus:outline-none focus:border-primary hover:bg-gray-50 cursor-pointer bg-white"
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
              >
                <option value="전체">피해 유형: 전체</option>
                <option value="deposit">보증금 미반환</option>
                <option value="dual">이중계약</option>
                <option value="trust">신탁사기</option>
                <option value="illegal">불법 건축물</option>
                <option value="other">기타</option>
              </select>
            </div>

            {/* 피해 금액 필터 */}
            <div className="relative group">
              <DollarSign
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none z-10"
              />
              <select
                className="appearance-none pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-700 focus:outline-none focus:border-primary hover:bg-gray-50 cursor-pointer bg-white"
                value={selectedAmount}
                onChange={(e) => setSelectedAmount(e.target.value)}
              >
                <option value="전체">피해 금액: 전체</option>
                <option value="30000000">3,000만 원 이하</option>
                <option value="50000000">5,000만 원 이하</option>
                <option value="100000000">1억 원 이하</option>
                <option value="150000000">1억 5,000만 원 이하</option>
                <option value="200000000">2억 원 이하</option>
                <option value="250000000">2억 5,000만 원 이하</option>
                <option value="300000000">3억 원 이하</option>
                <option value="300000001">3억 원 이상</option>
              </select>
            </div>
          </div>
          <div className="flex items-center justify-between w-full md:w-auto gap-4">
            <select
              className="pl-3 pr-8 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-700 focus:outline-none focus:border-primary cursor-pointer bg-white"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="latest">최신순</option>
              <option value="oldest">오래된순</option>
              <option value="views">조회순</option>
              <option value="accuracy">정확도순</option>
            </select>
          </div>
        </div>
      </div>

      {/* --- Action Bar --- */}
      <div className="flex flex-col gap-3 mb-6 px-1">
        {/* 선택된 필터 표시 */}
        {(selectedLocation !== "전체" ||
          selectedType !== "전체" ||
          selectedAmount !== "전체") && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-gray-500">적용된 필터:</span>
            {selectedLocation !== "전체" && (
              <span className="px-3 py-1 bg-blue-50 text-blue-600 rounded-full border border-blue-100">
                지역: {selectedLocation}
              </span>
            )}
            {selectedType !== "전체" && (
              <span className="px-3 py-1 bg-purple-50 text-purple-600 rounded-full border border-purple-100">
                피해 유형:{" "}
                {selectedType === "deposit"
                  ? "보증금 미반환"
                  : selectedType === "dual"
                  ? "이중계약"
                  : selectedType === "trust"
                  ? "신탁사기"
                  : selectedType === "illegal"
                  ? "불법 건축물"
                  : "기타"}
              </span>
            )}
            {selectedAmount !== "전체" && (
              <span className="px-3 py-1 bg-green-50 text-green-600 rounded-full border border-green-100">
                피해 금액:{" "}
                {selectedAmount === "30000000"
                  ? "3,000만 원 이하"
                  : selectedAmount === "50000000"
                  ? "5,000만 원 이하"
                  : selectedAmount === "100000000"
                  ? "1억 원 이하"
                  : selectedAmount === "150000000"
                  ? "1억 5,000만 원 이하"
                  : selectedAmount === "200000000"
                  ? "2억 원 이하"
                  : selectedAmount === "250000000"
                  ? "2억 5,000만 원 이하"
                  : selectedAmount === "300000000"
                  ? "3억 원 이하"
                  : "3억 원 이상"}
              </span>
            )}
          </div>
        )}
        <div className="flex justify-between items-center">
          <span className="text-sm font-medium text-gray-600">
            총 <span className="text-primary font-bold">{totalCount}</span> 건의
            사례가 검색되었습니다.
          </span>
          <Link
            to="/reports/write"
            className="flex items-center gap-2 bg-primary text-white px-5 py-2.5 rounded-lg font-bold hover:bg-blue-600 transition-all shadow-sm active:scale-95"
          >
            <PenTool size={16} />
            <span className="hidden sm:inline">신고하기</span>
          </Link>
        </div>
      </div>

      {/* --- Report List --- */}
      <div className="flex flex-col gap-4">
        {loading ? (
          <div className="text-center py-20 text-gray-500">
            데이터를 불러오는 중입니다...
          </div>
        ) : reports.length > 0 ? (
          reports.map((report) => (
            <Link
              to={`/reports/${report.id}`}
              key={report.id}
              className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm hover:shadow-md hover:border-blue-300 transition-all cursor-pointer group block"
            >
              {/* 태그 영역 */}
              <div className="flex flex-wrap gap-2 mb-3">
                {report.tags &&
                  report.tags.map((tag, idx) => (
                    <span
                      key={idx}
                      className={`px-2.5 py-1 text-xs font-bold rounded-md border ${getTagStyle(
                        tag.type
                      )}`}
                    >
                      #{tag.text}
                    </span>
                  ))}
              </div>

              {/* 제목 */}
              <h3 className="text-lg md:text-xl font-bold text-gray-900 mb-3 group-hover:text-primary transition-colors line-clamp-1">
                {report.title}
              </h3>

              {/* 메타데이터 */}
              <div className="flex flex-wrap items-center gap-y-2 gap-x-6 text-sm text-gray-500">
                <div className="flex items-center gap-1.5">
                  <MapPin size={16} className="text-gray-400" />{" "}
                  {report.location}
                </div>
                <div className="flex items-center gap-1.5">
                  <AlertTriangle size={16} className="text-gray-400" />{" "}
                  {report.amount}
                </div>
                <div className="flex items-center gap-1.5">
                  <Calendar size={16} className="text-gray-400" /> {report.date}
                </div>
                <div className="flex items-center gap-1.5 ml-auto">
                  <Eye size={16} className="text-gray-400" /> {report.views}
                </div>
              </div>
            </Link>
          ))
        ) : (
          <div className="text-center py-20 bg-gray-50 rounded-xl border border-dashed border-gray-300">
            <Search size={40} className="mx-auto text-gray-300 mb-4" />
            <p className="text-gray-500 font-medium">검색 결과가 없습니다.</p>
            <p className="text-sm text-gray-400">다른 검색어로 시도해보세요.</p>
          </div>
        )}
      </div>

      {/* --- Pagination --- */}
      {totalPages > 0 && (
        <div className="flex justify-center items-center mt-10 gap-2 flex-wrap">
          {/* 이전 버튼 */}
          <button
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage === 1}
            className="px-4 py-2 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-1"
          >
            <ChevronLeft size={18} />
            <span className="hidden sm:inline">이전</span>
          </button>

          {/* 첫 페이지 */}
          {startPage > 1 && (
            <>
              <button
                onClick={() => handlePageChange(1)}
                className="px-4 py-2 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 transition-all"
              >
                1
              </button>
              {startPage > 2 && (
                <span className="px-2 text-gray-400">...</span>
              )}
            </>
          )}

          {/* 페이지 번호 버튼 */}
          {getPageNumbers().map((page) => (
            <button
              key={page}
              onClick={() => handlePageChange(page)}
              className={`px-4 py-2 rounded-lg font-medium transition-all ${
                page === currentPage
                  ? "bg-primary text-white shadow-sm"
                  : "border border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {page}
            </button>
          ))}

          {/* 마지막 페이지 */}
          {endPage < totalPages && (
            <>
              {endPage < totalPages - 1 && (
                <span className="px-2 text-gray-400">...</span>
              )}
              <button
                onClick={() => handlePageChange(totalPages)}
                className="px-4 py-2 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 transition-all"
              >
                {totalPages}
              </button>
            </>
          )}

          {/* 다음 버튼 */}
          <button
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            className="px-4 py-2 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-1"
          >
            <span className="hidden sm:inline">다음</span>
            <ChevronRight size={18} />
          </button>
        </div>
      )}
    </div>
  );
};

export default ReportList;
