import type { Person } from "./model";
// Meaning or conventional Chinese rendering. Key by source, not pool order.
const translated = new Map(
  Object.entries({
    하늘: "天空",
    새봄: "新春",
    노을: "晚霞",
    여름: "夏日",
    겨울: "冬雪",
    가을: "秋日",
    봄빛: "春光",
    별빛: "星光",
    은별: "銀星",
    아라: "雅羅",
    이슬: "晨露",
    솔비: "率妃",
    다온: "多溫",
    바다: "大海",
    보라: "紫羅",
    하리: "夏莉",
    세리: "世莉",
    예나: "藝娜",
    한별: "韓星",
    채아: "彩雅",
    나래: "娜萊",
    예솔: "藝率",
    가람: "江河",
    사랑: "莎朗",
    소리: "音律",
    산들: "山野",
    새벽: "黎明",
    시온: "時溫",
    초롱: "初瓏",
    아린: "雅潾",
    서리: "瑞莉",
    은솔: "恩率",
    해솔: "海率",
    다솜: "多恩",
    별하: "星夏",
    연우: "延祐",
    이안: "伊安",
    하람: "夏嵐",
    한결: "韓潔",
    하연: "夏妍",
    라온: "樂恩",
    은하: "銀河",
    아름: "雅凜",
    달빛: "月光",
    슬기: "瑟琪",
    지오: "志悟",
    하진: "夏珍",
    수아: "秀雅",
    솔아: "率雅",
    아람: "雅嵐",
    나리: "娜莉",
    남우: "南祐",
    다빈: "多彬",
    도담: "桃潭",
    새별: "新星",
    소율: "昭律",
    한울: "韓蔚",
    이든: "伊登",
    재하: "宰河",
    서율: "瑞律",
    지율: "智律",
    다비: "多妃",
    도하: "度河",
    서아: "瑞雅",
    태오: "泰悟",
    유라: "侑羅",
    리안: "利安",
    가온: "佳溫",
    세나: "世娜",
    해나: "海娜",
    우주: "宇宙",
    유하: "侑夏",
    나윤: "娜允",
    예린: "藝隣",
    재이: "宰伊",
    유리: "侑莉",
    채원: "彩媛",
    지유: "智侑",
    재윤: "宰允",
    미르: "米爾",
    세빈: "世彬",
    다윤: "多允",
    나봄: "娜春",
    도영: "道英",
    은찬: "恩燦",
    루미: "露美",
    연하: "延夏",
    단비: "甘雨",
    하나: "荷娜",
    이레: "伊蕾",
    수빈: "秀彬",
    수호: "守護",
    윤슬: "波光",
    현우: "賢宇",
    희주: "熙珠",
    진우: "珍祐",
    해인: "海仁",
    한솔: "韓率",
    주원: "珠媛",
    하온: "夏溫",
  }),
);
function romanize(s: string) {
  return s.replace(/[가-힣]/g, (c) => {
    const n = c.charCodeAt(0) - 44032;
    return (
      "g kk n d tt r m b pp s ss _ j jj ch k t p h"
        .split(" ")
        [Math.floor(n / 588)].replace("_", "") +
      "a ae ya yae eo e yeo ye o wa wae oe yo u wo we wi yu eu ui i".split(" ")[
        Math.floor(n / 28) % 21
      ] +
      " g k k n n n t l k m p l l p l m p p t t ng t t k t p t".split(" ")[
        n % 28
      ]
    );
  });
}
export function translatedAlias(s: string) {
  return translated.get(s) ?? romanize(s);
}
export function displayName(p: Person) {
  const id = p.identity;
  if (!p.debutOn || !id) return p.legalName;
  if (id.aliasType === "韓文") return translatedAlias(id.stage);
  if (!/[가-힣]/.test(id.stage)) return id.stage;
  if (
    id.aliasType === "名字" &&
    id.local.endsWith(id.stage) &&
    /^[\p{Script=Han}]+$/u.test(p.legalName)
  )
    return p.legalName.slice(-id.stage.length);
  if (id.aliasType === "完整本名" && !/[가-힣]/.test(p.legalName))
    return p.legalName;
  return romanize(id.stage);
}
