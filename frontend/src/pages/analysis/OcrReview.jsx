import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { CheckCircle, X, Edit2, AlertCircle, FileText } from "lucide-react";
import { performOcr, analyzeWithOcrData } from "../../api/analysisApi";

const OcrReview = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    ocrData: initialOcrData,
    files,
    inputPrice,
    fileUrls,
  } = location.state || {};

  const [ocrData, setOcrData] = useState(initialOcrData || null);
  const [isLoading, setIsLoading] = useState(!initialOcrData);
  const [error, setError] = useState(null);
  const [editingField, setEditingField] = useState(null);
  const [editedValue, setEditedValue] = useState("");

  // 소유권 정보가 없으면 초기화 (한 번만 실행)
  useEffect(() => {
    if (ocrData && ocrData.gaggu) {
      const hasOwnership = ocrData.gaggu.some(
        (item) =>
          item.type === "ownership_transfer" ||
          item.owner_name ||
          (item.registration_purpose &&
            (item.registration_purpose.includes("소유권") ||
              item.registration_purpose.includes("이전")))
      );
      if (!hasOwnership) {
        setOcrData({
          ...ocrData,
          gaggu: [
            {
              type: "ownership_transfer",
              owner_name: "",
              owner_ssn_prefix: "",
              registration_purpose: "",
            },
            ...ocrData.gaggu,
          ],
        });
      }
    } else if (ocrData && !ocrData.gaggu) {
      setOcrData({
        ...ocrData,
        gaggu: [
          {
            type: "ownership_transfer",
            owner_name: "",
            owner_ssn_prefix: "",
            registration_purpose: "",
            registration_date: "",
          },
        ],
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // 컴포넌트 마운트 시 한 번만 실행

  // OCR 데이터가 없으면 다시 수행
  useEffect(() => {
    if (!initialOcrData && files && files.length > 0) {
      const performOcrAgain = async () => {
        try {
          setIsLoading(true);
          setError(null);

          const formData = new FormData();
          files.forEach((file) => {
            formData.append("documents", file);
          });

          const response = await performOcr(formData);
          setOcrData(response.data);
        } catch (err) {
          console.error("OCR 오류:", err);
          setError(err?.data?.message || "OCR 처리 중 오류가 발생했습니다.");
        } finally {
          setIsLoading(false);
        }
      };
      performOcrAgain();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 모든 필드 경로를 순서대로 저장 (탭 이동용)
  const getAllFieldPaths = () => {
    const paths = [];

    // 표제부 필드
    paths.push(
      "title.road_address",
      "title.jibun_address",
      "title.building_name",
      "title.exclusive_area",
      "title.building_usage",
      "title.dong",
      "title.ho"
    );

    // 갑구 - 소유권 정보
    if (ocrData?.gaggu) {
      const ownershipItem = ocrData.gaggu.find(
        (item) =>
          item.type === "ownership_transfer" ||
          item.owner_name ||
          (item.registration_purpose &&
            (item.registration_purpose.includes("소유권") ||
              item.registration_purpose.includes("이전")))
      );
      if (ownershipItem) {
        const ownershipIndex = ocrData.gaggu.indexOf(ownershipItem);
        paths.push(
          `gaggu.${ownershipIndex}.owner_name`,
          `gaggu.${ownershipIndex}.owner_ssn_prefix`,
          `gaggu.${ownershipIndex}.registration_purpose`
        );
      }
    }

    // 갑구 - 권리 침해 정보
    if (ocrData?.gaggu) {
      ocrData.gaggu.forEach((item, idx) => {
        if (
          item.type !== "ownership_transfer" &&
          !item.owner_name &&
          (item.violation_type ||
            item.rights_holder ||
            item.type === "seizure" ||
            item.type === "auction" ||
            item.type === "provisional_seizure" ||
            item.type === "provisional_disposition" ||
            (item.registration_purpose &&
              !item.registration_purpose.includes("소유권") &&
              !item.registration_purpose.includes("이전")))
        ) {
          paths.push(
            `gaggu.${idx}.rights_holder`,
            `gaggu.${idx}.debt_amount`,
            `gaggu.${idx}.registration_purpose`
          );
        }
      });
    }

    // 을구
    if (ocrData?.eulgu) {
      ocrData.eulgu.forEach((item, idx) => {
        paths.push(
          `eulgu.${idx}.registration_purpose`,
          `eulgu.${idx}.debt_max_amount`,
          `eulgu.${idx}.debtor`,
          `eulgu.${idx}.creditor`
        );
      });
    }

    return paths;
  };

  const handleEdit = (fieldPath, currentValue) => {
    setEditingField(fieldPath);
    let displayValue = "";
    if (currentValue === null || currentValue === undefined) {
      displayValue = "";
    } else if (typeof currentValue === "object") {
      displayValue = JSON.stringify(currentValue);
    } else if (
      typeof currentValue === "number" &&
      fieldPath.includes("amount")
    ) {
      // 금액 필드는 콤마 포맷
      displayValue = currentValue.toLocaleString();
    } else {
      displayValue = String(currentValue);
    }
    setEditedValue(displayValue);
  };

  const handleSave = (fieldPath, moveToNext = false, directValue = null) => {
    const keys = fieldPath.split(".");
    const newOcrData = JSON.parse(JSON.stringify(ocrData)); // deep copy

    // 값 파싱 (숫자, JSON, boolean, 문자열, O/X)
    // directValue가 제공되면 그것을 사용, 아니면 editedValue 사용
    let parsedValue = directValue !== null ? directValue : editedValue;

    // 주민번호 앞자리는 문자열로 저장 (숫자로 파싱하지 않음)
    if (fieldPath.includes("owner_ssn_prefix")) {
      // 숫자만 허용하고 문자열로 저장 (앞뒤 공백 제거)
      parsedValue = String(parsedValue)
        .replace(/[^0-9]/g, "")
        .trim();
      if (parsedValue === "") {
        parsedValue = null;
      }
      // 문자열로 저장 (숫자로 변환하지 않음) - 바로 저장하고 리턴
      const keys = fieldPath.split(".");
      const newOcrData = JSON.parse(JSON.stringify(ocrData));
      let target = newOcrData;
      for (let i = 0; i < keys.length - 1; i++) {
        const key = keys[i];
        if (!isNaN(key)) {
          const index = parseInt(key, 10);
          if (!Array.isArray(target)) {
            throw new Error(`Invalid path: ${fieldPath}`);
          }
          if (!target[index]) {
            target[index] = {};
          }
          target = target[index];
        } else {
          if (!target[key]) {
            target[key] = !isNaN(keys[i + 1]) ? [] : {};
          }
          target = target[key];
        }
      }
      const lastKey = keys[keys.length - 1];
      if (!isNaN(lastKey)) {
        const index = parseInt(lastKey, 10);
        if (Array.isArray(target)) {
          target[index] = parsedValue;
        } else {
          target[lastKey] = parsedValue;
        }
      } else {
        target[lastKey] = parsedValue;
      }
      setOcrData(newOcrData);
      setEditingField(null);
      setEditedValue("");
      if (moveToNext) {
        const allPaths = getAllFieldPaths();
        const currentIndex = allPaths.indexOf(fieldPath);
        if (currentIndex >= 0 && currentIndex < allPaths.length - 1) {
          const nextPath = allPaths[currentIndex + 1];
          setTimeout(() => {
            const nextValue = getValueByPath(newOcrData, nextPath);
            handleEdit(nextPath, nextValue);
          }, 0);
        }
      }
      return; // 주민번호 앞자리는 여기서 종료
    } else if (fieldPath.includes("amount")) {
      // 금액 필드인 경우 콤마 제거
      parsedValue = editedValue.replace(/,/g, "");
    }

    // 주민번호 앞자리가 아닌 경우에만 숫자/boolean/JSON 파싱 수행
    if (!fieldPath.includes("owner_ssn_prefix")) {
      if (parsedValue.trim() === "") {
        parsedValue = null;
      } else if (
        parsedValue.toLowerCase() === "true" ||
        parsedValue === "O" ||
        parsedValue === "o"
      ) {
        parsedValue = true;
      } else if (
        parsedValue.toLowerCase() === "false" ||
        parsedValue === "X" ||
        parsedValue === "x"
      ) {
        parsedValue = false;
      } else if (!isNaN(parsedValue) && parsedValue.trim() !== "") {
        // 소수점 포함 여부 확인
        if (parsedValue.includes(".")) {
          parsedValue = parseFloat(parsedValue);
        } else {
          parsedValue = parseInt(parsedValue, 10);
        }
      } else if (parsedValue.startsWith("{") || parsedValue.startsWith("[")) {
        try {
          parsedValue = JSON.parse(parsedValue);
        } catch {
          // JSON 파싱 실패 시 원본 문자열 유지
        }
      }
    }

    // 중첩된 객체 경로로 값 설정
    let target = newOcrData;
    for (let i = 0; i < keys.length - 1; i++) {
      const key = keys[i];
      // 배열 인덱스인 경우
      if (!isNaN(key)) {
        const index = parseInt(key, 10);
        if (!Array.isArray(target)) {
          throw new Error(`Invalid path: ${fieldPath}`);
        }
        if (!target[index]) {
          target[index] = {};
        }
        target = target[index];
      } else {
        // 객체 키인 경우
        if (!target[key]) {
          // 다음 키가 숫자면 배열, 아니면 객체
          target[key] = !isNaN(keys[i + 1]) ? [] : {};
        }
        target = target[key];
      }
    }

    // 마지막 키로 값 설정
    const lastKey = keys[keys.length - 1];
    if (!isNaN(lastKey)) {
      const index = parseInt(lastKey, 10);
      if (Array.isArray(target)) {
        target[index] = parsedValue;
      } else {
        target[lastKey] = parsedValue;
      }
    } else {
      target[lastKey] = parsedValue;
    }

    setOcrData(newOcrData);
    setEditingField(null);
    setEditedValue("");

    // 다음 필드로 이동
    if (moveToNext) {
      const allPaths = getAllFieldPaths();
      const currentIndex = allPaths.indexOf(fieldPath);
      if (currentIndex >= 0 && currentIndex < allPaths.length - 1) {
        const nextPath = allPaths[currentIndex + 1];
        setTimeout(() => {
          const nextValue = getValueByPath(ocrData, nextPath);
          handleEdit(nextPath, nextValue);
        }, 0);
      }
    }
  };

  const getValueByPath = (data, path) => {
    const keys = path.split(".");
    let value = data;
    for (const key of keys) {
      if (!isNaN(key)) {
        value = value?.[parseInt(key, 10)];
      } else {
        value = value?.[key];
      }
      if (value === undefined || value === null) break;
    }
    return value;
  };

  const handleCancel = () => {
    setEditingField(null);
    setEditedValue("");
  };

  const handleConfirm = async () => {
    if (!ocrData) {
      alert("OCR 데이터가 없습니다.");
      return;
    }

    if (!inputPrice) {
      alert("보증금 정보가 없습니다.");
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      // 대기 화면으로 이동
      navigate("/analysis/processing", {
        state: { isAnalyzing: true },
      });

      // 분석 수행
      const priceValue = parseInt(
        typeof inputPrice === "string"
          ? inputPrice.replace(/,/g, "")
          : String(inputPrice).replace(/,/g, ""),
        10
      );

      const response = await analyzeWithOcrData(
        ocrData,
        priceValue,
        fileUrls || []
      );

      const reportId = response?.data?.reportId || response?.reportId;
      if (reportId) {
        navigate("/analysis/processing", {
          state: { reportId },
          replace: true,
        });
      }
    } catch (err) {
      console.error("분석 오류:", err);
      setError(err?.data?.message || "분석 중 오류가 발생했습니다.");
      setIsLoading(false);
    }
  };

  if (isLoading && !ocrData) {
    return (
      <div className="w-full max-w-[1000px] mx-auto animate-fade-in pb-10">
        <div className="text-center py-20">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4"></div>
          <p className="text-gray-500">OCR 처리 중...</p>
        </div>
      </div>
    );
  }

  if (error && !ocrData) {
    return (
      <div className="w-full max-w-[1000px] mx-auto animate-fade-in pb-10">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
          <AlertCircle className="text-red-500 mx-auto mb-4" size={48} />
          <p className="text-red-600 mb-4">{error}</p>
          <button
            onClick={() => navigate("/analysis/upload")}
            className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600"
          >
            업로드 페이지로 돌아가기
          </button>
        </div>
      </div>
    );
  }

  if (!ocrData) {
    return null;
  }

  return (
    <div className="w-full max-w-[1000px] mx-auto animate-fade-in pb-10">
      {/* 헤더 */}
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          OCR 파싱 결과 확인
        </h2>
        <p className="text-gray-500">
          파싱된 정보를 확인하고 잘못된 부분이 있으면 수정해주세요.
        </p>
      </div>

      {/* 표제부 정보 */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 mb-6">
        <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
          <FileText size={20} />
          표제부 정보
        </h3>
        <div className="space-y-3">
          {renderEditableField(
            "title.road_address",
            "도로명 주소",
            ocrData.title?.road_address || ocrData.title?.address || "",
            "text"
          )}
          {renderEditableField(
            "title.jibun_address",
            "지번 주소",
            ocrData.title?.jibun_address || "",
            "text"
          )}
          {renderEditableField(
            "title.building_name",
            "건물명",
            ocrData.title?.building_name || "",
            "text"
          )}
          {renderEditableField(
            "title.exclusive_area",
            "전유 면적 (㎡)",
            ocrData.title?.exclusive_area || "",
            "number"
          )}
          {renderEditableField(
            "title.building_usage",
            "건물 용도",
            ocrData.title?.building_usage || "",
            "text"
          )}
          {renderEditableField(
            "title.dong",
            "동",
            ocrData.title?.dong || "",
            "text"
          )}
          {renderEditableField(
            "title.ho",
            "호수",
            ocrData.title?.ho || "",
            "text"
          )}
        </div>
      </div>

      {/* 갑구 정보 - 소유권 */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 mb-6">
        <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
          <FileText size={20} />
          갑구 - 소유권 정보
        </h3>
        <div className="space-y-3">
          {(() => {
            // 소유권 관련 정보 찾기 (ownership_transfer 타입 또는 owner_name이 있는 항목)
            const ownershipItem = ocrData.gaggu?.find(
              (item) =>
                item.type === "ownership_transfer" ||
                item.owner_name ||
                (item.registration_purpose &&
                  (item.registration_purpose.includes("소유권") ||
                    item.registration_purpose.includes("이전")))
            );
            const ownershipIndex = ownershipItem
              ? ocrData.gaggu.indexOf(ownershipItem)
              : 0; // 소유권 정보는 항상 첫 번째 인덱스 (useEffect에서 초기화됨)

            // 소유권 정보는 항상 표시 (useEffect에서 초기화됨)
            const displayItem = ownershipItem || {
              type: "ownership_transfer",
              owner_name: "",
              owner_ssn_prefix: "",
              registration_purpose: "",
              registration_date: "",
            };

            return (
              <div className="border border-gray-200 rounded-lg p-4">
                <div className="flex-1 space-y-2">
                  {renderEditableField(
                    `gaggu.${ownershipIndex}.owner_name`,
                    "최종 소유자명",
                    displayItem.owner_name || displayItem.holder || "",
                    "text"
                  )}
                  {renderEditableField(
                    `gaggu.${ownershipIndex}.owner_ssn_prefix`,
                    "주민번호 앞자리",
                    displayItem.owner_ssn_prefix || "",
                    "text"
                  )}
                  {renderEditableField(
                    `gaggu.${ownershipIndex}.registration_purpose`,
                    "등기 목적(유형)",
                    displayItem.registration_purpose || displayItem.type || "",
                    "text"
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* 갑구 정보 - 권리 침해 */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <FileText size={20} />
            갑구 - 권리 침해 정보
          </h3>
          <button
            onClick={() => {
              const newItem = {
                type: "seizure",
                rights_holder: "",
                debt_amount: 0,
                registration_purpose: "",
              };
              setOcrData({
                ...ocrData,
                gaggu: [...(ocrData.gaggu || []), newItem],
              });
            }}
            className="px-3 py-1.5 bg-blue-500 text-white rounded-lg text-sm hover:bg-blue-600"
          >
            + 추가
          </button>
        </div>
        <div className="space-y-3">
          {(() => {
            // 권리 침해 관련 정보 필터링 (소유권이 아닌 항목들)
            const violationItems =
              ocrData.gaggu?.filter(
                (item) =>
                  item.type !== "ownership_transfer" &&
                  !item.owner_name &&
                  (item.violation_type ||
                    item.rights_holder ||
                    item.type === "seizure" ||
                    item.type === "auction" ||
                    item.type === "provisional_seizure" ||
                    item.type === "provisional_disposition" ||
                    (item.registration_purpose &&
                      !item.registration_purpose.includes("소유권") &&
                      !item.registration_purpose.includes("이전")))
              ) || [];

            // 반환값이 있을 때만 표시
            if (violationItems.length > 0) {
              return violationItems.map((item) => {
                const originalIndex = ocrData.gaggu.indexOf(item);
                return (
                  <div
                    key={originalIndex}
                    className="border border-gray-200 rounded-lg p-4 flex items-start gap-3"
                  >
                    <div className="flex-1 space-y-2">
                      {renderEditableField(
                        `gaggu.${originalIndex}.rights_holder`,
                        "권리자(채권자)",
                        item.rights_holder || item.holder || "",
                        "text"
                      )}
                      {renderEditableField(
                        `gaggu.${originalIndex}.debt_amount`,
                        "청구금액",
                        item.debt_amount || item.amount || 0,
                        "number"
                      )}
                      {renderEditableField(
                        `gaggu.${originalIndex}.registration_purpose`,
                        "등기 목적(유형)",
                        item.registration_purpose ||
                          item.violation_type ||
                          item.type ||
                          "",
                        "text"
                      )}
                    </div>
                    <button
                      onClick={() => {
                        const newGaggu = [...(ocrData.gaggu || [])];
                        newGaggu.splice(originalIndex, 1);
                        setOcrData({ ...ocrData, gaggu: newGaggu });
                      }}
                      className="text-red-500 hover:text-red-700 p-1"
                    >
                      <X size={20} />
                    </button>
                  </div>
                );
              });
            }
            // 정보가 없으면 메시지 표시
            return (
              <p className="text-gray-400 text-center py-4">
                갑구 정보가 없습니다.
              </p>
            );
          })()}
        </div>
      </div>

      {/* 을구 정보 */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <FileText size={20} />
            을구 (담보 사항)
          </h3>
          <button
            onClick={() => {
              const newItem = {
                registration_purpose: "",
                debt_max_amount: 0,
                debtor: "",
                creditor: "",
              };
              setOcrData({
                ...ocrData,
                eulgu: [...(ocrData.eulgu || []), newItem],
              });
            }}
            className="px-3 py-1.5 bg-blue-500 text-white rounded-lg text-sm hover:bg-blue-600"
          >
            + 추가
          </button>
        </div>
        <div className="space-y-3">
          {ocrData.eulgu && ocrData.eulgu.length > 0 ? (
            ocrData.eulgu.map((item, idx) => (
              <div
                key={idx}
                className="border border-gray-200 rounded-lg p-4 flex items-start gap-3"
              >
                <div className="flex-1 space-y-2">
                  {renderEditableField(
                    `eulgu.${idx}.registration_purpose`,
                    "등기 목적",
                    item.registration_purpose || item.type || "",
                    "text"
                  )}
                  {renderEditableField(
                    `eulgu.${idx}.debt_max_amount`,
                    "채권최고액",
                    item.debt_max_amount !== undefined
                      ? item.debt_max_amount
                      : item.maximum_amount !== undefined
                      ? item.maximum_amount
                      : item.amount !== undefined
                      ? item.amount
                      : 0,
                    "number"
                  )}
                  {renderEditableField(
                    `eulgu.${idx}.debtor`,
                    "채무자",
                    item.debtor || "",
                    "text"
                  )}
                  {renderEditableField(
                    `eulgu.${idx}.creditor`,
                    "근저당권자",
                    item.creditor || item.holder || "",
                    "text"
                  )}
                </div>
                <button
                  onClick={() => {
                    const newEulgu = [...(ocrData.eulgu || [])];
                    newEulgu.splice(idx, 1);
                    setOcrData({ ...ocrData, eulgu: newEulgu });
                  }}
                  className="text-red-500 hover:text-red-700 p-1"
                >
                  <X size={20} />
                </button>
              </div>
            ))
          ) : (
            <p className="text-gray-400 text-center py-4">
              을구 정보가 없습니다.
            </p>
          )}
        </div>
      </div>

      {/* 액션 버튼 */}
      <div className="flex gap-4 justify-end">
        <button
          onClick={() => navigate("/analysis/upload")}
          className="px-6 py-3 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
        >
          취소
        </button>
        <button
          onClick={handleConfirm}
          disabled={isLoading}
          className="px-6 py-3 bg-primary text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
        >
          {isLoading ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              분석 중...
            </>
          ) : (
            <>
              <CheckCircle size={18} />
              확인하고 분석 시작
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="mt-4 bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-600">{error}</p>
        </div>
      )}
    </div>
  );

  function renderEditableField(fieldPath, label, value, type = "text") {
    const isEditing = editingField === fieldPath;
    let displayValue = "";

    if (value === null || value === undefined) {
      displayValue = "(비어있음)";
    } else if (typeof value === "boolean") {
      displayValue = value ? "true" : "false";
    } else if (typeof value === "object") {
      displayValue = JSON.stringify(value);
    } else if (typeof value === "number" && fieldPath.includes("amount")) {
      // 금액 필드는 콤마 포맷
      displayValue = value.toLocaleString();
    } else {
      displayValue = String(value);
    }

    // 날짜 입력 처리 (YYYYMM 형식으로 입력받아 YYYY-MM-DD로 변환)
    const handleDateInput = (e) => {
      const input = e.target.value.replace(/[^0-9]/g, ""); // 숫자만 허용

      // YYYYMM 형식으로 입력 (최대 8자리)
      if (input.length <= 8) {
        setEditedValue(input);
      }
    };

    // 날짜 입력 완료 처리 (8자리 입력 완료 시만)
    const handleDateComplete = () => {
      const input = editedValue.replace(/[^0-9]/g, "");

      // 8자리(YYYYMMDD) 입력 완료 시에만 자동으로 YYYY-MM-DD 형식으로 변환하고 다음 필드로 이동
      if (input.length === 8 && /^\d{8}$/.test(input)) {
        const year = input.substring(0, 4);
        const month = input.substring(4, 6);
        const day = input.substring(6, 8);
        const formattedDate = `${year}-${month}-${day}`;
        handleSaveWithDate(fieldPath, formattedDate);
      }
    };

    // 날짜 저장 및 다음 필드로 이동
    const handleSaveWithDate = (fieldPath, formattedDate) => {
      const keys = fieldPath.split(".");
      const newOcrData = JSON.parse(JSON.stringify(ocrData));
      let target = newOcrData;
      for (let i = 0; i < keys.length - 1; i++) {
        const key = keys[i];
        if (!isNaN(key)) {
          const index = parseInt(key, 10);
          if (!Array.isArray(target)) {
            throw new Error(`Invalid path: ${fieldPath}`);
          }
          if (!target[index]) {
            target[index] = {};
          }
          target = target[index];
        } else {
          if (!target[key]) {
            target[key] = !isNaN(keys[i + 1]) ? [] : {};
          }
          target = target[key];
        }
      }
      const lastKey = keys[keys.length - 1];
      if (!isNaN(lastKey)) {
        const index = parseInt(lastKey, 10);
        if (Array.isArray(target)) {
          target[index] = formattedDate;
        } else {
          target[lastKey] = formattedDate;
        }
      } else {
        target[lastKey] = formattedDate;
      }
      setOcrData(newOcrData);
      setEditingField(null);
      setEditedValue("");

      // 다음 필드로 이동
      const allPaths = getAllFieldPaths();
      const currentIndex = allPaths.indexOf(fieldPath);
      if (currentIndex >= 0 && currentIndex < allPaths.length - 1) {
        const nextPath = allPaths[currentIndex + 1];
        setTimeout(() => {
          const nextValue = getValueByPath(newOcrData, nextPath);
          handleEdit(nextPath, nextValue);
        }, 50);
      }
    };

    // 날짜 입력 완료 처리 (blur 시)
    const handleDateBlur = () => {
      const input = editedValue.replace(/[^0-9]/g, "");

      // 8자리(YYYYMMDD) 입력 시에만 자동으로 YYYY-MM-DD 형식으로 변환
      if (input.length === 8 && /^\d{8}$/.test(input)) {
        const year = input.substring(0, 4);
        const month = input.substring(4, 6);
        const day = input.substring(6, 8);
        const formattedDate = `${year}-${month}-${day}`;
        setEditedValue(formattedDate);
        handleSave(fieldPath, false);
      }
      // 8자리가 아닌 경우 그대로 저장 (변환하지 않음)
      else if (input.length > 0) {
        handleSave(fieldPath, false);
      }
    };

    // 금액 입력 처리 (세자리마다 콤마 추가)
    const handleAmountInput = (e) => {
      const input = e.target.value.replace(/,/g, "");
      if (input === "" || /^\d+$/.test(input)) {
        const formatted =
          input === "" ? "" : parseInt(input, 10).toLocaleString();
        setEditedValue(formatted);
      }
    };

    return (
      <div className="flex items-center gap-2">
        <label className="text-sm font-medium text-gray-700 w-32 shrink-0">
          {label}:
        </label>
        {isEditing ? (
          <div className="flex-1">
            {type === "date" ? (
              <input
                type="text"
                value={editedValue}
                onChange={handleDateInput}
                onBlur={handleDateBlur}
                placeholder="YYYYMM 또는 YYYYMMDD 형식으로 입력"
                onKeyUp={(e) => {
                  // 8자리 입력 완료 시에만 자동 처리
                  const input = e.target.value.replace(/[^0-9]/g, "");
                  if (input.length === 8) {
                    setTimeout(() => {
                      handleDateComplete();
                    }, 200); // 200ms 딜레이로 입력 완료 확인
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === "Tab") {
                    e.preventDefault();
                    handleDateBlur();
                    // blur 처리 후 다음 필드로 이동
                    setTimeout(() => {
                      handleSave(fieldPath, true);
                    }, 50);
                  } else if (e.key === "Escape") {
                    handleCancel();
                  }
                }}
                className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm"
                autoFocus
                maxLength={10}
              />
            ) : fieldPath.includes("amount") ? (
              <input
                type="text"
                value={editedValue}
                onChange={handleAmountInput}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === "Tab") {
                    e.preventDefault();
                    handleSave(fieldPath, true);
                  } else if (e.key === "Escape") {
                    handleCancel();
                  }
                }}
                className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm"
                autoFocus
              />
            ) : fieldPath.includes("owner_ssn_prefix") ? (
              <input
                type="text"
                value={editedValue}
                onChange={(e) => {
                  // 숫자만 입력 허용, 최대 6자리
                  const input = e.target.value.replace(/[^0-9]/g, "");
                  if (input.length <= 6) {
                    setEditedValue(input);
                    // 6자리 입력 완료 시 자동 저장 및 다음 필드로 이동
                    // 직접 입력 값을 전달하여 상태 업데이트 지연 문제 해결
                    if (input.length === 6) {
                      setTimeout(() => {
                        handleSave(fieldPath, true, input);
                      }, 50);
                    }
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === "Tab") {
                    e.preventDefault();
                    // 현재 입력 값을 직접 전달
                    const currentValue = e.target.value.replace(/[^0-9]/g, "");
                    handleSave(fieldPath, true, currentValue);
                  } else if (e.key === "Escape") {
                    handleCancel();
                  }
                }}
                className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm"
                autoFocus
                maxLength={6}
                placeholder="6자리 숫자"
              />
            ) : (
              <input
                type={type}
                value={editedValue}
                onChange={(e) => setEditedValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === "Tab") {
                    e.preventDefault();
                    handleSave(fieldPath, true);
                  } else if (e.key === "Escape") {
                    handleCancel();
                  }
                }}
                className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm"
                autoFocus
              />
            )}
          </div>
        ) : (
          <div className="flex-1 flex items-center gap-2">
            <span className="flex-1 px-3 py-1.5 bg-gray-50 rounded-lg text-sm text-gray-700">
              {displayValue}
            </span>
            <button
              onClick={() => handleEdit(fieldPath, value)}
              className="p-1.5 text-blue-600 hover:bg-blue-50 rounded"
              title="수정"
            >
              <Edit2 size={16} />
            </button>
          </div>
        )}
      </div>
    );
  }
};

export default OcrReview;
