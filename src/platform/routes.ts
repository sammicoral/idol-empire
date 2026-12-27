import {
  LayoutDashboard,
  MicVocal,
  Sprout,
  Disc3,
  BriefcaseBusiness,
  Newspaper,
  ChartNoAxesCombined,
  Building2,
  Wallet,
  Library,
  Settings,
} from "lucide-react";
export const menu = [
  [
    LayoutDashboard,
    "CEO 辦公室",
    ["公司總覽", "待辦事項", "通知中心", "行事曆", "營運週報"],
  ],
  [MicVocal, "藝人管理", ["旗下團體", "個人藝人", "藝人合約", "活動安排"]],
  [Sprout, "新人培育", ["人才招募", "星探", "練習生", "培訓管理"]],
  [Disc3, "音樂製作", ["歌曲庫", "專輯企劃", "音樂製作", "回歸安排"]],
  [BriefcaseBusiness, "商業活動", ["品牌代言", "演唱會及巡演", "個人活動"]],
  [Newspaper, "媒體與社群", ["娛樂新聞", "網路論壇", "Instagram", "Weverse"]],
  [
    ChartNoAxesCombined,
    "市場與競爭",
    ["音樂榜單", "競爭公司", "產業趨勢", "頒獎典禮"],
  ],
  [
    Building2,
    "公司管理",
    [
      "公司資訊",
      "組織部門",
      "員工管理",
      "員工招募",
      "公司設施",
      "子公司",
      "企業收購",
    ],
  ],
  [
    Wallet,
    "財務管理",
    ["財務總覽", "收入及支出", "資產負債", "融資", "股權", "股票"],
  ],
  [
    Library,
    "產業資料庫",
    [
      "藝人資料庫",
      "團體資料庫",
      "公司資料庫",
      "音樂作品",
      "專輯與單曲",
      "歷史陣容",
      "產業歷史",
    ],
  ],
  [Settings, "遊戲設定", ["存檔管理", "介面設定", "通知偏好", "返回主選單"]],
] as const;
export const upcoming: Record<string, string> = {
  藝人合約: "管理簽約、合約條款與續約。",
  活動安排: "協調藝人工作與休息時間。",
  培訓管理: "安排課程與考核。",
  歌曲庫: "管理可用曲目與作品授權。已發行的歌曲可在產業資料庫查看。",
  專輯企劃: "規劃專輯主題與選曲。",
  音樂製作: "安排錄音與製作人。",
  回歸安排: "規劃發片日期及宣傳。",
  品牌代言: "評估品牌合作邀約。",
  演唱會及巡演: "規劃場次與巡演城市。",
  個人活動: "安排個人通告與合作。",
  娛樂新聞: "閱讀遊戲世界的產業新聞。",
  網路論壇: "追蹤討論與輿情。",
  Instagram: "管理藝人社群貼文。",
  Weverse: "查看粉絲社群互動。",
  音樂榜單: "比較作品排行。",
  產業趨勢: "觀察曲風與市場變化。",
  頒獎典禮: "查看提名與得獎紀錄。",
  組織部門: "設定部門分工與授權。",
  員工招募: "招募核心職位及行政團隊。",
  公司設施: "管理練習室與錄音設施。",
  子公司: "檢視旗下企業。",
  企業收購: "評估收購標的與交易。",
  資產負債: "檢視完整資產與負債明細。",
  融資: "評估融資方案。",
  股權: "檢視持股結構。",
  股票: "查看上市與股價資訊。",
};
export const pages: string[] = menu.flatMap(([, , items]) => [...items]);
export const href = (page: string) =>
  page === "返回主選單" ? "#/" : "#/" + encodeURIComponent(page);
export function goTo(hash: string) {
  if (location.hash === hash) window.dispatchEvent(new Event("intake-target"));
  else location.hash = hash;
}
export function current() {
  try {
    return decodeURIComponent(location.hash.slice(2));
  } catch {
    return "";
  }
}
