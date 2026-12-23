export const grades = ["F", "E", "D", "C", "B", "A", "S", "SS", "SSS"] as const;
export type Grade = (typeof grades)[number];
export const rank = (g: Grade) => grades.indexOf(g);
export const skillLabels = [
  "歌唱",
  "舞蹈",
  "Rap",
  "舞台表現力",
  "外貌",
  "魅力",
];
export type Gender = "男" | "女" | "混合";
export interface CoreMember {
  stage: string;
  legal: string;
  age: number;
  background: string;
  position: string;
  skills?: number[];
}
function roster(lines: string): CoreMember[] {
  return lines
    .trim()
    .split("\n")
    .map((line) => {
      const [stage, legal, age, bg, position, scores] = line.split("|");
      return {
        stage,
        legal,
        age: Number(age),
        background: bg || "韓國",
        position,
        skills: scores?.split(",").map(Number),
      };
    });
}
type Core = [
  number,
  string,
  string,
  Gender,
  Grade,
  string,
  string,
  string[],
  number[] | null,
  CoreMember[],
];
export const core: Core[] = [
  [
    1,
    "A.C.E.S",
    "2005-09-16",
    "男",
    "A",
    "ROYAL",
    "低頻率團體活動",
    ["成熟優雅", "復古懷舊"],
    [22, 30, 16, 12, 20],
    roster(`
JAEHYUN|韓在賢|34||隊長、主唱|95,72,32,91,82,88
MINHO|徐珉浩|33||領唱、門面|79,70,28,84,94,91
KAIRO|姜泰勳|33||主Rapper|48,76,94,92,80,93
YUN|李承允|32||主舞、領唱|81,94,40,95,84,87
JUN|朴賢俊|31||主唱、忙內|92,78,35,88,89,90`),
  ],
  [
    1,
    "LOVE GENERATION",
    "2009-08-07",
    "女",
    "S",
    "LOVELY",
    "個人活動為主",
    ["清純青春", "甜美可愛"],
    [19, 23, 11, 8, 7, 7, 9, 10, 6],
    roster(`
SEOYEON|金瑞妍|29||隊長、主唱|97,72,25,91,85,94
YUNA|林宥娜|29||Center、門面|72,83,31,92,98,96
TIFF|Stephanie Han|29|韓裔美國人|領唱|87,75,35,88,88,92
JIWON|鄭智媛|30||主唱|94,68,24,85,85,86
SOHEE|崔昭熙|28||主舞|65,97,72,95,82,90
NARI|李娜莉|29||領舞、領唱|82,88,30,86,89,85
HANA|朴荷娜|28||領舞、Rapper|70,91,78,88,93,89
EUNBI|姜恩妃|28||領唱、綜藝|81,77,42,87,86,95
MINSEO|尹敏瑞|27||主唱、忙內|91,81,28,89,91,88`),
  ],
  [
    1,
    "E:XIS",
    "2013-04-19",
    "男",
    "SS",
    "AXIS",
    "現役頂級團體",
    ["未來科技", "奇幻世界觀"],
    [7, 20, 8, 10, 9, 13, 16, 12, 5],
    roster(`
SUHYEON|崔秀賢|28||隊長、領唱|87,79,35,87,91,86
DOHA|權度河|27||主唱|98,76,25,93,84,96
RAY|文志勳|27||主唱|96,73,30,89,85,87
JAEWON|金在元|26||主唱|97,70,22,90,88,92
YIXUAN|陳奕軒|28|中國|主舞、領唱|79,97,58,94,91,93
CHAN|李燦宇|27||主Rapper|74,77,94,91,94,93
KIAN|鄭基安|25||主舞、Center|68,99,75,98,95,98
SEON|姜世溫|25||領舞、門面|65,90,72,90,98,94
HAYATO|藤原隼人|24|日本|領Rapper、忙內|71,89,85,87,90,88`),
  ],
  [
    1,
    "Red Velvet",
    "2016-08-05",
    "女",
    "A",
    "ReVeluv",
    "現役一線女團",
    ["夢幻神秘", "實驗藝術"],
    [33, 15, 21, 23, 8],
    roster(`
SERIN|韓世凜|26||隊長、門面、領Rapper|74,84,83,90,98,95
JIYOON|韓智允|22||主唱、領舞|94,81,28,88,87,92
YURI|高宥莉|24||主舞、領唱|88,97,42,97,89,94
YEONSEO|白妍書|23||領唱、Center|85,78,36,91,94,96
HAEUN|宋夏恩|20||領Rapper、忙內|78,80,79,84,86,87`),
  ],
  [
    2,
    "BIGBANG",
    "2006-08-25",
    "男",
    "S",
    "V.I.P",
    "團體活動休止",
    ["街頭潮流", "暗黑叛逆"],
    [34, 21, 23, 13, 9],
    roster(`
KNOX|權泰元|32||隊長、製作人
RUSH|崔道勳|32||主Rapper
TAEYUL|李泰律|31||主唱、主舞
HYUN|姜賢宇|30||主唱
LEO|朴志赫|29||領唱、忙內`),
  ],
  [
    2,
    "WILD CARD",
    "2010-05-21",
    "女",
    "A",
    "JOKERS",
    "2018年已解散",
    ["強勢自信", "街頭潮流"],
    null,
    roster(`
RAVEN|尹彩琳|30||隊長、主Rapper
BELLA|鄭秀雅|32||主唱
JIN|李惠珍|31||領唱、門面
NIKI|金娜京|26||主舞、忙內`),
  ],
  [
    2,
    "OFFTRACK",
    "2014-10-17",
    "男",
    "A",
    "TRACKERS",
    "正常活動",
    ["街頭潮流", "實驗藝術"],
    null,
    roster(`
DEAN|宋俊赫|26||隊長、製作人
ZERO|林東賢|25||主Rapper
JAYDEN|Jayden Moon|25|韓美混血|領Rapper
SEUNG|金承宰|24||主唱
KENTO|佐藤健斗|24|日本|主舞
WON|徐智元|23||領唱、門面
LUKE|李宰律|22||領舞、忙內`),
  ],
  [
    2,
    "BLACKPINK",
    "2016-08-12",
    "女",
    "SS",
    "BLINK",
    "全球頂級女團",
    ["強勢自信", "街頭潮流"],
    [19, 29, 22, 30],
    roster(`
SIA|徐智雅|24||主唱、門面
RUBY|姜睿娜|23||主Rapper
ELLE|Eleanor Kim|22|韓裔澳洲人|主唱
NALI|Nalin Suthara|22|泰國|主舞、領Rapper`),
  ],
  [
    3,
    "GIRLS’ CLUB",
    "2007-06-15",
    "女",
    "A",
    "BESTIES",
    "個人活動為主",
    ["復古懷舊", "甜美可愛"],
    null,
    roster(`
YERIN|金藝琳|31||隊長、主唱
SOYUL|朴昭律|30||領唱
HAILEY|李夏莉|29||主Rapper
JIA|鄭智雅|28||主舞、門面
MINA|徐敏雅|27||領唱、忙內`),
  ],
  [
    3,
    "6PM",
    "2010-09-03",
    "男",
    "B",
    "RUSH HOUR",
    "低頻率團體活動",
    ["成熟優雅", "強勢自信"],
    null,
    roster(`
JINWOO|姜振宇|30||隊長、主唱
TEO|Teerawat Suriya|30|泰國|領唱、門面
HYUK|金志赫|29||主Rapper
DAON|朴多溫|29||主舞
SIWOO|韓時宇|28||主唱
JAE|吳在民|27||領唱、忙內`),
  ],
  [
    3,
    "TWICE",
    "2015-10-23",
    "女",
    "SS",
    "ONCE",
    "亞洲頂級女團",
    ["甜美可愛", "清純青春"],
    [14, 8, 12, 14, 11, 10, 8, 8, 15],
    roster(`
CHAEYUN|韓彩允|24||領唱、Center
HYEIN|崔惠仁|23||領唱
AYAKA|森川彩花|23|日本|主舞
RIKO|小林莉子|22|日本|領唱
JIHA|金智夏|22||隊長、主唱
MIREI|水野美玲|22|日本|領舞
DAHEE|朴多熙|21||領Rapper
YEWON|李藝媛|20||主Rapper
YUNFEI|沈昀霏|20|台灣|門面、忙內`),
  ],
  [
    3,
    "Stray Kids",
    "2018-03-30",
    "男",
    "A",
    "STAY",
    "快速崛起的一線男團",
    ["暗黑叛逆", "街頭潮流"],
    null,
    roster(`
CHRIS|Christopher Lee|22|韓裔澳洲人|隊長、製作人
MINJAE|姜珉宰|21||主舞
BLAKE|徐東旭|20||主Rapper
HYEON|金賢律|20||領舞、門面
JINO|韓志諾|20||Rapper、製作人
ALEX|Alexander Park|19|韓美混血|領Rapper
SEUNGHA|李承夏|19||主唱
IAN|尹利安|18||領唱、忙內`),
  ],
  [
    4,
    "BTS",
    "2013-06-14",
    "男",
    "SSS",
    "ARMY",
    "全球現象級團體",
    ["街頭潮流", "暗黑叛逆"],
    [13, 12, 12, 11, 15, 19, 18],
    roster(`
NEO|韓俊赫|25||隊長、主Rapper|64,70,98,88,71,90
SEOK|金民碩|27||領唱、門面|86,75,62,85,84,90
DUSK|閔宰河|26||Rapper、製作人|62,77,96,89,75,91
SUNNY|鄭河俊|25||主舞、Rapper|74,98,88,91,73,91
YUL|朴志律|24||主舞、領唱|85,96,65,93,77,93
RUNE|姜道賢|24||領唱、門面|86,82,65,94,100,94
JIWOO|李智宇|22||主唱、Center、忙內|93,88,80,95,93,96`),
  ],
  [
    4,
    "TXT",
    "2019-03-08",
    "男",
    "B",
    "MOA",
    "高人氣新人",
    ["清新青春", "奇幻世界觀"],
    null,
    roster(`
YEJUN|崔藝俊|20||主舞、領Rapper
SIYUN|金時允|19||隊長、領唱
HARU|李夏律|18||領唱、門面
TAEO|鄭泰伍|17||主唱
NOAH|Noah Bennett|17|韓美混血|領唱、忙內`),
  ],
  [
    4,
    "LE SSERAFIM",
    "2019-09-20",
    "女",
    "B",
    "FEARNOT",
    "高人氣新人",
    ["強勢自信", "成熟優雅"],
    null,
    roster(`
RIO|水瀨莉央|21|日本|領唱
SEOLA|金雪雅|20||隊長、主唱
YEL|林藝琳|19||領唱、Rapper
REINA|橘玲奈|18|日本|主舞
EUNHA|朴恩夏|17||領舞、忙內`),
  ],
];
// Original readings for the supplied fictional Korean identities, keyed by their fixed stage names.
export const readings: Record<string, string> = Object.fromEntries(
  `
JAEHYUN 한재현 Han Jae-hyeon
MINHO 서민호 Seo Min-ho
KAIRO 강태훈 Kang Tae-hun
YUN 이승윤 Lee Seung-yun
JUN 박현준 Park Hyeon-jun
SEOYEON 김서연 Kim Seo-yeon
YUNA 임유나 Lim Yu-na
JIWON 정지원 Jung Ji-won
SOHEE 최소희 Choi So-hui
NARI 이나리 Lee Na-ri
HANA 박하나 Park Ha-na
EUNBI 강은비 Kang Eun-bi
MINSEO 윤민서 Yoon Min-seo
SUHYEON 최수현 Choi Su-hyeon
DOHA 권도하 Kwon Do-ha
RAY 문지훈 Moon Ji-hun
JAEWON 김재원 Kim Jae-won
CHAN 이찬우 Lee Chan-u
KIAN 정기안 Jung Gi-an
SEON 강세온 Kang Se-on
SERIN 한세름 Han Se-reum
JIYOON 한지윤 Han Ji-yun
YURI 고유리 Ko Yu-ri
YEONSEO 백연서 Baek Yeon-seo
HAEUN 송하은 Song Ha-eun
KNOX 권태원 Kwon Tae-won
RUSH 최도훈 Choi Do-hun
TAEYUL 이태율 Lee Tae-yul
HYUN 강현우 Kang Hyeon-u
LEO 박지혁 Park Ji-hyeok
RAVEN 윤채림 Yoon Chae-rim
BELLA 정수아 Jung Su-a
JIN 이혜진 Lee Hye-jin
NIKI 김나경 Kim Na-gyeong
DEAN 송준혁 Song Jun-hyeok
ZERO 임동현 Lim Dong-hyeon
SEUNG 김승재 Kim Seung-jae
WON 서지원 Seo Ji-won
LUKE 이재율 Lee Jae-yul
SIA 서지아 Seo Ji-a
RUBY 강예나 Kang Ye-na
YERIN 김예림 Kim Ye-rim
SOYUL 박소율 Park So-yul
HAILEY 이하리 Lee Ha-ri
JIA 정지아 Jung Ji-a
MINA 서민아 Seo Min-a
JINWOO 강진우 Kang Jin-u
HYUK 김지혁 Kim Ji-hyeok
DAON 박다온 Park Da-on
SIWOO 한시우 Han Si-u
JAE 오재민 Oh Jae-min
CHAEYUN 한채윤 Han Chae-yun
HYEIN 최혜인 Choi Hye-in
JIHA 김지하 Kim Ji-ha
DAHEE 박다희 Park Da-hui
YEWON 이예원 Lee Ye-won
MINJAE 강민재 Kang Min-jae
BLAKE 서동욱 Seo Dong-uk
HYEON 김현율 Kim Hyeon-yul
JINO 한지노 Han Ji-no
SEUNGHA 이승하 Lee Seung-ha
IAN 윤리안 Yoon Ri-an
NEO 한준혁 Han Jun-hyeok
SEOK 김민석 Kim Min-seok
DUSK 민재하 Min Jae-ha
SUNNY 정하준 Jung Ha-jun
YUL 박지율 Park Ji-yul
RUNE 강도현 Kang Do-hyeon
JIWOO 이지우 Lee Ji-u
YEJUN 최예준 Choi Ye-jun
SIYUN 김시윤 Kim Si-yun
HARU 이하율 Lee Ha-yul
TAEO 정태오 Jung Tae-o
SEOLA 김설아 Kim Seol-a
YEL 임예림 Lim Ye-rim
EUNHA 박은하 Park Eun-ha
`
    .trim()
    .split("\n")
    .map((line) => {
      const [stage, ...parts] = line.split(" ");
      return [stage, parts.join(" ")];
    }),
);
