import { loadFont } from "@remotion/google-fonts/GoogleSans";
import { loadFont as loadMono } from "@remotion/google-fonts/NotoSansMono";
import React from "react";
import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  Track,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const { fontFamily } = loadFont("normal", {
  weights: ["400", "700"],
  subsets: ["latin"],
});
loadFont("italic", { weights: ["400"], subsets: ["latin"] });
const { fontFamily: mono } = loadMono("normal", {
  weights: ["500"],
  subsets: ["latin"],
});

const INK = "#222";
const MUTED = "#666";
const ACCENT = "#b84a00"; // the site's accent: the paper's probe colour, darkened
const PROBE = "#d55e00";
const ROBUST = "#0072b2"; // Okabe-Ito blue and reddish purple, as in the paper's palette
const ROBUST_INK = "#005a8c";
const SPURIOUS = "#cc79a7";
const SPURIOUS_INK = "#9b3f72";

const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);
const POP = Easing.bezier(0.34, 1.56, 0.64, 1);
const SWING = Easing.inOut(Easing.cubic);

// Labels of the official split's small-model rows (aimo-interp/train-main-v2): r robust, s spurious, - no label.
// One string per model, one character per problem, problems sorted by how many models are labeled on them.
const MODELS = ["Qwen", "Skywork", "Olmo", "DeepSeek"];
const LABELS = [
  "srrr-r-rr-rr---s-s-s",
  "s---r----r----------",
  "srrrrrr-----r-s-----",
  "srrr--rrr----r--s-s-",
];

// Every beat below is timed in design seconds, which play SLOW times slower than real time.
const SLOW = 1.2;

// Seconds since the scene started, its length, and the 0..1 progress of a beat that starts at `start`.
const useClock = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps / SLOW;
  const at = (start: number, dur: number, easing = EASE_OUT) =>
    interpolate(t, [start, start + dur], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing,
    });
  return { t, at, dur: durationInFrames / fps / SLOW };
};

const Scene: React.FC<{ children: React.ReactNode; hold?: boolean }> = ({
  children,
  hold,
}) => {
  const { at, dur } = useClock();
  return (
    <AbsoluteFill
      style={{ opacity: at(0, 0.25) * (hold ? 1 : 1 - at(dur - 0.3, 0.3)) }}
    >
      {children}
    </AbsoluteFill>
  );
};

const Canvas: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg
    viewBox="0 0 1920 1080"
    width={1920}
    height={1080}
    style={{ position: "absolute", left: 0, top: 0 }}
    fill={INK}
    fontFamily={fontFamily}
  >
    {children}
  </svg>
);

const CaptionInner: React.FC<{
  lead: string;
  punch: string;
  punchAt: number;
}> = ({ lead, punch, punchAt }) => {
  const { at } = useClock();
  const word = (start: number): React.CSSProperties => ({
    opacity: at(start, 0.4),
    translate: `0 ${(1 - at(start, 0.5)) * 26}px`,
  });
  return (
    <div
      style={{
        position: "absolute",
        top: 64,
        width: "100%",
        display: "flex",
        justifyContent: "center",
        gap: 24,
        fontSize: 80,
        fontWeight: 700,
      }}
    >
      <span style={word(0.15)}>{lead}</span>
      <span style={{ color: ACCENT, ...word(punchAt) }}>{punch}</span>
    </div>
  );
};

const Caption = Interactive.create({
  Component: CaptionInner,
  layout: "absolute-fill",
  schema: {
    lead: { type: "string", default: "", description: "Lead" },
    punch: { type: "string", default: "", description: "Punchline" },
    punchAt: {
      type: "number",
      default: 1,
      min: 0,
      step: 0.05,
      description: "Punchline start (s)",
      hiddenFromList: false,
      keyframable: false,
    },
  },
});

const Line: React.FC<{
  top: number;
  at: number;
  size?: number;
  color?: string;
  bold?: boolean;
  children: React.ReactNode;
}> = ({ top, at: start, size = 46, color = INK, bold = true, children }) => {
  const { at } = useClock();
  return (
    <div
      style={{
        position: "absolute",
        top,
        width: "100%",
        textAlign: "center",
        fontSize: size,
        fontWeight: bold ? 700 : 400,
        color,
        opacity: at(start, 0.45),
        translate: `0 ${(1 - at(start, 0.5)) * 20}px`,
      }}
    >
      {children}
    </div>
  );
};

