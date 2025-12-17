/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: "#2563EB", // 이미지의 파란색 (Royal Blue 계열)
        danger: "#EF4444", // 위험 등급 빨간색
        warning: "#F59E0B", // 경고 등급 노란색
      },
    },
  },
  plugins: [],
};
