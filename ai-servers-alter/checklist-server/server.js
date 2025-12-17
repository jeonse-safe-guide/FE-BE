const express = require("express");
const axios = require("axios");
const cors = require("cors");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3002;

// CORS 설정
app.use(cors());
app.use(express.json());

// Ollama 서버 URL (기본값: http://localhost:11434)
const OLLAMA_URL = process.env.OLLAMA_URL || "http://localhost:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "llama3.2"; // llama3.2, qwen2.5, gemma2 등

// 체크리스트 생성 엔드포인트
app.post("/generate", async (req, res) => {
  try {
    const { risks, inputPrice } = req.body;

    console.log(`📤 체크리스트 생성 요청 (Ollama)`);

    // Ollama API 호출
    const prompt = generatePrompt(risks, inputPrice);

    const response = await axios.post(
      `${OLLAMA_URL}/api/chat`,
      {
        model: OLLAMA_MODEL,
        messages: [
          {
            role: "system",
            content:
              "당신은 전세 계약 전문가입니다. 등기부등본 분석 결과와 위험 요소를 바탕으로 전세 계약 시 반드시 확인해야 할 구체적이고 실용적인 체크리스트를 생성해주세요. 분석 결과에서 발견된 위험 요소에 대한 대응 방안을 포함하여 생성하세요. 반드시 JSON 배열 형식으로만 응답하세요.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        stream: false,
        options: {
          temperature: 0.7,
        },
      },
      {
        timeout: 60000, // 60초 타임아웃
      }
    );

    const content = response.data.message.content;
    const checklist = parseChecklistResponse(content);

    console.log(`✅ 체크리스트 생성 완료 (Ollama)`);

    res.json({ items: checklist });
  } catch (error) {
    console.error("❌ Ollama API 오류:", error.message);

    // Ollama 서버가 실행되지 않은 경우 Mock 데이터 반환
    if (error.code === "ECONNREFUSED" || error.code === "ETIMEDOUT") {
      console.warn("⚠️ Ollama 서버에 연결할 수 없습니다. Mock 데이터 반환");
      return res.json(getMockChecklist());
    }

    res.status(500).json({
      message: "체크리스트 생성 중 오류가 발생했습니다.",
      error: error.message,
    });
  }
});

// 프롬프트 생성
function generatePrompt(risks, inputPrice) {
  const riskSummary = risks.map((r) => `- ${r.msg}`).join("\n");
  const riskCodes = risks.map((r) => r.code).join(", ");

  return `다음 등기부등본 분석 결과를 바탕으로 전세 계약 시 확인해야 할 구체적이고 실용적인 체크리스트를 생성해주세요.

## 분석 결과
- 발견된 위험 요소 코드: ${riskCodes || "없음"}
- 발견된 위험 요소 상세:
${riskSummary || "특별한 위험 요소가 발견되지 않았습니다."}

- 보증금: ${inputPrice.toLocaleString()}원

${
  riskCodes
    ? "발견된 위험 요소와 직접 연관된 확인사항을 우선적으로 포함하세요."
    : "기본적인 확인사항들을 포함하세요."
}

## 체크리스트 생성 가이드

다음 카테고리별로 분석 결과를 기반으로 구체적인 체크리스트를 생성하세요:

### 1. 등기부등본 확인사항 (category: "registry")
- 발견된 위험 요소(${riskCodes})와 직접 연관된 확인사항을 우선 포함
- 등기부등본의 소유자와 임대인이 동일인물인지 확인
- 근저당권 설정 여부 및 금액 확인 (전세보증금 + 선순위 채권 합계가 매매가의 70% 이하인지)
- 가압류, 가처분, 경매개시결정 등 권리침해 사항 확인
- 소유권 이전 이력 확인 (최근 매매 이력 점검)
- 위험 요소에서 언급된 구체적인 권리 제한 사항에 대한 확인

### 2. 전세 계약서 확인사항 (category: "contract")
- 계약서에 임대인, 임차인, 부동산 정보가 정확히 기재되어 있는지 확인
- 특약사항에 불리한 조항이 없는지 확인
- 보증금 지급일과 입주일이 명확히 기재되어 있는지 확인
- 보증금 반환 조건과 시기가 명확한지 확인
- 발견된 위험 요소에 대한 추가 보호 조항 포함 여부 확인

### 3. 현장 방문 체크사항 (category: "site")
- 실제 부동산 상태가 계약 내용과 일치하는지 확인
- 시설물의 하자 여부 확인 (누수, 균열 등)
- 이웃 또는 관리사무소를 통해 임대인 정보 확인
- 미납된 관리비나 공과금이 있는지 확인
- 위험 요소와 관련된 현장 확인 사항

### 4. 계약 체결 전 필수사항 (category: "pre_contract")
- 확정일자를 받을 계획 확인 (계약 체결 후 즉시 신청)
- 전세보증보험 가입 가능 여부 확인 (HUG, SGI 등)
- 보증금을 안전하게 지급하는 방법 확인 (에스크로, 은행 송금 등)
- 이전 세입자의 이사 확인 및 전입신고 계획 수립
- 발견된 위험 요소에 대한 추가 보호 장치 마련

## 응답 형식

다음 형식의 JSON 배열로 반환하세요:
[
  {
    "id": 1,
    "category": "registry",
    "title": "체크리스트 항목 제목",
    "description": "체크리스트 항목에 대한 상세 설명 (선택 사항)"
  }
]

카테고리는 다음 중 하나여야 합니다:
- "registry": 등기부등본 확인사항
- "contract": 전세 계약서 확인사항
- "site": 현장 방문 체크사항
- "pre_contract": 계약 체결 전 필수사항

각 카테고리별로 최소 3개 이상의 구체적인 항목을 생성하되, 발견된 위험 요소와 직접 연관된 항목을 우선적으로 포함하세요.
총 12개 이상의 체크리스트 항목을 생성하세요.

JSON 배열만 반환하고 다른 설명이나 주석은 포함하지 마세요.`;
}

// LLM 응답 파싱
function parseChecklistResponse(content) {
  try {
    // JSON 코드 블록 제거
    const jsonMatch = content.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return JSON.parse(content);
  } catch (error) {
    console.error("체크리스트 파싱 오류:", error);
    return getMockChecklist().items;
  }
}

// Mock 체크리스트
function getMockChecklist() {
  return {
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
  };
}

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "ok", service: "Checklist Server (Ollama)" });
});

app.listen(PORT, () => {
  console.log(
    `🚀 Checklist Server (Ollama) running on http://localhost:${PORT}`
  );
  console.log(`🤖 Ollama URL: ${OLLAMA_URL}`);
  console.log(`📦 Model: ${OLLAMA_MODEL}`);
  console.log(`\n💡 Ollama 설치 및 실행 방법:`);
  console.log(`   1. https://ollama.com 에서 Ollama 설치`);
  console.log(`   2. 터미널에서 실행: ollama pull ${OLLAMA_MODEL}`);
  console.log(
    `   3. Ollama 서버가 자동으로 실행됩니다 (http://localhost:11434)`
  );
});
