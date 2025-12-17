const pool = require("../config/db");

// 1. 신고 목록 조회 (검색 + 필터 + 페이징)
exports.getReports = async ({
  page,
  limit,
  keyword,
  sort,
  type,
  location,
  amount,
}) => {
  const offset = (page - 1) * limit;
  let query = `
    SELECT r.*, u.nickname as writer_name 
    FROM fraud_reports r 
    JOIN users u ON r.user_id = u.id 
    WHERE r.status = 'VERIFIED'
  `;
  const params = [];

  if (keyword) {
    query += ` AND (r.title LIKE ? OR r.location LIKE ?)`;
    params.push(`%${keyword}%`, `%${keyword}%`);
  }

  if (type) {
    query += ` AND r.damage_type = ?`;
    params.push(type);
  }

  if (location) {
    query += ` AND r.location LIKE ?`;
    params.push(`%${location}%`);
  }

  if (amount) {
    const amountNum = parseInt(amount);
    if (amountNum === 300000001) {
      // 3억 원 이상
      query += ` AND r.damage_amount >= ?`;
      params.push(300000000);
    } else {
      // 해당 금액 이하
      query += ` AND r.damage_amount <= ?`;
      params.push(amountNum);
    }
  }

  if (sort === "views") {
    query += ` ORDER BY r.view_count DESC`;
  } else if (sort === "oldest") {
    query += ` ORDER BY r.created_at ASC`;
  } else if (sort === "accuracy") {
    // 정확도순: 검색어가 있으면 검색어 매칭 우선, 없으면 조회수 기준
    if (keyword) {
      // 검색어가 제목에 포함된 경우 우선 정렬
      // keyword는 이미 WHERE 절에서 사용되었으므로, ORDER BY에서도 같은 패턴 사용
      query += ` ORDER BY 
        CASE 
          WHEN r.title LIKE ? THEN 1 
          WHEN r.location LIKE ? THEN 2 
          ELSE 3 
        END, r.view_count DESC`;
      // WHERE 절의 keyword 조건과 동일한 패턴을 params에 추가
      params.push(`%${keyword}%`, `%${keyword}%`);
    } else {
      // 검색어가 없으면 조회수 기준
      query += ` ORDER BY r.view_count DESC`;
    }
  } else {
    // 기본값: 최신순
    query += ` ORDER BY r.created_at DESC`;
  }

  query += ` LIMIT ? OFFSET ?`;
  params.push(parseInt(limit), parseInt(offset));

  const conn = await pool.getConnection();
  try {
    console.log(`📤 신고 목록 조회 시작: page=${page}, limit=${limit}, offset=${offset}`);
    const [rows] = await conn.query(query, params);

    // 전체 개수 조회 (페이지네이션용) - 필터 조건 반영
    let countQuery = `SELECT COUNT(*) as total FROM fraud_reports r WHERE r.status = 'VERIFIED'`;
    const countParams = [];

    if (keyword) {
      countQuery += ` AND (r.title LIKE ? OR r.location LIKE ?)`;
      countParams.push(`%${keyword}%`, `%${keyword}%`);
    }

    if (type) {
      countQuery += ` AND r.damage_type = ?`;
      countParams.push(type);
    }

    if (location) {
      countQuery += ` AND r.location LIKE ?`;
      countParams.push(`%${location}%`);
    }

    if (amount) {
      const amountNum = parseInt(amount);
      if (amountNum === 300000001) {
        countQuery += ` AND r.damage_amount >= ?`;
        countParams.push(300000000);
      } else {
        countQuery += ` AND r.damage_amount <= ?`;
        countParams.push(amountNum);
      }
    }

    const [countResult] = await conn.query(countQuery, countParams);

    console.log(`📤 신고 목록 조회: ${rows.length}개 반환 (limit=${limit}, totalCount=${countResult[0].total})`);

    // 프론트엔드 형식에 맞게 변환
    const items = rows.map((row) => {
      // 피해 유형 라벨
      const damageTypeMap = {
        deposit: "보증금 미반환",
        dual: "이중계약",
        trust: "신탁사기",
        illegal: "불법 건축물",
        other: "기타",
      };

      // 날짜 포맷팅
      const date = new Date(row.created_at)
        .toLocaleDateString("ko-KR", {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        })
        .replace(/\./g, ".")
        .replace(/\s/g, "");

      // 피해 금액 포맷팅
      const amount = row.damage_amount
        ? `${parseInt(row.damage_amount).toLocaleString()}원`
        : "0원";

      return {
        id: row.id,
        title:
          row.title ||
          `${damageTypeMap[row.damage_type] || row.damage_type} 피해 신고`,
        location: row.location || row.address || "위치 미확인",
        amount: amount,
        date: date,
        views: row.view_count || 0,
        tags: [
          {
            type: "location",
            text: row.location ? row.location.split(" ")[0] : "지역",
          },
          {
            type: "warning",
            text: damageTypeMap[row.damage_type] || row.damage_type || "기타",
          },
        ],
        writer_name: row.writer_name,
      };
    });

    return {
      totalCount: countResult[0].total,
      items: items,
    };
  } finally {
    conn.release();
  }
};

