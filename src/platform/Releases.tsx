import { Disc3 } from "lucide-react";
import { useState } from "react";
import { href } from "./routes";
import type { View, Entry } from "./view";
import { Empty } from "./Common";
export function catalogueFor(v: View, artist: Entry) {
  const sections = new Map<string, Map<string, Entry>>();
  function add(title: string, a: Entry) {
    if (!sections.has(title)) sections.set(title, new Map());
    sections.get(title)!.set(a.id, a);
  }
  for (const album of v.lists.專輯與單曲
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))) {
    const member = album.participants?.includes(artist.id);
    const collab = album.collaborators?.includes(artist.id);
    if (album.performer === artist.id || member || collab) {
      add(
        album.tag === "OST"
          ? "OST"
          : collab || album.tag === "合作單曲"
            ? "合作作品"
            : member || artist.kind === "團體"
              ? "團體作品"
              : "個人作品",
        album,
      );
    }
    if (album.creators?.includes(artist.id)) add("參與創作作品", album);
  }
  return sections;
}
const formats: Record<string, string> = {
  "Single Album": "單曲專輯",
  "Mini Album": "迷你專輯",
  "Full Album": "正規專輯",
  Repackage: "改版專輯",
};
export function Releases({ v, artist }: { v: View; artist: Entry }) {
  const [limit, set] = useState(12);
  const catalog = catalogueFor(v, artist);
  if (!catalog.size) return <Empty>此存檔沒有可確認的發行物資料。</Empty>;
  return (
    <>
      {[...catalog].map(([title, albums]) => (
        <section key={title}>
          <h3>{title}</h3>
          <div className="panel results">
            {[...albums.values()].slice(0, limit).map((a) => (
              <a href={href(a.id)} key={a.id}>
                <Disc3 size={20} />
                <span className="releaseTitle">
                  {a.name}
                  <small>
                    {formats[a.tag] ?? a.tag} · {a.date.replaceAll("-", ".")}
                  </small>
                </span>
              </a>
            ))}
          </div>
          {limit < albums.size && (
            <button onClick={() => set(limit + 12)}>顯示更多</button>
          )}
        </section>
      ))}
    </>
  );
}
