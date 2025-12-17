const axios = require("axios");
const { parseXml } = require("../utils/xmlParser");
require("dotenv").config();

// 공공데이터포털 API Base URLs
const API_BASE_URLS = {
  // 실거래가 API (매매) - getRTMSDataSvcAptTrade 엔드포인트만 사용
  REAL_ESTATE: "https://apis.data.go.kr/1613000/RTMSDataSvcAptTrade",
  // 건축물대장 API
  BUILDING_REGISTRY: "https://apis.data.go.kr/1613000/BldRgstHubService",
};

// 1. 국토부 아파트 실거래가 조회 (페이징 지원)
exports.getRealEstatePrice = async (regionCode, dealYmd, pageNo = 1) => {
  try {
    // 공공데이터포털 아파트 실거래가 API (매매)
    const url = `${API_BASE_URLS.REAL_ESTATE}/getRTMSDataSvcAptTrade`;
    const serviceKey = process.env.DATA_GO_KR_KEY;

    if (!serviceKey) {
      console.warn("⚠️ DATA_GO_KR_KEY 환경변수가 설정되지 않았습니다.");
      return [];
    }

    console.log(
      `📤 실거래가 API 요청: regionCode=${regionCode}, dealYmd=${dealYmd}, pageNo=${pageNo}`
    );

    const response = await axios.get(url, {
      params: {
        serviceKey: serviceKey,
        LAWD_CD: regionCode,
        DEAL_YMD: dealYmd,
        numOfRows: 10,
        pageNo: pageNo,
      },
      timeout: 10000, // 10초 타임아웃
    });

    console.log(`📥 실거래가 API 응답 상태: ${response.status}`);

    // XML 응답 파싱
    const data = await parseXml(response.data);

    // 에러 체크
    if (
      data.response?.header?.resultCode !== "00" &&
      data.response?.header?.resultCode !== undefined
    ) {
      const resultMsg = data.response?.header?.resultMsg || "알 수 없는 오류";
      console.error(
        `❌ 실거래가 API 오류: ${data.response.header.resultCode} - ${resultMsg}`
      );
      return { items: [], totalCount: 0 };
    }

    // 데이터가 없는 경우
    if (!data.response?.body?.items) {
      console.log("⚠️ 실거래가 데이터가 없습니다.");
      return { items: [], totalCount: 0 };
    }

    // item이 없는 경우 (빈 결과)
    if (!data.response.body.items.item) {
      console.log("⚠️ 실거래가 항목이 없습니다.");
      return { items: [], totalCount: 0 };
    }

    const items = data.response.body.items.item;
    const result = Array.isArray(items) ? items : [items];
    const totalCount = parseInt(data.response.body.totalCount || "0", 10);

    console.log(
      `✅ 실거래가 ${result.length}건 조회 성공 (전체: ${totalCount}건)`
    );
    return { items: result, totalCount };
  } catch (error) {
    console.error("❌ External API Error (RealPrice):", error.message);
    if (error.response) {
      console.error("❌ 응답 상태:", error.response.status);
      console.error("❌ 응답 데이터:", error.response.data);
    }
    if (error.request) {
      console.error("❌ 요청이 전송되었지만 응답을 받지 못했습니다.");
    }
    // 시세를 못 받아도 분석을 진행할 수 있도록 빈 배열 반환
    return { items: [], totalCount: 0 };
  }
};

// 1-1. 실거래가 전체 조회 (페이징 처리)
exports.getAllRealEstatePrices = async (regionCode, dealYmd) => {
  try {
    const allPrices = [];
    let pageNo = 1;
    let hasMore = true;

    while (hasMore) {
      const result = await exports.getRealEstatePrice(
        regionCode,
        dealYmd,
        pageNo
      );
      allPrices.push(...result.items);

      if (result.items.length < 10 || allPrices.length >= result.totalCount) {
        hasMore = false;
      } else {
        pageNo++;
      }
    }

    console.log(`✅ 실거래가 전체 조회 완료: ${allPrices.length}건`);
    return allPrices;
  } catch (error) {
    console.error("❌ 실거래가 전체 조회 오류:", error.message);
    return [];
  }
};

