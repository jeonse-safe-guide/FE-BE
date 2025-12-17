import React, { useState, useMemo, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  FileText,
  CheckSquare,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Info,
} from "lucide-react";
import { getChecklist } from "../../api/analysisApi";

const Checklist = () => {
  const [searchParams] = useSearchParams();
  const reportId = searchParams.get("id");

  // [1] 체크리스트 데이터 상태 관리
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expandedItems, setExpandedItems] = useState(new Set()); // 상세 설명 펼침 상태

  // [2] API에서 체크리스트 로드
  useEffect(() => {
    const loadChecklist = async () => {
      if (!reportId) {
        // reportId가 없으면 기본 체크리스트 사용
        setItems(getDefaultChecklist());
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const data = await getChecklist(reportId);
        const items = (data.items || getDefaultChecklist()).map((item) => ({
          ...item,
          checked: item.checked || false, // checked 필드 초기화
        }));
        setItems(items);
      } catch (err) {
        console.error("체크리스트 로드 실패:", err);
        setError(err?.data?.message || "체크리스트를 불러오는데 실패했습니다.");
        setItems(getDefaultChecklist()); // 에러 시 기본 체크리스트 사용
      } finally {
        setLoading(false);
      }
    };

    loadChecklist();
  }, [reportId]);

  // 기본 체크리스트 (fallback)
  const getDefaultChecklist = () => [
    // --- 등기부등본 확인사항 ---
    {
      id: 1,
      category: "registry",
      title: "등기부등본의 소유자와 임대인이 동일인물인지 확인",
      description:
        "임대인 신분증과 등기부등본의 소유자명을 대조하여 동일인물인지 반드시 확인하세요.",
    },
    {
      id: 2,
      category: "registry",
      title: "근저당권 설정 여부 및 금액 확인",
      description:
        "전세보증금 + 선순위 채권 합계가 매매가의 70% 이하인지 확인하세요.",
    },
    {
      id: 3,
      category: "registry",
      title: "가압류, 가처분, 경매개시결정 등 권리침해 사항 확인",
      description:
        "등기부등본에 권리 제한이 등기되어 있는지 확인하고, 법원에 직접 문의하여 해제 여부를 확인하세요.",
    },
    {
      id: 4,
      category: "registry",
      title: "소유권 이전 이력 확인",
      description: "최근 매매 이력을 점검하여 소유권 변동 이력을 확인하세요.",
    },

    // --- 전세 계약서 확인사항 ---
    {
      id: 5,
      category: "contract",
      title:
        "계약서에 임대인, 임차인, 부동산 정보가 정확히 기재되어 있는지 확인",
      description: "계약서의 모든 정보가 등기부등본과 일치하는지 확인하세요.",
    },
    {
      id: 6,
      category: "contract",
      title: "특약사항에 불리한 조항이 없는지 확인",
      description:
        "계약서의 특약사항을 꼼꼼히 검토하여 불리한 조항이 없는지 확인하세요.",
    },
    {
      id: 7,
      category: "contract",
      title: "보증금 지급일과 입주일이 명확히 기재되어 있는지 확인",
      description:
        "보증금 지급일과 입주일이 명확히 기재되어 있는지 확인하세요.",
    },
    {
      id: 8,
      category: "contract",
      title: "보증금 반환 조건과 시기가 명확한지 확인",
      description:
        "보증금 반환 조건과 시기가 명확히 기재되어 있는지 확인하세요.",
    },

    // --- 현장 방문 체크사항 ---
    {
      id: 9,
      category: "site",
      title: "실제 부동산 상태가 계약 내용과 일치하는지 확인",
      description: "면적, 층수, 방 개수 등이 계약서와 일치하는지 확인하세요.",
    },
    {
      id: 10,
      category: "site",
      title: "시설물의 하자 여부 확인",
      description: "누수, 균열 등 시설물의 하자 여부를 확인하세요.",
    },
    {
      id: 11,
      category: "site",
      title: "이웃 또는 관리사무소를 통해 임대인 정보 확인",
      description: "이웃이나 관리사무소를 통해 임대인 정보를 확인하세요.",
    },
    {
      id: 12,
      category: "site",
      title: "미납된 관리비나 공과금이 있는지 확인",
      description: "미납된 관리비나 공과금이 있는지 확인하세요.",
    },

    // --- 계약 체결 전 필수사항 ---
    {
      id: 13,
      category: "pre_contract",
      title: "확정일자를 받을 계획 확인",
      description:
        "계약 체결 후 즉시 확정일자를 신청하여 우선순위를 확보하세요.",
    },
    {
      id: 14,
      category: "pre_contract",
      title: "전세보증보험 가입 가능 여부 확인",
      description:
        "HUG, SGI 등 전세보증보험 가입 가능 여부를 확인하고, 가능하면 반드시 가입하세요.",
    },
    {
      id: 15,
      category: "pre_contract",
      title: "보증금을 안전하게 지급하는 방법 확인",
      description: "에스크로, 은행 송금 등 안전한 지급 방법을 확인하세요.",
    },
    {
      id: 16,
      category: "pre_contract",
      title: "이전 세입자의 이사 확인 및 전입신고 계획 수립",
      description: "이전 세입자의 이사 확인 및 전입신고 계획을 수립하세요.",
    },
  ];

  // [2] 진행률 계산 (useMemo로 최적화)
  const stats = useMemo(() => {
    const total = items.length;
    const checked = items.filter((item) => item.checked).length;
    const percentage = total === 0 ? 0 : Math.round((checked / total) * 100);
    return { total, checked, percentage };
  }, [items]);

  // [3] 체크박스 토글 핸들러
  const handleToggle = (id) => {
    setItems((prevItems) =>
      prevItems.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      )
    );
  };

  // [4] 상세 설명 토글 핸들러
  const handleToggleDescription = (id) => {
    setExpandedItems((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  // [4] 카테고리별 렌더링 헬퍼 데이터
  const categories = [
    {
      key: "registry",
      title: "등기부등본 확인사항",
      icon: <FileText size={20} />,
      color: "bg-blue-100 text-blue-600",
    },
    {
      key: "contract",
      title: "전세 계약서 확인사항",
      icon: <CheckSquare size={20} />,
      color: "bg-indigo-100 text-indigo-600",
    },
    {
      key: "site",
      title: "현장 방문 체크사항",
      icon: <Building2 size={20} />,
      color: "bg-purple-100 text-purple-600",
    },
    {
      key: "pre_contract",
      title: "계약 체결 전 필수사항",
      icon: <Check size={20} />,
      color: "bg-green-100 text-green-600",
    },
  ];

  if (loading) {
    return (
      <div className="w-full max-w-[800px] mx-auto animate-fade-in flex items-center justify-center py-20">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4"></div>
          <p className="text-gray-500">체크리스트를 생성하는 중...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full max-w-[800px] mx-auto animate-fade-in">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
          <p className="text-red-600">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[800px] mx-auto animate-fade-in">
      {/* --- 상단 헤더 --- */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <h2 className="text-2xl font-bold text-primary">
          당신에게 딱 맞는 체크리스트 입니다!
        </h2>
        <div className="flex gap-2 self-end md:self-auto">
          {reportId ? (
            <Link
              to={`/analysis/result?id=${reportId}`}
              className="bg-white border border-gray-300 text-gray-600 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              위험요소 확인
            </Link>
          ) : (
            <Link
              to="/analysis/result"
              className="bg-white border border-gray-300 text-gray-600 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              위험요소 확인
            </Link>
          )}
          <button className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium shadow-sm">
            맞춤 체크리스트
          </button>
        </div>
      </div>

      {/* --- 진행률 바 섹션 --- */}
      <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm mb-8">
        <div className="flex justify-between text-sm font-bold text-gray-900 mb-3">
          <span>진행 상황</span>
          <span className="text-primary">
            {stats.checked} / {stats.total}
          </span>
        </div>

        {/* Progress Bar Track */}
        <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
          {/* Progress Bar Fill (애니메이션 적용) */}
          <div
            className="bg-primary h-full rounded-full transition-all duration-500 ease-out"
            style={{ width: `${stats.percentage}%` }}
          ></div>
        </div>

        <p className="text-xs text-gray-500 mt-2 text-right font-medium">
          {stats.percentage}% 완료
        </p>
      </div>

      {/* --- 체크리스트 그룹 섹션 --- */}
      <div className="flex flex-col gap-6 pb-10">
        {categories.map((cat) => (
          <div
            key={cat.key}
            className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm"
          >
            {/* 그룹 헤더 */}
            <div className="flex items-center gap-3 mb-5 pb-4 border-b border-gray-100">
              <div className={`p-2 rounded-lg ${cat.color}`}>{cat.icon}</div>
              <h3 className="font-bold text-gray-900 text-lg">{cat.title}</h3>
            </div>

            {/* 리스트 아이템 */}
            <div className="flex flex-col gap-4">
              {items
                .filter((item) => item.category === cat.key)
                .map((item) => {
                  const isExpanded = expandedItems.has(item.id);
                  const hasDescription =
                    item.description && item.description.trim() !== "";

                  return (
                    <div key={item.id} className="flex items-start gap-4 group">
                      {/* 커스텀 체크박스 UI */}
                      <div className="relative flex items-center mt-0.5">
                        <input
                          type="checkbox"
                          className="peer sr-only"
                          checked={item.checked || false}
                          onChange={() => handleToggle(item.id)}
                          id={`checkbox-${item.id}`}
                        />
                        <label
                          htmlFor={`checkbox-${item.id}`}
                          className="cursor-pointer"
                        >
                          <div
                            className={`
                            w-5 h-5 border-2 rounded transition-all duration-200 flex items-center justify-center
                            ${
                              item.checked
                                ? "bg-gray-800 border-gray-800"
                                : "border-gray-300 group-hover:border-gray-400 bg-white"
                            }
                          `}
                          >
                            {item.checked && (
                              <Check
                                size={14}
                                className="text-white"
                                strokeWidth={3}
                              />
                            )}
                          </div>
                        </label>
                      </div>

                      {/* 텍스트 영역 */}
                      <div className="flex-1">
                        <div className="flex items-start gap-2">
                          <label
                            htmlFor={`checkbox-${item.id}`}
                            className={`flex-1 text-sm leading-relaxed transition-colors cursor-pointer ${
                              item.checked
                                ? "text-gray-400 line-through"
                                : "text-gray-700 font-medium"
                            }`}
                          >
                            {item.title || item.text}
                          </label>

                          {/* 상세 설명 토글 버튼 */}
                          {hasDescription && (
                            <button
                              type="button"
                              onClick={() => handleToggleDescription(item.id)}
                              className="flex-shrink-0 p-1 text-gray-400 hover:text-gray-600 transition-colors"
                              aria-label="상세 설명 보기/숨기기"
                            >
                              {isExpanded ? (
                                <ChevronUp size={18} />
                              ) : (
                                <ChevronDown size={18} />
                              )}
                            </button>
                          )}
                        </div>

                        {/* 상세 설명 */}
                        {hasDescription && isExpanded && (
                          <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                            <div className="flex items-start gap-2">
                              <Info
                                size={16}
                                className="text-blue-600 mt-0.5 flex-shrink-0"
                              />
                              <p className="text-sm text-gray-700 leading-relaxed">
                                {item.description}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Checklist;
