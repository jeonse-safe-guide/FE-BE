import React from "react";
import { Link } from "react-router-dom";
import { FileText, Building2 } from "lucide-react";

const Home = () => {
  return (
    <div className="flex flex-col items-center justify-center w-full min-h-[calc(100vh-200px)] animate-fade-in text-center px-4">
      {/* --- Hero Section (타이틀) --- */}
      <h1 className="text-3xl md:text-5xl font-bold text-gray-900 mb-6 leading-tight">
        복잡한 전세 계약
        <br />
        <span className="text-primary mt-2 inline-block">
          AI로 쉽고 안전하게 분석하세요.
        </span>
      </h1>

      <p className="text-gray-500 text-sm md:text-lg mb-16 max-w-xl mx-auto leading-relaxed">
        전세 계약에 필요한 서류를 분석하여 잠재적 위험을 알려드립니다.
        <br className="hidden md:block" />
        안전한 주거 생활을 위한 첫걸음, 전세 안심 길잡이와 함께하세요.
      </p>

      {/* --- Action Cards (메인 기능 버튼) --- */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-[900px]">
        {/* 1. 서류 분석하기 카드 */}
        <Link
          to="/analysis/search"
          state={{ from: "/" }}
          className="group bg-white p-10 rounded-2xl shadow-sm border border-gray-100 hover:shadow-lg hover:-translate-y-1 hover:border-blue-100 transition-all duration-300 flex flex-col items-center"
        >
          <div className="w-20 h-20 bg-blue-50 rounded-full flex items-center justify-center text-primary mb-6 group-hover:bg-primary group-hover:text-white transition-colors duration-300">
            <FileText size={36} />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-3">
            서류 분석하기
          </h3>
          <p className="text-sm text-gray-500 break-keep">
            등기부등본을 업로드하고 AI 분석 리포트를 받아보세요.
          </p>
        </Link>

        {/* 2. 신고내역 조회하기 카드 */}
        <Link
          to="/reports"
          className="group bg-white p-10 rounded-2xl shadow-sm border border-gray-100 hover:shadow-lg hover:-translate-y-1 hover:border-blue-100 transition-all duration-300 flex flex-col items-center"
        >
          <div className="w-20 h-20 bg-blue-50 rounded-full flex items-center justify-center text-primary mb-6 group-hover:bg-primary group-hover:text-white transition-colors duration-300">
            <Building2 size={36} />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-3">
            신고내역 조회하기
          </h3>
          <p className="text-sm text-gray-500 break-keep">
            전세 사기 피해 사례를 검색하고 신고할 수 있습니다.
          </p>
        </Link>
      </div>
    </div>
  );
};

export default Home;
