# IDOL EMPIRE — 遊戲資料結構規格

> 2026-12-25 V0.2 定案補充：[V0.2 專項規格](V0.2_SPEC.md) 優先於本文件相衝突的舊設定。新增穩定人才ID、候選邀約、合約、宿舍預留、訓練考核、出道企劃、向心力及定位歷史等契約；欄位名稱依現行程式設計，舊檔不得重生人物。 本補充為開發規格，非已實作聲明。

版本 0.1｜2026-12-22｜依據 GDD v0.1、TDD v0.1

本文件是資料契約提案，不是已實作的 TypeScript 或資料庫。V0.1 先實作世界、公司、人物、時間、財務、NPC 與存檔；其他欄位依版本逐步加入。數值公式、初始值、機率與門檻除 GDD 已定案者外，留待 GAME_BALANCE.md 與測試。欄位名稱採英文，介面採繁體中文。

## 1. 共用型別與規則
| 型別 | 規格 |
|---|---|
| ID | 不可變且唯一的字串，建立後不因改名而改變；不同實體使用型別化 ID |
| GameDate | YYYY-MM-DD，純遊戲日期，不受裝置時區影響 |
| Score | 0–100 有限數值；精度及公式待平衡 |
| Money | 整數韓元，安全整數範圍內；超界拒絕交易 |
| Count | 非負安全整數 |
| Rate | 0–1 有限數值；股權與分潤另以整數基點儲存（10000=100%） |
| EntityMap<T> | Record<ID,T>，以 ID 關聯，不重複嵌入整個實體 |
| Optional | 未知或不適用用 null；未開發模組可缺省，遷移時補齊 |

所有實體含 id、createdOn；可變實體含 updatedOn。年齡由生日與遊戲日期計算，不獨立累加。歷史資料以快照保存當時名稱、陣容及數值。以下欄位為最小契約，未列出的衍生值由系統計算，不設第二份互相矛盾的真實來源。

## 2. 世界根狀態（V0.1）

V0.1.4.1 保留 schemaVersion 1、dataRevision 4 與世界內容版本。gameDate 表示待處理日期，weekIndex 為已過星期六數。clock.start 是原始開局日，舊檔首次推進才由原日期初始化。target 僅在本次推進中有效，讀檔或中斷即清除。interruptedTo 僅供提前中斷提示，不能啟動推進。選秀 process.reviewDue 標示稍後處理的結果，開啟處理或執行邀約決策才解除。phase 為 opening（尚未開始）或 agenda（已完成開場），pending 指向緊急事件。agenda 含唯一 ID、日期、標題、四級分類、重要行程標記及已執行狀態。completed 只表示排程已派發或緊急決策已確認，不代替待辦完成。reminders 以人物 ID 及倒數天數去重。saveRevision 缺省為零。下列長期契約中的完整決策、排程與帳本尚未接入，現階段無第二套時間游標。

```ts
interface WorldState {
  schemaVersion: number;
  gameDate: string;
  weekIndex: number;
  clock?: Clock;
  saveRevision?: number;
  playerCompanyId: string;
  companies: Record<string, Company>;
  people: Record<string, Person>;
  groups: Record<string, Group>;
  contracts: Record<string, Contract>;
  songs: Record<string, Song>;
  releases: Record<string, Release>;
  schedules: Record<string, Schedule>;
  ledger: LedgerEntry[];
  market: MarketState;
  fanCohorts: Record<string, FanCohort>;
  relationships: Record<string, Relationship>;
  events: Record<string, GameEvent>;
  news: Record<string, NewsItem>;
  history: HistoryEntry[];
  settings: GameSettings;
  pendingDecision: PendingDecision | null;
  rngState: RngState;
}
```
上述型別名稱為後續實作契約，非可直接編譯的完整程式。擴充表可按模組加入。worldId、revision、simulationCursor（目標日期、日步驟、階段）、gameStatus（active/gameOver）、rescueUsed、worldSeed 為根狀態附加欄位。初始化後驗證所有外鍵；2020 年開局，固定核心與部分隨機，2000–2019 歷史，不生成疫情。中型規模目標依 GDD。

