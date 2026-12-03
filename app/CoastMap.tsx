import { useId } from "react";

type Language = "en" | "te";

const labels = {
  en: {
    title: "Illustrated coast of Visakhapatnam",
    description: "An illustrative, non-navigational view of Visakhapatnam Harbour and the Bay of Bengal.",
    drillDescription: "The orange dotted route is fictional, for an exercise only. It is not a forecast.",
    harbor: "Visakhapatnam Harbour",
    bay: "BAY OF BENGAL",
    drill: "EXERCISE ONLY",
    caption: "Illustrated coastline · not for navigation",
    track: "Fictional track · not a forecast",
  },
  te: {
    title: "విశాఖపట్నం తీరరేఖ చిత్రం",
    description: "విశాఖపట్నం నౌకాశ్రయం, బంగాళాఖాతాన్ని చూపించే చిత్రం. ఇది నావిగేషన్ కోసం కాదు.",
    drillDescription: "నారింజ రంగు చుక్కల మార్గం ఊహాత్మకమైనది. ఇది కేవలం అభ్యాసం కోసం, వాతావరణ అంచనా కాదు.",
    harbor: "విశాఖపట్నం నౌకాశ్రయం",
    bay: "బంగాళాఖాతం",
    drill: "అభ్యాసం మాత్రమే",
    caption: "తీరరేఖ చిత్రం · నావిగేషన్ కోసం కాదు",
    track: "ఊహాత్మక మార్గం · వాతావరణ అంచనా కాదు",
  },
};

const shoreline = [
  "M 492 -12",
  "C 475 14 468 31 450 46 C 438 56 435 66 420 75",
  "C 408 82 409 95 388 102 C 367 109 371 123 352 131",
  "C 336 137 323 148 321 164 C 315 178 303 189 293 194",
  "C 278 200 263 196 254 201 C 248 208 246 214 237 219",
  "C 225 226 205 225 199 232 C 191 245 221 246 221 257",
  "C 219 269 196 265 186 276 C 168 287 172 300 152 308",
  "C 132 317 117 315 99 334 C 87 346 75 369 49 397",
  "L 30 420",
].join(" ");

const land = shoreline + " H -15 V -12 Z";
const heights = [
  { x: 107, y: 250, sx: 1.65, sy: 1.02, rings: 14 },
  { x: 154, y: 151, sx: 1.25, sy: 1.05, rings: 13 },
  { x: 278, y: 66, sx: 1.65, sy: 1.0, rings: 15 },
  { x: 25, y: 344, sx: 1.4, sy: 0.8, rings: 12 },
];

function contour(x: number, y: number, radius: number, sx: number, sy: number) {
  const coords = Array.from({ length: 40 }, (_, index) => {
    const a = Math.PI * 2 * index / 40;
    const irregularity = 1 + 0.11 * Math.cos(3 * a + x / 12)
      + 0.08 * Math.sin(5 * a + y / 33) + 0.06 * Math.sin(8 * a - x / 29);
    const u = Math.cos(a) * radius * sx * irregularity;
    const v = Math.sin(a) * radius * sy * irregularity;
    return `${(x + u + 0.21 * v).toFixed(1)} ${(y + v - 0.16 * u).toFixed(1)}`;
  });
  return `M ${coords.join(" L ")} Z`;
}

const harborDetails = [
  "M151 314 l12 -9 8 -13 17 -12 16 -2 6 -10",
  "M173 296 l-3 -7 17 -12 9 3 8 -7",
  "M217 251 l19 -5 8 -12 M215 256 l25 -3 13 -17",
  "M206 230 l11 8 12 -2 M194 244 l9 10 12 0",
  "M173 274 l9 2 6 -8 -6 -8 -10 1 -3 8Z",
  "M138 320 l5 -10 11 -3 M134 313 l5 -12 15 -4",
  "M225 218 l15 -10 15 -2 M230 215 l-6 -10 21 -9",
  "M201 214 l16 9 M207 208 l14 10 M212 203 l14 11",
  "M158 290 l-7 -6 12 -11 M156 296 l-13 -11 20 -19",
  "M250 194 l10 -9 22 5 M251 190 l9 -9 14 4",
];

