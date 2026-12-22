import { NameEditor } from "./NameEditor";
import { useState } from "react";
import { type Entry, type View } from "./view";
import { Avatar, Link } from "./Directory";
import { Fields, Empty, Money } from "./Common";
import { months } from "./format";
import { href } from "./routes";
export function Detail({ v, item: e }: { v: View; item: Entry }) {
  const [tab, select] = useState("總覽");
  const owned = e.id === v.owner;
  const related = (list: string) =>
    v.lists[list].filter((x) => x.company === e.id);
  const links = (items: Entry[]) =>
    items.length ? (
      <div className="chips">
        {items.map((x) => (
          <Link key={x.id} id={x.id} v={v} />
        ))}
      </div>
    ) : (
      <Empty>目前沒有紀錄。</Empty>
    );
  const songs = v.lists.音樂作品.filter(
    (s) => s.performer === e.id || s.performer === e.group,
  );
  if (e.kind === "公司") {
    const groups = related("團體資料庫"),
      artists = related("藝人資料庫");
    return (
      <>
        <Fields
          values={{
            公司名稱: e.name,
            ...e.facts,
            成立日期: e.date,
            旗下團體: groups.length + " 組",
            已出道藝人: artists.length + " 人",
            ...(owned
              ? {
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
                    <a href={href("員工管理")}>{v.lists.員工管理.length} 人</a>
                  ),
                  組織部門: "尚未開放",
                  公司設施: "尚未開放",
                }
              : {}),
          }}
        />
        {e.history && (
          <>
            <h3>公司沿革</h3>
            {e.history.map((h) => (
              <p key={h}>{h}</p>
            ))}
          </>
        )}
        <h3>旗下團體</h3>
        {links(groups)}
        <h3>已出道藝人</h3>
        {links(artists)}
        {owned && (
          <>
            <h3>核心員工</h3>
            {links(v.lists.員工管理)}
          </>
        )}
      </>
    );
  }
  if (e.performer)
    return (
      <>
        <Fields
          values={{
            作品名稱: e.name,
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
            <div className="panel results">
              {e.tracks.map((id, i) => (
                <a key={id} href={href(id)}>
                  {i + 1}. {v.byId.get(id)?.name}
                  {id === e.lead && <small>主打歌</small>}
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
        <Fields values={e.skills} />
      ) : tab === "健康" && e.facts?.健康狀態 ? (
        <Fields values={{ 健康狀態: e.facts.健康狀態 }} />
      ) : tab === "人氣" && e.grade ? (
        <Fields
          values={{
            人氣等級: e.grade,
            ...(e.facts?.個人人氣 != null
              ? { 個人人氣: e.facts.個人人氣 }
              : {}),
          }}
        />
      ) : tab === "作品" ? (
        links(songs)
      ) : tab !== "總覽" ? (
        <Empty>{tab}尚未開放</Empty>
      ) : (
        <>
          <Fields
            values={{
              ...e.facts,
              所屬公司: e.company && <Link id={e.company} v={v} />,
              ...(e.members
                ? { 出道日期: e.date, 成員人數: e.members.length + " 人" }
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
                    生日: e.birth,
                    年齡: e.age + " 歲",
                    國籍: e.nationality ?? "未有資料",
                    狀態: e.archived
                      ? "歷史成員"
                      : e.kind === "員工"
                        ? "在職"
                        : e.kind === "練習生"
                          ? "培訓中"
                          : "已出道",
                    ...(e.joined
                      ? {
                          入社日期: e.kind === "藝人" ? "未有資料" : e.joined,
                          現有合約起日: e.joined,
                        }
                      : {}),
                    ...(e.kind === "藝人"
                      ? {
                          出道日期: e.date,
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
            }}
          />
          {e.members && (
            <>
              <h3>團體成員</h3>
              <div className="panel results">
                {e.members.map((id) => (
                  <a key={id} href={href(id)}>
                    {v.byId.get(id)?.name}
                    {v.byId.get(id)?.leader && <small>隊長</small>}
                  </a>
                ))}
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
