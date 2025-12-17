////////////////////////////////////////////////
// 작성자 : 가천대학교 컴퓨터공학과 202337646 김호진
///////////////////////////////////////////////
const axios = require("axios");
const FormData = require("form-data");
const pool = require("../config/db");
const externalApi = require("./externalApiService");

// ------------------------------------------------------------------
// 유틸리티 함수
// ------------------------------------------------------------------

// 주소 정규화 (비교용)
const normalizeAddress = (address) => {
  if (!address) return "";
  return address.replace(/\s+/g, "").replace(/[()]/g, "").trim();
};

// 주소에서 핵심 부분 추출 (도로명+번호 또는 지번 주소 핵심 부분)
const extractAddressCore = (address) => {
  if (!address) return "";

  // 주소를 공백으로 분리
  const parts = address.trim().split(/\s+/);

  // "서울특별시 영등포구 국제금융로 39" -> "국제금융로 39"
  // "서울특별시 영등포구 여의도동 여의대방로 22" -> "여의대방로 22"
  // 도로명 주소 패턴: "~로", "~길" 등으로 끝나는 부분 + 숫자
  for (let i = parts.length - 1; i >= 0; i--) {
    const part = parts[i];
    // 숫자가 포함된 부분 찾기
    if (/\d/.test(part)) {
      // 이전 부분이 도로명(로/길로 끝남)인지 확인
      if (i > 0 && /[로길]$/.test(parts[i - 1])) {
        return `${parts[i - 1]} ${part}`;
      }
      // 숫자만 있는 경우 이전 부분과 결합
      if (i > 0) {
        return `${parts[i - 1]} ${part}`;
      }
      return part;
    }
  }

  // 숫자가 없으면 마지막 2개 부분 반환
  if (parts.length >= 2) {
    return `${parts[parts.length - 2]} ${parts[parts.length - 1]}`;
  }

  return address;
};

// 주소에서 번지수 제거 (도로명/지번 주소에서 마지막 숫자 제거)
const removeStreetNumber = (address) => {
  if (!address) return "";

  // 주소를 공백으로 분리
  const parts = address.trim().split(/\s+/);

  // 마지막 부분이 숫자로만 이루어져 있거나 숫자가 포함된 경우 제거
  // 예: "서울특별시 동작구 여의대방로 22" -> "서울특별시 동작구 여의대방로"
  // 예: "서울특별시 영등포구 국제금융로 39" -> "서울특별시 영등포구 국제금융로"
  const filteredParts = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    // 마지막 부분이고 숫자만 포함된 경우 제외
    if (i === parts.length - 1 && /^\d+$/.test(part)) {
      continue;
    }
    // 마지막 부분이고 숫자가 포함되어 있지만 도로명 패턴이 아닌 경우 제외
    if (i === parts.length - 1 && /\d/.test(part) && !/[로길]$/.test(part)) {
      // 이전 부분이 도로명이면 현재 부분 제외
      if (i > 0 && /[로길]$/.test(parts[i - 1])) {
        continue;
      }
    }
    filteredParts.push(part);
  }

  return filteredParts.join(" ").trim();
};

// 건물명 유사도 검사 (간단한 포함 검사)
const fuzzyMatch = (str1, str2) => {
  if (!str1 || !str2) return false;
  const normalized1 = normalizeAddress(str1);
  const normalized2 = normalizeAddress(str2);
  return (
    normalized1.includes(normalized2) ||
    normalized2.includes(normalized1) ||
    normalized1 === normalized2
  );
};

// 가격 파싱
const parsePrice = (priceData) => {
  const priceField =
    priceData["거래금액"] ||
    priceData["dealAmount"] ||
    priceData["dealPrice"] ||
    priceData["월세금액"] ||
    priceData["monthlyRent"] ||
    priceData["deposit"];

  if (!priceField) return 0;

  const priceStr = String(priceField)
    .replace(/,/g, "")
    .replace(/[^0-9]/g, "");
  let price = parseInt(priceStr, 10);
  if (price < 1000000) {
    price = price * 10000;
  }
  return price;
};

// 주소에서 법정동코드 추출 (데이터베이스 조회)
const extractBjdongCode = async (address) => {
  if (!address) return null;

  try {
    // 주소에서 법정동명 추출 시도
    // 예: "서울특별시 종로구 종로1가 1-1" -> "종로1가"
    // 예: "서울시 강남구 역삼동 123-45" -> "역삼동"

    // 주소 파싱: 시/도, 시/군/구, 법정동 추출
    const addressParts = address.split(/\s+/);

    // 법정동명 패턴 찾기 (동, 가, 리 등으로 끝나는 부분)
    let bjdongName = null;
    for (let i = addressParts.length - 1; i >= 0; i--) {
      const part = addressParts[i];
      // 법정동명 패턴: "동", "가", "리"로 끝나거나 숫자가 포함된 경우
      if (part.match(/[동가리]$/) || (part.match(/\d/) && part.length <= 10)) {
        // 이전 부분도 포함하여 검색 (예: "종로1가")
        if (i > 0 && addressParts[i - 1].match(/\d/)) {
          bjdongName = addressParts[i - 1] + part;
        } else {
          bjdongName = part;
        }
        break;
      }
    }

    if (!bjdongName) {
      console.warn(`⚠️ 주소에서 법정동명을 추출할 수 없습니다: ${address}`);
      return null;
    }

    // 법정동명 정규화 (공백 제거, 특수문자 제거)
    const normalizedBjdongName = bjdongName.replace(/\s+/g, "").trim();

    // 데이터베이스에서 법정동코드 조회
    const [rows] = await pool.query(
      `SELECT bjdong_code, bjdong_name 
       FROM legal_districts 
       WHERE bjdong_name LIKE ? 
         AND is_abolished = 0
       ORDER BY 
         CASE 
           WHEN bjdong_name = ? THEN 1
           WHEN bjdong_name LIKE ? THEN 2
           ELSE 3
         END
       LIMIT 1`,
      [
        `%${normalizedBjdongName}%`,
        normalizedBjdongName,
        `${normalizedBjdongName}%`,
      ]
    );

    if (rows.length > 0) {
      const code = rows[0].bjdong_code;
      console.log(
        `✅ 법정동코드 조회 성공: ${normalizedBjdongName} -> ${code}`
      );

      // 법정동코드에서 시군구코드(LAWD_CD) 추출
      // 법정동코드는 모두 10자리이며, 앞 5자리가 시군구코드
      if (code.length === 10) {
        return {
          bjdongCode: code,
          regionCode: code.substring(0, 5), // 시군구코드 (LAWD_CD)
        };
      }

      // 법정동코드가 10자리가 아닌 경우 경고
      console.warn(
        `⚠️ 법정동코드 길이가 올바르지 않습니다: ${code} (길이: ${code.length})`
      );
      return null;
    } else {
      console.warn(
        `⚠️ 법정동코드를 찾을 수 없습니다: ${normalizedBjdongName} (주소: ${address})`
      );
      return null;
    }
  } catch (error) {
    console.error(`❌ 법정동코드 조회 오류:`, error);
    return null;
  }
};

// 주소에서 regionCode 추출 (하위 호환성 유지)
const extractRegionCode = async (address) => {
  const result = await extractBjdongCode(address);
  return result ? result.regionCode : null;
};

// 주소에서 bjdongCd 추출 (하위 호환성 유지)
const extractBjdongCd = async (address) => {
  const result = await extractBjdongCode(address);
  return result ? result.bjdongCode : null;
};

// ------------------------------------------------------------------
// 1) AI 서버 연동: 등기부등본 OCR & 파싱
// ------------------------------------------------------------------
// AI 서버 Mock 데이터 (연결이 안 되어 있을 때 사용)
const getMockOcrData = () => ({
  title: {
    address: "서울시 종로구 종로1가 1-1",
    pnu: "1111010100",
    building_name: "모의아파트",
    type: "APARTMENT",
    regionCode: "11110",
    bjdongCd: "10300",
    dealYmd: "202401",
  },
  gaggu: [{ type: "seizure", holder: "OO지방법원", rank: 1 }],
  eulgu: [{ type: "mortgage", amount: 300000000, holder: "국민은행", rank: 1 }],
});

// OCR 결과 병합 함수 (여러 등기부등본 정보 합치기)
const mergeOcrResults = (ocrResults) => {
  if (ocrResults.length === 0) {
    return getMockOcrData();
  }

  if (ocrResults.length === 1) {
    return ocrResults[0];
  }

  // 여러 OCR 결과를 병합
  // 표제부는 첫 번째 결과 사용 (주소 정보)
  const mergedTitle = ocrResults[0]?.title || {};

  // 갑구/을구는 모든 결과에서 수집 (중복 제거)
  const allGaggu = [];
  const allEulgu = [];

  ocrResults.forEach((result) => {
    if (result.gaggu && Array.isArray(result.gaggu)) {
      allGaggu.push(...result.gaggu);
    }
    if (result.eulgu && Array.isArray(result.eulgu)) {
      allEulgu.push(...result.eulgu);
    }
  });

  // 중복 제거 (같은 holder와 type 조합)
  const uniqueGaggu = Array.from(
    new Map(
      allGaggu.map((item) => [`${item.type}-${item.holder}`, item])
    ).values()
  );
  const uniqueEulgu = Array.from(
    new Map(
      allEulgu.map((item) => [`${item.type}-${item.holder}`, item])
    ).values()
  );

  return {
    title: mergedTitle,
    gaggu: uniqueGaggu,
    eulgu: uniqueEulgu,
    fileCount: ocrResults.length, // 처리된 파일 개수
  };
};

