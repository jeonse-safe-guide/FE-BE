//////////////////////////////////////////////
// 작성자 : 가천대학교 컴퓨터공학과 202337646 김호진
//////////////////////////////////////////////
/**
 * OCR 자동 테스트 및 개선 스크립트
 * image 폴더의 동작구 이미지들을 테스트하고 결과를 분석하여 개선합니다.
 */

const Tesseract = require("tesseract.js");
const fs = require("fs");
const path = require("path");
const { parseRegistryText } = require("../ai-servers/ocr-server/parseRegistry");

const IMAGE_DIR = path.join(__dirname, "image");
const OUTPUT_DIR = path.join(__dirname, "test-results");

// console.log 제거를 위한 플래그
const QUIET_MODE = false;

// 출력 디렉토리 생성
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// 테스트할 이미지 파일 목록
const testImages = [
  "동작구1.png",
  "동작구2.png",
  "동작구3.png",
  "동작구4.png",
  "동작구5.png",
];

// OCR 테스트 및 결과 분석
async function testAndAnalyze(imagePath) {
  const fileName = path.basename(imagePath);
  console.log(`\n${"=".repeat(60)}`);
  console.log(`🔍 테스트 중: ${fileName}`);
  console.log("=".repeat(60));

  const imageBuffer = fs.readFileSync(imagePath);
  const startTime = Date.now();

  try {
    // OCR 실행
    process.env.TEST_MODE = "true"; // 테스트 모드 활성화
    const { data } = await Tesseract.recognize(imageBuffer, "kor+eng", {
      logger: (m) => {
        if (m.status === "recognizing text") {
          process.stdout.write(`\r   진행률: ${Math.round(m.progress * 100)}%`);
        }
      },
      tessedit_pageseg_mode: "6",
      tessedit_char_whitelist:
        "0123456789가-힣ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.,-()[] ",
    });

    const elapsedTime = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`\n   ✅ OCR 완료 (${elapsedTime}초)`);

    // 파싱 (parseRegistry 모듈 사용)
    const parsedData = parseRegistryText(data.text);

    // 결과 분석
    const analysis = analyzeResults(parsedData, data.text, fileName);

    // 결과 저장
    const resultFile = path.join(
      OUTPUT_DIR,
      `${path.basename(imagePath, path.extname(imagePath))}_result.json`
    );
    fs.writeFileSync(
      resultFile,
      JSON.stringify(
        {
          fileName,
          parsedData,
          analysis,
          rawText: data.text.substring(0, 1000), // 처음 1000자만
        },
        null,
        2
      )
    );

    // 원본 텍스트 저장
    const textFile = path.join(
      OUTPUT_DIR,
      `${path.basename(imagePath, path.extname(imagePath))}_text.txt`
    );
    fs.writeFileSync(textFile, data.text);

    return { parsedData, analysis, rawText: data.text };
  } catch (error) {
    console.error(`\n   ❌ 오류: ${error.message}`);
    return null;
  }
}

