import { useLayoutEffect, useRef } from "react";
import { useVisitState } from "./visit";
import { CEOForm } from "./CEO";
import { Releases } from "./Releases";
import { NameEditor } from "./NameEditor";

import { type Entry, type View } from "./view";
import { CompanyRadar } from "./CompanyRadar";
import { Avatar, Link, Hit, GradeBadge } from "./Directory";
import { Fields, Empty } from "./Common";
import { tenure } from "../engine/calendar";
import { months } from "./format";
import { href } from "./routes";
export function Detail({ v, item: e }: { v: View; item: Entry }) {
  const [tab, select] = useVisitState(
    "tab",
    e.kind === "公司" ? "基本資料" : "總覽",
  );
  const strip = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const button = strip.current?.querySelector("button[aria-pressed=true]");
    if (!button || !strip.current) return;
    const a = button.getBoundingClientRect(),
      b = strip.current.getBoundingClientRect();
    strip.current.scrollLeft +=
      Math.min(0, a.left - b.left) + Math.max(0, a.right - b.right);
  }, [tab]);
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
  const names = (ids: string[]) => (
    <span className="nameList">
      {ids.map((id, i) => (
        <span key={id}>
          {v.byId.has(id) ? <Link v={v} id={id} /> : id}
          {i < ids.length - 1 ? "、" : ""}
        </span>
      ))}
    </span>
  );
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
                names(ids),
              ]),
            ),
            ...(e.tracks ? { 曲目數量: e.tracks.length } : {}),
            ...(e.participants?.length || e.collaborators?.length
              ? {
                  參與者: names([
                    ...new Set([
                      ...(e.participants ?? []),
                      ...(e.collaborators ?? []),
                    ]),
                  ]),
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
  const trainee = e.kind === "練習生",
    artist = e.kind === "藝人",
    person = trainee || artist;
  const primary = ["總覽", "能力值", "作品"].filter((t) => tabs.includes(t));
  const extra = artist ? tabs.filter((t) => !primary.includes(t)) : [];
  const buttons = (items: string[]) =>
    items.map((t) => (
      <button key={t} aria-pressed={tab === t} onClick={() => select(t)}>
        {t}
      </button>
    ));
  const facts = person
    ? Object.fromEntries(
        Object.entries(e.facts ?? {}).filter(
          ([k]) =>
            !["性別", "背景", "原文姓名", "出生地／成長地", "母語"].includes(
              k,
            ) && !(trainee && k === "定位"),
        ),
      )
    : e.facts;
  return (
    <>
      {person ? (
        <div className="profileIdentity personHeader pageTitle">
          <Avatar item={e} />
          <div>
            <div className="titleWithGrade">
              <h2>{trainee ? (e.legal ?? e.name) : e.name}</h2>
              <GradeBadge item={e} />
              {trainee && e.editable && (
                <NameEditor key={e.id} id={e.id} before={e.editable} />
              )}
            </div>
            {artist && e.legal && e.legal !== e.name && <div>{e.legal}</div>}
            <div>
              {[e.facts?.性別, e.age + " 歲", e.facts?.背景 || "背景未記錄"]
                .filter(Boolean)
                .join(" · ")}
            </div>
            {trainee ? (
              <>
                <div>練習生 · {e.tag}</div>
                <div>
                  練習{" "}
                  {e.trainingMonths == null
                    ? "未有資料"
                    : e.trainingMonths + " 個月"}
                </div>
              </>
            ) : (
              <div>
                {e.group ? (
                  <>
                    <Link id={e.group} v={v} /> 成員
                    {e.soloCompany && " · 獨唱藝人"}
                  </>
                ) : (
                  e.tag
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="identity profileIdentity">
          <Avatar item={e} />
          {e.kind} · {e.tag}
        </div>
      )}
      <div
        ref={trainee ? strip : undefined}
        className={
          person ? "chips personTabs" + (artist ? " primaryTabs" : "") : "chips"
        }
      >
        {buttons(artist ? primary : tabs)}
      </div>
      {!!extra.length && (
        <div ref={strip} className="chips personTabs">
          {buttons(extra)}
        </div>
      )}
      {tab === "能力值" && e.skills ? (
        <Fields
          values={{
            ...e.skills,
            外貌: e.appearanceText ?? e.skills.外貌,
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
                    ...(person
                      ? e.facts?.原文姓名
                        ? { 原文姓名: e.facts.原文姓名 }
                        : {}
                      : { 本名: e.legal ?? e.name, 年齡: e.age + " 歲" }),
                    所屬公司: e.company && <Link id={e.company} v={v} />,
                    生日: e.birth,

                    ...(e.kind !== "員工" && {
                      國籍: e.nationality ?? "未有資料",
                    }),
                    ...(person && {
                      "出生地／成長地": e.facts?.["出生地／成長地"],
                      母語: e.facts?.母語,
                    }),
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
                        }
                      : {}),
                    ...(e.training || e.kind === "練習生"
                      ? {
                          培訓開始: e.training,
                          ...(!trainee && {
                            訓練期間: e.training
                              ? months(
                                  e.training,
                                  e.kind === "藝人" ? e.date : v.date,
                                ) + " 個月"
                              : "未有資料",
                          }),
                        }
                      : {}),
                  }),
              ...facts,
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
