export const companySizes = [
  "小型及獨立公司",
  "中型公司",
  "中大型公司",
  "娛樂龍頭公司",
];
export const companySize = (size?: string) =>
  size === "四大娛樂公司" ? companySizes[3] : (size ?? "");