## 3. 公司、部門與人員（V0.1 / V0.6）
- Company：id、name、foundedOn、country、status、reputation、cashKRW、parentCompanyId、strategy、simulationTier、departmentIds、facilityIds、goals、governanceStatus、listedOn、brandColor。玩家公司的 brandColor 隨世界存檔，載入時套用全站，深淺偏好獨立於存檔。status: active/distressed/restructuring/acquired/bankrupt/closed。公司現金為帳本結算快取，須對帳。
- CompanyStrategy：riskTolerance、artistCare、qualityPriority、innovation、financialDiscipline、globalAmbition、ethics、planningHorizon、targetSegments。均為獨立傾向，不直接等同事件機率。
- Department：companyId、type、managerPersonId、headcount、payrollKRW、capacity、delegationMode（manual/approval/auto）、budgetLimitKRW。普通員工群體管理；核心員工透過人物與雇用合約連結。
- Facility：companyId、type、level、capacity、maintenanceKRW、availability、status。使用排程不得超容量。
- StaffProfile：personId、specialties、management、production、training、negotiation、network、experience、loyalty、salaryExpectation。僅核心職位具個別屬性。
- Ownership：companyId、holderType、holderId、basisPoints、votingBasisPoints、effectiveFrom、effectiveTo；同公司有效股權合計 10000，禁止循環控股。FundingRound、Debt、StockQuote、Acquisition 各含公司、日期、金額、條款、狀態；上市前無公開股價。
- 玩家經營權由治理狀態與股權判定；一次天使投資救援使用 world.rescueUsed，不得重複領取。注資額待定。

## 4. 人物與練習生（V0.1 / V0.2 / V0.5）
| 欄位群 | 欄位 |
|---|---|
| 基本 | legalName、stageName、birthDate、nationality、gender、heightCm、portraitAssetId、roles、careerStatus |
| 技能 | vocal、dance、rap、stagePresence、lyrics、composition、variety、acting、hosting、languages（語言代碼→能力） |
| 明星特質 | innateAppearance、currentAppearance、charm、distinctiveness、conceptFit（概念→分數） |
| 人格 | workEthic、ambition、resilience、teamwork、loyalty、riskTolerance、privacyPreference |
| 即時狀態 | health、stamina、mentalWellbeing、stress、satisfaction、availableFrom、recoveryUntil |
| 職涯 | debutOn、trainingStartOn、careerGoals、experienceBySkill、careerHistoryIds |
| 隱藏 | potentialBySkill、privateGoals、privateOrientation、privateEventRefs |

roles 可多重（trainee、idol、soloist、producer、trainer、manager、staff、industryContact）；careerStatus 區分 candidate、training、active、hiatus、retired、withdrawn。公司歸屬由有效合約推導。ScoutReport 記錄觀察者、人物、評估日期、潛力區間、可信度，不顯示真實潛力。
V0.2.1.1 沿用世界 schemaVersion 1、dataRevision 4 與 JSON 格式 1。舊世界缺少 World.recruitment 時，從原種子與遊戲日期初始化，保留原人物、帳本、作品及主亂數狀態。month、state、serial 分別記錄最近更新月、招募亂數及人才流水號。pool 存未簽約人才，candidates 依原 talent ID 保存正式候選人。兩者均與 people 中的正式練習生、歷史封存人物分開。events 永久記錄選秀條件、公司、日期、費用及報告，candidateIds 缺省代表進行中，存在代表已提交名單。V0.2.1.2 process.entries 保存各人區間、照片、試鏡紀錄、意願及邀約，active 鎖定試鏡，closed 表示結案。簽約時 people 及合約沿用 talent ID，terms 記來源與條件，隱藏資料仍依 ID 取自 candidates。舊版已回覆或已有後續場次的報告標記 legacy 唯讀，最後未回覆場次按原名單建立初篩，不重扣或補造決定。潛力按歌唱、舞蹈、Rap、表現、魅力排列，創作另存。候選人公開投影不含技能陣列、家庭、天賦與潛力。
V0.2.1.2.9 的 Process.repliesOn 為尚待顯示的回覆日，僅當日有效，關閉或查看詳情時清除並自動存檔。邀約本身的 reply 仍是已處理依據。時程沿用 days.personal，部門評語取自既有判斷紀錄。Talent.trainedOn 可保留既往正式培訓起日，另查人物 trainingStartOn 及 debutOn。新增欄位可省略，舊檔不補造紀錄。

