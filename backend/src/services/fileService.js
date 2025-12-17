const s3 = require("../config/s3");
const { v4: uuidv4 } = require("uuid");
require("dotenv").config();

exports.uploadToS3 = async (file, folder = "uploads") => {
  if (!file) return null;

  const fileExtension = file.originalname.split(".").pop();
  const fileName = `${folder}/${uuidv4()}.${fileExtension}`;

  const params = {
    Bucket: process.env.AWS_BUCKET_NAME,
    Key: fileName,
    Body: file.buffer,
    ContentType: file.mimetype,
    ACL: "public-read", // 파일을 공개적으로 읽을 수 있게 설정
  };

  try {
    const result = await s3.upload(params).promise();
    return result.Location; // 업로드된 S3 URL 반환
  } catch (error) {
    console.error("❌ S3 Upload Error:", error);
    throw new Error("파일 업로드 중 오류가 발생했습니다.");
  }
};

exports.uploadMultipleToS3 = async (files, folder = "uploads") => {
  if (!files || files.length === 0) return [];
  const promises = files.map((file) => exports.uploadToS3(file, folder));
  return await Promise.all(promises);
};
