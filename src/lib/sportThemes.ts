/**
 * One entry per value of the `sport_theme` Postgres enum — keep these in
 * sync (see supabase/schema.sql). Each theme drives the donation page's
 * accent color and its signature progress element.
 *
 * `shape` groups themes into one of ProgressTrack's rendered "track"
 * styles (see src/components/ProgressTrack.tsx). Themes share a shape
 * when the underlying visual metaphor genuinely is the same (e.g. every
 * marked-field sport gets yard/pitch-style dashes) — shape is not
 * 1:1 with theme, color and glyph carry the rest of the distinction.
 */

export type TrackShape =
  | "line" // simple baseline — ball/court sports without a marked-line surface
  | "dashedLine" // marked-line field/pitch/diamond sports
  | "staff" // sheet-music staff — performing arts (music)
  | "wave" // pool lane
  | "diagonal" // ski slope
  | "oval" // stadium track
  | "curtain"; // proscenium arch — theatre

export type SportThemeKey =
  | "tennis"
  | "football"
  | "baseball"
  | "softball"
  | "basketball"
  | "soccer"
  | "lacrosse"
  | "volleyball"
  | "hockey"
  | "track_field"
  | "cross_country"
  | "swimming"
  | "skiing_snowboarding"
  | "theatre"
  | "band"
  | "marching_band"
  | "orchestra"
  | "choir";

export type SportTheme = {
  key: SportThemeKey;
  label: string;
  group: string; // for grouping the picker's <select> into <optgroup>s
  primary: string; // accent: buttons, headline eyebrow, mono numerals
  tint: string; // light background for the unfilled track
  marker: string; // marker ring / pop accent
  glyph: string; // single character/emoji shown in the marker
  shape: TrackShape;
  centerMark?: boolean; // hockey's center ice line — a shape-specific flourish
};

export const SPORT_THEMES: Record<SportThemeKey, SportTheme> = {
  tennis: {
    key: "tennis",
    label: "Tennis",
    group: "Court",
    primary: "#2B4C36",
    tint: "#E4EBE2",
    marker: "#CFE05C",
    glyph: "🎾",
    shape: "line"
  },
  basketball: {
    key: "basketball",
    label: "Basketball",
    group: "Court",
    primary: "#C1591A",
    tint: "#F7E7D9",
    marker: "#221F1F",
    glyph: "🏀",
    shape: "line"
  },
  volleyball: {
    key: "volleyball",
    label: "Volleyball",
    group: "Court",
    primary: "#1D6FA5",
    tint: "#E1EEF5",
    marker: "#F2C14E",
    glyph: "🏐",
    shape: "line"
  },
  lacrosse: {
    key: "lacrosse",
    label: "Lacrosse",
    group: "Field",
    primary: "#3B2F5B",
    tint: "#E9E5F2",
    marker: "#F2A63A",
    glyph: "🥍",
    shape: "line"
  },
  hockey: {
    key: "hockey",
    label: "Hockey",
    group: "Ice",
    primary: "#1F5C86",
    tint: "#E3EEF5",
    marker: "#C1272D",
    glyph: "🏒",
    shape: "line",
    centerMark: true
  },
  football: {
    key: "football",
    label: "Football",
    group: "Field",
    primary: "#5C3A21",
    tint: "#EDE3D9",
    marker: "#F2C14E",
    glyph: "🏈",
    shape: "dashedLine"
  },
  soccer: {
    key: "soccer",
    label: "Soccer",
    group: "Field",
    primary: "#1F5E3C",
    tint: "#E2EFE6",
    marker: "#222222",
    glyph: "⚽",
    shape: "dashedLine"
  },
  baseball: {
    key: "baseball",
    label: "Baseball",
    group: "Diamond",
    primary: "#7A4B2E",
    tint: "#F1E6D8",
    marker: "#C1272D",
    glyph: "⚾",
    shape: "dashedLine"
  },
  softball: {
    key: "softball",
    label: "Softball",
    group: "Diamond",
    primary: "#8C6B1F",
    tint: "#F5EEDA",
    marker: "#D8E84B",
    glyph: "🥎",
    shape: "dashedLine"
  },
  track_field: {
    key: "track_field",
    label: "Track & Field",
    group: "Track",
    primary: "#B5442E",
    tint: "#F5E4DE",
    marker: "#FFFFFF",
    glyph: "🏃",
    shape: "oval"
  },
  cross_country: {
    key: "cross_country",
    label: "Cross Country",
    group: "Track",
    primary: "#3E5C3A",
    tint: "#E6EDE3",
    marker: "#8C5A2B",
    glyph: "🏃",
    shape: "oval"
  },
  swimming: {
    key: "swimming",
    label: "Swimming",
    group: "Water",
    primary: "#1B6CA8",
    tint: "#DCEEF7",
    marker: "#FFFFFF",
    glyph: "🏊",
    shape: "wave"
  },
  skiing_snowboarding: {
    key: "skiing_snowboarding",
    label: "Skiing / Snowboarding",
    group: "Snow",
    primary: "#1F3A5F",
    tint: "#E7EEF5",
    marker: "#D64545",
    glyph: "🎿",
    shape: "diagonal"
  },
  theatre: {
    key: "theatre",
    label: "Theatre",
    group: "Performing Arts",
    primary: "#6B1E2A",
    tint: "#F2E4E6",
    marker: "#D4AF37",
    glyph: "🎭",
    shape: "curtain"
  },
  band: {
    key: "band",
    label: "Band",
    group: "Performing Arts",
    primary: "#8A6D2F",
    tint: "#F1EAD9",
    marker: "#3A3A3A",
    glyph: "🎺",
    shape: "staff"
  },
  marching_band: {
    key: "marching_band",
    label: "Marching Band",
    group: "Performing Arts",
    primary: "#2F4858",
    tint: "#E4EBEE",
    marker: "#C0392B",
    glyph: "🥁",
    shape: "staff"
  },
  orchestra: {
    key: "orchestra",
    label: "Orchestra",
    group: "Performing Arts",
    primary: "#4B2E5B",
    tint: "#EAE4EF",
    marker: "#C9A227",
    glyph: "🎻",
    shape: "staff"
  },
  choir: {
    key: "choir",
    label: "Choir",
    group: "Performing Arts",
    primary: "#4A5D6B",
    tint: "#E7ECEE",
    marker: "#C9A227",
    glyph: "🎤",
    shape: "staff"
  }
};

export function getSportTheme(key: string | null | undefined): SportTheme {
  return SPORT_THEMES[key as SportThemeKey] ?? SPORT_THEMES.tennis;
}

/** Grouped for a <select> with <optgroup>s, in a sensible display order. */
export function sportThemesByGroup(): { group: string; themes: SportTheme[] }[] {
  const order = ["Court", "Field", "Diamond", "Ice", "Track", "Water", "Snow", "Performing Arts"];
  return order.map((group) => ({
    group,
    themes: Object.values(SPORT_THEMES).filter((t) => t.group === group)
  }));
}
