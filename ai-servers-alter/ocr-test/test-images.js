//////////////////////////////////////////////
// 작성자 : 가천대학교 컴퓨터공학과 202337646 김호진
//////////////////////////////////////////////
/**
 * OCR 서버 이미지 테스트 스크립트
 * image 폴더의 이미지들을 테스트하여 OCR 성능을 확인합니다.
 */

const Tesseract = require("tesseract.js");
const fs = require("fs");
const path = require("path");

const IMAGE_DIR = path.join(__dirname, "image");
const OUTPUT_DIR = path.join(__dirname, "test-results");

// 출력 디렉토리 생성
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// 이미지 파일 목록 가져오기
const imageFiles = fs
  .readdirSync(IMAGE_DIR)
  .filter((file) => /\.(jpg|jpeg|png)$/i.test(file));

console.log(`📸 발견된 이미지: ${imageFiles.length}개\n`);

// OCR 테스트 함수
async function testOcr(imagePath, options = {}) {
  const imageBuffer = fs.readFileSync(imagePath);
  const fileName = path.basename(imagePath);

  console.log(`\n🔍 테스트 중: ${fileName}`);
  console.log(`   옵션: ${JSON.stringify(options)}`);

  const startTime = Date.now();

  try {
    const { data } = await Tesseract.recognize(imageBuffer, "kor+eng", {
      logger: (m) => {
        if (m.status === "recognizing text") {
          process.stdout.write(`\r   진행률: ${Math.round(m.progress * 100)}%`);
        }
      },
      ...options,
    });

    const elapsedTime = ((Date.now() - startTime) / 1000).toFixed(2);

    console.log(`\n   ✅ 완료 (${elapsedTime}초)`);
    console.log(`   📄 인식된 텍스트 길이: ${data.text.length}자`);

    // 결과 저장
    const resultFile = path.join(
      OUTPUT_DIR,
      `${path.basename(imagePath, path.extname(imagePath))}_result.txt`
    );
    fs.writeFileSync(resultFile, data.text);

    // 신뢰도 정보
    const confidence = data.words.map((w) => w.confidence).filter((c) => c > 0);
    const avgConfidence =
      confidence.length > 0
        ? (confidence.reduce((a, b) => a + b, 0) / confidence.length).toFixed(2)
        : 0;

    console.log(`   📊 평균 신뢰도: ${avgConfidence}%`);

    return {
      fileName,
      text: data.text,
      confidence: avgConfidence,
      elapsedTime,
      wordCount: data.words.length,
    };
  } catch (error) {
    console.error(`\n   ❌ 오류: ${error.message}`);
    return null;
  }
}

// 다양한 옵션으로 테스트
async function runTests() {
  const results = [];

  for (const imageFile of imageFiles) {
    const imagePath = path.join(IMAGE_DIR, imageFile);

    // 기본 옵션 테스트
    const basicResult = await testOcr(imagePath, {
      // PSM 모드: 6 = 단일 균일한 텍스트 블록 (등기부등본에 적합)
      tessedit_pageseg_mode: "6",
    });

    if (basicResult) {
      results.push({
        file: imageFile,
        ...basicResult,
      });
    }

    // 개선된 옵션 테스트
    const improvedResult = await testOcr(imagePath, {
      tessedit_pageseg_mode: "6",
      // 이미지 전처리 옵션
      tessedit_char_whitelist:
        "0123456789가-힣ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.,-()[] ",
    });

    if (improvedResult && improvedResult.confidence > basicResult.confidence) {
      console.log(
        `   💡 개선된 옵션이 더 나은 결과를 보였습니다! (${improvedResult.confidence}% > ${basicResult.confidence}%)`
      );
    }
  }

  // 결과 요약
  console.log(`\n\n📊 테스트 결과 요약`);
  console.log("=".repeat(60));
  results.forEach((result) => {
    console.log(`\n${result.file}`);
    console.log(`  평균 신뢰도: ${result.confidence}%`);
    console.log(`  처리 시간: ${result.elapsedTime}초`);
    console.log(`  단어 수: ${result.wordCount}개`);
    console.log(`  텍스트 미리보기: ${result.text.substring(0, 100)}...`);
  });
}

// 실행
runTests().catch(console.error);