TrainingRecord：personId、trainerId、skill、startOn、endOn、hours、quality、result；WorkExperience：personId、scheduleId、skill、hours、gain。工作與培訓皆可成長，避免重複計入同一活動。公開選秀招募 12–18 歲，年齡權重依現居地；滿六個日曆月才能出道，年滿 20 歲未出道退訓；未滿 15 歲出道可能引起輿論，另須遵守兒少保護與適齡排程。退訓違約金依已確認條款與事實判斷。
AppearanceRecord：personId、date、type（aging/adultVoluntaryCare/adultVoluntaryProcedure）、costKRW、change、recoveryUntil、consentStatus、eventId。一般訓練不增加外貌，約 30 歲後老化、40 歲後加速；成年自願外貌維護與調整才可改變相關值，成本及效果待平衡。未成年不得進入手術流程。固定頭像不必隨每次分數變動更換。

## 5. 團體、關係及人氣（V0.2 / V0.5）
- Group：name、companyId、debutOn、status、conceptTags、brandIdentity、fandomId、parentGroupId（分隊）、cohesion、chemistry、membershipIds。
- Membership：groupId、personId、joinedOn、leftOn、positions、leaderFlag、status；保留歷史成員，允許分隊與主團並存。
- Relationship：personAId、personBId、type、affinity、trust、conflict、closeness、visibility、startedOn、endedOn、lastInteractionOn。友情與信任可有方向性，互惠關係用標準化配對避免重複；戀愛為私人關係，僅適齡且不生成成人與未成年交往或未成年性事件。
- Popularity：subjectType（person/group）、subjectId、region、recognition、publicFavor、coreFanCount、commercialValue、momentum、asOf。團體與個人分開計算，區域如 KR/JP/TW/SEA/NA/EU/OTHER；不可將跨區重疊受眾直接相加。
- GroupMetrics：popularityConcentration、starDependency、resourcePressure、cohesion、chemistry；衍生值由成員人氣及關係計算。人氣不均衡、排擠、粉絲爭執、續約意願連動，並非必然發生。

## 6. 合約與排程（V0.2 / V0.6）
Contract：companyId、personId、groupId（可空）、kind（trainee/artist/solo/staff）、startOn、endOn、status、signingBonusKRW、revenueShareBpsByCategory、salaryKRW、terminationFeeKRW、autonomyTerms、datingPolicy（none/firstThreeYears/fullTerm）、breachRecords、renewalOfId。練習生預設禁戀；出道藝人條款可談判，前三年由出道日期計算。團體與個人合約可並存，但同一排他範圍不得重疊。違約、傳聞、解約須分開記錄。
Negotiation：parties、contractDraft、offers、deadline、status、acceptanceFactors；新人與高人氣藝人接受度差異由談判引擎計算。
Schedule：companyId、participantIds、facilityIds、type、startOn、endOn、hoursPerDay、budgetKRW、status、priority、sourceId。驗證工時、休息、教育、年齡、健康、合約、預算及場地；不得同時安排互斥活動。活動完成後發出唯一領域事件供能力成長及財務入帳。