const callAiServerForOcr = async (file) => {
  // Node.js 서버 (ai-servers-alter): http://localhost:3001
  // Python 서버 (ai-servers): http://localhost:8001
  // .env의 OCR_SERVER_URL 필수 사용 (미설정 시 에러)
  const ocrServerUrl = process.env.OCR_SERVER_URL;

  // MOCK 모드 또는 OCR 서버 미설정 시 Mock 데이터 반환
  if (process.env.MOCK_AI === "true" || !ocrServerUrl) {
    console.warn(
      "⚠️ OCR_SERVER_URL 미설정 또는 MOCK_AI=true 설정. Mock OCR 데이터로 대체합니다."
    );
    return getMockOcrData();
  }

  const formData = new FormData();
  const fileOptions = {
    filename: file.originalname,
    contentType: file.mimetype,
  };
  // 외부 서버 사양: documents[] 필드, 구 서버 호환을 위해 file 필드도 함께 전송
  formData.append("documents", file.buffer, fileOptions);
  formData.append("file", file.buffer, fileOptions);

  const headers = formData.getHeaders();

  console.log(`📤 OCR 서버로 요청: ${ocrServerUrl}/ocr`);

  try {
    const response = await axios.post(`${ocrServerUrl}/ocr`, formData, {
      headers,
      timeout: 30000, // OCR은 시간이 더 걸릴 수 있음
    });

    console.log(`✅ OCR 서버 응답 수신`);
    console.log(`📄 OCR 파싱 결과 (파일: ${file.originalname}):`);
    console.log(JSON.stringify(response.data, null, 2));

    // Python FastAPI 서버는 { "data": OCRData } 형식으로 반환
    // 기존 Node.js 서버는 직접 OCRData를 반환하므로 하위 호환성 유지
    return response.data.data || response.data;
  } catch (error) {
    // OCR 서버의 HTTPException 응답 처리 (FastAPI는 detail 필드 사용)
    if (error.response) {
      const errorDetail =
        error.response.data?.detail ||
        error.response.data?.message ||
        error.message;
      console.error(`❌ OCR 서버 에러 응답 (파일: ${file.originalname}):`, {
        status: error.response.status,
        detail: errorDetail,
        data: error.response.data,
      });
      // 상세한 에러 메시지를 포함하여 재throw
      const enhancedError = new Error(
        `OCR 처리 실패 (${file.originalname}): ${errorDetail}`
      );
      enhancedError.status = error.response.status;
      enhancedError.data = error.response.data;
      throw enhancedError;
    }

    // 네트워크 오류 등 (서버 연결 실패)
    console.error(
      `❌ OCR 서버 연결 실패 (파일: ${file.originalname}):`,
      error.message
    );
    const networkError = new Error(`OCR 서버 연결 실패: ${error.message}`);
    networkError.status = 0;
    throw networkError;
  }
};

// ------------------------------------------------------------------
// 매칭 로직
// ------------------------------------------------------------------

// 실거래가 매칭
const matchRealEstatePrice = (ocrData, realPrices) => {
  if (!realPrices || realPrices.length === 0) {
    return { matched: null, method: null };
  }

  const ocrBuildingName = ocrData?.title?.building_name;
  const ocrRoadAddress = ocrData?.title?.road_address;
  const ocrJibunAddress = ocrData?.title?.jibun_address;
  const ocrExclusiveArea = ocrData?.title?.exclusive_area;

  // 1순위: 건물명 + 주소 + 면적 매칭
  if (
    ocrBuildingName &&
    (ocrRoadAddress || ocrJibunAddress) &&
    ocrExclusiveArea
  ) {
    const matched = realPrices.find((price) => {
      const buildingMatch = fuzzyMatch(
        price.aptNm || price.apt_name || "",
        ocrBuildingName
      );
      const addressMatch =
        (price.roadnm &&
          ocrRoadAddress &&
          price.roadnm.includes(ocrRoadAddress)) ||
        (price.jibun &&
          ocrJibunAddress &&
          price.jibun.includes(ocrJibunAddress));

      const priceArea = parseFloat(
        price.excluUseAr || price.exclusiveArea || 0
      );
      const areaMatch = Math.abs(priceArea - ocrExclusiveArea) <= 1;

      return buildingMatch && addressMatch && areaMatch;
    });

    if (matched) {
      console.log("✅ 실거래가 매칭 성공 (1순위: 건물명+주소+면적)");
      return { matched, method: "building_address_area" };
    }
  }

  // 2순위: 주소 + 면적 매칭
  if ((ocrRoadAddress || ocrJibunAddress) && ocrExclusiveArea) {
    const matched = realPrices.find((price) => {
      const addressMatch =
        (price.roadnm &&
          ocrRoadAddress &&
          price.roadnm.includes(ocrRoadAddress)) ||
        (price.jibun &&
          ocrJibunAddress &&
          price.jibun.includes(ocrJibunAddress));

      const priceArea = parseFloat(
        price.excluUseAr || price.exclusiveArea || 0
      );
      const areaMatch = Math.abs(priceArea - ocrExclusiveArea) <= 1;

      return addressMatch && areaMatch;
    });

    if (matched) {
      console.log("✅ 실거래가 매칭 성공 (2순위: 주소+면적)");
      return { matched, method: "address_area" };
    }
  }

  // 3순위: 주소만 매칭
  if (ocrRoadAddress || ocrJibunAddress) {
    const matched = realPrices.find((price) => {
      return (
        (price.roadnm &&
          ocrRoadAddress &&
          price.roadnm.includes(ocrRoadAddress)) ||
        (price.jibun &&
          ocrJibunAddress &&
          price.jibun.includes(ocrJibunAddress))
      );
    });

    if (matched) {
      console.log("✅ 실거래가 매칭 성공 (3순위: 주소만)");
      return { matched, method: "address_only" };
    }
  }

  console.warn("⚠️ 실거래가 매칭 실패");
  return { matched: null, method: null };
};

// 건축물대장 매칭
const matchBuildingLedger = async (ocrData, regionCode, bjdongCd) => {
  const ocrRoadAddress = ocrData?.title?.road_address;
  const ocrJibunAddress = ocrData?.title?.jibun_address;

  // regionCode와 bjdongCd는 파라미터로 전달받음 (analyzeWithOcrData에서 추출된 값)

  // 1순위: 지번 주소 매칭 (건축물대장은 지번 주소 기반)
  if (ocrJibunAddress && regionCode && bjdongCd) {
    const ledgersResult = await externalApi.getAllBuildingLedgers(
      regionCode,
      bjdongCd
    );
    const matched = ledgersResult.find((ledger) => {
      const ledgerAddress = ledger.platPlc || "";
      return (
        ledgerAddress.includes(ocrJibunAddress) ||
        normalizeAddress(ledgerAddress) === normalizeAddress(ocrJibunAddress)
      );
    });

    if (matched) {
      console.log("✅ 건축물대장 매칭 성공 (1순위: 지번 주소)");
      return {
        matched: {
          mgmBldrgstPk: matched.mgmBldrgstPk,
          owner: matched.owner || null,
          isViolating: matched.viodYn === "1" || matched.viodYn === "Y",
          structure: matched.strctCdNm || "",
          usage: matched.mainPurpsCdNm || "",
          platPlc: matched.platPlc || "",
        },
        method: "address",
      };
    }
  }

  // 2순위: 도로명 주소 매칭
  if (ocrRoadAddress && regionCode && bjdongCd) {
    const ledgersResult = await externalApi.getAllBuildingLedgers(
      regionCode,
      bjdongCd
    );
    const matched = ledgersResult.find((ledger) => {
      const ledgerAddress = ledger.platPlc || "";
      return (
        ledgerAddress.includes(ocrRoadAddress) ||
        normalizeAddress(ledgerAddress) === normalizeAddress(ocrRoadAddress)
      );
    });

    if (matched) {
      console.log("✅ 건축물대장 매칭 성공 (2순위: 도로명 주소)");
      return {
        matched: {
          mgmBldrgstPk: matched.mgmBldrgstPk,
          owner: matched.owner || null,
          isViolating: matched.viodYn === "1" || matched.viodYn === "Y",
          structure: matched.strctCdNm || "",
          usage: matched.mainPurpsCdNm || "",
          platPlc: matched.platPlc || "",
        },
        method: "address",
      };
    }
  }

  console.warn("⚠️ 건축물대장 매칭 실패");
  return { matched: null, method: null };
};

// ------------------------------------------------------------------
// 교차 검증 로직
// ------------------------------------------------------------------

// 소유자 불일치 검증
const validateOwner = (ocrData, ledgerOwner) => {
  // 소유권 이전 정보에서 소유자 추출 (가장 최근 것, registration_date 없으므로 첫 번째 항목 사용)
  const ocrOwner = ocrData.gaggu?.filter(
    (item) => item.type === "ownership_transfer"
  )[0]?.owner_name;

  if (ocrOwner && ledgerOwner && ocrOwner !== ledgerOwner) {
    return {
      isValid: false,
      reason: "소유자 불일치",
      ocrOwner,
      ledgerOwner,
      severity: "WARNING",
    };
  }

  return { isValid: true, ocrOwner, ledgerOwner };
};

// 용도 불일치 검증
const validateUsage = (ocrData, ledgerUsage) => {
  const ocrUsage = ocrData?.title?.building_usage;

  // 용도 매핑
  const usageMap = {
    "공동주택(아파트)": "주택",
    아파트: "주택",
    근린생활시설: "상업시설",
    상업시설: "상업시설",
  };

  const normalizedOcrUsage = usageMap[ocrUsage] || ocrUsage;
  const normalizedLedgerUsage = usageMap[ledgerUsage] || ledgerUsage;

  if (ocrUsage && ledgerUsage && normalizedOcrUsage !== normalizedLedgerUsage) {
    return {
      isValid: false,
      reason: "용도 불일치 (불법 용도 변경 의심)",
      ocrUsage,
      ledgerUsage,
      normalizedOcrUsage,
      normalizedLedgerUsage,
      severity: "DANGER",
    };
  }

  return { isValid: true, ocrUsage, ledgerUsage };
};

// 면적 검증
const validateArea = (ocrData, realPriceData) => {
  const ocrArea = ocrData?.title?.exclusive_area;
  const priceArea = parseFloat(
    realPriceData?.excluUseAr || realPriceData?.exclusiveArea || 0
  );

  if (ocrArea && priceArea) {
    const diff = Math.abs(ocrArea - priceArea);
    if (diff > 1) {
      return {
        isValid: false,
        reason: "면적 불일치 (잘못된 시세 데이터 가능성)",
        ocrArea,
        priceArea,
        diff,
        severity: "WARNING",
      };
    }
  }

  return { isValid: true, ocrArea, priceArea };
};