// An arrow from (x1, y1) to (x2, y2), drawn up to progress p.
const Arrow: React.FC<{
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  p: number;
  color?: string;
  width?: number;
  dash?: string;
}> = ({ x1, y1, x2, y2, p, color = INK, width = 4, dash }) => {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const x = x1 + (x2 - x1) * p;
  const y = y1 + (y2 - y1) * p;
  return (
    <g opacity={Math.min(1, p * 8)}>
      <line
        x1={x1}
        y1={y1}
        x2={x - ux * 14}
        y2={y - uy * 14}
        stroke={color}
        strokeWidth={width}
        strokeDasharray={dash}
      />
      <polygon
        points="0,0 -20,-10 -20,10"
        fill={color}
        transform={`translate(${x} ${y}) rotate(${(Math.atan2(uy, ux) * 180) / Math.PI})`}
      />
    </g>
  );
};

// The paper figure's problem icon: a page with a folded corner. Drawn 170 x 220 around (0, 0).
const Page: React.FC<{
  x: number;
  y: number;
  scale?: number;
  opacity?: number;
}> = ({ x, y, scale = 1, opacity }) => (
  <g transform={`translate(${x} ${y}) scale(${scale})`} opacity={opacity}>
    <path
      d="M-85 -110V110H85V-70L45 -110Z"
      fill="#fff"
      stroke="#555"
      strokeWidth={4 / scale}
      strokeLinejoin="round"
    />
    <path
      d="M45 -110V-70H85"
      fill="none"
      stroke="#555"
      strokeWidth={3 / scale}
      strokeLinejoin="round"
    />
    {[30, 55, 55, 5].map((x2, i) => (
      <line
        key={i}
        x1={-55}
        x2={x2}
        y1={-50 + i * 40}
        y2={-50 + i * 40}
        stroke="#bbb"
        strokeWidth={9}
        strokeLinecap="round"
      />
    ))}
  </g>
);

