// 간단한 fetch 기반 API 클라이언트
const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080";

export async function request(
  path,
  { method = "GET", body, headers = {}, params } = {}
) {
  const token = localStorage.getItem("accessToken");

  // Query parameters 처리
  let url = API_BASE + path;
  if (params && Object.keys(params).length > 0) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        searchParams.append(key, value);
      }
    });
    const queryString = searchParams.toString();
    if (queryString) {
      url += (path.includes("?") ? "&" : "?") + queryString;
    }
  }

  const opts = {
    method,
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
  };

  if (token) {
    opts.headers["Authorization"] = `Bearer ${token}`;
  }

  // FormData인 경우 Content-Type을 설정하지 않음 (브라우저가 자동으로 설정)
  if (body instanceof FormData) {
    delete opts.headers["Content-Type"];
    opts.body = body;
  } else if (body) {
    opts.body = JSON.stringify(body);
  }

  let res;
  try {
    console.log(`📤 API Request: ${method} ${url}`);
    if (token) {
      console.log(`📤 Token: ${token.substring(0, 20)}...`);
    }
    res = await fetch(url, opts);
    console.log(`📥 API Response: ${res.status} ${res.statusText}`);
  } catch (error) {
    // 네트워크 오류나 CORS 오류 등 fetch 자체가 실패한 경우
    console.error(`❌ Network error:`, error);
    const err = new Error(
      error.message ||
        "서버에 연결할 수 없습니다. 서버가 실행 중인지 확인해주세요."
    );
    err.status = 0;
    err.data = {
      message: "서버에 연결할 수 없습니다.",
      originalError: error.message,
      url: url,
    };
    throw err;
  }

  if (!res.ok) {
    const text = await res.text();
    let data = text;
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
    const err = new Error(res.statusText || "API error");
    err.status = res.status;
    err.data = data;
    throw err;
  }

  // 204 No Content
  if (res.status === 204) return null;

  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return res.json();
  }

  return res.text();
}

const client = {
  request,
  getBaseURL: () => API_BASE,
  get: (path, options = {}) => request(path, { ...options, method: "GET" }),
  post: (path, body, options = {}) =>
    request(path, { ...options, method: "POST", body }),
  put: (path, body, options = {}) =>
    request(path, { ...options, method: "PUT", body }),
  delete: (path, options = {}) =>
    request(path, { ...options, method: "DELETE" }),
};

export default client;