// 2. 신고 작성
exports.createReport = async (userId, data, fileUrls) => {
  const conn = await pool.getConnection();
  try {
    // 프론트엔드에서 보내는 데이터 형식에 맞게 조정
    // type, date, amount, description을 받아서 title, location, address 생성
    const damageTypeMap = {
      deposit: "보증금 미반환",
      dual: "이중계약",
      trust: "신탁사기",
      illegal: "불법 건축물",
      other: "기타",
    };

    // 제목이 있으면 사용하고, 없으면 피해 유형으로 자동 생성
    const title =
      data.title || `${damageTypeMap[data.type] || data.type} 피해 신고`;
    const location = data.location || "미확인"; // 프론트엔드에서 보내지 않으면 기본값
    const address = data.address || ""; // 프론트엔드에서 보내지 않으면 빈 문자열

    console.log(
      `📤 신고 작성 요청: userId=${userId}, type=${data.type}, amount=${data.amount}, location=${location}, address=${address}`
    );

    const [result] = await conn.query(
      `INSERT INTO fraud_reports 
      (user_id, title, damage_type, location, address, damage_amount, content, evidence_files, status) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'SUBMITTED')`,
      [
        userId,
        title,
        data.type,
        location,
        address,
        parseInt(data.amount) || 0,
        data.description,
        JSON.stringify(fileUrls || []), // 파일 URL 배열을 JSON 문자열로 저장
      ]
    );

    console.log(
      `✅ 신고 작성 완료: reportId=${result.insertId}, title=${title}`
    );
    return result.insertId;
  } catch (error) {
    console.error(`❌ 신고 작성 오류:`, error);
    throw error;
  } finally {
    conn.release();
  }
};

// 3. 신고 상세 조회
exports.getReportDetail = async (id) => {
  const conn = await pool.getConnection();
  try {
    console.log(`📤 신고 상세 조회: reportId=${id}`);

    // 조회수 증가
    const [updateResult] = await conn.query(
      "UPDATE fraud_reports SET view_count = view_count + 1 WHERE id = ?",
      [id]
    );
    console.log(
      `📈 조회수 증가 완료: reportId=${id}, affectedRows=${updateResult.affectedRows}`
    );

    const [rows] = await conn.query(
      `SELECT r.*, u.nickname as writer_name, u.email as writer_email
       FROM fraud_reports r 
       JOIN users u ON r.user_id = u.id 
       WHERE r.id = ?`,
      [id]
    );

    if (rows.length === 0) {
      console.log(`❌ 신고를 찾을 수 없음: reportId=${id}`);
      return null;
    }

    const report = rows[0];
    console.log(
      `✅ 신고 상세 조회 완료: reportId=${id}, title=${report.title}, status=${report.status}, view_count=${report.view_count}`
    );
    console.log(`📋 반환할 데이터:`, {
      id: report.id,
      title: report.title,
      damage_type: report.damage_type,
      location: report.location,
      address: report.address,
      damage_amount: report.damage_amount,
      content: report.content
        ? report.content.substring(0, 50) + "..."
        : "없음",
      status: report.status,
      evidence_files: report.evidence_files ? "있음" : "없음",
    });
    return report;
  } catch (error) {
    console.error(`❌ 신고 상세 조회 오류:`, error);
    throw error;
  } finally {
    conn.release();
  }
};

