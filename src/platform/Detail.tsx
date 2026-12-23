import { useVisitState } from "./visit";
import { CEOForm } from "./CEO";
import { Releases } from "./Releases";
import { NameEditor } from "./NameEditor";

import { type Entry, type View } from "./view";
import { CompanyRadar } from "./CompanyRadar";
import { Avatar, Link, Hit, GradeBadge } from "./Directory";
import { Fields, Empty, Money } from "./Common";
import { tenure } from "../engine/calendar";
import { months } from "./format";
import { href } from "./routes";
export function Detail({ v, item: e }: { v: View; item: Entry }) {
  const [tab, select] = useVisitState(
    "tab",
    e.kind === "公司" ? "基本資料" : "總覽",
  );
  const owned = e.id === v.owner;
  const related = (list: string) =>
    v.lists[list].filter((x) => x.company === e.id);
  if (e.kind === "外部創作者")
    return (
      <>
        <h3>參與創作</h3>
        <div className="panel results">
          {(v.songsByCreator.get(e.id) ?? []).map((song) => (
            <Link key={song.id} v={v} id={song.id} />
          ))}
        </div>
      </>
    );
  if (e.kind === "公司") {
    const groups = related("團體資料庫"),
      artists = v.lists.藝人資料庫.filter((p) => p.soloCompany === e.id);
    const past = related("歷史陣容").filter(
      (x) => x.kind === "團體" || x.tag === "已退役 Solo",
    );
    return (
      <>
        <div className="chips companyTabs">
          {["基本資料", "旗下藝人", "歷史事業", "公司沿革"].map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => select(t)}>
              {t}
            </button>
          ))}
        </div>
        {tab === "基本資料" && (
          <>
            <Fields
              values={{
                公司名稱: e.name,
                ...e.facts,
                成立日期: e.date,
                成立年資: tenure(e.date, v.date),
                旗下團體: groups.length + " 組",
                "旗下 Solo 藝人": artists.length + " 人",

                ...(owned
                  ? {
                      CEO: v.ceo ?? <CEOForm />,
                      代表色: (
                        <>
                          <i className="dot" />
                          {v.color}
                        </>
                      ),
                      營運狀態: v.state,
                      開局規模: v.mode,
                      公司規模: "尚未評級",
                      練習生: (
                        <a href={href("練習生")}>{v.lists.練習生.length} 人</a>
                      ),
                      核心員工: (
                        <a href={href("員工管理")}>
                          {v.lists.員工管理.length} 人
                        </a>
                      ),
                      組織部門: "尚未開放",
                      公司設施: "尚未開放",
                    }
                  : {}),
              }}
            />
            {e.strategy && <CompanyRadar scores={e.strategy} />}
          </>
        )}
        {tab === "旗下藝人" && (
          <>
            {groups.length > 0 && (
              <>
                <h3>旗下團體</h3>

                <div className="panel results">
                  {groups.map((g) => (
                    <a key={g.id} href={href(g.id)}>
                      <span>
                        {g.name}
                        <GradeBadge item={g} />
                      </span>
                      <small>
                        {g.tag} · {g.facts?.活動狀態}
                      </small>
                    </a>
                  ))}
                </div>
              </>
            )}
            {artists.length > 0 && (
              <>
                <h3>旗下 Solo 藝人</h3>
                <div className="panel results">
                  {artists.map((a) => (
                    <a key={a.id} href={href(a.id)}>
                      <span>
                        {a.name}
                        <GradeBadge item={a} />
                      </span>
                      <small>現役</small>
                    </a>
                  ))}
                </div>
              </>
            )}
            {!groups.length && !artists.length && <Empty>尚無旗下藝人</Empty>}
          </>
        )}
        {tab === "歷史事業" &&
          (past.length ? (
            <div className="panel results">
              {past.map((x) => (
                <Link key={x.id} id={x.id} v={v} />
              ))}
            </div>
          ) : (
            <Empty>尚無歷史事業</Empty>
          ))}
        {tab === "公司沿革" &&
          (e.history?.length ? (
            <div className="panel">
              {e.history.map((h, i) => (
                <p key={i}>{h}</p>
              ))}
            </div>
          ) : (
            <Empty>尚無公司沿革紀錄</Empty>
          ))}
      </>
    );
  }
  if (e.performer)
    return (
      <>
        <Fields
          values={{
            作品名稱: (
              <>
                {e.name}
                <Hit year={e.hitYear} />
              </>
            ),
            ...Object.fromEntries(
              Object.entries(e.credits ?? {}).map(([key, ids]) => [
                key,
                ids.map((id, i) => (
                  <span key={id}>
                    {i ? "、" : ""}
                    {v.byId.has(id) ? <Link v={v} id={id} /> : id}
                  </span>
                )),
              ]),
            ),
            ...(e.tracks ? { 曲目數量: e.tracks.length } : {}),
            ...(e.participants?.length || e.collaborators?.length
              ? {
                  參與者: [
                    ...new Set([
                      ...(e.participants ?? []),
                      ...(e.collaborators ?? []),
                    ]),
                  ].map((id, i) => (
                    <span key={id}>
                      {i ? "、" : ""}
                      <Link v={v} id={id} />
                    </span>
                  )),
                }
              : {}),
            發行日期: e.date,
            演出者: <Link v={v} id={e.performer} />,
            ...(e.company ? { 所屬公司: <Link v={v} id={e.company} /> } : {}),
            ...(e.album ? { 收錄專輯: <Link v={v} id={e.album} /> } : {}),
            ...e.facts,
            ...(e.history?.length ? { 獎項: e.history.join("、") } : {}),
          }}
        />
        {e.tracks && (
          <>
            <h3>曲目</h3>
            <div className="panel results tracks">
              {e.tracks.map((id, i) => (
                <a key={id} href={href(id)}>
                  {i + 1}. {v.byId.get(id)?.name}
                  {id === e.lead && <small>主打歌</small>}
                  <Hit year={v.byId.get(id)?.hitYear} />
                </a>
              ))}
            </div>
          </>
        )}
      </>
    );
  const tabs =
    e.kind === "員工"
      ? ["總覽"]
      : e.company !== v.owner
        ? ["總覽", ...(e.skills ? ["能力值"] : []), "作品"]
        : [
            "總覽",
            ...(e.kind === "練習生"
              ? ["培訓", "能力成長", "潛力評估", "出道", "退訓"]
              : ["作品", "人氣", "粉絲"]),
            "能力值",
            "健康",
            "關係",
            "合約",
            "活動",
            "職涯紀錄",
          ];
  return (
    <>
      <div className="identity">
        <Avatar item={e} />
        {e.kind} · {e.tag}
      </div>
      <div className="chips">
        {tabs.map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => select(t)}>
            {t}
          </button>
        ))}
      </div>
      {tab === "能力值" && e.skills ? (
        <Fields
          values={{
            ...e.skills,
            ...(e.average == null ? {} : { 綜合實力: e.average.toFixed(1) }),
          }}
        />
      ) : tab === "健康" && e.facts?.健康狀態 ? (
        <Fields values={{ 健康狀態: e.facts.健康狀態 }} />
      ) : tab === "人氣" && (e.grade || e.relative) ? (
        <Fields
          values={
            e.relative ? { 團內人氣: e.facts?.團內人氣 } : { 人氣等級: e.grade }
          }
        />
      ) : tab === "作品" ? (
        <Releases v={v} artist={e} />
      ) : tab !== "總覽" ? (
        <Empty>{tab}尚未開放</Empty>
      ) : (
        <>
          <Fields
            values={{
              ...(e.members
                ? {
                    出道日期: e.date,
                    ...(!e.archived
                      ? { 出道年資: tenure(e.date, v.date) }
                      : {}),
                    成員人數: e.members.length + " 人",
                  }
                : {
                    本名: (
                      <>
                        {e.legal ?? e.name}
                        {e.editable && (
                          <NameEditor
                            key={e.id}
                            id={e.id}
                            before={e.editable}
                          />
                        )}
                      </>
                    ),
                    所屬公司: e.company && <Link id={e.company} v={v} />,
                    生日: e.birth,
                    年齡: e.age + " 歲",
                    國籍: e.nationality ?? "未有資料",
                    狀態: e.archived
                      ? e.tag === "已退役 Solo"
                        ? "已退役"
                        : "歷史成員"
                      : e.kind === "員工"
                        ? "在職"
                        : e.kind === "練習生"
                          ? "培訓中"
                          : "已出道",
                    ...(e.joined
                      ? {
                          入社日期: e.kind === "藝人" ? "未有資料" : e.joined,
                          現有合約起日: e.joined,
                          ...(e.kind === "員工"
                            ? { 工作年資: tenure(e.joined, v.date) }
                            : {}),
                          ...(e.remaining != null
                            ? { 合約剩餘: e.remaining + " 天" }
                            : {}),
                        }
                      : {}),
                    ...(e.kind === "藝人"
                      ? {
                          出道日期: e.date,
                          ...(!e.archived
                            ? { 出道年資: tenure(e.date, v.date) }
                            : {}),
                          團體: e.group ? (
                            <Link id={e.group} v={v} />
                          ) : (
                            "獨唱藝人"
                          ),
                        }
                      : {}),
                    ...(e.training || e.kind === "練習生"
                      ? {
                          培訓開始: e.training,
                          訓練期間: e.training
                            ? months(
                                e.training,
                                e.kind === "藝人" ? e.date : v.date,
                              ) + " 個月"
                            : "未有資料",
                        }
                      : {}),
                  }),
              ...e.facts,
              ...(e.members && e.company
                ? { 所屬公司: <Link id={e.company} v={v} /> }
                : {}),
            }}
          />
          {e.members && (
            <>
              <h3>團體成員</h3>
              <div className="panel results">
                {e.members.map((id) => {
                  const m = v.byId.get(id)!;
                  const roles = String(m.facts?.定位 ?? "")
                    .split("、")
                    .filter((s) => s !== "隊長")
                    .join("、");
                  const health = m.facts?.健康狀態;
                  return (
                    <a key={id} className="member" href={href(id)}>
                      {m.portrait && <Avatar item={m} />}
                      <span>
                        {m.name} {m.leader && <b className="grade">隊長</b>}
                        <small>
                          {[m.age + " 歲", m.nationality, roles]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                        {health && health !== "健康" && (
                          <strong>{health} · 暫停活動</strong>
                        )}
                      </span>
                    </a>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
export function Finance({ v }: { v: View }) {
  return (
    <>
      <Fields
        values={{
          初始資金: <Money value={v.initial} />,
          可用資金: <Money value={v.cash} />,
          公司債務: <Money value={v.debt} debt />,
          收入: "未有資料",
          支出: "未有資料",
          利潤: "未有資料",
          現金流: "未有資料",
          資產: "未有資料",
          其他負債: "未有資料",
        }}
      />
      <p>點選金額切換完整韓元金額。</p>
      <h3>財務紀錄</h3>
      <Empty>目前沒有交易紀錄。財務結算尚未開放。</Empty>
    </>
  );
}