## 7. 歌曲、專輯與市場（V0.3 / V0.7）
- Song：title、genre、conceptTags、quality、melody、commercialPotential、innovation、accessibility、performancePotential、shortVideoPotential、difficulty、longevity、creatorCredits、ownerId、acquisitionCostKRW、rightsTerms、status。
- Release：artistRef、title、type、trackIds、releaseOn、conceptTags、coverAssetId、productionBudgets、credits、lineAllocations、exposureAllocations、promotionIds、physicalVersionIds、lineupSnapshot、status。
- PhysicalVersion：releaseId、name、priceKRW、manufacturedCount、soldCount、unitCostKRW；銷量不得超庫存，退貨另記。
- Credit / Allocation：songId、releaseId、personId、role、shareBps 或 seconds；創作權利分配與舞台曝光分開，需符合各自總量限制。
- TrackMetrics：songId、releaseId、region、date、streams、downloads、sales、heat、wordOfMouth；累計與期間值區分，長尾及翻紅保留歷史。
- ChartDefinition：platformKey、displayName、validFrom、validTo、period、eligibilityRuleId、scoreRuleId；ChartSnapshot：chartId、periodStart、periodEnd、rankedEntries（trackId、rank、score）。榜單為虛構數據，名稱權利待查核。
- MusicShow / Award：definitionId、date、eligibilityRuleId、nominees、scores、winnerIds、category、historyId。各節目規則獨立。
- Trend：region、genreOrConcept、phase、demand、saturation、fatigue、startedOn、lastUpdatedOn。MarketState 含趨勢、榜單、區域需求、競爭及市場總量。創新與跟風不保證成功。

## 8. 粉絲、媒體及社群（V0.4）
FanCohort：subjectRef、region、tags、count、loyalty、spendingPower、mobilization、emotion、satisfaction、preferredMemberIds、lastUpdatedOn。tags 可包含 groupFan、biasedGroupFan、romanticFan、maternalFan、shipFan、soloFan、toxicSoloFan、careerFan；團粉與毒唯互斥，夢女與媽粉可共存。支持對象與標籤分離；同一群體只計一次，遷移時保持總數一致。私生騷擾以獨立安全風險及事件記錄，不等同一般粉絲支持。
Fandom：groupId、name、color、membershipCount、merchIds；FanAction：cohortId、targetRef、demand、intensity、participants、status、eventId，記錄支持、抗議、抵制及流失。
SocialAccount：platform、ownerRef、createdOn、followers、status；團體 IG 優先，個人帳號須符合團體粉絲門檻且經玩家或 NPC 核准。Post：accountId、publishedOn、templateId、text、likes、commentsCount、shares、eventId、visibility。Comment：postId、cohortId（可空）、authorAlias、stance、emotion、text、likes、createdOn。NewsItem：headline、body、publishedOn、subjectRefs、eventId、publicClaimIds、reach、sentiment、correctionOfId。論壇、新聞、IG、官方粉絲俱樂部以平台欄位區分；不直接輸出私密真相。熱門貼文及歷史分段儲存。

## 9. 事件、私密資訊及通知（V0.1 / V0.5）

### V0.1.4.4 日常管理資料

沿用 schemaVersion 1、dataRevision 4。clock.agenda 的 id、title、date、level 與 completed 相容舊檔，未指定公司沿用玩家公司。可選 companyId、kind、personId、groupId、resources、end、slot、repeat、priority、requires、source、management、outcome、reason 支援關聯、起訖、時段、每隔數週至指定日期、前置條件及結果。管理模式預留親自管理、需要批准、完全委派。僅備忘及規劃可按週展開，不預建未來實例。completed 表示已派發，第一級表示已確認。第二級另以 deadline、actions、response.value 和 response.date 表達處理權限及結果，逾期由遊戲日推導。通知已讀不改 agenda。

World.office 為可選，since 是首次啟用日。reports 每筆只保存 number、start、end、partial、opening、closing、income、expense、net、unpaid，以及 events、activities、followUp 文字摘要。從週日至週六統計，啟用首週不足七天標示部分週期。無舊週報時不回填，歷史摘要不因一般交易明細到期而刪除。

嚴重度由系統判定。第一級緊急決策強制中斷，第二級待辦決策可附期限、逾期後果與失效條件，授權部門可在權限內處理。第三級重要通知不中斷，第四級一般資訊只在相關頁面呈現。通知已讀與待辦完成獨立管理。一般通知可封存，重要紀錄、人物與作品永久保留。