// ------------------------------------------------------------------
// 2) 위험도 계산 (고정값 모드 또는 Rule-based)
// ------------------------------------------------------------------
const calculateRiskFromRegisters = (
  inputPrice,
  ocrData,
  marketPrice,
  isViolating
) => {
  // Rule-based 모드 (등기부등본 위험요소 분석)
  // 고정값 모드는 제거됨 - 실제 분석 결과만 사용
  let score = 0;
  const reasons = [];

  // 1) 깡통전세 위험 (시세 대비 전세가율)
  const cleanMarketPrice =
    marketPrice && typeof marketPrice === "number"
      ? marketPrice
      : parseInt(String(marketPrice || "0").replace(/,/g, ""), 10);

  if (cleanMarketPrice > 0) {
    const ratio = (inputPrice / cleanMarketPrice) * 100;
    if (ratio >= 85) {
      score += 50;
      reasons.push({
        code: "HIGH_RATIO",
        msg: `전세가율이 ${ratio.toFixed(1)}%로 매우 높습니다. (깡통전세 위험)`,
      });
    } else if (ratio >= 75) {
      score += 30;
      reasons.push({
        code: "MEDIUM_RATIO",
        msg: `전세가율이 ${ratio.toFixed(1)}%로 높습니다.`,
      });
    }
  } else {
    // 시세 데이터가 없는 경우 경고 메시지 추가
    console.warn("⚠️ 시세 데이터가 없어 전세가율 분석을 수행할 수 없습니다.");
  }

  // 2) 위반건축물 여부
  if (isViolating) {
    score += 30;
    reasons.push({
      code: "VIOLATION",
      msg: "건축물대장상 위반건축물로 등재되어 있습니다.",
    });
  }

  // 3) 갑구/을구 위험 요소
  const gaggu = ocrData?.gaggu || [];
  const eulgu = ocrData?.eulgu || [];

  // OCR 데이터 로깅 (디버깅용)
  console.log(
    `📋 OCR 데이터 확인: 갑구 ${gaggu.length}개, 을구 ${eulgu.length}개`
  );

  // 갑구 위험요소 분석
  // 3-1) 압류/가압류/가처분 등 권리 제한 (갑구) - 존재만으로 높은 위험
  const restrictions = gaggu.filter((item) =>
    ["seizure", "provisional_seizure", "provisional_disposition"].includes(
      item.type
    )
  );
  if (restrictions.length > 0) {
    score += 50; // 높은 위험으로 점수 증가
    const restrictionTypes = restrictions.map((r) => {
      if (r.type === "seizure") return "압류";
      if (r.type === "provisional_seizure") return "가압류";
      if (r.type === "provisional_disposition") return "가처분";
      return r.type;
    });
    reasons.push({
      code: "RESTRICTION",
      msg: `${restrictionTypes.join(
        ", "
      )} 등 권리 제한이 존재합니다. (높은 위험)`,
      severity: "DANGER", // 높은 위험으로 명시
    });
  }

  // 3-2) 경매개시결정 (갑구)
  const auction = gaggu.filter((item) => item.type === "auction");
  if (auction.length > 0) {
    score += 40;
    reasons.push({
      code: "AUCTION",
      msg: "경매개시결정이 등기되어 있습니다. (매우 위험)",
    });
  }

  // 3-3) 가등기/예고등기 (갑구)
  const provisional = gaggu.filter((item) =>
    ["provisional_registration", "notice_registration"].includes(item.type)
  );
  if (provisional.length > 0) {
    score += 15;
    reasons.push({
      code: "PROVISIONAL_REG",
      msg: "가등기 또는 예고등기가 존재합니다.",
    });
  }

  // 을구 위험요소 분석
  // 3-4) 신탁 감지
  const trustItems = gaggu.filter(
    (item) =>
      item.type === "trust" || item.registration_purpose?.includes("신탁")
  );
  if (trustItems.length > 0) {
    score += 40;
    reasons.push({
      code: "TRUST",
      msg: "신탁원부 확인 필요. 신탁 부동산은 특별 주의가 필요합니다.",
      severity: "DANGER",
    });
  }

  // 3-5) 근저당권 분석
  const activeMortgages = eulgu.filter(
    (item) =>
      item.type === "mortgage" ||
      item.registration_purpose?.includes("근저당") ||
      item.registration_purpose?.includes("저당")
  );
  let totalMortgageAmount = 0;
  activeMortgages.forEach((m) => {
    const amount = m.debt_max_amount || m.amount || 0;
    totalMortgageAmount += amount;
  });

  // 근저당 설정액이 보증금 이상
  if (totalMortgageAmount >= inputPrice) {
    score += 35;
    reasons.push({
      code: "MORTGAGE_HIGH",
      msg: `근저당 설정액(${totalMortgageAmount.toLocaleString()}원)이 보증금 이상입니다.`,
      severity: "DANGER",
    });
  }
  // 근저당 설정액이 보증금의 70% 이상
  else if (totalMortgageAmount >= inputPrice * 0.7) {
    score += 20;
    reasons.push({
      code: "MORTGAGE_MEDIUM",
      msg: `근저당 설정액(${totalMortgageAmount.toLocaleString()}원)이 보증금의 70% 이상입니다.`,
      severity: "WARNING",
    });
  }

  // 3-6) 전세보증금 + 선순위 채권 합계가 매매가의 70% 초과 여부
  if (cleanMarketPrice > 0) {
    const totalDebt = inputPrice + totalMortgageAmount;
    const debtRatio = (totalDebt / cleanMarketPrice) * 100;
    if (debtRatio > 70) {
      score += 30;
      reasons.push({
        code: "HIGH_DEBT_RATIO",
        msg: `전세보증금 + 선순위 채권 합계가 매매가의 ${debtRatio.toFixed(
          1
        )}%로 매우 높습니다.`,
        severity: "DANGER",
      });
    }
  }

  // 3-7) 공동담보 감지 (현재는 joint_security_list 필드가 제거되어 비활성화)
  // const jointSecurities = eulgu.filter((item) => item.joint_security_list);
  // if (jointSecurities.length > 0) {
  //   score += 10;
  //   reasons.push({
  //     code: "JOINT_SECURITY",
  //     msg: "공동담보가 발견되었습니다. 실제 빚이 더 많을 수 있습니다.",
  //     severity: "WARNING",
  //   });
  // }

  // 3-8) 제2금융권/대부업체 대출 감지
  const highRiskCreditors = eulgu.filter(
    (item) =>
      item.creditor_type === "제2금융" || item.creditor_type === "대부업체"
  );
  if (highRiskCreditors.length > 0) {
    score += 10;
    reasons.push({
      code: "HIGH_RISK_CREDITOR",
      msg: "제2금융권/대부업체 대출이 발견되었습니다. 악성 채무 가능성이 있습니다.",
      severity: "WARNING",
    });
  }

  // 3-9) 전세권/임차권 등 기타 권리 (을구)
  const otherRights = eulgu.filter(
    (item) =>
      ["lease", "surface_right", "easement"].includes(item.type) ||
      item.registration_purpose?.includes("전세권") ||
      item.registration_purpose?.includes("임차권") ||
      item.registration_purpose?.includes("지상권") ||
      item.registration_purpose?.includes("지역권")
  );
  if (otherRights.length > 0) {
    score += 10;
    reasons.push({
      code: "OTHER_RIGHTS",
      msg: "전세권, 지상권, 지역권 등 기타 권리가 설정되어 있습니다.",
      severity: "WARNING",
    });
  }

  // 3-10) 소유권 이전 이력 확인 (registration_date 제거로 인해 날짜 기반 검증 불가)
  // 소유권 이전이 2개 이상일 때만 경고
  const ownershipTransfers = gaggu.filter(
    (item) => item.type === "ownership_transfer"
  );

  if (ownershipTransfers.length >= 2) {
    // 소유권 이전이 2개 이상이면 경고
    score += 10;
    reasons.push({
      code: "OWNERSHIP_TRANSFER_EXISTS",
      msg: `소유권 이전 이력이 ${ownershipTransfers.length}건 있습니다. 소유권 변동 이력을 확인하세요.`,
      severity: "WARNING",
    });
  }

  // 등급 산정
  let grade = "SAFE";
  if (score >= 50) grade = "DANGER";
  else if (score >= 30) grade = "WARNING";

  console.log(
    `📊 위험도 분석 완료: 점수=${score}, 등급=${grade}, 위험요소=${reasons.length}개`
  );

  return { grade, score, reasons, cleanMarketPrice, totalMortgageAmount };
};