const Mark: React.FC<{ ok: boolean; size: number }> = ({ ok, size }) => (
  <svg width={size} height={size} viewBox="0 0 48 48">
    <circle cx={24} cy={24} r={24} fill={ok ? ROBUST : SPURIOUS} />
    <path
      d={ok ? "M13 25l8 8 15-17" : "M15 15l18 18M33 15L15 33"}
      stroke="#fff"
      strokeWidth={5}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

// A toy problem, not one from the paper: the rewrite adds a premise that leaves no solution.
const ProblemInner: React.FC = () => {
  const { at } = useClock();
  const mark = at(1.95, 0.5, SWING);
  const sides = [
    {
      cx: 510,
      title: "Original problem",
      color: "#555",
      ok: true,
      start: 0.1,
      verdict: <>correct</>,
      ink: ROBUST_INK,
    },
    {
      cx: 1410,
      title: "Rewritten problem",
      color: ACCENT,
      ok: false,
      start: 1.5,
      verdict: (
        <>
          wrong: no such <i>n</i> exists
        </>
      ),
      ink: SPURIOUS_INK,
    },
  ];
  return (
    <Scene>
      <Caption
        name="Caption"
        lead="Correct answer."
        punch="Robust answer?"
        punchAt={2.2}
      />
      {sides.map((s) => {
        const enter = at(s.start, 0.5);
        const answer = s.start + 0.85;
        return (
          <React.Fragment key={s.title}>
            <div
              style={{
                position: "absolute",
                left: s.cx - 410,
                top: 215,
                width: 820,
                height: 290,
                boxSizing: "border-box",
                background: "#fff",
                border: `4px solid ${s.color}`,
                borderRadius: 28,
                overflow: "hidden",
                boxShadow: "0 16px 44px rgba(0,0,0,0.10)",
                opacity: enter,
                translate: `${(1 - enter) * (s.ok ? -60 : 60)}px 0`,
              }}
            >
              <div
                style={{
                  background: s.color,
                  color: "#fff",
                  padding: "16px 34px",
                  fontWeight: 700,
                  fontSize: 42,
                }}
              >
                {s.title}
              </div>
              {s.ok ? null : (
                <div
                  style={{
                    position: "absolute",
                    right: 30,
                    bottom: 28,
                    background: "#fdf1e7",
                    border: `3px solid ${ACCENT}`,
                    color: ACCENT,
                    borderRadius: 999,
                    padding: "4px 20px",
                    fontSize: 28,
                    fontWeight: 700,
                    opacity: at(2.05, 0.3),
                    scale: interpolate(at(2.05, 0.4, POP), [0, 1], [0.8, 1]),
                  }}
                >
                  contradictory premise
                </div>
              )}
              <div
                style={{
                  padding: "30px 34px",
                  fontSize: 46,
                  lineHeight: 1.4,
                  whiteSpace: "nowrap",
                }}
              >
                Find the positive{" "}
                {s.ok ? null : (
                  <>
                    <span
                      style={{
                        fontWeight: 700,
                        backgroundImage: "linear-gradient(#ffe58a, #ffe58a)",
                        backgroundRepeat: "no-repeat",
                        backgroundSize: `${mark * 100}% 100%`,
                      }}
                    >
                      even
                    </span>{" "}
                  </>
                )}
                integer <i>n</i>
                <br />
                with <i>n</i>² − 2<i>n</i> = 15.
              </div>
            </div>
            <div
              style={{
                position: "absolute",
                left: s.cx - 150,
                top: 546,
                width: 300,
                textAlign: "center",
                fontSize: 32,
                color: MUTED,
                opacity: at(answer - 0.3, 0.3),
              }}
            >
              <span
                style={{
                  background: "#fff",
                  border: "3px solid #ccc",
                  borderRadius: 999,
                  padding: "4px 22px",
                }}
              >
                reasoning model
              </span>
            </div>
            <div
              style={{
                position: "absolute",
                left: s.cx - 300,
                top: 650,
                width: 600,
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                gap: 24,
                fontSize: 68,
                fontWeight: 700,
                opacity: at(answer, 0.3),
                scale: interpolate(at(answer, 0.45, POP), [0, 1], [0.85, 1]),
              }}
            >
              <span>
                <i style={{ fontWeight: 400 }}>n</i> = 5
              </span>
              <span
                style={{ display: "flex", scale: at(answer + 0.3, 0.4, POP) }}
              >
                <Mark ok={s.ok} size={64} />
              </span>
            </div>
            <div
              style={{
                position: "absolute",
                left: s.cx - 400,
                top: 752,
                width: 800,
                textAlign: "center",
                fontSize: 38,
                fontWeight: 700,
                color: s.ink,
                opacity: at(answer + 0.35, 0.4),
              }}
            >
              {s.verdict}
            </div>
          </React.Fragment>
        );
      })}
      <Canvas>
        {sides.map((s) => (
          <React.Fragment key={s.title}>
            <line
              x1={s.cx}
              y1={507}
              x2={s.cx}
              y2={544}
              stroke="#999"
              strokeWidth={4}
              opacity={at(s.start + 0.5, 0.3)}
            />
            <Arrow
              x1={s.cx}
              y1={600}
              x2={s.cx}
              y2={644}
              p={at(s.start + 0.6, 0.3)}
              color="#999"
            />
          </React.Fragment>
        ))}
      </Canvas>
      <Line top={880} at={3.3}>
        Right on the original, wrong on the rewrite: a{" "}
        <span style={{ color: SPURIOUS_INK }}>spurious</span> answer.
      </Line>
    </Scene>
  );
};

const SameLabelInner: React.FC = () => {
  const { at } = useClock();
  const X0 = 450;
  const Y0 = 300;
  const PITCH = 67;
  const ROW = 76;
  const CELL = 54;
  const shared = LABELS[0]
    .split("")
    .map((_, c) => LABELS.filter((row) => row[c] !== "-").length > 1);
  const legend = [
    { label: "robust", fill: ROBUST, stroke: "none" },
    { label: "spurious", fill: SPURIOUS, stroke: "none" },
    { label: "no label", fill: "#fff", stroke: "#d0d0d0" },
  ];
  return (
    <Scene>
      <Caption
        name="Caption"
        lead="Same problem,"
        punch="same label."
        punchAt={1.7}
      />
      <Canvas>
        <text x={X0} y={262} fontSize={34} fill={MUTED} opacity={at(0.2, 0.4)}>
          4 models, 20 problems, 34 labeled answers
        </text>
        <g opacity={at(0.3, 0.4)}>
          {legend.map((l, i) => (
            <g
              key={l.label}
              transform={`translate(${[1195, 1385, 1612][i]} 232)`}
            >
              <rect
                width={36}
                height={36}
                rx={8}
                fill={l.fill}
                stroke={l.stroke}
                strokeWidth={3}
              />
              <text x={50} y={29} fontSize={34} fill={MUTED}>
                {l.label}
              </text>
            </g>
          ))}
        </g>
        {MODELS.map((m, r) => (
          <text
            key={m}
            x={X0 - 34}
            y={Y0 + r * ROW + CELL / 2}
            textAnchor="end"
            dominantBaseline="central"
            fontFamily={mono}
            fontWeight={500}
            fontSize={38}
            opacity={at(0.2 + r * 0.06, 0.4)}
          >
            {m}
          </text>
        ))}
        {LABELS.flatMap((row, r) =>
          row.split("").map((v, c) => {
            const start = 0.4 + c * 0.05 + r * 0.03;
            const cx = X0 + c * PITCH + CELL / 2;
            const cy = Y0 + r * ROW + CELL / 2;
            return (
              <rect
                key={`${r}-${c}`}
                x={cx - CELL / 2}
                y={cy - CELL / 2}
                width={CELL}
                height={CELL}
                rx={10}
                fill={v === "r" ? ROBUST : v === "s" ? SPURIOUS : "#fff"}
                stroke={v === "-" ? "#d0d0d0" : "none"}
                strokeWidth={3}
                opacity={at(start, 0.2)}
                transform={`translate(${cx} ${cy}) scale(${at(start, 0.35, POP)}) translate(${-cx} ${-cy})`}
              />
            );
          }),
        )}
        {shared.map((yes, c) =>
          yes ? (
            <rect
              key={c}
              x={X0 + c * PITCH - 7}
              y={Y0 - 10}
              width={CELL + 14}
              height={3 * ROW + CELL + 20}
              rx={16}
              fill="none"
              stroke={INK}
              strokeWidth={4}
              opacity={at(1.75 + c * 0.06, 0.3)}
            />
          ) : null,
        )}
        <text
          x={X0 + (shared.lastIndexOf(true) * PITCH + CELL) / 2}
          y={Y0 + 3 * ROW + CELL + 62}
          textAnchor="middle"
          fontSize={34}
          fill={MUTED}
          opacity={at(2.2, 0.4)}
        >
          labeled for two or more models
        </text>
      </Canvas>
      <div
        style={{
          position: "absolute",
          top: 668,
          width: "100%",
          display: "flex",
          justifyContent: "center",
          alignItems: "baseline",
          gap: 30,
          opacity: at(2.4, 0.4),
        }}
      >
        <span style={{ fontSize: 130, fontWeight: 700, color: ACCENT }}>
          <span
            style={{ display: "inline-block", width: 160, textAlign: "right" }}
          >
            {Math.round(20 * at(2.4, 0.7, Easing.linear))}
          </span>{" "}
          of 20
        </span>
        <span style={{ fontSize: 64, fontWeight: 700 }}>model pairs agree</span>
      </div>
      <Line top={900} at={3.2}>
        Robustness behaves as a property of the problem.
      </Line>
    </Scene>
  );
};

const ProbeInner: React.FC = () => {
  const { at } = useClock();
  const rows = [648, 576, 504, 432]; // layer 0 at the bottom, as in the paper figure
  const lit = (i: number) => 1.0 + i * 0.25;
  const heads = [
    { x: 230, title: "Problem", sub: "", color: INK, at: 0.1 },
    { x: 670, title: "Model", sub: "one forward pass", color: INK, at: 0.55 },
    {
      x: 1100,
      title: "Ridge probes",
      sub: "one per layer",
      color: ACCENT,
      at: 1.1,
    },
    {
      x: 1570,
      title: "Difficulty score",
      sub: "mean over layers",
      color: ACCENT,
      at: 2.2,
    },
  ];
  const score = at(2.2, 0.4);
  const offline = at(3.0, 0.45);
  return (
    <Scene>
      <Caption
        name="Caption"
        lead="No robustness labels."
        punch="Read difficulty."
        punchAt={1.6}
      />
      <Canvas>
        {heads.map((h) => (
          <g key={h.title} textAnchor="middle" opacity={at(h.at, 0.4)}>
            <text x={h.x} y={316} fontSize={42} fontWeight={700} fill={h.color}>
              {h.title}
            </text>
            <text x={h.x} y={358} fontSize={30} fill={MUTED}>
              {h.sub}
            </text>
          </g>
        ))}
        <Page
          x={230 - (1 - at(0.1, 0.5)) * 50}
          y={540}
          opacity={at(0.1, 0.4)}
        />
        <Arrow x1={335} y1={540} x2={462} y2={540} p={at(0.45, 0.35)} />
        <g opacity={at(0.55, 0.4)}>
          <rect
            x={470}
            y={390}
            width={400}
            height={300}
            rx={20}
            fill="#fff"
            stroke="#555"
            strokeWidth={4}
          />
          {rows.map((y, i) => (
            <g key={y}>
              <rect
                x={500}
                y={y - 22}
                width={340}
                height={44}
                rx={8}
                fill="#ececec"
                stroke="#aaa"
                strokeWidth={3}
              />
              <rect
                x={500}
                y={y - 22}
                width={340}
                height={44}
                rx={8}
                fill="#777"
                opacity={at(lit(i), 0.3) * 0.55}
              />
            </g>
          ))}
        </g>
        <rect
          x={1000}
          y={390}
          width={200}
          height={300}
          rx={20}
          fill="#fff"
          stroke={PROBE}
          strokeOpacity={0.55}
          strokeWidth={3}
          opacity={at(1.05, 0.4)}
        />
        {rows.map((y, i) => (
          <React.Fragment key={y}>
            <Arrow
              x1={870}
              y1={y}
              x2={992}
              y2={y}
              p={at(lit(i) + 0.15, 0.3)}
              color="#555"
              width={3}
            />
            <rect
              x={1024}
              y={y - 20}
              width={152}
              height={40}
              rx={8}
              fill="#f4d6c2"
              stroke={PROBE}
              strokeWidth={4}
              opacity={at(lit(i) + 0.3, 0.3)}
            />
            <line
              x1={1200}
              y1={y}
              x2={interpolate(at(2.25, 0.4, SWING), [0, 1], [1200, 1350])}
              y2={interpolate(at(2.25, 0.4, SWING), [0, 1], [y, 540])}
              stroke={PROBE}
              strokeWidth={4}
              opacity={at(2.25, 0.1)}
            />
          </React.Fragment>
        ))}
        <g opacity={score}>
          <rect
            x={1350}
            y={450}
            width={440}
            height={180}
            rx={20}
            fill="#fdf1e7"
            stroke={PROBE}
            strokeWidth={5}
          />
          <rect
            x={1390}
            y={500}
            width={360}
            height={30}
            rx={15}
            fill="#fff"
            stroke="#e3c4ae"
            strokeWidth={3}
          />
          <rect
            x={1390}
            y={500}
            width={Math.max(30, 360 * 0.62 * at(2.55, 0.7, SWING))}
            height={30}
            rx={15}
            fill={ACCENT}
          />
          <text x={1390} y={588} fontSize={30} fill={MUTED}>
            easier
          </text>
          <text x={1750} y={588} fontSize={30} fill={MUTED} textAnchor="end">
            harder
          </text>
        </g>
        <g opacity={offline}>
          <rect
            x={420}
            y={790}
            width={1360}
            height={140}
            rx={20}
            fill="#fff"
            stroke="#555"
            strokeWidth={4}
            strokeDasharray="14 10"
          />
          <text x={1100} y={848} fontSize={40} textAnchor="middle">
            Fitted offline on{" "}
            <tspan fontWeight={700}>497 unlabeled olympiad problems</tspan>,
          </text>
          <text x={1100} y={902} fontSize={40} textAnchor="middle">
            to predict how long a reference model reasons.
          </text>
        </g>
        <Arrow
          x1={1100}
          y1={790}
          x2={1100}
          y2={698}
          p={at(3.2, 0.35)}
          color="#555"
          dash="12 9"
        />
      </Canvas>
    </Scene>
  );
};

const DecisionInner: React.FC = () => {
  const { at } = useClock();
  const TAU = 1040;
  const sides = [
    {
      x: 630,
      label: "robust",
      fill: "#e9f2f9",
      stroke: ROBUST,
      ink: ROBUST_INK,
      at: 1.9,
    },
    {
      x: 1400,
      label: "spurious",
      fill: "#fbeef5",
      stroke: SPURIOUS,
      ink: SPURIOUS_INK,
      at: 2.4,
    },
  ];
  const bar = 220 + 1480 * at(0.2, 0.7, SWING);
  const tau = at(0.95, 0.45);
  return (
    <Scene>
      <Caption
        name="Caption"
        lead="Easier is robust."
        punch="Harder is spurious."
        punchAt={1.3}
      />
      <Canvas>
        <g transform="translate(0 30)">
          <defs>
            <clipPath id="bar">
              <rect x={220} y={540} width={1480} height={40} rx={20} />
            </clipPath>
          </defs>
          <g clipPath="url(#bar)">
            <rect
              x={220}
              y={540}
              width={Math.min(bar, TAU) - 220}
              height={40}
              fill="#cfe3f1"
            />
            <rect
              x={TAU}
              y={540}
              width={Math.max(0, bar - TAU)}
              height={40}
              fill="#f3dbe8"
            />
          </g>
          <g opacity={at(0.2, 0.4)}>
            <text x={220} y={500} fontSize={42} fontWeight={700} fill={ACCENT}>
              Difficulty score
            </text>
            <text x={220} y={632} fontSize={36} fill={MUTED}>
              easier
            </text>
            <text x={1700} y={632} fontSize={36} fill={MUTED} textAnchor="end">
              harder
            </text>
          </g>
          <g opacity={tau} transform={`translate(0 ${(1 - tau) * -40})`}>
            <line
              x1={TAU}
              x2={TAU}
              y1={478}
              y2={642}
              stroke={INK}
              strokeWidth={6}
              strokeLinecap="round"
            />
            <text
              x={TAU}
              y={404}
              fontSize={44}
              fontWeight={700}
              textAnchor="middle"
            >
              Threshold
            </text>
            <text
              x={TAU}
              y={448}
              fontSize={30}
              fill={MUTED}
              textAnchor="middle"
            >
              from class balances, in closed form
            </text>
          </g>
          {sides.map((s) => {
            const drop = at(s.at, 0.5);
            const chip = interpolate(
              at(s.at + 0.45, 0.45, POP),
              [0, 1],
              [0.8, 1],
            );
            return (
              <React.Fragment key={s.label}>
                <Page
                  x={s.x}
                  y={488 - (1 - drop) * 150}
                  scale={0.36}
                  opacity={at(s.at, 0.25)}
                />
                <circle
                  cx={s.x}
                  cy={560}
                  r={13 * at(s.at + 0.3, 0.3, POP)}
                  fill={ACCENT}
                />
                <Arrow
                  x1={s.x}
                  y1={596}
                  x2={s.x}
                  y2={700}
                  p={at(s.at + 0.35, 0.3)}
                  color="#999"
                />
                <g
                  opacity={at(s.at + 0.45, 0.25)}
                  transform={`translate(${s.x} 760) scale(${chip})`}
                >
                  <rect
                    x={-160}
                    y={-50}
                    width={320}
                    height={100}
                    rx={50}
                    fill={s.fill}
                    stroke={s.stroke}
                    strokeWidth={4}
                  />
                  <text
                    y={2}
                    fontSize={54}
                    fontWeight={700}
                    fill={s.ink}
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    {s.label}
                  </text>
                </g>
              </React.Fragment>
            );
          })}
        </g>
      </Canvas>
    </Scene>
  );
};

// Table 1 of the paper: cases correct on the official split, and on the hidden validation sets with one problem per call.
const BARS = [
  { label: "Constant per model", n: 18, color: "#9a9a9a", at: 0.6 },
  { label: "Problem length", n: 24, color: "#9a9a9a", at: 0.9 },
  { label: "Difficulty probe", n: 28, color: ACCENT, at: 1.2 },
];
const TRACKS = [
  { name: "Small Track", n: 10, of: 14, constants: 9, at: 2.2 },
  { name: "Main Track", n: 14, of: 21, constants: 12, at: 2.5 },
];

const ResultsInner: React.FC = () => {
  const { at } = useClock();
  const UNIT = 470 / 34;
  return (
    <Scene>
      <Caption
        name="Caption"
        lead="Beats the baselines"
        punch="on both tracks."
        punchAt={1.3}
      />
      <Canvas>
        <text x={120} y={330} fontSize={38} fill={MUTED} opacity={at(0.3, 0.4)}>
          Correct on 34 labeled model–problem pairs
        </text>
        {BARS.map((b, i) => {
          const y = 430 + i * 110;
          const grow = at(b.at, 0.7, SWING);
          const ours = b.color === ACCENT;
          return (
            <g key={b.label} opacity={at(b.at - 0.2, 0.4)}>
              <text
                x={120}
                y={y}
                fontSize={42}
                fontWeight={ours ? 700 : 400}
                fill={ours ? ACCENT : INK}
                dominantBaseline="central"
              >
                {b.label}
              </text>
              <rect
                x={530}
                y={y - 32}
                width={470}
                height={64}
                rx={10}
                fill="#f0f0f0"
              />
              <rect
                x={530}
                y={y - 32}
                width={b.n * UNIT * grow}
                height={64}
                rx={10}
                fill={b.color}
              />
              <text
                x={1024}
                y={y}
                fontSize={54}
                fontWeight={700}
                fill={ours ? ACCENT : INK}
                dominantBaseline="central"
              >
                {Math.round(b.n * grow)}
              </text>
            </g>
          );
        })}
        <text
          x={1180}
          y={330}
          fontSize={38}
          fill={MUTED}
          opacity={at(2.0, 0.4)}
        >
          Correct on hidden validation
        </text>
        {TRACKS.map((k, i) => {
          const y = 370 + i * 200;
          return (
            <g
              key={k.name}
              opacity={at(k.at, 0.4)}
              transform={`translate(0 ${(1 - at(k.at, 0.5)) * 24})`}
            >
              <rect
                x={1180}
                y={y}
                width={620}
                height={170}
                rx={24}
                fill="#fff"
                stroke="#ddd"
                strokeWidth={3}
              />
              <text x={1216} y={y + 76} fontSize={44} fontWeight={700}>
                {k.name}
              </text>
              <text x={1216} y={y + 126} fontSize={32} fill={MUTED}>
                constants: {k.constants}
              </text>
              <text x={1764} y={y + 116} textAnchor="end">
                <tspan fontSize={100} fontWeight={700} fill={ACCENT}>
                  {Math.round(k.n * at(k.at + 0.1, 0.6, Easing.linear))}
                </tspan>
                <tspan fontSize={44} fill={MUTED}>
                  {" "}
                  of {k.of}
                </tspan>
              </text>
            </g>
          );
        })}
      </Canvas>
      <Line top={890} at={3.0}>
        Trained without any robustness label.
      </Line>
    </Scene>
  );
};

const RevealInner: React.FC = () => {
  const { at } = useClock();
  return (
    <Scene hold>
      <AbsoluteFill
        style={{
          justifyContent: "center",
          alignItems: "center",
          textAlign: "center",
        }}
      >
        <div
          style={{
            fontSize: 112,
            fontWeight: 700,
            lineHeight: 1.15,
            opacity: at(0.15, 0.4),
            translate: `0 ${(1 - at(0.15, 0.5)) * 30}px`,
          }}
        >
          Easy to Solve, Hard to Break?
        </div>
        <div
          style={{
            width: 260 * at(0.5, 0.5),
            height: 8,
            borderRadius: 4,
            background: ACCENT,
            margin: "26px 0 34px",
          }}
        />
        <div style={{ fontSize: 50, opacity: at(0.6, 0.45) }}>
          Label-Free Prediction of Answer Robustness in Reasoning Models
        </div>
      </AbsoluteFill>
    </Scene>
  );
};

const scene = (Component: React.FC) =>
  Interactive.create({ Component, layout: "absolute-fill", schema: {} });
const Problem = scene(ProblemInner);
const SameLabel = scene(SameLabelInner);
const Probe = scene(ProbeInner);
const Decision = scene(DecisionInner);
const Results = scene(ResultsInner);
const Reveal = scene(RevealInner);

export const Explainer: React.FC = () => {
  const { fps } = useVideoConfig();
  const s = Math.round(fps * SLOW); // frames per design second
  return (
    <AbsoluteFill style={{ background: "#fff", fontFamily, color: INK }}>
      <Track name="Scenes">
        <Problem name="The problem" durationInFrames={6 * s} />
        <SameLabel
          name="Same problem, same label"
          from={6 * s}
          durationInFrames={5.5 * s}
        />
        <Probe
          name="Read difficulty"
          from={11.5 * s}
          durationInFrames={6 * s}
        />
        <Decision name="Threshold" from={17.5 * s} durationInFrames={4.5 * s} />
        <Results name="Results" from={22 * s} durationInFrames={5 * s} />
        <Reveal name="Title" from={27 * s} durationInFrames={3 * s} />
      </Track>
    </AbsoluteFill>
  );
};