EventTemplate：type、conditions、baseWeight、cooldownDays、eligibleRoles、severity、choices、effectRuleIds、visibilityRules。GameEvent：templateId、occurredOn、subjectRefs、causeEventId、status、privateTruth、publicClaims、evidenceIds、decisionId、resolvedOn、scheduledEffects。真相在事件生成時確定，重新讀檔不改寫已生成真相；未生成事件沿用存檔亂數狀態。
Evidence：eventId、sourceType、reliability、discoveredOn、knownByCompanyIds、claimId。PendingDecision：eventId、companyId、choices、deadline、simulationCursor；重大事件才阻塞時間，決策後從游標續行。Notification：severity、category、subjectRef、readOn、actionRef。
成年角色性取向為隱藏欄位，生成權重 85/7/8 為虛構設定，與道德或能力無關。成年私人事件、戀愛曝光、虛假指控、健康、騷擾、灰色經營等各自具有真相與曝光條件；不生成疫情。灰色策略僅抽象成本、風險及後果。玩家可見投影不得包含未發現真相、私人取向或真實潛力；本機存檔不構成安全保密邊界。

## 10. 財務、商務及治理（V0.1 / V0.6）
V0.1.4.2 實作沿用 schemaVersion 1、dataRevision 4。可選 World.finance 保存 start 及按公司 ID 分組的 accounts，包含 opened、last、week 與 rows。明細以公司和結算鍵組合為永久 ID，記錄 date、direction、category、item、整數 amount、memo、refs、settlement、status 及未付到期日 due。未付款與待核資均不影響現金、不併入 debtKRW。公司 cashKRW 為可用現金唯一來源。無資料時不初始化虛構過去月份。預算由資源投影。公司可選 operations 登記設施與部門，合約可選 salaryKRW、trainer、intensity。

每家公司以 rows 保存最近 12 個曆月及當月的實收實付，obligations 獨立保存未付款與待核資。舊檔缺少 obligations 時從 rows 的 due 辨識。archive.months 依序永久保存到期月的 month、opening、closing、income、expense、net、byCategory、unpaid 與 pending。後兩項是該月新增未付款及待核資金額，未核定現金以 null 表示。保留期內摘要從明細及義務產生，年度按月加總。archive.operationKeys 只存已移除自訂交易的防重鍵。archive.records 保存 retention 標示為 permanent 的重大交易與 pending 的未完成交易所需紀錄。負債、合約與公司沿革獨立於明細清理。

### V0.1.4.3 公司內部資料

沿用 schemaVersion 1、dataRevision 4。World.npc 以非玩家公司 ID 為鍵。舊檔缺欄位才初始化。funding.date、amount 記核資日及對帳起點，現金仍以公司 cashKRW 為準。traits 是六項 0–100 整數。tier 預留 full、standard、low。current 為財務、旗下市場表現、聲譽、人才、製作、組織、商業及信任的評估，未知為 null。trend 保存平滑後的穩定性、人才深度與容量。last 與 nextReview 負責週期去重和排程。

annualGoal 與 strategy 分別記年度目標與季度方向。plan 以公司和建立日組成唯一 ID，記所屬公司、類型、目標、優先序、起訖、必要現金緩衝、關聯資源 ID、前置條件、狀態、里程碑、最近檢視日期與理由。每家公司僅保留當前資源評估，已評估後下次替換，不另存例行決策歷史。重大事件、合約及永久月摘要獨立保留。以上內部資料排除於公開投影。

以下為後續完整帳務契約。

LedgerEntry：id、companyId、date、category、direction（in/out）、amountKRW、sourceType、sourceId、transactionId、memo。金額非負；方向決定正負。同一來源同一結算項目具冪等鍵，避免重複付款。公司間交易使用共同 transactionId，雙方金額一致。初始現金以開局入帳記錄；現金可因已承諾支出陷入危機，新增可選支出須通過資源驗證。
Revenue categories：music、royalty、concert、endorsement、soloActivity、merch、other；Expense：payroll、training、production、promotion、facility、artistShare、legal、interest、other；融資、股權及資產交易獨立分類，不當作營業收入。
BusinessDeal：companyId、artistRefs、partnerId、type、startOn、endOn、feeKRW、costKRW、exclusivity、status、cancellationTerms。Tour：artistRef、venueDates、ticketPriceKRW、capacity、soldTickets、budgetKRW、status；每場售票不得超容量。BrandRelationship：brandId、companyId、artistRef、trust、tier、historyIds。財務報表由帳本及期間彙總，不獨立手改。