// 4. 관리자: 대기중인 신고 조회
exports.getPendingReports = async ({ page, limit }) => {
  const offset = (page - 1) * limit;
  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.query(
      `SELECT r.*, u.nickname as writer_name, u.email as writer_email
       FROM fraud_reports r 
       JOIN users u ON r.user_id = u.id 
       WHERE r.status = 'SUBMITTED'
       ORDER BY r.created_at DESC
       LIMIT ? OFFSET ?`,
      [parseInt(limit), parseInt(offset)]
    );

    // 전체 개수 조회
    const [countResult] = await conn.query(
      "SELECT COUNT(*) as total FROM fraud_reports WHERE status = 'SUBMITTED'"
    );

    // 프론트엔드 형식에 맞게 변환
    const damageTypeMap = {
      deposit: "보증금 미반환",
      dual: "이중계약",
      trust: "신탁사기",
      illegal: "불법 건축물",
      other: "기타",
    };

    const items = rows.map((row) => ({
      id: row.id,
      title: row.title,
      damage_type: row.damage_type,
      damage_type_label: damageTypeMap[row.damage_type] || row.damage_type,
      date: new Date(row.created_at)
        .toLocaleDateString("ko-KR", {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        })
        .replace(/\./g, ".")
        .replace(/\s/g, ""),
      content: row.content,
      summary: row.content?.substring(0, 100) + "...",
      location: row.location,
      address: row.address,
      damage_amount: row.damage_amount,
      evidence_files: row.evidence_files,
      writer_name: row.writer_name,
      writer_email: row.writer_email,
      created_at: row.created_at,
    }));

    return {
      totalCount: countResult[0].total,
      items: items,
    };
  } finally {
    conn.release();
  }
};

// 5. 신고 삭제 (작성자만 가능, VERIFIED 상태는 삭제 불가)
exports.deleteReport = async (reportId, userId) => {
  const conn = await pool.getConnection();
  try {
    // 신고 존재 및 소유권 확인
    const [rows] = await conn.query(
      "SELECT id, user_id, status FROM fraud_reports WHERE id = ?",
      [reportId]
    );

    if (rows.length === 0) {
      const error = new Error("REPORT_NOT_FOUND");
      throw error;
    }

    const report = rows[0];

    // 작성자 확인
    if (report.user_id !== userId) {
      const error = new Error("UNAUTHORIZED");
      throw error;
    }

    // VERIFIED 상태는 삭제 불가
    if (report.status === "VERIFIED") {
      const error = new Error("CANNOT_DELETE_VERIFIED");
      throw error;
    }

    // 증빙 파일 삭제 (로컬 저장소 사용 시)
    if (report.evidence_files) {
      try {
        const fileUrls =
          typeof report.evidence_files === "string"
            ? JSON.parse(report.evidence_files)
            : report.evidence_files;

        if (Array.isArray(fileUrls)) {
          const fs = require("fs");
          const path = require("path");

          fileUrls.forEach((url) => {
            if (url && url.startsWith("/uploads/evidence/")) {
              const filePath = path.join(
                __dirname,
                "../../",
                url.replace(/^\//, "")
              );
              if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
                console.log(`🗑️ 파일 삭제: ${filePath}`);
              }
            }
          });
        }
      } catch (err) {
        console.warn("⚠️ 파일 삭제 중 오류 (무시):", err.message);
      }
    }

    // 신고 삭제
    await conn.query("DELETE FROM fraud_reports WHERE id = ?", [reportId]);

    console.log(`✅ 신고 삭제 완료: reportId=${reportId}`);
    return { id: reportId };
  } finally {
    conn.release();
  }
};

// 6. 관리자: 신고 승인 처리
exports.approveReport = async (reportId) => {
  const conn = await pool.getConnection();
  try {
    // 신고 존재 확인
    const [rows] = await conn.query(
      "SELECT id FROM fraud_reports WHERE id = ?",
      [reportId]
    );

    if (rows.length === 0) {
      const error = new Error("REPORT_NOT_FOUND");
      throw error;
    }

    // 상태를 VERIFIED로 변경
    await conn.query(
      "UPDATE fraud_reports SET status = 'VERIFIED' WHERE id = ?",
      [reportId]
    );

    // 업데이트된 신고 정보 반환
    const [updatedRows] = await conn.query(
      `SELECT r.*, u.nickname as writer_name 
       FROM fraud_reports r 
       JOIN users u ON r.user_id = u.id 
       WHERE r.id = ?`,
      [reportId]
    );

    return updatedRows[0];
  } finally {
    conn.release();
  }
};

