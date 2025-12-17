const pool = require("../config/db");
const bcrypt = require("bcryptjs");

// 1. 내 정보 조회
exports.getUserProfile = async (userId) => {
  const [rows] = await pool.query(
    "SELECT id, email, nickname, phone, role, created_at FROM users WHERE id = ?",
    [userId]
  );
  return rows[0];
};

// 2. 내 정보 수정
exports.updateUserProfile = async (
  userId,
  { nickname, phone, newPassword }
) => {
  const conn = await pool.getConnection();
  try {
    let query = "UPDATE users SET nickname = ?, phone = ?";
    let params = [nickname, phone];

    if (newPassword) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(newPassword, salt);
      query += ", password = ?";
      params.push(hashedPassword);
    }

    query += " WHERE id = ?";
    params.push(userId);

    await conn.query(query, params);

    // 업데이트된 정보 반환
    const [updatedUser] = await conn.query(
      "SELECT id, email, nickname, phone FROM users WHERE id = ?",
      [userId]
    );
    return updatedUser[0];
  } finally {
    conn.release();
  }
};

// 3. 내 분석 이력 조회
exports.getMyAnalysisHistory = async (userId) => {
  const [rows] = await pool.query(
    `SELECT ar.id, p.address_road, p.address_jibun, p.building_name, ar.risk_grade, ar.created_at, ar.risk_details, ar.parsed_data
     FROM analysis_reports ar
     LEFT JOIN properties p ON ar.property_id = p.id
     WHERE ar.user_id = ? 
     ORDER BY ar.created_at DESC`,
    [userId]
  );

  // 위험요소 개수 계산 및 주소 추출
  return rows.map((row) => {
    let riskCount = 0;
    if (row.risk_details) {
      try {
        const risks =
          typeof row.risk_details === "string"
            ? JSON.parse(row.risk_details)
            : row.risk_details;
        riskCount = Array.isArray(risks) ? risks.length : 0;
      } catch (e) {
        riskCount = 0;
      }
    }

    // parsed_data에서 정보 추출
    let buildingName = row.building_name;
    let roadAddress = row.address_road;
    let jibunAddress = row.address_jibun;

    if (row.parsed_data) {
      try {
        const parsedData =
          typeof row.parsed_data === "string"
            ? JSON.parse(row.parsed_data)
            : row.parsed_data;

        // 건물명 추출 (parsed_data 우선, 없으면 properties 테이블 값)
        if (!buildingName && parsedData?.title?.building_name) {
          buildingName = parsedData.title.building_name;
        }

        // 도로명 주소 추출 (parsed_data 우선, 없으면 properties 테이블 값)
        if (!roadAddress && parsedData?.title?.road_address) {
          roadAddress = parsedData.title.road_address;
        } else if (!roadAddress && parsedData?.title?.address) {
          roadAddress = parsedData.title.address;
        }

        // 지번 주소 추출 (parsed_data 우선, 없으면 properties 테이블 값)
        if (!jibunAddress && parsedData?.title?.jibun_address) {
          jibunAddress = parsedData.title.jibun_address;
        }
      } catch (e) {
        // 파싱 실패 시 무시
      }
    }

    // 제목: 건물명이 있으면 건물명, 없으면 도로명 주소, 둘 다 없으면 "건물명 미확인"
    let title = "건물명 미확인";
    if (buildingName) {
      title = buildingName;
    } else if (roadAddress && roadAddress !== "주소 미확인") {
      title = roadAddress;
    }

    // 주소: 도로명 주소 우선, 없으면 지번 주소, 둘 다 없으면 "주소 미확인"
    let finalAddress = "주소 미확인";
    if (roadAddress && roadAddress !== "주소 미확인") {
      finalAddress = roadAddress;
    } else if (jibunAddress) {
      finalAddress = jibunAddress;
    }

    return {
      id: row.id,
      name: title,
      address: finalAddress,
      date: new Date(row.created_at)
        .toLocaleDateString("ko-KR", {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        })
        .replace(/\./g, ".")
        .replace(/\s/g, ""),
      status: row.risk_grade?.toLowerCase() || "safe",
      risks: riskCount,
    };
  });
};

// 4. 내 신고 내역 조회
exports.getMyReports = async (userId) => {
  console.log(`📤 내 신고 내역 조회: userId=${userId}`);

  const [rows] = await pool.query(
    `SELECT id, title, damage_type, location, address, damage_amount, status, created_at 
     FROM fraud_reports 
     WHERE user_id = ? 
     ORDER BY created_at DESC`,
    [userId]
  );

  console.log(`✅ 신고 내역 조회 완료: ${rows.length}개`);

  return rows.map((row) => {
    // status를 프론트엔드 형식에 맞게 변환
    let status = "reviewing";
    if (row.status === "VERIFIED" || row.status === "APPROVED") {
      status = "completed";
    } else if (row.status === "SUBMITTED" || row.status === "PENDING") {
      status = "reviewing";
    } else if (row.status === "REJECTED") {
      status = "rejected";
    }

    // 제목이 없으면 피해 유형으로 생성
    let title = row.title;
    if (!title || title.trim() === "") {
      const damageTypeMap = {
        deposit: "보증금 미반환",
        dual: "이중계약",
        trust: "신탁사기",
        illegal: "불법 건축물",
        other: "기타",
      };
      title = `${
        damageTypeMap[row.damage_type] || row.damage_type || "기타"
      } 피해 신고`;
    }

    // 주소 처리
    let location = row.location || row.address || "위치 미확인";
    if (location === "" || location.trim() === "") {
      location = "위치 미확인";
    }

    console.log(
      `📋 신고 데이터 변환: id=${row.id}, title=${title}, location=${location}, status=${row.status} -> ${status}`
    );

    return {
      id: row.id,
      title: title,
      location: location,
      date: new Date(row.created_at)
        .toLocaleDateString("ko-KR", {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        })
        .replace(/\./g, ".")
        .replace(/\s/g, ""),
      amount: row.damage_amount
        ? `${parseInt(row.damage_amount).toLocaleString()}원`
        : "0원",
      status: status,
    };
  });
};
