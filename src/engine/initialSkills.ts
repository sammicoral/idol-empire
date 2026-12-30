import type { Draw } from "./identity";
import type { Person } from "./model";

// The rare event uses a separate stream once per eligible person.
// Consume a fixed number of ordinary draws independent of the visual role.
export function appearance(int: Draw, visual: boolean) {
  if (int(1, 500) === 1) return 100;
  const x = bell(int),
    roll = int(1, 10000);
  return tail((visual ? 87 : 74) + x, int, true, roll);
}
function bell(int: Draw) {
  return Math.round(
    (int(0, 20) + int(0, 20) + int(0, 20) + int(0, 20) - 40) * 0.63,
  );
}
export const upperTail = [5000, 2200, 800, 200, 40];
function tail(raw: number, int: Draw, eligible: boolean, roll?: number) {
  if (raw < 90) return Math.max(0, raw);
  const ordinary = 90 + Math.min(4, Math.floor((raw - 90) / 2));
  if (!eligible) return Math.min(92, ordinary);
  roll ??= int(1, 10000);
  for (let i = 4; i >= 0; i--) if (roll <= upperTail[i]) return 95 + i;
  return ordinary;
}
const focus = [/主唱/, /主舞/, /主Rapper/, /Center|舞/];
export function sampleSkills(
  int: Draw,
  position: string,
  look: number,
  training: number,
  career: number | null,
  company = "",
) {
  const bias =
    company === "company-2"
      ? [0, 0, 6, 0, 4]
      : company === "company-3"
        ? [3, 4, 0, 5, 4]
        : company === "company-4"
          ? [2, 4, 3, 6, 3]
          : [0, 0, 0, 0, 0];
  const active = career !== null;
  const experience = Math.min(12, training + (career ?? 0));
  const foundation = active
    ? 63 + Math.floor(experience * 0.75)
    : 36 + Math.min(30, training * 8);
  const advanced = active || training >= 4;
  const skills = focus.map((pattern, j) => {
    const boost = pattern.test(position)
      ? 17
      : (/唱/.test(position) && j === 0) ||
          (/舞/.test(position) && j === 1) ||
          (/Rapper/.test(position) && j === 2)
        ? 11
        : j === 2
          ? -18
          : j === 3
            ? 7
            : 0;
    return tail(foundation + boost + bias[j] + bell(int), int, advanced);
  });
  return [
    ...skills,
    look,
    charm(int, bias[4] + (/Center|綜藝/.test(position) ? 9 : 0)),
  ];
}
export function charm(int: Draw, bonus = 0) {
  return tail(73 + bonus + bell(int), int, true);
}
// Preserve appearance and existing peaks. Allocate a bounded professional
// skill budget with a lower priority for the weakest discipline.
export function balanceInitial(p: Person, minimum: number, offset = 0) {
  const { skills: v, position } = p.profile!;
  const total = v.reduce((a, b) => a + b, 0);
  if (total >= minimum * 6) return;
  const weights = [...focus, /^$/, /Center|綜藝/].map((re, j) =>
    re.test(position) ? 2.4 : j === 3 ? 1.6 : v[j] < 52 ? 0.55 : 1,
  );
  const start = v.slice();
  const target = Math.min((minimum + offset) * 6, v[4] + 5 * 92);
  for (let n = total; n < target; n++) {
    let best = -1,
      top = -1;
    for (const j of [0, 1, 2, 3, 5]) {
      if (v[j] >= 94) continue;
      const score = (weights[j] * (101 - v[j])) / (1 + v[j] - start[j]);
      if (score > top) {
        top = score;
        best = j;
      }
    }
    if (best < 0) break;
    v[best]++;
  }
}

// Opening trainees only. Keep the existing ceilings, looks and charm draws intact.
export function trainOpeningRoster(
  profile: NonNullable<Person["profile"]>,
  tier: number,
  tenure: number,
  past: Draw,
) {
  const weeks = (tenure * 52) / 12;
  const hours = weeks * past(15, 20);
  const focus = past(0, 3);
  const efficiency = ([0.7, 0.9, 1, 1.15][tier] * past(80, 120)) / 100;
  // Selection varies by cohort and individual. Replace the legacy one-year
  // allowance before applying the actual months of lessons once.
  const selection = [23, 29, 32, 36][tier] + past(-9, 9);
  for (let j = 0; j < 4; j++) {
    const specialty = j === focus;
    const entry =
      profile.skills[j] -
      8 +
      past(0, 6) +
      selection +
      (specialty ? past(8, 16) : 0);
    const gain = hours * (specialty ? 0.4 : 0.2) * 0.025 * efficiency;
    // Ease into the existing opening ceiling rather than pinning everyone to it.
    const limit = profile.potentialBySkill![j];
    const gap = limit - entry - gain;
    profile.skills[j] = Math.round(limit - 4 * Math.log1p(Math.exp(gap / 4)));
  }
}