// 7. 관리자: 신고 반려 처리
exports.rejectReport = async (reportId, rejectReason) => {
  const conn = await pool.getConnection();
  try {
    // 신고 존재 확인
    const [rows] = await conn.query(
      "SELECT id FROM fraud_reports WHERE id = ?",
      [reportId]
    );

    if (rows.length === 0) {
      const error = new Error("REPORT_NOT_FOUND");
      throw error;
    }

    // 상태를 REJECTED로 변경하고 반려 사유 저장
    await conn.query(
      "UPDATE fraud_reports SET status = 'REJECTED', reject_reason = ? WHERE id = ?",
      [rejectReason || "반려 사유 없음", reportId]
    );

    console.log(
      `✅ 신고 반려 완료: reportId=${reportId}, reason=${rejectReason}`
    );

    // 업데이트된 신고 정보 반환
    const [updatedRows] = await conn.query(
      `SELECT r.*, u.nickname as writer_name 
       FROM fraud_reports r 
       JOIN users u ON r.user_id = u.id 
       WHERE r.id = ?`,
      [reportId]
    );

    return updatedRows[0];
  } catch (error) {
    console.error(`❌ 신고 반려 오류:`, error);
    throw error;
  } finally {
    conn.release();
  }
};

// 6. 신고 수정
exports.updateReport = async (reportId, userId, data, fileUrls) => {
  const conn = await pool.getConnection();
  try {
    // 신고 존재 및 소유자 확인
    const [rows] = await conn.query(
      "SELECT id, user_id, status FROM fraud_reports WHERE id = ?",
      [reportId]
    );

    if (rows.length === 0) {
      const error = new Error("REPORT_NOT_FOUND");
      throw error;
    }

    const report = rows[0];

    // 소유자 확인
    if (report.user_id !== userId) {
      const error = new Error("UNAUTHORIZED");
      error.message = "본인이 작성한 신고만 수정할 수 있습니다.";
      throw error;
    }

    // 승인된 신고는 수정 불가
    if (report.status === "VERIFIED" || report.status === "APPROVED") {
      const error = new Error("CANNOT_EDIT_VERIFIED");
      error.message = "승인된 신고는 수정할 수 없습니다.";
      throw error;
    }

    // 피해 유형에 따른 제목 생성
    const damageTypeMap = {
      deposit: "보증금 미반환",
      dual: "이중계약",
      trust: "신탁사기",
      illegal: "불법 건축물",
      other: "기타",
    };

    // 제목이 있으면 사용하고, 없으면 피해 유형으로 자동 생성
    const title =
      data.title || `${damageTypeMap[data.type] || data.type} 피해 신고`;
    const location = data.location || report.location || "미확인";
    const address = data.address || report.address || "";

    console.log(
      `📤 신고 수정 요청: reportId=${reportId}, userId=${userId}, type=${data.type}`
    );

    // 프론트엔드에서 보낸 fileUrls에 기존 파일과 새 파일이 모두 포함되어 있음
    // fileUrls가 없으면 기존 파일 유지
    let finalFileUrls = fileUrls || [];
    if (finalFileUrls.length === 0 && report.evidence_files) {
      try {
        finalFileUrls =
          typeof report.evidence_files === "string"
            ? JSON.parse(report.evidence_files)
            : report.evidence_files;
      } catch (e) {
        console.warn("기존 파일 URL 파싱 실패:", e);
        finalFileUrls = [];
      }
    }

    // 신고 정보 업데이트
    await conn.query(
      `UPDATE fraud_reports 
       SET title = ?, damage_type = ?, location = ?, address = ?, 
           damage_amount = ?, content = ?, evidence_files = ?
       WHERE id = ? AND user_id = ?`,
      [
        title,
        data.type,
        location,
        address,
        parseInt(data.amount) || 0,
        data.description,
        JSON.stringify(finalFileUrls),
        reportId,
        userId,
      ]
    );

    console.log(`✅ 신고 수정 완료: reportId=${reportId}`);

    // 업데이트된 신고 정보 반환
    const [updatedRows] = await conn.query(
      `SELECT r.*, u.nickname as writer_name 
       FROM fraud_reports r 
       JOIN users u ON r.user_id = u.id 
       WHERE r.id = ?`,
      [reportId]
    );

    return updatedRows[0];
  } catch (error) {
    console.error(`❌ 신고 수정 오류:`, error);
    throw error;
  } finally {
    conn.release();
  }
};