## 11. 歷史、成就、美術及自訂（V0.1 / V0.7–1.0）
HistoryEntry：date、type、subjectRefs、sourceEventId、snapshot、summary；保留退休、解散、收購及破產實體的歷史引用。Achievement：definitionId、unlockedOn、subjectRefs、progress、hidden；HallOfFameEntry：subjectRef、inductedOn、reason、snapshot。
AssetManifest：assetId、relativePath、kind（portrait/cover/placeholder）、genderTag、ageRange、appearanceBand、styleTags、conceptTags、rightsNote、version。頭像依適齡及屬性標籤選擇，優先避免同團重複；缺圖使用佔位圖。目標 100 男、100 女、50 員工、80 封面；實際素材後續分批生成並匯入，不將圖片二進位寫入存檔。
Customization：只允許玩家公司、旗下藝人及團體基本資料（名稱、代表色等白名單欄位），不提供完整世界編輯器；不得直接改動隱藏潛力、歷史 ID 或合約。具體可編輯欄位待 UI 規格確認。

## 12. 存檔、索引及遷移（V0.1）
games.saves 為存檔摘要陣列，每筆 Save 包含 id、name、created、saved、played（毫秒時間，未遊玩為 0）、settings、manual（手動）、current（最近自動）及 backups。saved 只記手動時間。快照記錄世界鍵、遊戲日期、公司、CEO、代表色、韓元現金、版本、修訂及實際時間。week、month 可缺，相同邊界共用世界。storedRevision 可選，記錄共用資料的實體修訂。首次讀取舊索引時在交易內以 current 初始化 manual，保留週月結，previous 移至一次性 legacy 匯出入口，確認清除前保留。若保留舊副本將超過四份，拒絕該筆寫入並提示先處理舊副本。世界本身維持 schemaVersion 1，含 worldSeed、rngState、clock、saveRevision 與完整歷史，沒有巢狀備份。

匯出格式為 idol-empire/save，包含 version 1、gameVersion、schemaVersion、name、exportedAt、world 及世界內容的 SHA-256 checksum（檢查損毀，不提供防竄改保證）。舊版純世界 JSON 仍可遷移。新副本從修訂 0 開始且保留內部實體 ID。 gameVersion 記錄發布版本，與檔案格式 version 分離。V0.2.1.2 接受 V0.1.5、V0.1.5.1、V0.1.5.2、V0.2.1.1 及本版的格式 1 檔案，保留既有完整性及版本檢查。
裝置主題及介面偏好獨立保存。讀檔沿用世界與 NPC 亂數狀態，不重寫已提交歷史或已確定事件。
索引：公司→有效合約、人物→成員紀錄、團體→作品、日期→排程/帳本/事件、作品→榜單、人物→關係、存檔→revision。索引可重建，不是第二份真實來源。匯入先驗證版本、大小、型別、數值、引用及日期，再建立新槽；未知新版本拒絕，舊版逐級遷移並保留原檔。Safari 可能清除本機資料，鼓勵定期匯出。

## 13. 指令、驗證與驗收
Command：commandId、actorCompanyId、type、payload、expectedRevision；Result：ok、errors、newRevision、domainEvents。領域事件含 eventId、type、gameDate、sourceId、causeId、payload。UI 不直接改 WorldState；玩家與 NPC 共用驗證。失敗不留下部分扣款或重複活動。時間中斷保存游標及 pendingDecision。
必測：唯一 ID、外鍵完整、日期順序、年齡與六個月門檻、20 歲退訓、合約範圍、排程衝突、能力範圍、粉絲標籤與數量、股權合計、帳本對帳、庫存、隱藏資訊投影、重大事件續行、重複指令、存檔往返與遷移、長期 NPC 模擬。低頻角色仍處理到期合約及必要支出。