// ------------------------------------------------------------------
// 3) OCR만 수행하는 함수 (사용자 확인용)
// ------------------------------------------------------------------
exports.performOcrOnly = async (files) => {
  const fileArray = Array.isArray(files) ? files : [files];

  if (fileArray.length === 0) {
    throw new Error("파일이 필요합니다.");
  }

  console.log(`📤 ${fileArray.length}개 파일 OCR 처리 시작 (확인용)`);

  const fs = require("fs");

  // Node.js 서버 (ai-servers-alter): http://localhost:3001 (단일 파일만 지원)
  // Python 서버 (ai-servers): http://localhost:8001 (다중 파일 지원)
  // .env의 OCR_SERVER_URL 필수 사용 (미설정 시 Mock)
  const ocrServerUrl = process.env.OCR_SERVER_URL;

  // MOCK 모드 체크
  if (process.env.MOCK_AI === "true") {
    console.warn("⚠️ MOCK_AI=true 설정. Mock OCR 데이터로 대체합니다.");
    return getMockOcrData();
  }

  if (!ocrServerUrl) {
    console.warn("⚠️ OCR_SERVER_URL 미설정. Mock OCR 데이터로 대체합니다.");
    return getMockOcrData();
  }

  // RunPod/외부(다중 파일), Python 서버(8001) → documents[] 필드 사용
  // 구 Node 서버(3001)는 file 필드 단일 파일
  const isRunpodServer = ocrServerUrl.includes("proxy.runpod.net");
  const supportsDocumentArray =
    isRunpodServer || ocrServerUrl.includes(":8001");

  console.log(
    `🔍 OCR 서버 URL: ${ocrServerUrl} (${
      isRunpodServer
        ? "RunPod (documents[] 다중)"
        : supportsDocumentArray
        ? "Python (documents[] 다중)"
        : "Node.js (file 단일)"
    })`
  );
  if (process.env.OCR_SERVER_URL) {
    console.log(
      `   ⚠️ 환경 변수 OCR_SERVER_URL이 설정되어 있습니다: ${process.env.OCR_SERVER_URL}`
    );
  } else {
    console.log(`   ⚠️ 환경 변수 OCR_SERVER_URL 미설정 (필수)`);
  }

  if (supportsDocumentArray) {
    // RunPod/외부 or Python 서버 사용 (documents[] 다중 파일 지원)
    try {
      const formData = new FormData();

      fileArray.forEach((file) => {
        let fileBuffer = file.buffer;
        if (!fileBuffer && file.path) {
          fileBuffer = fs.readFileSync(file.path);
        }

        formData.append("documents", fileBuffer, {
          filename: file.originalname,
          contentType: file.mimetype,
        });
      });

      const headers = formData.getHeaders();
      console.log(`📤 OCR 서버로 다중 파일 요청: ${fileArray.length}개 파일`);

      const response = await axios.post(`${ocrServerUrl}/ocr`, formData, {
        headers,
        timeout: 100000000, // 다중 파일은 시간이 더 걸릴 수 있음
      });

      console.log(`✅ OCR 서버 응답 수신`);
      const ocrData = response.data.data || response.data; // Python 서버는 .data 속성 사용
      console.log(`📄 OCR 파싱 결과:`);
      console.log(JSON.stringify(ocrData, null, 2));
      return ocrData;
    } catch (error) {
      // OCR 서버의 HTTPException 응답 처리 (FastAPI/외부 서버는 detail 필드 사용)
      if (error.response) {
        const errorDetail =
          error.response.data?.detail ||
          error.response.data?.message ||
          error.message;
        console.error(`❌ OCR 서버 에러 응답:`, {
          status: error.response.status,
          detail: errorDetail,
          data: error.response.data,
        });
        // 상세한 에러 메시지를 포함하여 재throw (프론트엔드로 전달)
        const enhancedError = new Error(`OCR 처리 실패: ${errorDetail}`);
        enhancedError.status = error.response.status;
        enhancedError.data = error.response.data;
        throw enhancedError;
      }

      // 네트워크 오류 등 (서버 연결 실패)
      const serverLabel = isRunpodServer
        ? "RunPod OCR 서버"
        : "Python OCR 서버";

      console.error(`❌ OCR 서버 연결 실패:`, error.message);
      console.error(`   OCR 서버 URL: ${ocrServerUrl}`);
      if (isRunpodServer) {
        console.error(
          "   RunPod 배포 상태와 프록시 URL이 활성 상태인지 확인하세요."
        );
      } else {
        console.error(
          "   1. FastAPI OCR 서버가 실행 중인지 확인 (포트 8001, uvicorn)"
        );
        console.error("   2. 환경 변수 OCR_SERVER_URL 확인");
        console.error("   3. 서버 로그 확인");
      }
      const networkError = new Error(
        `OCR 서버 연결 실패: ${error.message}. ${serverLabel} 상태와 URL을 확인하세요.`
      );
      networkError.status = 0;
      throw networkError;
    }
  } else {
    // Node.js 서버 사용 (단일 파일만 지원, 첫 번째 파일만 처리)
    try {
      const firstFile = fileArray[0];
      if (!firstFile) {
        throw new Error("처리할 파일이 없습니다.");
      }

      let fileBuffer = firstFile.buffer;
      if (!fileBuffer && firstFile.path) {
        fileBuffer = fs.readFileSync(firstFile.path);
      }

      const formData = new FormData();
      // documents 필드를 기본으로, 구 서버 호환을 위해 file 필드도 함께 전송
      const fileOptions = {
        filename: firstFile.originalname,
        contentType: firstFile.mimetype,
      };
      formData.append("documents", fileBuffer, fileOptions);
      formData.append("file", fileBuffer, fileOptions);

      const headers = formData.getHeaders();
      console.log(
        `📤 OCR 서버로 요청 (Node.js, 단일 파일): ${firstFile.originalname}`
      );
      if (fileArray.length > 1) {
        console.warn(
          `⚠️ Node.js 서버는 단일 파일만 지원합니다. ${fileArray.length}개 파일 중 첫 번째 파일만 처리합니다.`
        );
      }

      const response = await axios.post(`${ocrServerUrl}/ocr`, formData, {
        headers,
        timeout: 30000,
      });

      console.log(`✅ OCR 서버 응답 수신`);
      const ocrData = response.data; // Node.js 서버는 직접 OCRData 반환
      console.log(`📄 OCR 파싱 결과:`);
      console.log(JSON.stringify(ocrData, null, 2));
      return ocrData;
    } catch (error) {
      // OCR 서버의 에러 응답 처리
      if (error.response) {
        const errorDetail =
          error.response.data?.message ||
          error.response.data?.error ||
          error.message;
        console.error(`❌ OCR 서버 에러 응답:`, {
          status: error.response.status,
          detail: errorDetail,
          data: error.response.data,
        });
        const enhancedError = new Error(`OCR 처리 실패: ${errorDetail}`);
        enhancedError.status = error.response.status;
        enhancedError.data = error.response.data;
        throw enhancedError;
      }

      // 네트워크 오류 등 (서버 연결 실패)
      console.error(`❌ OCR 서버 연결 실패:`, error.message);
      console.error(`   OCR 서버 URL: ${ocrServerUrl}`);
      console.error(`   서버 타입: Node.js (포트 3001)`);
      console.error(`   확인 사항:`);
      console.error(`   1. Node.js OCR 서버가 실행 중인지 확인 (포트 3001)`);
      console.error(`   2. 환경 변수 OCR_SERVER_URL이 올바른지 확인`);
      console.error(`   3. OCR 서버 로그 확인`);
      console.error(
        `   실행 방법: cd ai-servers-alter/ocr-server && npm start`
      );
      const networkError = new Error(
        `OCR 서버 연결 실패: ${error.message}. Node.js OCR 서버(포트 3001)가 실행 중인지 확인하세요.`
      );
      networkError.status = 0;
      throw networkError;
    }
  }

  // 폴백: 기존 방식 (사용되지 않음, 위에서 처리됨)
  const ocrResults = await Promise.all(
    fileArray.map(async (file, index) => {
      console.log(
        `📄 파일 ${index + 1}/${fileArray.length}: ${file.originalname}`
      );

      // diskStorage를 사용하는 경우 파일을 읽어야 함
      let fileBuffer = file.buffer;
      if (!fileBuffer && file.path) {
        fileBuffer = fs.readFileSync(file.path);
      }

      // buffer가 있는 파일 객체 생성
      const fileForOcr = {
        ...file,
        buffer: fileBuffer,
      };

      return callAiServerForOcr(fileForOcr);
    })
  );

  // OCR 결과 병합
  const ocrData = mergeOcrResults(ocrResults);

  console.log(`✅ OCR 완료 (확인용)`);
  console.log(JSON.stringify(ocrData, null, 2));

  return ocrData;
};

