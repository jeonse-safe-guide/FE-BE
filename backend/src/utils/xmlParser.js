const xml2js = require("xml2js");

const parser = new xml2js.Parser({
  explicitArray: false, // 배열이 아닌 경우 객체로 변환
  trim: true, // 공백 제거
});

exports.parseXml = (xml) => {
  return new Promise((resolve, reject) => {
    parser.parseString(xml, (err, result) => {
      if (err) reject(err);
      else resolve(result);
    });
  });
};