// 2. 건축물대장 표제부 정보 조회 (위반건축물 여부 확인, 페이징 지원)
exports.getBuildingLedger = async (
  sigunguCd,
  bjdongCd,
  pageNo = 1,
  options = {}
) => {
  try {
    // 공공데이터포털 건축물대장 표제부 조회 API
    const url = `${API_BASE_URLS.BUILDING_REGISTRY}/getBrTitleInfo`;
    const serviceKey = process.env.DATA_GO_KR_KEY;

    if (!serviceKey) {
      console.warn("⚠️ DATA_GO_KR_KEY 환경변수가 설정되지 않았습니다.");
      return null;
    }

    // 파라미터 구성
    const params = {
      serviceKey: serviceKey,
      sigunguCd: sigunguCd,
      bjdongCd: bjdongCd,
      numOfRows: options.numOfRows || 10,
      pageNo: pageNo,
      _type: options.type || "xml", // xml 또는 json
    };

    // 선택적 파라미터 추가
    if (options.platGbCd) params.platGbCd = options.platGbCd; // 대지구분코드 (0:대지 1:산 2:블록)
    if (options.bun) params.bun = options.bun; // 번
    if (options.ji) params.ji = options.ji; // 지
    if (options.startDate) params.startDate = options.startDate; // 검색시작일 (YYYYMMDD)
    if (options.endDate) params.endDate = options.endDate; // 검색종료일 (YYYYMMDD)

    console.log(
      `📤 건축물대장 표제부 API 요청: sigunguCd=${sigunguCd}, bjdongCd=${bjdongCd}, pageNo=${pageNo}`
    );

    const response = await axios.get(url, {
      params: params,
      timeout: 10000, // 10초 타임아웃
    });

    console.log(`📥 건축물대장 API 응답 상태: ${response.status}`);

    // XML 응답 파싱
    const data = await parseXml(response.data);

    // 에러 체크
    if (
      data.response?.header?.resultCode !== "00" &&
      data.response?.header?.resultCode !== undefined
    ) {
      const resultMsg = data.response?.header?.resultMsg || "알 수 없는 오류";
      console.error(
        `❌ 건축물대장 API 오류: ${data.response.header.resultCode} - ${resultMsg}`
      );
      return { items: [], totalCount: 0 };
    }

    // 데이터가 없는 경우
    if (!data.response?.body?.items) {
      console.log("⚠️ 건축물대장 데이터가 없습니다.");
      return { items: [], totalCount: 0 };
    }

    // item이 없는 경우 (빈 결과)
    if (!data.response.body.items.item) {
      console.log("⚠️ 건축물대장 항목이 없습니다.");
      return { items: [], totalCount: 0 };
    }

    const items = data.response.body.items.item;
    const result = Array.isArray(items) ? items : [items];
    const totalCount = parseInt(data.response.body.totalCount || "0", 10);

    console.log(
      `✅ 건축물대장 ${result.length}건 조회 성공 (전체: ${totalCount}건)`
    );
    return { items: result, totalCount };
  } catch (error) {
    console.error("❌ External API Error (BuildingLedger):", error.message);
    if (error.response) {
      console.error("❌ 응답 상태:", error.response.status);
      console.error("❌ 응답 데이터:", error.response.data?.substring(0, 500)); // 처음 500자만
    }
    if (error.request) {
      console.error("❌ 요청이 전송되었지만 응답을 받지 못했습니다.");
    }
    // 실패 시 null 반환하여 분석 계속
    return { items: [], totalCount: 0 };
  }
};

// 2-1. 건축물대장 표제부 매칭키로 직접 조회 (mgmBldrgstPk)
exports.getBuildingLedgerByPk = async (mgmBldrgstPk) => {
  try {
    // 공공데이터포털 건축물대장 표제부 조회 API (매칭키 기반)
    const url = `${API_BASE_URLS.BUILDING_REGISTRY}/getBrTitleInfo`;
    const serviceKey = process.env.DATA_GO_KR_KEY;

    if (!serviceKey) {
      console.warn("⚠️ DATA_GO_KR_KEY 환경변수가 설정되지 않았습니다.");
      return null;
    }

    console.log(
      `📤 건축물대장 표제부 API 요청 (매칭키): mgmBldrgstPk=${mgmBldrgstPk}`
    );

    const response = await axios.get(url, {
      params: {
        serviceKey: serviceKey,
        mgmBldrgstPk: mgmBldrgstPk,
        _type: "xml",
      },
      timeout: 10000,
    });

    const data = await parseXml(response.data);

    if (
      data.response?.header?.resultCode !== "00" &&
      data.response?.header?.resultCode !== undefined
    ) {
      console.error(
        `❌ 건축물대장 API 오류: ${data.response.header.resultCode}`
      );
      return null;
    }

    if (!data.response?.body?.items?.item) {
      return null;
    }

    const ledger = Array.isArray(data.response.body.items.item)
      ? data.response.body.items.item[0]
      : data.response.body.items.item;

    const result = {
      mgmBldrgstPk: ledger.mgmBldrgstPk || mgmBldrgstPk,
      owner: ledger.owner || null,
      isViolating: ledger.viodYn === "1" || ledger.viodYn === "Y",
      structure: ledger.strctCdNm || "",
      usage: ledger.mainPurpsCdNm || "",
      platPlc: ledger.platPlc || "",
    };

    console.log(
      `✅ 건축물대장 조회 성공 (매칭키): 위반여부=${result.isViolating}`
    );
    return result;
  } catch (error) {
    console.error("❌ 건축물대장 매칭키 조회 오류:", error.message);
    return null;
  }
};