// 결과 분석
function analyzeResults(parsedData, rawText, fileName) {
  const analysis = {
    fileName,
    timestamp: new Date().toISOString(),
    issues: [],
    suggestions: [],
    score: 100,
  };

  // 표제부 정보 검증
  const title = parsedData.title || {};

  // 1. 주소 검증
  if (!title.road_address || title.road_address === "주소 미확인") {
    analysis.issues.push("도로명 주소를 추출하지 못했습니다.");
    analysis.score -= 20;
    analysis.suggestions.push("주소 추출 패턴을 개선하세요.");
  } else {
    console.log(`   ✅ 도로명 주소: ${title.road_address}`);
  }

  if (!title.jibun_address) {
    analysis.issues.push("지번 주소를 추출하지 못했습니다.");
    analysis.score -= 10;
  } else {
    console.log(`   ✅ 지번 주소: ${title.jibun_address}`);
  }

  // 2. 건물명 검증
  if (!title.building_name) {
    analysis.issues.push("건물명을 추출하지 못했습니다.");
    analysis.score -= 10;
  } else {
    console.log(`   ✅ 건물명: ${title.building_name}`);
  }

  // 3. 전유 면적 검증
  if (!title.exclusive_area) {
    analysis.issues.push("전유 면적을 추출하지 못했습니다.");
    analysis.score -= 10;
  } else {
    console.log(`   ✅ 전유 면적: ${title.exclusive_area}㎡`);
  }

  // 4. 동/호수 검증
  if (!title.dong || !title.ho) {
    analysis.issues.push("동/호수를 추출하지 못했습니다.");
    analysis.score -= 10;
  } else {
    console.log(`   ✅ 동: ${title.dong}, 호: ${title.ho}`);
  }

  // 5. 갑구 정보 검증
  const gaggu = parsedData.gaggu || [];
  const ownershipTransfers = gaggu.filter(
    (item) => item.type === "ownership_transfer"
  );

  if (ownershipTransfers.length === 0) {
    analysis.issues.push("소유권 이전 정보를 추출하지 못했습니다.");
    analysis.score -= 15;
  } else {
    const lastOwner = ownershipTransfers[ownershipTransfers.length - 1];
    console.log(`   ✅ 최종 소유자: ${lastOwner.owner_name}`);
    if (!lastOwner.owner_ssn_prefix) {
      analysis.issues.push("주민번호 앞자리를 추출하지 못했습니다.");
      analysis.score -= 5;
    } else {
      console.log(`   ✅ 주민번호 앞자리: ${lastOwner.owner_ssn_prefix}`);
    }
  }

  // 가압류 정보
  const provisionalSeizures = gaggu.filter(
    (item) => item.type === "provisional_seizure"
  );
  if (provisionalSeizures.length > 0) {
    console.log(`   ✅ 가압류: ${provisionalSeizures.length}건`);
    provisionalSeizures.forEach((item, idx) => {
      console.log(
        `      ${idx + 1}. 권리자: ${
          item.rights_holder
        }, 청구금액: ${item.debt_amount?.toLocaleString()}원`
      );
    });
  }

  // 6. 을구 정보 검증
  const eulgu = parsedData.eulgu || [];
  if (eulgu.length > 0) {
    console.log(`   ✅ 근저당권: ${eulgu.length}건`);
    eulgu.forEach((item, idx) => {
      console.log(
        `      ${
          idx + 1
        }. 채권최고액: ${item.debt_max_amount?.toLocaleString()}원, 채권자: ${
          item.creditor
        }, 채무자: ${item.debtor}`
      );
    });
  }

  // 점수 출력
  console.log(`\n   📊 점수: ${analysis.score}/100`);

  if (analysis.issues.length > 0) {
    console.log(`\n   ⚠️ 발견된 문제점:`);
    analysis.issues.forEach((issue, idx) => {
      console.log(`      ${idx + 1}. ${issue}`);
    });
  }

  return analysis;
}

// 메인 테스트 루프
async function runTests() {
  console.log("🚀 OCR 자동 테스트 및 개선 시작");
  console.log(`📁 이미지 디렉토리: ${IMAGE_DIR}`);
  console.log(`📁 결과 디렉토리: ${OUTPUT_DIR}\n`);

  const results = [];
  let iteration = 1;

  while (true) {
    console.log(`\n${"#".repeat(60)}`);
    console.log(`# 반복 ${iteration}`);
    console.log("#".repeat(60));

    for (const imageFile of testImages) {
      const imagePath = path.join(IMAGE_DIR, imageFile);
      if (!fs.existsSync(imagePath)) {
        console.log(`⚠️ 파일을 찾을 수 없습니다: ${imageFile}`);
        continue;
      }

      const result = await testAndAnalyze(imagePath);
      if (result) {
        results.push({
          file: imageFile,
          iteration,
          ...result,
        });
      }

      // 잠시 대기 (서버 부하 방지)
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    // 전체 결과 요약
    console.log(`\n${"=".repeat(60)}`);
    console.log(`📊 반복 ${iteration} 결과 요약`);
    console.log("=".repeat(60));

    const avgScore =
      results
        .filter((r) => r.analysis)
        .reduce((sum, r) => sum + (r.analysis.score || 0), 0) /
      results.filter((r) => r.analysis).length;

    console.log(`평균 점수: ${avgScore.toFixed(1)}/100`);

    // 다음 반복 대기
    console.log("\n⏳ 10초 후 다음 반복을 시작합니다... (Ctrl+C로 중지)");
    console.log("   결과 파일은 test-results 폴더에 저장됩니다.\n");
    await new Promise((resolve) => setTimeout(resolve, 10000));

    iteration++;
  }
}

// Ctrl+C 핸들러
process.on("SIGINT", () => {
  console.log("\n\n🛑 테스트를 중지합니다.");
  console.log("📁 결과 파일은 test-results 폴더에 저장되었습니다.");
  process.exit(0);
});

// 실행 (주석 처리: 자동 실행 비활성화)
// 필요시 수동으로 실행하려면 아래 주석을 해제하세요
/*
runTests().catch((error) => {
  console.error("❌ 테스트 실행 중 오류:", error);
  process.exit(1);
});
*/
