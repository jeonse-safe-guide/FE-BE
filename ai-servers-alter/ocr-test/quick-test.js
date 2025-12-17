//////////////////////////////////////////////
// 작성자 : 가천대학교 컴퓨터공학과 202337646 김호진
//////////////////////////////////////////////
/**
 * 빠른 테스트 스크립트 - 한 번만 실행하여 결과 확인
 */

const Tesseract = require("tesseract.js");
const fs = require("fs");
const path = require("path");
const { parseRegistryText } = require("../ai-servers/ocr-server/parseRegistry");

const IMAGE_DIR = path.join(__dirname, "image");
const testImages = [
  "동작구1.png",
  "동작구2.png",
  "동작구3.png",
  "동작구4.png",
  "동작구5.png",
];

async function quickTest() {
  console.log("🚀 빠른 OCR 테스트 시작\n");

  for (const imageFile of testImages) {
    const imagePath = path.join(IMAGE_DIR, imageFile);
    if (!fs.existsSync(imagePath)) {
      console.log(`⚠️ 파일을 찾을 수 없습니다: ${imageFile}`);
      continue;
    }

    console.log(`\n${"=".repeat(60)}`);
    console.log(`테스트: ${imageFile}`);
    console.log("=".repeat(60));

    try {
      process.env.TEST_MODE = "true";
      const imageBuffer = fs.readFileSync(imagePath);
      const { data } = await Tesseract.recognize(imageBuffer, "kor+eng", {
        logger: (m) => {
          if (m.status === "recognizing text") {
            process.stdout.write(
              `\r   진행률: ${Math.round(m.progress * 100)}%`
            );
          }
        },
        tessedit_pageseg_mode: "6",
        tessedit_char_whitelist:
          "0123456789가-힣ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.,-()[] ",
      });

      console.log(`\n   ✅ OCR 완료`);

      const parsedData = parseRegistryText(data.text);

      // 결과 출력
      console.log("\n📋 파싱 결과:");
      console.log(`   도로명 주소: ${parsedData.title.road_address || "❌"}`);
      console.log(`   지번 주소: ${parsedData.title.jibun_address || "❌"}`);
      console.log(`   건물명: ${parsedData.title.building_name || "❌"}`);
      console.log(`   전유 면적: ${parsedData.title.exclusive_area || "❌"}㎡`);
      console.log(
        `   동: ${parsedData.title.dong || "❌"}, 호: ${
          parsedData.title.ho || "❌"
        }`
      );

      const ownership = parsedData.gaggu.filter(
        (g) => g.type === "ownership_transfer"
      );
      if (ownership.length > 0) {
        const last = ownership[ownership.length - 1];
        console.log(`   최종 소유자: ${last.owner_name || "❌"}`);
        console.log(`   주민번호 앞자리: ${last.owner_ssn_prefix || "❌"}`);
      }

      const provisional = parsedData.gaggu.filter(
        (g) => g.type === "provisional_seizure"
      );
      if (provisional.length > 0) {
        provisional.forEach((p, i) => {
          console.log(
            `   가압류 ${i + 1}: 권리자=${p.rights_holder}, 금액=${
              p.debt_amount?.toLocaleString() || "❌"
            }`
          );
        });
      }

      const mortgage = parsedData.eulgu;
      if (mortgage.length > 0) {
        mortgage.forEach((m, i) => {
          console.log(
            `   근저당권 ${i + 1}: 채권최고액=${
              m.debt_max_amount?.toLocaleString() || "❌"
            }, 채권자=${m.creditor || "❌"}, 채무자=${m.debtor || "❌"}`
          );
        });
      }

      // 원본 텍스트 일부 저장 (디버깅용)
      const textFile = path.join(
        __dirname,
        "test-results",
        `${path.basename(imageFile, path.extname(imageFile))}_text.txt`
      );
      if (!fs.existsSync(path.dirname(textFile))) {
        fs.mkdirSync(path.dirname(textFile), { recursive: true });
      }
      fs.writeFileSync(textFile, data.text);
    } catch (error) {
      console.error(`   ❌ 오류: ${error.message}`);
    }
  }

  console.log("\n✅ 테스트 완료");
}

quickTest().catch(console.error);
