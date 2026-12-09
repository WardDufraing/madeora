import type { ReactElement } from "react";

import { weatherKind, type WeatherKind } from "@/weather/codes";

/**
 * The tint of a kind of weather: warm for sun, cool for rain and snow, neutral for grey skies.
 * Semantic status tokens (not fixed colours), so it holds in light and dark and never replaces the
 * words, which are always printed next to it.
 */
export const weatherTints: Readonly<Record<WeatherKind, { readonly panel: string }>> = {
  clear: { panel: "from-warning-subtle" },
  partlyCloudy: { panel: "from-warning-subtle" },
  cloudy: { panel: "from-track" },
  fog: { panel: "from-track" },
  drizzle: { panel: "from-info-subtle" },
  rain: { panel: "from-info-subtle" },
  showers: { panel: "from-info-subtle" },
  snowfall: { panel: "from-info-subtle" },
  thunderstorm: { panel: "from-info-subtle" },
  unknown: { panel: "from-track" },
};

const sun = "text-warning";
const cloud = "text-fg-muted";
const wet = "text-info";

function Sun({ cx, cy, r }: { readonly cx: number; readonly cy: number; readonly r: number }) {
  const rays = Array.from({ length: 8 }, (_, index) => {
    const angle = (index * Math.PI) / 4;
    const from = r + 2.5;
    const to = r + 5;
    return (
      <line
        key={index}
        x1={cx + Math.cos(angle) * from}
        y1={cy + Math.sin(angle) * from}
        x2={cx + Math.cos(angle) * to}
        y2={cy + Math.sin(angle) * to}
      />
    );
  });
  return (
    <g className={sun}>
      <circle cx={cx} cy={cy} r={r} fill="currentColor" fillOpacity="0.25" />
      {rays}
    </g>
  );
}

function Moon() {
  return (
    <path
      className={sun}
      d="M20 14.5A8 8 0 1 1 11.5 5a6.5 6.5 0 0 0 8.5 9.5Z"
      fill="currentColor"
      fillOpacity="0.25"
    />
  );
}

function Cloud({ y = 0, x = 0 }: { readonly y?: number; readonly x?: number }) {
  return (
    <path
      className={cloud}
      transform={`translate(${String(x)} ${String(y)})`}
      d="M7 18a4 4 0 0 1-.5-7.97A5.5 5.5 0 0 1 17 9a4.5 4.5 0 0 1 .5 9H7Z"
      fill="currentColor"
      fillOpacity="0.2"
    />
  );
}

function Drops({ count }: { readonly count: 2 | 3 }) {
  const xs = count === 3 ? [8, 12, 16] : [9, 15];
  return (
    <g className={wet}>
      {xs.map((x, index) => (
        <line key={x} x1={x} y1={20 + (index % 2)} x2={x - 1} y2={22.5 + (index % 2)} />
      ))}
    </g>
  );
}

/**
 * A weather picture for a WMO weather code: simple two-tone line art drawn here (no icon pack, no
 * external image), sun and wet parts in tone colours, clouds in the muted text colour. Decorative:
 * hidden from assistive technology, because the condition is always written out beside it.
 */
export function WeatherIcon({
  code,
  isDay = true,
  size = 24,
  className,
}: {
  readonly code: number;
  readonly isDay?: boolean;
  /** Pixels, or a CSS length such as `14cqw` so the picture scales with its widget. */
  readonly size?: number | string;
  readonly className?: string;
}): ReactElement {
  const kind = weatherKind(code);
  let art: ReactElement;
  switch (kind) {
    case "clear":
      art = isDay ? <Sun cx={12} cy={12} r={4.5} /> : <Moon />;
      break;
    case "partlyCloudy":
      art = (
        <>
          {isDay ? <Sun cx={8.5} cy={8.5} r={3.2} /> : <Moon />}
          <Cloud x={2} y={1} />
        </>
      );
      break;
    case "cloudy":
    case "unknown":
      art = <Cloud y={-1} />;
      break;
    case "fog":
      art = (
        <g className={cloud}>
          <line x1="4" y1="9" x2="20" y2="9" />
          <line x1="6" y1="13" x2="18" y2="13" />
          <line x1="4" y1="17" x2="20" y2="17" />
        </g>
      );
      break;
    case "drizzle":
      art = (
        <>
          <Cloud y={-3} />
          <Drops count={2} />
        </>
      );
      break;
    case "rain":
    case "showers":
      art = (
        <>
          <Cloud y={-3} />
          <Drops count={3} />
        </>
      );
      break;
    case "snowfall":
      art = (
        <>
          <Cloud y={-3} />
          <g className={wet}>
            <circle cx="8" cy="21" r="0.6" fill="currentColor" />
            <circle cx="12" cy="22" r="0.6" fill="currentColor" />
            <circle cx="16" cy="21" r="0.6" fill="currentColor" />
          </g>
        </>
      );
      break;
    case "thunderstorm":
      art = (
        <>
          <Cloud y={-3} />
          <path className={sun} d="m12.5 15-2.5 4h3.5l-1.5 3.5" />
        </>
      );
      break;
  }
  return (
    <svg
      viewBox="0 0 24 24"
      {...(typeof size === "number"
        ? { width: size, height: size }
        : { style: { width: size, height: size } })}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
      data-weather-kind={kind}
    >
      {art}
    </svg>
  );
}