const drillRoute = "M 642 332 C 606 326 574 306 548 281 S 494 246 461 262 S 414 298 370 303 C 355 305 345 299 334 289";
const drillMarkers = [[548, 281], [461, 262], [370, 303]];
const ink = "#15253d";
const teal = "#24616f";
const rust = "#a84115";
const paper = "#f5f0e4";

export default function CoastMap({ lang, drill }: { lang: Language; drill: boolean }) {
  const l = labels[lang];
  const uid = useId().replaceAll(":", "");
  const id = (name: string) => `${uid}-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const face = lang === "te" ? 'system-ui, "Noto Sans Telugu", sans-serif' : 'Georgia, "Times New Roman", serif';

  return (
    <figure style={{ margin: 0, minWidth: 0 }} lang={lang}>
      <svg
        role="img"
        aria-labelledby={`${id("title")} ${id("description")}`}
        viewBox="0 0 640 402"
        xmlns="http://www.w3.org/2000/svg"
        style={{ display: "block", width: "100%", height: "auto", overflow: "hidden", borderRadius: "3px", background: paper }}
      >
        <title id={id("title")}>{l.title}</title>
        <desc id={id("description")}>{l.description}{drill ? ` ${l.drillDescription}` : ""}</desc>
        <defs>
          <linearGradient id={id("sea")} x1="0" x2="1" y1="0" y2="1" gradientUnits="objectBoundingBox">
            <stop stopColor="#eef0df" />
            <stop offset="0.53" stopColor="#cfdfd7" />
            <stop offset="1" stopColor="#a5c9c5" />
          </linearGradient>
          <linearGradient id={id("paper")} x2="0.9" y2="1">
            <stop stopColor="#f8f1de" />
            <stop offset="1" stopColor="#d7ded0" />
          </linearGradient>
          <pattern id={id("hatch")} width="5" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(24)">
            <path d="M 1 -1 V 3 M 3 4 V 7" stroke={teal} strokeWidth=".38" />
          </pattern>
          <pattern id={id("graticule")} width="36" height="36" patternUnits="userSpaceOnUse">
            <path d="M 36 0 H 0 V 36" fill="none" stroke={teal} strokeWidth="0.55" strokeOpacity=".26" />
            <path d="M 0 0 H 3 M 0 0 V 3" fill="none" stroke={teal} strokeWidth="1" strokeOpacity=".33" />
          </pattern>
          <clipPath id={id("land")}><path d={land} /></clipPath>
          <mask id={id("water")}>
            <rect width="640" height="402" fill="white" />
            <path d={land} fill="black" />
          </mask>
        </defs>

        <rect width="640" height="402" fill={url("sea")} />
        <g mask={url("water")}>
          <rect width="640" height="402" fill={url("graticule")} />
          <g fill="none" stroke="#faf7e9">
            {Array.from({ length: 13 }, (_, i) => (
              <path
                key={i}
                d={`M ${138 + i * 36} 447 C ${336 + i * 32} 347 ${420 + i * 36} 285 ${714 + i * 33} 133`}
                strokeWidth={i % 4 === 0 ? 10 : 4}
                strokeOpacity={i % 4 === 0 ? .42 : .28}
              />
            ))}
          </g>
          <g stroke={teal} fill="none" strokeLinecap="round">
            {Array.from({ length: 16 }, (_, i) => (
              <path
                key={i}
                d={shoreline}
                transform={`translate(${8 + i * (7 + i * .1)},${3 + i * (1.3 + .12 * i)})`}
                strokeWidth={i % 4 === 0 ? 1.18 : .74}
                strokeOpacity={Math.max(.16, .6 - i * .025)}
              />
            ))}
          </g>
        </g>

        <path d={land} fill={url("paper")} />
        <g clipPath={url("land")}>
          <rect width="640" height="402" fill={url("hatch")} opacity=".33" />
          {heights.map(({ x, y, sx, sy, rings }) => (
            <g stroke={teal} fill="none" key={x}>
              {Array.from({ length: rings }, (_, i) => (
                <path
                  key={i}
                  d={contour(x, y, 7 + i * (4.35 + .052 * i), sx, sy)}
                  strokeWidth={i % 4 === 1 ? 1.15 : .69}
                  opacity={i < 7 ? .7 : .46}
                />
              ))}
            </g>
          ))}
          <g stroke={teal} fill="none" strokeWidth=".82" opacity=".72">
            {harborDetails.map(d => <path key={d} d={d} />)}
          </g>
          <path d={shoreline} transform="translate(-8,-5)" stroke={teal} fill="none" strokeWidth=".75" strokeDasharray="1 3" />
        </g>
        <path d={shoreline} stroke={teal} fill="none" strokeWidth="2.5" />
        <path d={shoreline} transform="translate(4,2)" stroke="#f8f2dc" fill="none" strokeWidth="1.2" opacity=".85" />

        <g transform="translate(74 173)" fill={ink} stroke="#f1ecde" strokeWidth="1.15">
          <path d="M-7 25q6-17 5-27h4q-1 13 5 27z M-8 27h16v3H-8z M-5 -5h10v6H-5z M-7 -5l7-6 7 6z" />
          <path d="M-2 8h4M-3 16h6" fill="none" strokeLinecap="round" />
        </g>

        <g transform="translate(219 239)">
          <path d="M0 1c-4-8-14-14-14-23a14 14 0 0 1 28 0C14-13 5-7 0 1Z" fill={teal} stroke={paper} strokeWidth="2.6" />
          <circle cy="-22" r="4.6" fill={paper} />
          <path d="M 2 1 L 17 9 H 25" fill="none" stroke={teal} strokeWidth="1.55" />
        </g>
        <g fontFamily={face} fill={ink} style={{ paintOrder: "stroke" }}>
          <text x="251" y="252" fontSize={lang === "te" ? 21 : 22} fontWeight="700" stroke="#eceddd" strokeWidth="5" strokeLinejoin="round">{l.harbor}</text>
          <text x="442" y="376" fontSize={lang === "te" ? 24 : 20} fontStyle={lang === "te" ? "normal" : "italic"} letterSpacing={lang === "te" ? "0" : "2.3"} fill={teal} stroke="#d6e5d9" strokeWidth="2.8">{l.bay}</text>
        </g>

        {drill && (
          <g>
            <path d={drillRoute} fill="none" stroke={paper} strokeWidth="9" strokeLinecap="round" strokeDasharray="8 9" />
            <path d={drillRoute} fill="none" stroke={rust} strokeWidth="4.2" strokeLinecap="round" strokeDasharray="8 9" />
            {drillMarkers.map(([x, y]) => <circle key={x} cx={x} cy={y} r="7" fill={paper} stroke={rust} strokeWidth="3.6" />)}
            <g transform="translate(462 19)">
              <rect width="156" height="39" rx="3" fill="#fff1dc" stroke={rust} strokeWidth="1.4" />
              <text x="78" y="25" textAnchor="middle" fill="#863510" fontFamily={face} fontSize={lang === "te" ? 17 : 15} fontWeight="700" letterSpacing={lang === "te" ? "0" : "1.05"}>{l.drill}</text>
            </g>
          </g>
        )}

        <rect x="1" y="1" width="638" height="400" rx="3" fill="none" stroke="#316471" strokeOpacity=".58" />
      </svg>
      <figcaption style={{ fontSize: ".82rem", color: "#30515a", marginTop: ".55rem", textAlign: "center", lineHeight: 1.55, fontStyle: lang === "te" ? "normal" : "italic" }}>
        {l.caption}{drill ? ` · ${l.track}` : ""}
      </figcaption>
    </figure>
  );
}
