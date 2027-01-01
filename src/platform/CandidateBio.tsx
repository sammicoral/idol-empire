import type { View } from "./view";
import { Portrait } from "./Directory";
import { gameDateText as date } from "./format";
type Bio = Pick<
  View["intake"]["market"][number],
  | "portrait"
  | "name"
  | "gender"
  | "age"
  | "nationality"
  | "looks"
  | "birth"
  | "born"
  | "raised"
  | "native"
  | "residence"
>;
export function CandidateBio({ l }: { l: Bio }) {
  return (
    <span className="candidateBio">
      <Portrait id={l.portrait} size="screen" />
      <span>
        <b>{l.name}</b>
        {l.gender} · {l.age} 歲 · {l.nationality}
        <br />
        外貌 {l.looks.text}
      </span>
    </span>
  );
}
export function CandidateFacts({ l }: { l: Bio }) {
  return (
    <dl className="applicantFacts">
      <dt>出生日期</dt>
      <dd>{date(l.birth)}</dd>
      <dt>出生地／成長地</dt>
      <dd>
        {l.born}／{l.raised}
      </dd>
      <dt>母語</dt>
      <dd>{l.native}</dd>
      <dt>現居地</dt>
      <dd>{l.residence}</dd>
      <dt>{l.looks.label}</dt>
      <dd>{l.looks.detail}</dd>
    </dl>
  );
}