// 2-2. 건축물대장 표제부 전체 조회 (페이징 처리)
exports.getAllBuildingLedgers = async (sigunguCd, bjdongCd, options = {}) => {
  try {
    const allLedgers = [];
    let pageNo = 1;
    let hasMore = true;

    while (hasMore) {
      const result = await exports.getBuildingLedger(
        sigunguCd,
        bjdongCd,
        pageNo,
        options
      );
      allLedgers.push(...result.items);

      if (result.items.length < 10 || allLedgers.length >= result.totalCount) {
        hasMore = false;
      } else {
        pageNo++;
      }
    }

    console.log(`✅ 건축물대장 표제부 전체 조회 완료: ${allLedgers.length}건`);
    return allLedgers;
  } catch (error) {
    console.error("❌ 건축물대장 표제부 전체 조회 오류:", error.message);
    return [];
  }
};

// 3. 건축물대장 전유부 정보 조회 (페이징 지원)
exports.getBuildingExposInfo = async (
  sigunguCd,
  bjdongCd,
  pageNo = 1,
  options = {}
) => {
  try {
    // 공공데이터포털 건축물대장 전유부 조회 API
    const url = `${API_BASE_URLS.BUILDING_REGISTRY}/getBrExposInfo`;
    const serviceKey = process.env.DATA_GO_KR_KEY;

    if (!serviceKey) {
      console.warn("⚠️ DATA_GO_KR_KEY 환경변수가 설정되지 않았습니다.");
      return null;
    }

    // 파라미터 구성
    const params = {
      serviceKey: serviceKey,
      sigunguCd: sigunguCd,
      bjdongCd: bjdongCd,
      numOfRows: options.numOfRows || 10,
      pageNo: pageNo,
      _type: options.type || "xml", // xml 또는 json
    };

    // 선택적 파라미터 추가
    if (options.platGbCd) params.platGbCd = options.platGbCd; // 대지구분코드 (0:대지 1:산 2:블록)
    if (options.bun) params.bun = options.bun; // 번
    if (options.ji) params.ji = options.ji; // 지
    if (options.startDate) params.startDate = options.startDate; // 검색시작일 (YYYYMMDD)
    if (options.endDate) params.endDate = options.endDate; // 검색종료일 (YYYYMMDD)

    console.log(
      `📤 건축물대장 전유부 API 요청: sigunguCd=${sigunguCd}, bjdongCd=${bjdongCd}, pageNo=${pageNo}`
    );

    const response = await axios.get(url, {
      params: params,
      timeout: 10000, // 10초 타임아웃
    });

    console.log(`📥 건축물대장 전유부 API 응답 상태: ${response.status}`);

    // XML 응답 파싱
    const data = await parseXml(response.data);

    // 에러 체크
    if (
      data.response?.header?.resultCode !== "00" &&
      data.response?.header?.resultCode !== undefined
    ) {
      const resultMsg = data.response?.header?.resultMsg || "알 수 없는 오류";
      console.error(
        `❌ 건축물대장 전유부 API 오류: ${data.response.header.resultCode} - ${resultMsg}`
      );
      return { items: [], totalCount: 0 };
    }

    // 데이터가 없는 경우
    if (!data.response?.body?.items) {
      console.log("⚠️ 건축물대장 전유부 데이터가 없습니다.");
      return { items: [], totalCount: 0 };
    }

    // item이 없는 경우 (빈 결과)
    if (!data.response.body.items.item) {
      console.log("⚠️ 건축물대장 전유부 항목이 없습니다.");
      return { items: [], totalCount: 0 };
    }

    const items = data.response.body.items.item;
    const result = Array.isArray(items) ? items : [items];
    const totalCount = parseInt(data.response.body.totalCount || "0", 10);

    console.log(
      `✅ 건축물대장 전유부 ${result.length}건 조회 성공 (전체: ${totalCount}건)`
    );
    return { items: result, totalCount };
  } catch (error) {
    console.error("❌ External API Error (BuildingExposInfo):", error.message);
    if (error.response) {
      console.error("❌ 응답 상태:", error.response.status);
      console.error("❌ 응답 데이터:", error.response.data?.substring(0, 500));
    }
    if (error.request) {
      console.error("❌ 요청이 전송되었지만 응답을 받지 못했습니다.");
    }
    return { items: [], totalCount: 0 };
  }
};

// 3-1. 건축물대장 전유부 전체 조회 (페이징 처리)
exports.getAllBuildingExposInfo = async (sigunguCd, bjdongCd, options = {}) => {
  try {
    const allExpos = [];
    let pageNo = 1;
    let hasMore = true;

    while (hasMore) {
      const result = await exports.getBuildingExposInfo(
        sigunguCd,
        bjdongCd,
        pageNo,
        options
      );
      allExpos.push(...result.items);

      if (result.items.length < 10 || allExpos.length >= result.totalCount) {
        hasMore = false;
      } else {
        pageNo++;
      }
    }

    console.log(`✅ 건축물대장 전유부 전체 조회 완료: ${allExpos.length}건`);
    return allExpos;
  } catch (error) {
    console.error("❌ 건축물대장 전유부 전체 조회 오류:", error.message);
    return [];
  }
};
