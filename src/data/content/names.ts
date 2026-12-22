// Full given names are curated. Syllable keys annotate Korean readings, never generate syllable pairs.
export const words = (s: string) => s.trim().split(/\s+/);
function dictionary(s: string) {
  return Object.fromEntries(
    words(s).map((t) => [t[0], { zh: t[1], latin: t.slice(2) }]),
  );
}
export const family = dictionary(
  `김金Kim 이李Lee 박朴Park 최崔Choi 정鄭Jung 강姜Kang 조趙Cho 윤尹Yoon 장張Jang 임林Lim 한韓Han 오吳Oh 서徐Seo 신申Shin 권權Kwon 황黃Hwang 안安Ahn 송宋Song 전全Jeon 고高Ko 문文Moon 손孫Son 양梁Yang 배裴Bae 백白Baek 허許Heo 유柳Yoo 남南Nam 심沈Shim 노盧Noh 하河Ha 곽郭Kwak 성成Sung 차車Cha 주朱Joo 우禹Woo 구具Koo 민閔Min 나羅Na 진陳Jin 지池Ji 엄嚴Eom 원元Won 채蔡Chae 천千Cheon 방方Bang 공孔Gong 현玄Hyun 함咸Ham 변卞Byun 염廉Yeom 여呂Yeo 추秋Choo 도都Do 소蘇So 홍洪Hong`,
);
export const syllable = dictionary(
  `가佳Ga 건建Geon 경京Gyeong 고高Go 규圭Gyu 근根Geun 기基Gi 나娜Na 남南Nam 다多Da 대大Dae 도度Do 동東Dong 라羅Ra 란蘭Ran 려麗Ryeo 련蓮Ryeon 림林Rim 린凜Rin 리莉Ri 민敏Min 명明Myeong 모模Mo 미美Mi 보寶Bo 범範Beom 빈彬Bin 상相Sang 서瑞Seo 석碩Seok 선善Seon 성成Seong 세世Se 소昭So 수秀Su 승承Seung 시時Si 신信Sin 아雅A 안安An 연延Yeon 영永Yeong 예藝Ye 오伍O 완完Wan 용勇Yong 우宇U 원源Won 유宥Yu 윤允Yun 율律Yul 은恩Eun 의義Ui 이怡I 인仁In 온溫On 후厚Hu 담淡Dam 헌憲Heon 람嵐Ram 결潔Gyeol 일一Il 자慈Ja 재在Jae 정廷Jeong 제帝Je 조祚Jo 종宗Jong 주珠Ju 준俊Jun 중中Jung 지智Ji 진振Jin 찬燦Chan 창昌Chang 채彩Chae 철哲Cheol 태泰Tae 하夏Ha 한漢Han 해海Hae 현賢Hyeon 형亨Hyeong 혜惠Hye 호浩Ho 홍洪Hong 화華Hwa 환煥Hwan 효孝Hyo 훈勳Hun 희熙Hui 욱旭Uk 혁赫Hyeok 휘輝Hwi 웅雄Ung 겸謙Gyeom 솜素Som 슬瑟Seul 향香Hyang 랑朗Rang 섭燮Seop 솔率Sol 로路Ro 류流Ryu 권權Gwon 산山San 광光Gwang 병炳Byeong 길吉Gil 문文Mun 엽燁Yeop 비妃Bi 여汝Yeo 택澤Taek`,
);
export const unique = (s: string) => [...new Set(words(s))];
export const korean = [
  unique(`성호 정훈 영수 동현 상훈 지훈 현우 준호 민수 성민 영호 태훈 종현 재현 동욱 승현 상현 경민 승호 기훈 민호 준영 현수 진우 정우 태영 영준 정민 성준 용준 재훈 시형 재영 대현 준석 재민 영재 창민 상우 효준 지성 기현 성훈 동훈 현준 우진 인호 상민 규현 승우 정호 종훈
건우 건희 건호 건영 건민 건형 건수 건혁 경수 경호 경준 경훈 경태 경석 경재 규민 규빈 규성 규진 규호 규하 규원 규태 근영 근우 근호 기범 기성 기태 기우 기웅 기원 기호 기석 남준 남우 남현 남규 대호 대영 대성 대훈 대원 대준 도경 도윤 도현 도훈 도영 도원 도형 도연 도엽 도하 도준 도민 도진 도빈 도환 동민 동우 동윤 동영 동준 동규 동환 동진 동원 동혁 동호 동규 동석 명준 명호 명수 명현 민재 민준 민규 민기 민석 민우 민혁 민성 민찬 민영 민형 민훈 민제 민건 민환 민욱 민하 범준 범수 범규 범진 범석 병준 병호 병현 상준 상혁 상호 상원 상윤 상규 상진 서준 서진 서우 서율 서호 서원 서현 서훈 석진 석훈 석민 선우 선호 선재 선준 선규 성진 성우 성현 성윤 성재 성빈 성원 성혁 세준 세진 세현 세훈 세영 세민 세원 세윤 수호 수현 수혁 수영 수민 수빈 수찬 수환 승준 승민 승훈 승원 승찬 승빈 승재 승혁 승윤 승규 시우 시윤 시현 시원 시준 시훈 시온 시영 시완 시환 시후 신우 연우 연준 영민 영훈 영빈 영진 영현 영우 영규 예준 예성 예찬 예건 예훈 예담 용현 용호 용민 용우 우현 우빈 우영 우성 우준 우석 우재 우혁 우찬 원준 원호 원우 원석 유준 유진 유찬 유현 유민 유성 유빈 유건 윤재 윤호 윤성 윤우 윤석 윤찬 은우 은호 은성 은찬 은혁 은준 이준 이현 이안 이건 이수 인준 인성 인우 재우 재호 재석 재원 재윤 재혁 재성 재하 재형 재욱 정현 정수 정윤 정원 정환 정재 정빈 정욱 정혁 제현 제우 종우 종민 종혁 종호 종원 종석 주원 주헌 주호 주현 주혁 주영 주환 준수 준우 준혁 준형 준원 준현 준민 준서 준희 준성 준하 준환 지우 지호 지민 지환 지섭 지혁 지윤 지한 지후 지현 지준 지율 진호 진수 진영 진혁 진규 진성 찬우 찬희 찬영 찬호 찬혁 창현 창훈 창호 철민 태우 태민 태현 태윤 태호 태준 태경 태환 태양 태형 태성 태진 하준 하민 하진 하윤 하람 한결 한준 현민 현호 현진 현석 현규 현빈 현성 현승 현태 현욱 현서 형준 형민 형진 호준 호진 호영 호현 홍준 효민 희준 희성 희찬 희재 희원 광수 광현 광민 정욱 영광 재겸 승겸 도겸 민겸`),
  unique(`은영 지영 미영 수진 현정 지은 은정 선영 혜진 경희 정은 미정 수경 은경 유진 은주 예진 혜정 영희 효진 희정 성희 민정 혜영 보영 소영 지혜 정희 혜원 진희 은미 미선 선희 은희 현주 영주 세영 수영 민영 지연 소연 미경 진아 보라 정아 지현 미진 지수 경아 현아 예림
가영 가은 가연 가현 가윤 가빈 가원 가희 가인 가민 경민 경진 경원 경은 경연 경현 경미 경주 규리 규빈 규민 나연 나영 나현 나은 나윤 나경 나희 나원 나림 나리 나혜 다현 다은 다인 다영 다연 다희 다빈 다원 다정 다윤 다경 다혜 다민 다진 다림 도연 도희 도아 도윤 도경 리나 리아 리원 리은 리현 리영 리진 리윤 명희 명주 미나 미연 미현 미은 미혜 미라 미희 미주 미소 민지 민아 민희 민서 민경 민하 민주 민채 민현 민경 민진 민선 민유 민수 민영 민정 민효 민혜 민정 민윤 민아 민솔 보민 보경 보미 보은 보현 보윤 보희 서연 서현 서영 서윤 서은 서인 서빈 서희 서민 서아 서진 서경 서원 서율 서하 서주 서정 서우 서린 선아 선미 선화 선주 선경 선혜 선우 선민 성은 성아 성연 성민 성경 세은 세아 세희 세나 세연 세진 세인 세림 세빈 세현 세민 세리 세경 소희 소현 소은 소민 소정 소윤 소진 소원 소율 소빈 소라 소미 소영 소연 수현 수빈 수연 수지 수민 수아 수희 수인 수혜 수은 수경 수정 수린 수윤 수영 수진 수원 수하 승아 승희 승연 승은 승민 승현 승주 시연 시은 시아 시윤 시현 시영 시원 시우 시은 시하 시정 아영 아연 아현 아윤 아진 아라 아린 아인 아민 아희 아은 연희 연주 연아 연서 연지 연우 연경 연수 연진 연정 연화 연빈 연하 연미 영은 영미 영진 영서 영채 영현 예나 예원 예지 예은 예서 예린 예주 예영 예빈 예윤 예리 예진 예인 예희 예경 예현 예슬 예아 예림 우희 우주 원희 유나 유리 유정 유경 유미 유빈 유림 유주 유은 유라 유현 유민 유연 유인 유영 유희 유진 유하 유선 유채 유정 유원 유아 유비 윤아 윤서 윤지 윤희 윤정 윤하 윤진 윤주 윤영 윤채 윤경 윤혜 은지 은서 은채 은빈 은하 은수 은진 은아 은혜 은비 은유 은선 은재 은율 은원 은솔 이나 이현 이서 이경 이진 이수 이연 이은 이채 이슬 이영 이윤 이안 인영 인경 인아 인혜 재희 재은 재영 재인 재경 재원 재윤 정민 정현 정연 정원 정윤 정인 정화 주연 주희 주영 주아 주은 주현 주리 주원 주미 주빈 지아 지윤 지유 지민 지희 지안 지선 지은 지예 지인 지영 지혜 지연 지현 지수 지원 지효 지빈 지율 지우 지오 지후 채원 채영 채윤 채린 채민 채경 채연 채은 채아 채희 채현 채빈 채정 하은 하영 하린 하윤 하연 하경 하정 하늘 하원 하진 하빈 하영 하민 해인 해나 해원 혜빈 혜린 혜민 혜주 효정 효은 효빈 효리 희수 희진 희연 희원`),
].map((list) => list.filter((n) => [...n].every((c) => syllable[c])));
export const jpFamily = unique(
  `佐藤 鈴木 高橋 田中 伊藤 渡邊 山本 中村 小林 加藤 吉田 山田 佐々木 山口 松本 井上 木村 林 齋藤 清水 山崎 森 池田 橋本 阿部 石川 山下 中島 前田 藤田 後藤 岡田 長谷川 村上 近藤 石井 坂本 遠藤 青木 藤井 西村 福田 太田 三浦 藤原 岡本 松田 原田 中川 竹內 小川 金子 和田 中山 石田 上田 森田 小島 柴田 酒井 工藤 橫山 宮崎 宮本 內田 高木 安藤 谷口 大野 丸山 今井 高田 藤本 武田 村田 上野 杉山 增田 小野 大塚 平野 菅原 久保 千葉 岩崎 櫻井 木下 野口 松井 菊地 新井 渡部 大西 佐野 野村 松尾 杉本 大久保 大谷 松岡 西田 川口 東 中田 安田 山內 飯田 西川 水野 吉川 山岸 川崎 平田 中西 五十嵐 本田 大橋 服部 川上 田口 永井 秋山 矢野 岩田 大島 小松 竹田 馬場 田村 石原 黑田 松下 土屋 大森 大石 松原 三宅 北村 菅野 中野 濱田 小山 富田 高山 星野 川村 松浦 長田 片山 須藤 南 宮田 古川 內藤 平井 小西 成田 關口 堀 山中 大川 野田 高野 天野`,
);
export const japanese = [
  unique(
    `健太 拓也 大輔 直樹 翔太 和也 雄太 健一 達也 亮太 誠 俊介 健二 祐介 浩二 俊也 真一 昌也 哲也 裕樹 智也 一郎 修平 悠介 龍一 浩平 慎一 賢治 和真 正樹 隆史 大介 裕也 貴之 英樹 直人 孝之 剛 淳 亮 健 翼 健人 大地 大樹 拓海 直也 海斗 駿 翔 悠斗 陸 蓮 大和 悠真 悠人 樹 陽翔 結翔 颯太 湊 陽太 朝陽 律 蒼 空 太一 翔平 一輝 悠希 直輝 優斗 仁 遼 悠 太陽 晴人 大翔 一真 佑真 陽向 颯 蒼太 凌 雅人 直哉 瑛太 奏太 智樹 達哉 健斗 颯真 海翔 大貴 陸斗 健吾 祐太 悠太 拓真 陽介 啟太 裕太 優太 勇人 拓人 孝太 涼太 一成 悠貴 圭介 俊太 大智 敦也 智久 快斗 龍之介 一馬 悠生 涼介 俊輔 秀明 和希 圭吾 哲平 祐樹 遼太 優作 慎吾 凌介 樹生 和也 陽平 悠也 達人 海人 健生 直斗 航平 一平 隼人 陽一 太朗 晴翔 涼 雅也 拓郎 淳平 航 太郎 明 拓 巧 慎太郎 雄大 創太 光輝 晃 輝 大河 陽 和希 翔也 圭太 春樹`,
  ),
  unique(
    `愛 美穗 真由美 智子 裕子 由美 直美 美紀 惠 美香 真理 佳代 由紀 美佳 里美 明美 陽子 京子 智美 香織 由美子 美雪 綾 美和 玲子 千尋 理惠 麻衣 奈緒 美咲 沙織 彩 夏美 優子 美里 里香 遙 瞳 奈美 杏奈 綾香 由衣 桃子 美月 菜菜子 由佳 綾乃 玲奈 梨花 彩花 香奈 愛美 美優 由奈 遙香 真央 優花 結衣 結菜 陽菜 莉子 心春 美櫻 葵 凜 結愛 杏 澪 愛莉 美羽 花 楓 咲良 芽衣 明莉 美緒 彩乃 紗季 優衣 優奈 花音 朱莉 日菜 葉月 夏帆 由依 陽葵 愛菜 紗奈 美空 雫 結月 羽菜 胡桃 彩音 風花 望 美琴 真奈 愛梨 陽香 優里 早紀 真希 晴香 朋美 愛子 千夏 千惠 奈奈 香澄 明日香 沙耶 友香 奈央 優香 愛理 美奈 美玲 優美 佳奈 志保 美沙 萌 櫻 花梨 華 梨央 七海 愛華 美波 里奈 美鈴 珠希 真帆 美晴 美幸 真由 美奈子 桃香 梨沙 優希 詩織 里紗 舞 奈月 麗奈 萌香 美音 凪沙 遙菜 美乃里 美和子 美智子 春菜 春香 佳音 詩乃 明里 美樹 美菜 紗耶 美也子 菜月 麗華 愛奈 佳穗`,
  ),
];
export const twFamily = [
  ..."陳林黃張李王吳劉蔡楊許鄭謝洪郭邱曾廖賴徐周葉蘇莊呂江何蕭羅高潘簡朱鍾彭游詹胡施沈余趙盧梁顏柯孫魏翁戴范方宋鄧杜傅侯曹薛丁卓馬阮唐藍董溫石蔣古紀姚連馮歐程湯田康姜白汪鄒尤巫鐘黎涂龔嚴韓袁金童陸",
];
export const cnFamily = [
  ..."王李張劉陳楊黃趙吳周徐孫馬朱胡郭何林高羅鄭梁謝宋唐許韓馮鄧曹彭曾蕭田董潘袁蔡蔣余于杜葉程蘇魏呂丁沈任姚盧姜崔鍾譚陸汪范金石廖賈夏韋付方白鄒孟熊秦邱江尹薛閻段雷侯龍史陶賀顧毛郝龔邵萬錢嚴賴覃洪武莫孔湯向常溫康施文牛樊安齊易喬伍龐殷章魯葛歐柳詹梅辛",
];
const shared = [
  unique(
    `志明 建宏 俊傑 家豪 志偉 建華 志成 俊宏 俊豪 明哲 偉豪 俊偉 文彬 文傑 建偉 俊賢 建志 志宏 明輝 偉明 文豪 家明 志遠 建成 明軒 俊輝 健宏 凱文 俊毅 文軒 明翰 志豪 家瑋 家偉 俊宇 俊廷 俊安 冠宇 冠廷 宇軒 家駿 宇翔 宇傑 宇辰 宇豪 宇航 子軒 子豪 子涵 子睿 子傑 子安 子陽 子誠 子銘 子維 子毅 子恆 子揚 子健 子俊 子洋 子翔 子皓 子恩 子昊 浩然 浩宇 浩文 浩軒 浩洋 昊天 昊宇 晨宇 嘉豪 嘉明 嘉俊 嘉文 嘉偉 嘉樂 嘉誠 嘉銘 嘉宇 嘉軒 家樂 家成 家銘 皓宇 皓軒 皓文 奕辰 奕文 奕翔 奕傑 奕安 奕軒 奕宏 奕霖 奕銘 欣宇 承恩 承軒 承宇 承翰 承澤 承安 承浩 承洋 承志 承毅 天宇 天佑 天翔 天成 天樂 一凡 一鳴 博文 博宇 俊逸 俊霖 俊翔 俊彥 俊銘 俊文 俊凱 雨辰 立偉 立群 立軒 思遠 思源 明宇 柏宇 柏翰 柏安 柏霖 柏宏 柏辰 柏豪 鈞宇 哲宇 哲銘 哲豪 哲安 家睿 佳明 旭東 宏偉 睿哲 睿軒 瑞安 宇凡 宇宸 宇彤`,
  ),
  unique(
    `淑芬 美玲 雅婷 淑惠 美華 佩玲 怡君 靜怡 雅雯 佳玲 秀英 雅惠 慧敏 曉玲 惠雯 麗娟 曉燕 秋萍 玉玲 曉敏 惠玲 秀玲 淑貞 麗華 佩君 雅芬 美珍 文慧 文婷 婷婷 欣怡 曉雯 靜雯 詩婷 佳敏 嘉欣 佳欣 佳穎 佳怡 佳慧 佳儀 佳芸 佳恩 佳蓉 佳琪 佳萱 佳妍 佳瑩 佳琳 佳瑜 佳文 佳寧 佳音 佳宜 嘉怡 嘉穎 嘉雯 嘉琳 嘉慧 嘉琪 嘉寧 嘉恩 嘉悅 嘉文 嘉儀 嘉玲 嘉敏 欣妍 欣儀 欣穎 欣宜 欣蓉 欣瑜 欣芸 欣慧 欣婷 欣潔 欣如 欣萍 欣妤 欣蕾 欣雅 思妤 思穎 思妍 思涵 思婷 思怡 思敏 思潔 思琪 思瑜 思瑩 思佳 思雨 思文 思雅 思慧 思寧 思彤 思萱 思芸 思琳 思淇 詩涵 詩雅 詩琪 詩穎 詩妍 詩怡 詩雯 詩晴 詩雨 詩敏 詩韻 詩潔 雨婷 雨彤 雨欣 雨涵 雨晴 雨薇 雨潔 雨桐 雨萱 雅琳 雅琪 雅欣 雅涵 雅文 雅慧 雅芳 雅君 雅靜 雅玲 雅琳 雅妍 雅馨 雅晴 雅潔 雅萱 雅茹 雅儀 雅芸 雅如 子晴 子涵 子瑜 子萱 子欣 子琪 子琳 子芸 子婷 子彤 子妍 怡萱 怡婷 怡靜 怡如 怡安 怡馨 怡潔 怡文 怡雯 怡蓉 怡琳 怡伶`,
  ),
];
export const taiwan = [
  shared[0].concat(
    words("冠霖 冠綸 冠銘 佑廷 佑翔 彥廷 彥宏 育誠 宥廷 鈺翔 祐嘉 宗翰"),
  ),
  shared[1].concat(
    words("宜庭 芷瑜 芷妤 郁婷 郁涵 佩珊 婉婷 品妤 依婷 宛蓉 昱婷 鈺涵"),
  ),
];
export const china = [
  shared[0].concat(
    words("曉東 晨陽 智博 俊峰 宇鵬 明遠 梓豪 梓軒 一航 澤宇 澤楷 睿博"),
  ),
  shared[1].concat(
    words("梓涵 梓萱 夢瑤 夢潔 晨曦 一諾 若曦 宇欣 曉萌 依諾 婉清 依然"),
  ),
];
export const thai = [
  words(
    "Anan Arun Arthit Atthaphon Chai Chaiwat Chanin Chatchai Chinnawat Danai Ekachai Kittipong Kittisak Krit Napat Narin Natthaphon Nattawut Nopparat Panu Phakphum Phanupong Phichit Piyawat Prasert Ratchanon Saran Somchai Suchart Supachai Tanawat Teeraphat Thana Thanakorn Thanawat Thitipong Vichai Wanchai Worawut Yutthana Adisorn Akarin Chayut Chonlatit Kavin Korn Methas Nattapong Phiraphat Prawit Sakda Sarawut Sittichai Surasak Tawan Thirawat Wasan Wichit Yothin",
  ),
  words(
    "Anong Achara Araya Busaba Chanida Chompoo Chutima Darika Duangkamol Fah Kanda Kanya Kanyarat Kannika Lalita Mali Mayuree Nalin Namfon Napasorn Narisa Natthida Nicha Nisa Pailin Pimchanok Pimlada Ploy Praewa Rattana Risa Sirin Suda Sunisa Supaporn Thanya Thidarat Wanida Waranya Yada Amara Anchalee Chanya Chayada Jintana Kamala Kanokwan Ketsara Lalana Maneerat Natcha Nichapa Patchara Phailin Pichaya Rungnapa Saranya Siriwan Suchada Wipada",
  ),
];
export const thaiFamily = words(
  "Srisuk Charoenwong Wongchai Saetang Rattanakul Sutham Siripong Wattanakul Kanchana Saelim Boonmee Promchai Kittikul Thongdee Saechao Sukprasert Chaiyaporn Wongsa Suksawat Phongphan Wongwan Raksakul Maneewong Chaiyawan Intara Sirichai",
);
export const nick = words(
  "Aom Bam Bas Beam Best Bua Cake Champ Chom Cool Da Dao Dear Dew Dream Earth Earn Fah Fai Fern Film First Fluke Fon Gift Golf Grace Gun Guy Ice Ink Jane Jay Jib Joy June Kwan Lek Lin Lookmai May Meen Mint Mook Nam Nan New Nook Noon Nut Ohm Oil Oom Palm Pang Pat Peach Pear Pete Pim Pink Ploy Pond Praew Prim Pun Rain Rose Sand Sea Sky Som Sun Tan Tee Ten Tip Toon Win Yok Yui Aun Bee Bell Ben Benz Book Boss Bright Champ Dome Fang Fiat Four Game Great Green Jam Jet Kai Kim King Max Mind Mos Nine Peak Perth Plan Pop Saint Sing Tay Team Third Top View",
);
export const western = [
  words(
    "Adam Adrian Alex Andrew Anthony Aaron Asher Austin Blake Benjamin Brandon Brian Caleb Cameron Carter Charles Charlie Chris Christian Colin Connor Daniel Darren David Dylan Edward Eric Ethan Evan Felix Finn Gabriel George Harry Henry Isaac Jack Jacob James Jason Jasper Jeremy Jesse John Jonathan Jordan Joseph Joshua Julian Justin Kai Kevin Leo Lewis Liam Logan Lucas Luke Mason Matthew Max Michael Nathan Nicholas Noah Oliver Oscar Owen Patrick Paul Peter Philip Ryan Samuel Sean Simon Theo Thomas Tyler Victor William Zachary",
  ),
  words(
    "Alice Amelia Amy Anna Aria Audrey Ava Bella Beth Brianna Charlotte Chloe Claire Clara Daisy Diana Ella Ellie Emily Emma Eva Evelyn Fiona Florence Grace Hannah Hazel Helen Holly Isabel Ivy Jade Jasmine Jenna Jessica Julia June Kate Katie Kayla Keira Laura Leah Lily Lucy Luna Madison Maya Mia Michelle Molly Naomi Natalie Nicole Olivia Paige Rachel Rebecca Riley Rose Ruby Samantha Sarah Sophie Stella Taylor Victoria Violet Zoe Hannah Elise Claire Sydney Taylor Amber Ashley Erin Faith Serena Lila Nina June Hailey Stella Skye",
  ),
];
export const other = [
  [
    "越南",
    "越南語",
    words(
      "Nguyễn Trần Lê Phạm Hoàng Phan Vũ Đặng Bùi Đỗ Hồ Ngô Dương Lý Đinh Vương Đào Cao Lâm Trương",
    ),
    words(
      "An Bảo Cường Dũng Duy Đức Hải Hiếu Hoàng Hùng Huy Khánh Khoa Long Minh Nam Nghĩa Phong Quân Sơn Thành Thắng Thiện Trí Trung Tuấn Vinh Việt Phúc Kiên Tùng Quang Vũ Việt Bình Nhật Đạt Lộc Phát Hoài Thịnh Khôi Hưng Hòa Tài Toàn Công Nhân Tuấn Thái",
    ),
    words(
      "Anh Chi Châu Diễm Duyên Hà Hạnh Hoa Hương Khánh Lan Linh Ly Mai My Nga Ngân Nhi Nhung Phương Quỳnh Thảo Thư Trang Trinh Tú Uyên Vy Yến Ánh Diệp Giang Hằng Hiền Huyền Loan Ngọc Oanh Phượng Thanh Thu Thy Thùy Tuyết Vân Xuân Yên Đào Trâm Nhã",
    ),
  ],
  [
    "菲律賓",
    "菲律賓語",
    words(
      "Santos Reyes Cruz Garcia Ramos Mendoza Flores Gonzales Bautista Villanueva Fernandez Lopez Perez Rivera Torres Aquino DelaCruz Morales Lim Salazar Castillo Navarro Pascual Castillo Castro Mercado Domingo Romero Ramos Silva",
    ),
    words(
      "Miguel Paulo Rafael Jose Luis Marco Carlo Angelo Nico Paolo Gabriel Diego Enrique Andres Carlos Emmanuel Juan Manuel Joaquin Ramon Mateo Alonzo Lorenzo Emilio Jaime Salvador Fernando Tomas Santiago Francisco Eduardo Rodrigo Roberto Ricardo Alfonso Antonio Luis Elias Martin Pedro Alfonso Benjie Arnel Danilo Noel Paolo Jericho Rey Alden Enzo",
    ),
    words(
      "Maria Ana Angelica Andrea Bianca Camille Christina Daniela Elena Gabriela Isabella Julia Katrina Liza Mariel Patricia Regina Sofia Teresa Angela Carla Clarissa Cristina Daniella Ella Erika Isabel Janine Jasmine Karen Lara Louise Maureen Monica Nina Rica Rosa Samantha Vanessa Beatriz Alyssa Rosalie Francesca Alicia Ligaya Marisol Tala Grace Faith Hope",
    ),
  ],
  [
    "印尼",
    "印尼語",
    words(
      "Wijaya Saputra Pratama Setiawan Putra Santoso Susanto Kusuma Nugraha Hidayat Lestari Kurniawan Sari Permana Hartono Gunawan Raharja Surya Darmawan Wibowo",
    ),
    words(
      "Adi Agus Ahmad Andi Arif Bagus Bima Dimas Fajar Farhan Galih Hadi Indra Irfan Joko Kurnia Muhammad Nanda Putra Rafi Reza Rizky Rudi Satria Surya Taufik Wahyu Yoga Yusuf Arya Bayu Budi Dedi Dwi Eko Fauzi Heru Iwan Ilham Jaya Kevin Lukman Made Rama Rangga Rio Sandi Tri Wayan Yogi",
    ),
    words(
      "Ayu Citra Dewi Dian Dinda Eka Fitri Indah Kartika Laila Maya Nabila Nur Putri Rani Ratna Rina Sari Siti Sri Tika Wulan Yuni Zahra Anisa Bella Diah Hana Intan Lestari Melati Nadia Nia Rahayu Rara Rini Safira Tania Utami Widya Yulia Anggi Ayunda Bunga Desi Fitria Kirana Laras Shinta Tiara",
    ),
  ],
] as const;
export const stageEnglish = unique(
  `Aero Alba Amber Archer Arrow Ash Aspen Atlas Aura Autumn Axel Azure Bay Beacon Belle Birch Blaze Bloom Blue Breeze Brooke Caden Calla Cedar Celeste Chase Clay Cloud Clover Coda Cole Coral Cove Cyan Daisy Dale Dawn Delta Denver Dove Drew Duke Dusty Echo Eden Ember Emery Eve Fable Fern Finn Flint Flora Forest Fox Frost Gale Gem Glen Gold Grace Grey Halo Harbor Haven Hazel Heath Hope Hunter Indigo Iris Ivy Jade Jasper Jazz Jet Jewel Joy Jude June Kai Kite Lake Lane Lark Laurel Leaf Leo Lily Link Lotus Luca Luna Lyric Maple Mars Max Meadow Melody Miles Milo Mist Muse Navy Neo Nova Ocean Olive Onyx Opal Orion Pearl Phoenix Pine Piper Poet Raven Ray Reed Reef Rio River Robin Rose Rowan Ruby Sage Salem Scout Sky Snow Sol Soleil Song Sparrow Star Stone Storm Summer Sunny Taylor Skyler Vale Violet Willow Winter Wolf Wren Ace Axel Beck Blake Briar Cade Camille Carter Chandler Cherry Claire Cody Colby Crystal Dahlia Damon Dante Dash Devon Dorian Dylan Eli Elise Ellis Elliot Estelle Faith Felix Flynn Freya Georgia Hugo Jace Jay Jesse Jonah Jordan Jules Kira Knox Lana Lex Logan Lou Macy Mae Mason Maya Mia Mira Nia Noel Nolan Noah Paige Quinn Rain Remy Ren Riley Rory Ryder Ryan Sam Sasha Sean Sierra Stella Theo Toby Tristan Vera Vince West Wyatt Zoe Zane Adele April Aria Ava Bonnie Bruce Callum Carson Casey Cassie Celia Chloe Cleo Colin Conor Corey Damon Dean Drake Eric Ethan Eva Finn Frank Gia Gina Henry Jack Jake James Jamie Jane Jean Jenny Joel John Julia Kelly Lana Laura Lena Liam Louis Lucy Luke Marcus Marie Mark Matteo Maxine Millie Molly Nate Nick Nina Nora Oliver Owen Penny Rhea Rico Ron Rosa Sara Seth Sid Simon Theo Tyler Victor Vincent Wendy Yuna Zara`,
);
export const stageKorean = unique(
  "하늘 새봄 노을 여름 겨울 가을 봄빛 별빛 은별 아라 이슬 솔비 다온 바다 보라 하리 세리 예나 한별 채아 나래 예솔 가람 사랑 소리 산들 새벽 시온 초롱 아린 서리 은솔 해솔 다솜 별하 연우 이안 하람 한결 하연 라온 은하 아름 달빛 슬기 지오 하진 수아 솔아 아람 나리 남우 다빈 도담 새별 소율 한울 이든 재하 서율 지율 다비 도하 서아 태오 유라 리안 가온 세나 해나 우주 유하 나윤 예린 재이 유리 채원 지유 재윤 미르 세빈 다윤 나봄 도영 은찬 루미 연하 단비 하나 이레 수빈 수호 윤슬 현우 희주 진우 해인 한솔 주원 하온",
);