## 14. 尚待定案
開局資金、公司固定名單、技能精度與成長公式、人氣與粉絲轉換、薪資、復活注資額、榜單計分、事件頻率、個人 IG 門檻、素材分配及手機效能門檻均待後續規格與測試。此版採用整數韓元、基點、穩定 ID、分表及欄位命名等技術決策；未改變已確認的玩法。尚未建立 TypeScript 型別、IndexedDB 或實際網站。

### V0.1.3 相容性補充

V0.1.2 與 V0.1.2.1 的 schemaVersion 1 初始快照維持原樣。畫面讀取時由既有資料衍生統計及歷史索引。儀表板順序、隱藏項目、密度、側欄、名單及通知偏好皆為獨立介面設定。舊存檔缺少設定時使用預設配置。通知由 ID、標題、類別、重要度、日期及目標頁組成，已讀 ID 按世界種子區隔。

### V0.1.3.1 內容層

世界根新增可選 worldContentVersion、albums、awards、marketTargets。schemaVersion 1 保留。舊版缺少這些欄位時不重建。公司 profile 含規模、定位、沿革及可選策略和營收目標。團體 brand 保存概念、目標市場、粉絲名、活動狀態、解散日界線、世代和等級。成員及合約可結束，歷史身份 archived 與個人 retired 分開。Person.identity 保存多語姓名、國籍、背景、出生及成長地、母語。profile 分開 Solo 事業等級、知名度、團內占比、能力與私人欄位。portraitAssetId 為持久素材鍵。opinion 預留壓力、自信和主動需求。

歌曲 music 關聯專輯、曲風、語言、主題、創作者、主打狀態與年度熱門歌曲關聯。Album 以演出者、公司、主打歌及曲目 ID 相連，保留來源專輯欄位。Award 關聯獎項年份、名稱及發行 ID。初始目錄並非動態播放、銷售或財務帳本。具體規則與權利限制見 WORLD_CONTENT.md。

### V0.1.3.1 補充欄位

- schemaVersion 仍為 1，worldContentVersion 仍為 0.1.3.1。修正後新世界使用 contentRevision = 2。舊世界缺欄時沿用原有上市狀態及姓名，不重新生成。Company.profile.listingYear 為上市年份，未指定月日。
- Person.birthNameEdited 與 everDebuted 為持久布林值。缺值時仍檢查 debutOn、身分、團員與合約資料。出生姓名寫入 legalName、identity.local、identity.roman；沿用本名的 stage 同步更新。缺少 identity 的早期角色只在確認修改後補 birthSpelling.local、birthSpelling.roman，不猜測國籍。所有關聯沿用人物 ID，不保存舊名、修改日期或變更歷史。

### V0.1.3.3 增量欄位

schemaVersion 仍為 1。新世界 worldContentVersion 為 0.1.3.4。Company.ceo 只存姓名，舊檔選填。Company.debutPolicy.homegrownGroupMinimum 為自行培育新團員的強制門檻。Person.trainedBy、debutCompanyId 分開記錄培育及出道公司。

Profile.skills 依序為歌唱、舞蹈、Rap、表現力、外貌、魅力。既有額外表情資料不參與計算。potentialBySkill 依同順序保密。團體使用 brand.grade，正式 Solo 使用 soloGrade，舊 grade 只供舊 Solo 讀取。share 為團內占比，排名與並列狀態即時計算。Album 的 participantIds、creatorIds、collaboratorIds 為可選人物 ID，不靠同名推測關係。

Group.naming 與 Profile.style 均可缺省。出生地與成長地仍獨立保存。舊政策由 policy 讀取時對娛樂龍頭公司套用 75，不重寫舊資料。

## V0.1.3.4 資料修訂

schemaVersion = 1 保留，dataRevision = 4 表示完成資料遷移。worldContentVersion 只描述世界來源。Profile.creation 為 50–100 或 null，缺欄表示待轉換。soloStructure 為 vocal 或 rap，僅獨立 Solo 使用。原 skills 陣列保留，投影只列有效項。

