import { strategyLabels } from "../data/content/companies";

export function CompanyRadar({ scores }: { scores: number[] }) {
  const axes = strategyLabels.map((label, i) => {
    const angle = (2 * Math.PI * i) / strategyLabels.length;
    const point = (radius: number) => ({
      x: 180 + radius * Math.sin(angle),
      y: 155 - radius * Math.cos(angle),
    });
    return { label, value: scores[i], point };
  });
  const polygon = (level?: number) =>
    axes
      .map(({ point, value }) => {
        const { x, y } = point((level ?? value) * 0.97);
        return x + "," + y;
      })
      .join(" ");
  return (
    <section className="panel companyRadar">
      <h3>公司能力</h3>
      <svg
        viewBox="0 0 360 310"
        role="img"
        aria-label={axes.map((a) => a.label + " " + a.value).join("，")}
      >
        <g stroke="var(--line)" fill="none">
          {[20, 40, 60, 80, 100].map((n) => (
            <polygon key={n} points={polygon(n)} />
          ))}
          {axes.map(({ label, point }) => (
            <line
              key={label}
              x1="180"
              y1="155"
              x2={point(97).x}
              y2={point(97).y}
            />
          ))}
        </g>
        <polygon
          points={polygon()}
          fill="currentColor"
          fillOpacity=".19"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {axes.map(({ label, value, point }) => {
          const dot = point(value * 0.97);
          const { x, y } = point(137);
          return (
            <g key={label}>
              <circle
                cx={dot.x}
                cy={dot.y}
                r="3.5"
                fill="currentColor"
                stroke="var(--panel)"
              />
              <text
                x={x}
                y={y - 2}
                fill="var(--ink)"
                textAnchor="middle"
                fontSize="14"
              >
                {label}
                <tspan
                  x={x}
                  dy="18"
                  fontWeight="750"
                  fontSize="16"
                  fill="currentColor"
                >
                  {value}
                </tspan>
              </text>
            </g>
          );
        })}
      </svg>
    </section>
  );
}