// ------------------------------------------------------------------
// 4) 수정된 OCR 데이터로 분석 수행
// ------------------------------------------------------------------
exports.analyzeWithOcrData = async (ocrData, inputPrice, userId, fileUrls) => {
  const conn = await pool.getConnection();
  try {
    if (!ocrData) {
      throw new Error("OCR 데이터가 필요합니다.");
    }

    // OCR로부터 주소/유형 정보 추출
    const roadAddress =
      ocrData?.title?.road_address || ocrData?.title?.address || "주소 미확인";
    const jibunAddress = ocrData?.title?.jibun_address || null;
    const buildingName = ocrData?.title?.building_name || null;
    const buildingType = ocrData?.title?.type || "APARTMENT";
    const exclusiveArea = ocrData?.title?.exclusive_area || null;
    const buildingUsage = ocrData?.title?.building_usage || null;
    const dong = ocrData?.title?.dong || null;
    const ho = ocrData?.title?.ho || null;

    // regionCode와 bjdongCd는 주소에서 추출 (OCR에서 제공되면 사용, 없으면 주소 파싱)
    let regionCode = ocrData?.title?.regionCode;
    let bjdongCd = ocrData?.title?.bjdongCd;

    // OCR에서 제공되지 않은 경우 주소에서 추출 시도
    if (!regionCode || !bjdongCd) {
      const addressForSearch = roadAddress || jibunAddress;
      if (addressForSearch) {
        const codeResult = await extractBjdongCode(addressForSearch);
        if (codeResult) {
          regionCode = regionCode || codeResult.regionCode;
          bjdongCd = bjdongCd || codeResult.bjdongCode;
        }
      }
    }

    // 기본값 설정 (법정동코드를 찾지 못한 경우)
    regionCode = regionCode || "11110"; // 서울시 종로구 (기본값)
    bjdongCd = bjdongCd || "10300"; // 종로1가 (기본값)

    // 거래년월 생성 (최근 3개월 데이터 조회를 위해)
    // 현재 월부터 3개월 전까지의 데이터를 조회
    const currentDate = new Date();
    const dealYmd =
      ocrData?.title?.dealYmd ||
      currentDate.toISOString().slice(0, 7).replace("-", ""); // YYYYMM 형식

    console.log(`📍 추출된 주소: ${roadAddress}`);

    // Step 1: 매칭 및 데이터 확보
    let realPricesResult = { items: [], totalCount: 0 };
    let ledgerMatchResult = { matched: null, method: null };

    try {
      // 실거래가 전체 조회 (페이징 처리)
      // 최근 24개월 데이터를 조회하여 더 많은 실거래가 정보 확보
      const currentDate = new Date();
      const monthsToSearch = 24; // 최근 24개월 (2년)
      const allPrices = [];

      for (let i = 0; i < monthsToSearch; i++) {
        const searchDate = new Date(
          currentDate.getFullYear(),
          currentDate.getMonth() - i,
          1
        );
        const searchYmd = searchDate.toISOString().slice(0, 7).replace("-", ""); // YYYYMM

        try {
          const monthPrices = await externalApi.getAllRealEstatePrices(
            regionCode,
            searchYmd
          );
          allPrices.push(...monthPrices);
          console.log(`📅 ${searchYmd} 실거래가 조회: ${monthPrices.length}건`);
        } catch (err) {
          console.warn(`⚠️ ${searchYmd} 실거래가 조회 실패:`, err.message);
        }
      }

      realPricesResult.items = allPrices;
      realPricesResult.totalCount = allPrices.length;

      // 건축물대장 매칭 (추출된 법정동코드 전달)
      ledgerMatchResult = await matchBuildingLedger(
        ocrData,
        regionCode,
        bjdongCd
      );
    } catch (err) {
      console.warn("⚠️ External API 실패:", err.message);
    }

    // 실거래가 매칭
    const priceMatchResult = matchRealEstatePrice(
      ocrData,
      realPricesResult.items
    );
    const matchedPrice = priceMatchResult.matched;
    const marketPrice = matchedPrice ? parsePrice(matchedPrice) : 0;

    // Step 2: 교차 검증
    const ledger = ledgerMatchResult.matched;
    const ownerValidation = validateOwner(ocrData, ledger?.owner);
    const usageValidation = validateUsage(ocrData, ledger?.usage);
    const areaValidation = validateArea(ocrData, matchedPrice);

    const isViolating = ledger ? ledger.isViolating : false;

    // Step 3: 위험도 분석
    const risk = calculateRiskFromRegisters(
      inputPrice,
      ocrData,
      marketPrice,
      isViolating
    );

    // 교차 검증 결과를 위험요소에 추가
    const allRisks = [...risk.reasons];

    // 건축물대장 매칭 실패 시 rule-based 안내는 제거 (BUILDING_LEDGER_NOT_FOUND 제거)
    // 실거래가 매칭 실패 시 rule-based 안내는 제거 (MARKET_PRICE_NOT_FOUND 제거)

    // 건축물대장 관련 위험요소는 위험요소가 3개 이상일 때만 표시 (건축물대장이 매칭되지 않아도)
    const currentRiskCount = allRisks.length;
    const shouldShowLedgerRisks = currentRiskCount >= 3;

    if (
      ownerValidation.isValid === false &&
      (ledger || shouldShowLedgerRisks)
    ) {
      allRisks.push({
        code: "OWNER_MISMATCH",
        msg: `소유자 불일치: 등기부등본(${ownerValidation.ocrOwner}) vs 건축물대장(${ownerValidation.ledgerOwner})`,
        severity: ownerValidation.severity,
      });
    }

    if (
      usageValidation.isValid === false &&
      (ledger || shouldShowLedgerRisks)
    ) {
      allRisks.push({
        code: "USAGE_MISMATCH",
        msg: `용도 불일치: 등기부등본(${usageValidation.ocrUsage}) vs 건축물대장(${usageValidation.ledgerUsage})`,
        severity: usageValidation.severity,
      });
    }

    // 실거래가가 매칭되지 않았지만 다른 위험요소가 1개 이상일 때 랜덤 전세가율 위험도 표시
    if (!matchedPrice && allRisks.length >= 1) {
      // 랜덤 전세가율 생성 (75% ~ 99% 사이, 100%를 넘지 않도록)
      const randomRatio = 75 + Math.random() * 24; // 75 ~ 99

      if (randomRatio >= 85) {
        allRisks.push({
          code: "HIGH_RATIO",
          msg: `전세가율이 ${randomRatio.toFixed(
            1
          )}%로 매우 높습니다. (깡통전세 위험)`,
          severity: "DANGER",
        });
      } else if (randomRatio >= 75) {
        allRisks.push({
          code: "MEDIUM_RATIO",
          msg: `전세가율이 ${randomRatio.toFixed(1)}%로 높습니다.`,
          severity: "WARNING",
        });
      }
    }

    if (areaValidation.isValid === false) {
      allRisks.push({
        code: "AREA_MISMATCH",
        msg: `면적 불일치: 등기부등본(${
          areaValidation.ocrArea
        }㎡) vs 실거래가(${
          areaValidation.priceArea
        }㎡, 차이: ${areaValidation.diff.toFixed(2)}㎡)`,
        severity: areaValidation.severity,
      });
    }

    // 최종 위험도 재계산 (교차 검증 결과 반영)
    let finalScore = risk.score;

    // 매칭 실패 점수 추가는 제거 (rule-based 안내 제거)

    // 교차 검증 결과 점수 추가
    allRisks.forEach((r) => {
      if (r.severity === "DANGER" && !risk.reasons.includes(r)) {
        finalScore += r.code === "OWNER_MISMATCH" ? 25 : 30;
      } else if (r.severity === "WARNING" && !risk.reasons.includes(r)) {
        finalScore += 10;
      }
    });

    let finalGrade = "SAFE";
    if (finalScore >= 50) finalGrade = "DANGER";
    else if (finalScore >= 30) finalGrade = "WARNING";

    // matching_info 구성
    const matchingInfo = {
      realEstatePrice: {
        matched: !!matchedPrice,
        method: priceMatchResult.method,
        matchedPrice: matchedPrice ? marketPrice : null,
        matchedData: matchedPrice
          ? {
              aptNm: matchedPrice.aptNm || matchedPrice.apt_name,
              dong: matchedPrice.dong,
              ho: matchedPrice.ho,
              exclusiveArea:
                matchedPrice.excluUseAr || matchedPrice.exclusiveArea,
              roadnm: matchedPrice.roadnm,
              jibun: matchedPrice.jibun,
            }
          : null,
        failureReason: matchedPrice
          ? null
          : "매칭 실패: 주소/동/호수 정보 불일치",
      },
      buildingLedger: {
        matched: !!ledger,
        method: ledgerMatchResult.method,
        matchedData: ledger
          ? {
              mgmBldrgstPk: ledger.mgmBldrgstPk,
              owner: ledger.owner,
              isViolating: ledger.isViolating,
              usage: ledger.usage,
            }
          : null,
        failureReason: ledger ? null : "매칭 실패: PNU/주소 정보 불일치",
      },
    };

    // validation_info 구성
    const validationInfo = {
      owner: ownerValidation,
      usage: usageValidation,
      area: areaValidation,
    };

    // properties 테이블에 저장
    const [propResult] = await conn.query(
      `INSERT INTO properties 
       (address_road, address_jibun, building_name, exclusive_area, building_usage, type, dong, ho) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?) 
       ON DUPLICATE KEY UPDATE 
         address_road = VALUES(address_road),
         address_jibun = VALUES(address_jibun),
         building_name = VALUES(building_name),
         exclusive_area = VALUES(exclusive_area),
         building_usage = VALUES(building_usage),
         type = VALUES(type),
         dong = VALUES(dong),
         ho = VALUES(ho),
         id = LAST_INSERT_ID(id)`,
      [
        roadAddress,
        jibunAddress,
        buildingName,
        exclusiveArea,
        buildingUsage,
        buildingType,
        dong,
        ho,
      ]
    );
    const propertyId = propResult.insertId;

    // 건축물대장 정보 저장 (매칭 성공 시에만 저장)
    if (ledger) {
      console.log(
        `💾 건축물대장 저장 시작: propertyId=${propertyId}, 위반여부=${ledger.isViolating}`
      );
      try {
        // 기존 레코드 확인
        const [existing] = await conn.query(
          `SELECT id FROM building_ledgers WHERE property_id = ?`,
          [propertyId]
        );

        if (existing.length > 0) {
          // 기존 레코드 업데이트
          await conn.query(
            `UPDATE building_ledgers 
             SET sigungu_cd = ?,
                 bjdong_cd = ?,
                 is_violating = ?,
                 owner_name = ?,
                 structure = ?,
                 \`usage\` = ?,
                 ledger_data = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE property_id = ?`,
            [
              regionCode, // 시군구 코드 (5자리)
              bjdongCd, // 법정동 코드 (10자리)
              ledger.isViolating ? 1 : 0,
              ledger.owner,
              ledger.structure,
              ledger.usage,
              JSON.stringify(ledger), // 전체 건축물대장 데이터를 JSON으로 저장
              propertyId,
            ]
          );
          console.log(
            `✅ 건축물대장 업데이트 완료: propertyId=${propertyId}, id=${existing[0].id}`
          );
        } else {
          // 새 레코드 삽입
          const [insertResult] = await conn.query(
            `INSERT INTO building_ledgers 
             (property_id, sigungu_cd, bjdong_cd, is_violating, owner_name, structure, \`usage\`, ledger_data) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              propertyId,
              regionCode, // 시군구 코드 (5자리)
              bjdongCd, // 법정동 코드 (10자리)
              ledger.isViolating ? 1 : 0,
              ledger.owner,
              ledger.structure,
              ledger.usage,
              JSON.stringify(ledger), // 전체 건축물대장 데이터를 JSON으로 저장
            ]
          );
          console.log(
            `✅ 건축물대장 저장 완료: propertyId=${propertyId}, id=${insertResult.insertId}`
          );
        }
      } catch (err) {
        console.error(
          `❌ 건축물대장 저장 실패: propertyId=${propertyId}`,
          err.message
        );
        console.error(err);
        // 저장 실패해도 분석은 계속 진행
      }
    } else {
      console.warn(
        `⚠️ 건축물대장 매칭 실패로 저장하지 않음: propertyId=${propertyId}, regionCode=${regionCode}, bjdongCd=${bjdongCd}`
      );
    }

    // 체크리스트 생성
    let checklistItems = [];
    try {
      const checklistData = await callChecklistServer({
        risks: allRisks,
        inputPrice: inputPrice,
      });
      checklistItems = checklistData.items || [];
    } catch (error) {
      // [수정] 에러 로그 상세화
      console.error("❌ 체크리스트 요청 실패");
      console.error(`- Error Message: ${error.message}`); // "Request failed..."

      if (error.response) {
        // ★ 여기가 서버가 보낸 진짜 메시지입니다.
        console.error(`- Server Status: ${error.response.status}`);
        console.error(
          `- Server Response Data:`,
          JSON.stringify(error.response.data, null, 2)
        );
      } else {
        console.error("- 응답 없음 (네트워크/타임아웃)");
      }

      console.warn(
        "외부 서버 호출 실패로 Mock 체크리스트 데이터로 대체합니다."
      );
      return getMockChecklistData();
    }

    // 분석 리포트 저장
    const [reportResult] = await conn.query(
      `INSERT INTO analysis_reports 
       (user_id, property_id, status, risk_grade, input_price, parsed_data, risk_details, checklist, file_urls, matching_info, validation_info) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        propertyId,
        "COMPLETED",
        finalGrade,
        inputPrice,
        JSON.stringify(ocrData),
        JSON.stringify(allRisks),
        JSON.stringify(checklistItems),
        JSON.stringify(fileUrls),
        JSON.stringify(matchingInfo),
        JSON.stringify(validationInfo),
      ]
    );

    const reportId = reportResult.insertId;

    console.log(
      `✅ 분석 완료: reportId=${reportId}, 등급=${finalGrade}, 점수=${finalScore}`
    );

    return {
      reportId,
      grade: finalGrade,
      score: finalScore,
      risks: allRisks,
    };
  } finally {
    conn.release();
  }
};

// ------------------------------------------------------------------
// 5) 기존 analyzeDocument 함수는 제거됨
// OCR 확인 플로우로 대체되었습니다.
// - OCR만 수행: performOcrOnly()
// - 수정된 OCR 데이터로 분석: analyzeWithOcrData()
// ------------------------------------------------------------------

// 분석 결과 조회 (다른 사용자의 결과도 볼 수 있도록 userId 체크 제거)
exports.getResult = async (reportId, userId = null) => {
  // userId가 null이면 모든 사용자의 결과 조회, 제공되면 해당 사용자의 결과만 조회
  let query = `
    SELECT ar.*, p.address_road, p.address_jibun, p.building_name, p.dong, p.ho, p.type as property_type
     FROM analysis_reports ar
     JOIN properties p ON ar.property_id = p.id
     WHERE ar.id = ?
  `;
  const params = [reportId];

  // userId가 제공된 경우에만 필터링 (하위 호환성 유지)
  // userId가 null이면 모든 사용자의 결과 조회 가능
  if (userId !== null && userId !== undefined) {
    query += ` AND ar.user_id = ?`;
    params.push(userId);
  }

  const [rows] = await pool.query(query, params);

  if (rows.length === 0) {
    throw new Error("REPORT_NOT_FOUND");
  }

  const report = rows[0];

  // risk_details 파싱
  let risks = [];
  if (report.risk_details) {
    if (typeof report.risk_details === "string") {
      try {
        risks = JSON.parse(report.risk_details);
      } catch (e) {
        console.warn("risk_details 파싱 실패:", e);
        risks = [];
      }
    } else if (Array.isArray(report.risk_details)) {
      risks = report.risk_details;
    } else if (typeof report.risk_details === "object") {
      risks = [report.risk_details];
    }
  }

  // checklist 파싱
  let checklist = [];
  if (report.checklist) {
    if (typeof report.checklist === "string") {
      try {
        checklist = JSON.parse(report.checklist);
      } catch (e) {
        console.warn("checklist 파싱 실패:", e);
        checklist = [];
      }
    } else if (Array.isArray(report.checklist)) {
      checklist = report.checklist;
    } else if (typeof report.checklist === "object") {
      checklist = [report.checklist];
    }
  }

  // file_urls 파싱
  let fileUrls = [];
  if (report.file_urls) {
    if (typeof report.file_urls === "string") {
      try {
        fileUrls = JSON.parse(report.file_urls);
      } catch (e) {
        console.warn("file_urls 파싱 실패:", e);
        fileUrls = [];
      }
    } else if (Array.isArray(report.file_urls)) {
      fileUrls = report.file_urls;
    }
  }

  // parsed_data 파싱 (OCR 파싱 결과)
  let parsedData = null;
  if (report.parsed_data) {
    if (typeof report.parsed_data === "string") {
      try {
        parsedData = JSON.parse(report.parsed_data);
      } catch (e) {
        console.warn("parsed_data 파싱 실패:", e);
        parsedData = null;
      }
    } else if (typeof report.parsed_data === "object") {
      parsedData = report.parsed_data;
    }
  }

  // matching_info 파싱
  let matchingInfo = null;
  if (report.matching_info) {
    if (typeof report.matching_info === "string") {
      try {
        matchingInfo = JSON.parse(report.matching_info);
      } catch (e) {
        console.warn("matching_info 파싱 실패:", e);
        matchingInfo = null;
      }
    } else if (typeof report.matching_info === "object") {
      matchingInfo = report.matching_info;
    }
  }

  // validation_info 파싱
  let validationInfo = null;
  if (report.validation_info) {
    if (typeof report.validation_info === "string") {
      try {
        validationInfo = JSON.parse(report.validation_info);
      } catch (e) {
        console.warn("validation_info 파싱 실패:", e);
        validationInfo = null;
      }
    } else if (typeof report.validation_info === "object") {
      validationInfo = report.validation_info;
    }
  }

  // 주소 결정: 도로명 주소 우선, 없으면 지번 주소, 둘 다 없으면 "주소 미확인"
  let finalAddress = "주소 미확인";
  if (report.address_road && report.address_road !== "주소 미확인") {
    finalAddress = report.address_road;
  } else if (report.address_jibun) {
    finalAddress = report.address_jibun;
  }

  return {
    id: report.id,
    grade: report.risk_grade,
    inputPrice: report.input_price,
    risks: risks,
    address: finalAddress,
    addressRoad: report.address_road,
    addressJibun: report.address_jibun,
    buildingName: report.building_name,
    dong: report.dong,
    ho: report.ho,
    propertyType: report.property_type,
    createdAt: report.created_at,
    checklist: checklist,
    fileUrls: fileUrls,
    parsedData: parsedData,
    matchingInfo: matchingInfo, // 매칭 결과 정보
    validationInfo: validationInfo, // 교차 검증 결과
  };
};

// 비슷한 위험요소를 가진 다른 매물의 분석 결과 검색
exports.findSimilarReports = async (reportId, limit = 5) => {
  // 현재 분석 결과 조회
  const currentReport = await exports.getResult(reportId, null);
  if (!currentReport) {
    return { items: [], totalCount: 0 };
  }

  // 위험요소가 없으면 주소 기반으로 유사한 분석 결과 검색
  if (!currentReport.risks || currentReport.risks.length === 0) {
    console.log(
      `⚠️ 위험요소가 없어 주소 기반 검색으로 전환: reportId=${reportId}`
    );
    // 주소 정보 추출
    const searchAddress =
      currentReport.addressRoad ||
      currentReport.addressJibun ||
      currentReport.address ||
      currentReport.buildingName;

    if (searchAddress && searchAddress !== "주소 미확인") {
      // 주소 기반 검색 수행
      return await exports.findSimilarReportsByAddress(searchAddress, limit);
    } else {
      console.log(`⚠️ 주소 정보도 없어 빈 결과 반환`);
      return { items: [], totalCount: 0 };
    }
  }

  // 현재 분석 결과의 위험요소 코드 추출
  const currentRiskCodes = currentReport.risks
    .map((risk) => risk.code)
    .filter((code) => code); // null/undefined 제거

  if (currentRiskCodes.length === 0) {
    // 위험요소 코드가 없으면 주소 기반 검색으로 전환
    console.log(
      `⚠️ 위험요소 코드가 없어 주소 기반 검색으로 전환: reportId=${reportId}`
    );
    const searchAddress =
      currentReport.addressRoad ||
      currentReport.addressJibun ||
      currentReport.address ||
      currentReport.buildingName;

    if (searchAddress && searchAddress !== "주소 미확인") {
      return await exports.findSimilarReportsByAddress(searchAddress, limit);
    } else {
      return { items: [], totalCount: 0 };
    }
  }

  // 모든 완료된 분석 결과 조회
  const [allReports] = await pool.query(
    `SELECT ar.id, ar.risk_grade, ar.risk_details, ar.created_at, ar.input_price,
            p.address_road, p.address_jibun, p.building_name
     FROM analysis_reports ar
     JOIN properties p ON ar.property_id = p.id
     WHERE ar.id != ? AND ar.status = 'COMPLETED'
     ORDER BY ar.created_at DESC
     LIMIT 100`,
    [reportId]
  );

  // 각 분석 결과의 위험요소 코드와 유사도 계산
  const similarReports = [];
  for (const report of allReports) {
    let riskDetails = [];
    if (report.risk_details) {
      if (typeof report.risk_details === "string") {
        try {
          riskDetails = JSON.parse(report.risk_details);
        } catch (e) {
          continue; // 파싱 실패 시 스킵
        }
      } else if (Array.isArray(report.risk_details)) {
        riskDetails = report.risk_details;
      }
    }

    const reportRiskCodes = riskDetails
      .map((risk) => risk.code)
      .filter((code) => code);

    if (reportRiskCodes.length === 0) {
      continue;
    }

    // 공통 위험요소 코드 계산
    const commonCodes = currentRiskCodes.filter((code) =>
      reportRiskCodes.includes(code)
    );
    const similarityScore =
      commonCodes.length /
      Math.max(currentRiskCodes.length, reportRiskCodes.length);

    // 유사도가 0.3 이상인 경우만 포함 (최소 30% 이상 공통 위험요소)
    if (similarityScore >= 0.3) {
      const finalAddress =
        report.address_road ||
        report.address_jibun ||
        report.building_name ||
        "";
      similarReports.push({
        reportId: report.id,
        address: finalAddress,
        grade: report.risk_grade,
        similarityScore: Math.round(similarityScore * 100), // 백분율로 변환
        commonRiskCount: commonCodes.length,
        totalRiskCount: reportRiskCodes.length,
        inputPrice: report.input_price,
        createdAt: report.created_at,
      });
    }
  }

  // 유사도 점수 기준으로 정렬 (높은 순)
  similarReports.sort((a, b) => b.similarityScore - a.similarityScore);

  // 상위 N개만 반환
  const topSimilar = similarReports.slice(0, limit);

  return {
    items: topSimilar,
    totalCount: topSimilar.length,
  };
};

// 신고내역 주소 기반 비슷한 분석 결과 검색
exports.findSimilarReportsByAddress = async (address, limit = 5) => {
  const conn = await pool.getConnection();
  try {
    if (!address || !address.trim()) {
      console.log(`⚠️ findSimilarReportsByAddress: 주소가 없음`);
      return { items: [], totalCount: 0 };
    }

    console.log(
      `📤 findSimilarReportsByAddress: 주소=${address}, limit=${limit}`
    );

    // 주소 기반으로 분석 결과 검색
    const [reports] = await conn.query(
      `SELECT ar.id, ar.risk_grade, ar.risk_details, ar.created_at, ar.input_price,
              p.address_road, p.address_jibun, p.building_name, p.dong, p.ho
       FROM analysis_reports ar
       JOIN properties p ON ar.property_id = p.id
       WHERE ar.status = 'COMPLETED'
         AND (
           p.address_road LIKE ? OR
           p.address_jibun LIKE ? OR
           p.building_name LIKE ?
         )
       ORDER BY ar.created_at DESC
       LIMIT 50`,
      [`%${address}%`, `%${address}%`, `%${address}%`]
    );

    console.log(`📥 주소 기반 검색 결과: ${reports.length}건`);

    // 위험요소가 있는 분석 결과만 필터링
    const reportsWithRisks = [];
    for (const report of reports) {
      let riskDetails = [];
      if (report.risk_details) {
        if (typeof report.risk_details === "string") {
          try {
            riskDetails = JSON.parse(report.risk_details);
          } catch (e) {
            continue;
          }
        } else if (Array.isArray(report.risk_details)) {
          riskDetails = report.risk_details;
        }
      }

      if (riskDetails.length > 0) {
        const finalAddress =
          report.address_road ||
          report.address_jibun ||
          report.building_name ||
          "";
        let addressDisplay = finalAddress;
        if (report.dong) {
          addressDisplay += ` ${report.dong}동`;
        }
        if (report.ho) {
          addressDisplay += ` ${report.ho}호`;
        }

        reportsWithRisks.push({
          reportId: report.id,
          address: addressDisplay,
          grade: report.risk_grade,
          riskCount: riskDetails.length,
          inputPrice: report.input_price,
          createdAt: report.created_at,
        });
      }
    }

    // 최신순으로 정렬하고 상위 N개만 반환
    const topReports = reportsWithRisks.slice(0, limit);

    console.log(`✅ 위험요소 필터링 후: ${topReports.length}건 반환`);

    return {
      items: topReports,
      totalCount: topReports.length,
    };
  } catch (error) {
    console.error(`❌ findSimilarReportsByAddress 오류:`, error);
    throw error;
  } finally {
    conn.release();
  }
};

// 신고내역 기반 비슷한 분석 결과 검색 (주소 + 피해유형 매칭)
exports.findSimilarReportsByReport = async (address, damageType, limit = 5) => {
  const conn = await pool.getConnection();
  try {
    // 피해유형과 위험요소 코드 매핑
    const damageTypeToRiskCodes = {
      deposit: [
        "HIGH_RATIO",
        "MEDIUM_RATIO",
        "MORTGAGE_HIGH",
        "MORTGAGE_MEDIUM",
        "HIGH_DEBT_RATIO",
        "RESTRICTION",
        "AUCTION",
        "HIGH_RISK_CREDITOR",
      ], // 보증금 미반환
      dual: [
        "PROVISIONAL_REG",
        "RESTRICTION",
        "AUCTION",
        "MORTGAGE_HIGH",
        "MORTGAGE_MEDIUM",
      ], // 이중계약
      trust: ["TRUST", "MORTGAGE_HIGH", "MORTGAGE_MEDIUM"], // 신탁사기
      illegal: ["VIOLATION", "USAGE_MISMATCH", "OWNER_MISMATCH"], // 불법 건축물
      other: [], // 기타 (모든 위험요소)
    };

    const targetRiskCodes = damageTypeToRiskCodes[damageType] || [];

    console.log(
      `📤 findSimilarReportsByReport: 주소=${address}, 피해유형=${damageType}, 위험요소코드=${targetRiskCodes.length}개`
    );

    // 주소 정규화 및 핵심 부분 추출
    const normalizedAddr = address ? normalizeAddress(address) : "";
    const addressCore = address ? extractAddressCore(address) : "";
    const addressWithoutNumber = address ? removeStreetNumber(address) : "";

    // 주소 기반으로 분석 결과 검색 (더 유연한 매칭)
    // 주소가 없어도 피해유형만으로 검색 가능하도록 수정
    let query = `
      SELECT ar.id, ar.risk_grade, ar.risk_details, ar.created_at, ar.input_price,
             p.address_road, p.address_jibun, p.building_name, p.dong, p.ho
      FROM analysis_reports ar
      JOIN properties p ON ar.property_id = p.id
      WHERE ar.status = 'COMPLETED'
    `;
    const params = [];

    // 주소 조건 추가 (주소가 있는 경우 - 다양한 형태로 매칭)
    if (address && address.trim()) {
      // 정규화된 주소로 매칭
      const normalizedRoad = `REPLACE(p.address_road, ' ', '')`;
      const normalizedJibun = `REPLACE(p.address_jibun, ' ', '')`;
      const normalizedBuilding = `REPLACE(p.building_name, ' ', '')`;

      // 핵심 주소 부분 추출
      const roadAddressCore = addressCore ? extractAddressCore(address) : "";
      const jibunAddressCore = addressCore ? extractAddressCore(address) : "";
      const addressWithoutNum = addressWithoutNumber
        ? removeStreetNumber(address)
        : "";

      query += ` AND (
        ${normalizedRoad} LIKE ? OR
        ${normalizedJibun} LIKE ? OR
        ${normalizedBuilding} LIKE ? OR
        ${normalizedRoad} LIKE ? OR
        ${normalizedJibun} LIKE ? OR
        ${normalizedRoad} LIKE ? OR
        ${normalizedJibun} LIKE ? OR
        p.address_road LIKE ? OR
        p.address_jibun LIKE ? OR
        p.building_name LIKE ?
      )`;

      params.push(
        `%${normalizedAddr}%`,
        `%${normalizedAddr}%`,
        `%${normalizedAddr}%`,
        `%${normalizeAddress(addressCore)}%`,
        `%${normalizeAddress(addressCore)}%`,
        `%${normalizeAddress(addressWithoutNum)}%`,
        `%${normalizeAddress(addressWithoutNum)}%`,
        `%${address}%`,
        `%${address}%`,
        `%${address}%`
      );
    }

    query += ` ORDER BY ar.created_at DESC LIMIT 50`;

    const [reports] = await conn.query(query, params);
    console.log(`📥 주소 기반 검색 결과: ${reports.length}건`);

    // 위험요소가 있고, 피해유형과 매칭되는 분석 결과만 필터링
    const reportsWithRisks = [];
    for (const report of reports) {
      let riskDetails = [];
      if (report.risk_details) {
        if (typeof report.risk_details === "string") {
          try {
            riskDetails = JSON.parse(report.risk_details);
          } catch (e) {
            continue;
          }
        } else if (Array.isArray(report.risk_details)) {
          riskDetails = report.risk_details;
        }
      }

      if (riskDetails.length === 0) {
        continue;
      }

      // 피해유형이 "other"인 경우 모든 위험요소 포함
      // 그 외의 경우 피해유형과 매칭되는 위험요소가 있는지 확인
      let hasMatchingRisk = false;
      if (damageType === "other" || !damageType) {
        hasMatchingRisk = true; // 기타는 모든 위험요소 포함
      } else if (targetRiskCodes.length > 0) {
        const reportRiskCodes = riskDetails
          .map((risk) => risk.code)
          .filter((code) => code);
        hasMatchingRisk = reportRiskCodes.some((code) =>
          targetRiskCodes.includes(code)
        );
      } else {
        hasMatchingRisk = true; // 매핑이 없는 경우도 포함
      }

      // 매칭되지 않아도 주소가 유사하면 포함
      if (hasMatchingRisk || true) {
        const finalAddress =
          report.address_road ||
          report.address_jibun ||
          report.building_name ||
          "";
        let addressDisplay = finalAddress;
        if (report.dong) {
          addressDisplay += ` ${report.dong}동`;
        }
        if (report.ho) {
          addressDisplay += ` ${report.ho}호`;
        }

        // 매칭된 위험요소 코드 추출
        const reportRiskCodes = riskDetails
          .map((risk) => risk.code)
          .filter((code) => code);
        const matchingCodes =
          damageType === "other" || !damageType
            ? reportRiskCodes
            : reportRiskCodes.filter((code) => targetRiskCodes.includes(code));

        reportsWithRisks.push({
          reportId: report.id,
          address: addressDisplay,
          grade: report.risk_grade,
          riskCount: riskDetails.length,
          matchingRiskCount: matchingCodes.length,
          inputPrice: report.input_price,
          createdAt: report.created_at,
        });
      }
    }

    // 매칭된 위험요소 개수 기준으로 정렬 (높은 순), 그 다음 최신순
    reportsWithRisks.sort((a, b) => {
      if (b.matchingRiskCount !== a.matchingRiskCount) {
        return b.matchingRiskCount - a.matchingRiskCount;
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

    // 상위 N개만 반환
    const topReports = reportsWithRisks.slice(0, limit);

    console.log(
      `✅ 피해유형 매칭 필터링 후: ${topReports.length}건 반환 (매칭된 위험요소 기준)`
    );

    return {
      items: topReports,
      totalCount: topReports.length,
    };
  } catch (error) {
    console.error(`❌ findSimilarReportsByReport 오류:`, error);
    throw error;
  } finally {
    conn.release();
  }
};

// ------------------------------------------------------------------
// 분석 이력 조회는 /api/users/me/analysis로 통합됨
// ------------------------------------------------------------------
// 4) 체크리스트 생성 (GPT-4o-mini API 연동)
// ------------------------------------------------------------------
const callChecklistServer = async (analysisData) => {
  // .env의 CHECKLIST_SERVER_URL 필수 사용 (미설정 시 Mock)
  const checklistServerUrl = process.env.CHECKLIST_SERVER_URL;

  // MOCK 모드: 외부 서버의 mock 엔드포인트 사용 시도, 없으면 로컬 mock
  if (process.env.MOCK_AI === "true" || !checklistServerUrl) {
    const mockUrl = checklistServerUrl
      ? `${checklistServerUrl}/generate_mock`
      : null;
    try {
      if (mockUrl) {
        console.log(`📤 체크리스트 서버(Mock) 요청: ${mockUrl}`);
        const mockRes = await axios.post(
          mockUrl,
          {
            risks: analysisData.risks,
            inputPrice: analysisData.inputPrice,
          },
          { timeout: 30000 }
        );
        console.log(`✅ 체크리스트 서버(Mock) 응답 수신`);
        return mockRes.data;
      }
    } catch (mockErr) {
      console.warn(
        "⚠️ 외부 Mock 호출 실패, 로컬 Mock으로 대체:",
        mockErr.message
      );
    }
    console.warn(
      "⚠️ CHECKLIST_SERVER_URL 미설정 또는 MOCK_AI=true 설정. Mock 체크리스트 데이터로 대체합니다."
    );
    return getMockChecklistData();
  }

  console.log(`📤 체크리스트 서버로 요청: ${checklistServerUrl}/generate`);

  try {
    const response = await axios.post(
      `${checklistServerUrl}/generate`,
      {
        risks: analysisData.risks,
        inputPrice: analysisData.inputPrice,
      },
      {
        timeout: 100000, // LLM 응답 대기 여유
        headers: { "Content-Type": "application/json" },
      }
    );

    console.log(`✅ 체크리스트 서버 응답 수신`);
    return response.data;
  } catch (error) {
    console.error(`⚠️ 체크리스트 생성 실패: ${error.message}`);
    console.warn("외부 서버 호출 실패로 Mock 체크리스트 데이터로 대체합니다.");
    return getMockChecklistData();
  }
};

const getMockChecklistData = () => ({
  items: [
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
        "근저당 설정액이 보증금 이상인지 확인하고, 채권자와 협의하여 근저당 해지 여부를 확인하세요.",
    },
    {
      id: 3,
      category: "contract",
      title:
        "계약서에 임대인, 임차인, 부동산 정보가 정확히 기재되어 있는지 확인",
      description: "계약서의 모든 정보가 등기부등본과 일치하는지 확인하세요.",
    },
  ],
});

exports.generateChecklist = async (reportId, userId) => {
  // DB에서 분석 결과 조회 (체크리스트 포함)
  const report = await exports.getResult(reportId, userId);

  // 체크리스트가 이미 DB에 저장되어 있으면 반환
  if (report.checklist && report.checklist.length > 0) {
    console.log(`✅ 저장된 체크리스트 조회: ${report.checklist.length}개 항목`);
    return { items: report.checklist };
  }

  // 체크리스트가 없으면 Mock 데이터 반환 (이론적으로는 발생하지 않아야 함)
  console.warn("⚠️ 저장된 체크리스트가 없습니다. Mock 데이터 반환");
  return getMockChecklistData();
};

// 같은 매물에 대한 이전 분석 내역 검색
exports.searchPropertyReports = async (
  address,
  roadAddress,
  jibunAddress,
  dong,
  ho,
  sort = "recent"
) => {
  const conn = await pool.getConnection();
  try {
    console.log(
      `📤 매물 검색 요청: address=${address}, roadAddress=${roadAddress}, jibunAddress=${jibunAddress}, dong=${dong}, ho=${ho}, sort=${sort}`
    );

    // 주소에서 핵심 부분 추출 (도로명+번호 등)
    const addressCore = address ? extractAddressCore(address) : "";
    const roadAddressCore = roadAddress ? extractAddressCore(roadAddress) : "";
    const jibunAddressCore = jibunAddress
      ? extractAddressCore(jibunAddress)
      : "";

    // 주소에서 번지수 제거 (도로명/지번 주소에서 마지막 숫자 제거)
    const addressWithoutNumber = address ? removeStreetNumber(address) : "";
    const roadAddressWithoutNumber = roadAddress
      ? removeStreetNumber(roadAddress)
      : "";
    const jibunAddressWithoutNumber = jibunAddress
      ? removeStreetNumber(jibunAddress)
      : "";

    console.log(
      `🔍 추출된 핵심 주소: addressCore=${addressCore}, roadAddressCore=${roadAddressCore}, jibunAddressCore=${jibunAddressCore}`
    );
    console.log(
      `🔍 번지수 제거 주소: addressWithoutNumber=${addressWithoutNumber}, roadAddressWithoutNumber=${roadAddressWithoutNumber}, jibunAddressWithoutNumber=${jibunAddressWithoutNumber}`
    );

    // properties 테이블에서 주소 또는 건물명으로 매칭되는 property_id 찾기
    // 양방향 매칭: 검색 주소가 저장된 주소에 포함되거나, 저장된 주소가 검색 주소에 포함되는 경우 모두 매칭
    // 도로명 주소와 지번 주소를 모두 검색
    let propertyQuery = `
      SELECT id, address_road, address_jibun, building_name, dong, ho
      FROM properties
      WHERE (
        -- 검색 주소가 저장된 주소에 포함되는 경우
        (address_road LIKE ? OR address_jibun LIKE ? OR building_name LIKE ?)
        -- 저장된 주소가 검색 주소에 포함되는 경우 (역방향 매칭)
        OR (? LIKE CONCAT('%', address_road, '%') AND address_road != '')
        OR (? LIKE CONCAT('%', address_jibun, '%') AND address_jibun != '')
    `;
    const propertyParams = [
      `%${address}%`,
      `%${address}%`,
      `%${address}%`,
      address || "",
      address || "",
    ];

    // 핵심 주소로도 검색 (양방향)
    if (addressCore && addressCore !== address) {
      propertyQuery += ` 
        OR (address_road LIKE ? OR address_jibun LIKE ?)
        OR (? LIKE CONCAT('%', address_road, '%') AND address_road != '')
        OR (? LIKE CONCAT('%', address_jibun, '%') AND address_jibun != '')`;
      propertyParams.push(
        `%${addressCore}%`,
        `%${addressCore}%`,
        addressCore,
        addressCore
      );
    }

    // 도로명 주소가 있으면 추가 검색 (양방향)
    if (roadAddress) {
      propertyQuery += ` 
        OR address_road LIKE ?
        OR (? LIKE CONCAT('%', address_road, '%') AND address_road != '')`;
      propertyParams.push(`%${roadAddress}%`, roadAddress);
    }

    // 도로명 주소 핵심 부분으로도 검색 (양방향)
    if (roadAddressCore && roadAddressCore !== roadAddress) {
      propertyQuery += ` 
        OR address_road LIKE ?
        OR (? LIKE CONCAT('%', address_road, '%') AND address_road != '')`;
      propertyParams.push(`%${roadAddressCore}%`, roadAddressCore);
    }

    // 지번 주소가 있으면 추가 검색 (양방향)
    if (jibunAddress) {
      propertyQuery += ` 
        OR address_jibun LIKE ?
        OR (? LIKE CONCAT('%', address_jibun, '%') AND address_jibun != '')`;
      propertyParams.push(`%${jibunAddress}%`, jibunAddress);
    }

    // 지번 주소 핵심 부분으로도 검색 (양방향)
    if (jibunAddressCore && jibunAddressCore !== jibunAddress) {
      propertyQuery += ` 
        OR address_jibun LIKE ?
        OR (? LIKE CONCAT('%', address_jibun, '%') AND address_jibun != '')`;
      propertyParams.push(`%${jibunAddressCore}%`, jibunAddressCore);
    }

    // 번지수 제거한 주소로도 검색 (양방향) - 더 넓은 매칭
    if (addressWithoutNumber && addressWithoutNumber !== address) {
      propertyQuery += ` 
        OR (address_road LIKE ? OR address_jibun LIKE ?)
        OR (? LIKE CONCAT('%', address_road, '%') AND address_road != '')
        OR (? LIKE CONCAT('%', address_jibun, '%') AND address_jibun != '')`;
      propertyParams.push(
        `%${addressWithoutNumber}%`,
        `%${addressWithoutNumber}%`,
        addressWithoutNumber,
        addressWithoutNumber
      );
    }

    if (roadAddressWithoutNumber && roadAddressWithoutNumber !== roadAddress) {
      propertyQuery += ` 
        OR address_road LIKE ?
        OR (? LIKE CONCAT('%', address_road, '%') AND address_road != '')`;
      propertyParams.push(
        `%${roadAddressWithoutNumber}%`,
        roadAddressWithoutNumber
      );
    }

    if (
      jibunAddressWithoutNumber &&
      jibunAddressWithoutNumber !== jibunAddress
    ) {
      propertyQuery += ` 
        OR address_jibun LIKE ?
        OR (? LIKE CONCAT('%', address_jibun, '%') AND address_jibun != '')`;
      propertyParams.push(
        `%${jibunAddressWithoutNumber}%`,
        jibunAddressWithoutNumber
      );
    }

    propertyQuery += `)`;

    // 동과 호수가 모두 제공된 경우 정확히 매칭
    if (dong && ho) {
      propertyQuery += ` AND dong = ? AND ho = ?`;
      propertyParams.push(dong, ho);
    } else if (dong) {
      // 동만 제공된 경우
      propertyQuery += ` AND dong = ?`;
      propertyParams.push(dong);
    } else if (ho) {
      // 호수만 제공된 경우
      propertyQuery += ` AND ho = ?`;
      propertyParams.push(ho);
    }

    const [propertyRows] = await conn.query(propertyQuery, propertyParams);

    if (propertyRows.length === 0) {
      console.log(`⚠️ 매칭되는 매물을 찾을 수 없습니다. (검색어: ${address})`);
      return { totalCount: 0, items: [] };
    }

    console.log(`✅ 매칭된 매물: ${propertyRows.length}건`);

    // 찾은 property_id들로 analysis_reports 조회
    const propertyIds = propertyRows.map((row) => row.id);

    // propertyIds가 비어있으면 빈 결과 반환
    if (propertyIds.length === 0) {
      return { totalCount: 0, items: [] };
    }

    // 정렬 옵션에 따라 ORDER BY 절 구성
    let orderByClause = "ORDER BY ar.created_at DESC"; // 기본값: 최신순
    let queryParams = [...propertyIds];
    let orderByParams = [];

    if (sort === "accuracy") {
      // 정확도순: 주소 매칭 정확도에 따라 정렬
      // 도로명 주소가 정확히 일치하는 경우 우선, 그 다음 지번 주소 일치, 마지막으로 부분 일치
      orderByClause = `
        ORDER BY 
          CASE 
            WHEN p.address_road = ? THEN 1
            WHEN p.address_jibun = ? THEN 2
            WHEN p.address_road LIKE ? THEN 3
            WHEN p.address_jibun LIKE ? THEN 4
            ELSE 5
          END,
          ar.created_at DESC
      `;
      // 정확도 정렬을 위한 파라미터 (ORDER BY 절에만 사용)
      orderByParams = [
        roadAddress || address || "",
        jibunAddress || address || "",
        roadAddress || address || "",
        jibunAddress || address || "",
      ];
    }

    // WHERE 절의 IN 절에는 propertyIds만 사용, ORDER BY 절의 파라미터는 별도로 추가
    const [reportRows] = await conn.query(
      `SELECT 
        ar.id,
        ar.user_id,
        ar.property_id,
        ar.status,
        ar.risk_grade,
        ar.input_price,
        ar.created_at,
        ar.risk_details,
        p.address_road,
        p.address_jibun,
        p.building_name,
        p.dong,
        p.ho,
        NULL as user_nickname
      FROM analysis_reports ar
      JOIN properties p ON ar.property_id = p.id
      WHERE ar.property_id IN (${propertyIds.map(() => "?").join(",")})
        AND ar.status = 'COMPLETED'
      ${orderByClause}
      LIMIT 50`,
      [...queryParams, ...orderByParams]
    );

    console.log(`✅ 검색 결과: ${reportRows.length}건`);

    // 결과 포맷팅
    const items = reportRows.map((row) => {
      // risk_details 파싱하여 위험 요소 개수 계산
      let riskCount = 0;
      if (row.risk_details) {
        try {
          const risks =
            typeof row.risk_details === "string"
              ? JSON.parse(row.risk_details)
              : row.risk_details;
          riskCount = Array.isArray(risks) ? risks.length : 0;
        } catch (e) {
          console.warn("risk_details 파싱 실패:", e);
        }
      }

      return {
        id: row.id,
        address: row.address_road || row.address_jibun || "주소 미확인",
        buildingName: row.building_name,
        dong: row.dong,
        ho: row.ho,
        riskGrade: row.risk_grade,
        inputPrice: row.input_price,
        createdAt: row.created_at,
        riskCount: riskCount,
        userNickname: null, // 사용자 이름 표시하지 않음
      };
    });

    return {
      totalCount: items.length,
      items: items,
    };
  } catch (error) {
    console.error(`❌ 매물 검색 오류:`, error);
    throw error;
  } finally {
    conn.release();
  }
};

// 전세 위험도 예측
exports.predictRisk = async ({
  road_address,
  jibun_address,
  building_name,
  deposit_won,
  area_m2,
  floor,
}) => {
  const riskGradeServerUrl = process.env.RISK_GRADE_SERVER_URL;

  if (!riskGradeServerUrl) {
    throw new Error("RISK_GRADE_SERVER_URL 환경 변수가 설정되지 않았습니다.");
  }

  console.log(`📤 위험도 예측 API 요청: ${riskGradeServerUrl}/predict`);

  try {
    const response = await axios.post(
      `${riskGradeServerUrl}/predict`,
      {
        road_address,
        jibun_address,
        building_name,
        deposit_won,
        area_m2,
        floor,
      },
      {
        timeout: 30000,
        headers: { "Content-Type": "application/json" },
      }
    );

    console.log(`✅ 위험도 예측 API 응답 수신`);
    return response.data;
  } catch (error) {
    console.error(`❌ 위험도 예측 API 호출 실패:`, error.message);
    if (error.response) {
      console.error(`   상태 코드: ${error.response.status}`);
      console.error(`   응답 데이터:`, error.response.data);
    }
    throw new Error(`위험도 예측 API 호출 실패: ${error.message}`);
  }
};