歌曲保留單一 genre，移除 secondary、peak。music.credits 指向 externalCreators 字典，contributors 依職務列人物 ID。annualHits 以已結束年份索引歌曲 ID 陣列，不存公開評分。團體 activity 僅活躍、個人活動為主、低頻率活動、休團、已解散。

## V0.1.3.4 驗收補修

initialSongCount 為新世界生成時的基準，不是容量上限。schemaVersion 1、dataRevision 4 保留。既有 1,500、2,000 或 3,000 首存檔不重分配、不變更 ID、作品或已結算年度。舊規模文字只在讀取時映射，保留公司、合約、財務及人物。公司規模是分類，不能用固定 ID 代替。

## V0.1.3.4 第二次補修

新生成世界以 pastRoster 標記完整歷史陣容。Group.brand.history 與 Person.retirement 以 end、peak、reason 表達結束日期、事業高峰與結束背景，與當前等級分開。保留解散日期、成員 ID 及已結束合約。解散團員以 archived 表示歷史身分，不推定本人已退役。退役獨立歌手另有 retired。欄位皆相容舊檔，不變更 dataRevision 4。已結算年度沿用 annualHits，按歌曲 ID 終身去重。

年度預算與歷史人口僅用於新遊戲。舊存檔保留原有人口、成員、曲庫、歌曲 ID、名稱、日期與人氣，不補人或補歌。已結算年度與金星完整保留，包括舊版獲選後升至 D 級的結果。

### V0.2.1.2.14 簽約期限提醒

選秀 process.remindedOn 僅在明確選擇後記錄該次期限日期。clock.signingTarget 僅在等待選擇時保存合法目標，不與執行中的 target 並存。讀檔保留未決提醒，不自動放棄。兩欄皆可省略，舊檔無紀錄視為尚未提醒，只檢查當日有效邀約，已結案不回補。

### V0.2.1.3
World.bodies 依人物 ID 保存成年身高與曲線，或指數、自然傾向、穩定性、正式分類、pending（上月首次進入新分類）及 month。World.intake 保存 scouts、reports、auto、serial、last 與 alerts。個別親試新紀錄允許 result、end 與本人決定日及排定日相同，舊版翌日結果仍有效。競爭簽約通知使用事件 ID 加 lost-人才 ID，舊通知僅按同日唯一匹配回查。日曆只投影未決期限。Lead 連結公司、人才、來源、估值、回覆、冷卻及試鏡 event。Audition.source 缺省為公開選秀，另兩管道使用 direct 事件，lost 記錄失效日。員工聘解與月薪沿用人物及合約。舊檔缺欄位時確定性補全，保留原始技能及歷史。

### V0.2.1.3.1
Lead 選填 residence、discovery（id、name、region、place）、reaction、works（能力索引對應作品描述）、refusal。新文字於收到資料或答覆時保存，舊檔缺漏不得以現任星探或新抽樣補造。合約 salaryKRW 僅校正現役星探，歷史交易不重算。Toast 佇列不入檔。

### V0.2.1.4
可選 recruitment.market 以 entries[人物 ID] 連結原 candidates。只存市場狀態、初始品質、估計、意願與健康、履歷 history（公司 ID、起訖日、離開類別）及離社合約快照。空窗由相鄰起訖日期推得。last 防重入，serial 分配市場接觸 ID，舊 market.auto 載入時移除，不移除已發邀請的 lead.auto 或自主報名 intake.auto。接觸與冷卻沿用 intake.reports，個別試鏡沿用 recruitment.events。舊檔無 market 時以存檔日期與世界種子初始化，空 entries 仍視為已初始化。

市場 NPC 的 offer.due 保留原翌日回覆日期。到期受保護時標示 deferred，無 reply 及監護判定。恢復決策時清除 deferred，新增 decisionOn 記錄實際回覆日，簽約起日採此日期。未暫緩與舊邀約仍以 due 為準。退訓沿用合約 ended 及 endOn，歷史人物保留身分，現役名單依有效合約。
