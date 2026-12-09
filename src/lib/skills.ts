export interface SkillCategoryDefinition {
  slug: string;
  name: string;
  nameTh: string;
  description: string;
  sortOrder: number;
}

export interface SkillTagDefinition {
  slug: string;
  categorySlug: string;
  name: string;
  nameTh: string;
  description: string;
  isCore: boolean;
}

export interface AvailabilitySlotDefinition {
  id: string;
  dayGroup: "WEEKDAY_EVENING" | "WEEKEND";
  dayLabel: string;
  timeRange: string;
  label: string;
  labelTh: string;
}

export const BRAND_NAME = "RMUTP Sci-ExchengeSkill";

export const ACADEMIC_INTEGRITY_PLEDGE =
  "RMUTP Sci-ExchengeSkill is strictly for peer mentoring and collaborative learning — NOT homework-for-hire, exam cheating, or paid assignment completion.";

export const SKILL_CATEGORIES: SkillCategoryDefinition[] = [
  {
    slug: "design-creative",
    name: "Design & Creative",
    nameTh: "การออกแบบและความคิดสร้างสรรค์",
    description: "UI/UX wireframing, design systems, and user research.",
    sortOrder: 1,
  },
  {
    slug: "software-development",
    name: "Software & Systems Development",
    nameTh: "การพัฒนาซอฟต์แวร์และฐานข้อมูล",
    description: "Web, mobile, foundational programming, and relational databases.",
    sortOrder: 2,
  },
  {
    slug: "data-ai-tools",
    name: "AI Tools & Data Literacy",
    nameTh: "เครื่องมือ AI และการวิเคราะห์ข้อมูล",
    description: "Practical prompting workflows, ethics, and Python data analysis.",
    sortOrder: 3,
  },
  {
    slug: "communication-languages",
    name: "Languages & Tech Collaboration",
    nameTh: "ภาษาต่างประเทศและการทำงานร่วมกัน",
    description: "Technical English, presentations, and team Git workflows.",
    sortOrder: 4,
  },
];

export const SKILL_TAGS: SkillTagDefinition[] = [
  {
    slug: "ux-ui-design",
    categorySlug: "design-creative",
    name: "UX/UI Design",
    nameTh: "การออกแบบ UX/UI",
    description: "Figma prototyping, accessibility, usability heuristics, and design systems.",
    isCore: true,
  },
  {
    slug: "web-development",
    categorySlug: "software-development",
    name: "Web Development",
    nameTh: "การพัฒนาเว็บแอปพลิเคชัน",
    description: "HTML/CSS, TypeScript, React/Next.js, REST APIs, and responsive UI.",
    isCore: true,
  },
  {
    slug: "mobile-app-development",
    categorySlug: "software-development",
    name: "Mobile App Development",
    nameTh: "การพัฒนาแอปพลิเคชันมือถือ",
    description: "Flutter, React Native, mobile navigation, state, and device lifecycle.",
    isCore: true,
  },
  {
    slug: "programming",
    categorySlug: "software-development",
    name: "Programming",
    nameTh: "การเขียนโปรแกรมและอัลกอริทึม",
    description: "Data structures, OOP, debugging, complexity, and clean problem solving.",
    isCore: true,
  },
  {
    slug: "database-sql",
    categorySlug: "software-development",
    name: "Database & SQL",
    nameTh: "ฐานข้อมูลและ SQL",
    description: "ER modeling, normalization, SQL joins, indexing, and Prisma schemas.",
    isCore: true,
  },
  {
    slug: "ai-tools-usage",
    categorySlug: "data-ai-tools",
    name: "AI Tools Usage",
    nameTh: "การใช้เครื่องมือ AI อย่างมีจริยธรรม",
    description: "Structured prompting, verification of outputs, and academic integrity.",
    isCore: true,
  },
  {
    slug: "foreign-languages",
    categorySlug: "communication-languages",
    name: "Foreign Languages",
    nameTh: "ภาษาต่างประเทศเพื่อการสื่อสารไอที",
    description: "Technical English reading/speaking, documentation, and interview prep.",
    isCore: true,
  },
  {
    slug: "git-collaboration",
    categorySlug: "communication-languages",
    name: "Git & Team Workflow",
    nameTh: "การใช้ Git และการทำงานเป็นทีม",
    description: "Branching, pull requests, conflict resolution, and code reviews.",
    isCore: false,
  },
];

/**
 * Standardized peer mentoring slots designed around CS student schedules:
 * weekday evenings >= 19:00 and flexible weekends (1-2 hour sessions).
 */
export const AVAILABILITY_SLOTS: AvailabilitySlotDefinition[] = [
  {
    id: "MON_19_21",
    dayGroup: "WEEKDAY_EVENING",
    dayLabel: "Mon",
    timeRange: "19:00-21:00",
    label: "Monday 19:00–21:00",
    labelTh: "จันทร์ 19:00–21:00 น.",
  },
  {
    id: "TUE_19_21",
    dayGroup: "WEEKDAY_EVENING",
    dayLabel: "Tue",
    timeRange: "19:00-21:00",
    label: "Tuesday 19:00–21:00",
    labelTh: "อังคาร 19:00–21:00 น.",
  },
  {
    id: "WED_19_21",
    dayGroup: "WEEKDAY_EVENING",
    dayLabel: "Wed",
    timeRange: "19:00-21:00",
    label: "Wednesday 19:00–21:00",
    labelTh: "พุธ 19:00–21:00 น.",
  },
  {
    id: "THU_19_21",
    dayGroup: "WEEKDAY_EVENING",
    dayLabel: "Thu",
    timeRange: "19:00-21:00",
    label: "Thursday 19:00–21:00",
    labelTh: "พฤหัสบดี 19:00–21:00 น.",
  },
  {
    id: "FRI_19_21",
    dayGroup: "WEEKDAY_EVENING",
    dayLabel: "Fri",
    timeRange: "19:00-21:00",
    label: "Friday 19:00–21:00",
    labelTh: "ศุกร์ 19:00–21:00 น.",
  },
  {
    id: "SAT_09_12",
    dayGroup: "WEEKEND",
    dayLabel: "Sat",
    timeRange: "09:00-12:00",
    label: "Saturday 09:00–12:00",
    labelTh: "เสาร์ 09:00–12:00 น.",
  },
  {
    id: "SAT_13_16",
    dayGroup: "WEEKEND",
    dayLabel: "Sat",
    timeRange: "13:00-16:00",
    label: "Saturday 13:00–16:00",
    labelTh: "เสาร์ 13:00–16:00 น.",
  },
  {
    id: "SAT_19_21",
    dayGroup: "WEEKEND",
    dayLabel: "Sat",
    timeRange: "19:00-21:00",
    label: "Saturday 19:00–21:00",
    labelTh: "เสาร์ 19:00–21:00 น.",
  },
  {
    id: "SUN_09_12",
    dayGroup: "WEEKEND",
    dayLabel: "Sun",
    timeRange: "09:00-12:00",
    label: "Sunday 09:00–12:00",
    labelTh: "อาทิตย์ 09:00–12:00 น.",
  },
  {
    id: "SUN_13_16",
    dayGroup: "WEEKEND",
    dayLabel: "Sun",
    timeRange: "13:00-16:00",
    label: "Sunday 13:00–16:00",
    labelTh: "อาทิตย์ 13:00–16:00 น.",
  },
  {
    id: "SUN_19_21",
    dayGroup: "WEEKEND",
    dayLabel: "Sun",
    timeRange: "19:00-21:00",
    label: "Sunday 19:00–21:00",
    labelTh: "อาทิตย์ 19:00–21:00 น.",
  },
];

export const SESSION_DURATION_OPTIONS = [
  { minutes: 60, label: "1 hour (60 min)", labelTh: "1 ชั่วโมง (60 นาที)" },
  { minutes: 90, label: "1.5 hours (90 min)", labelTh: "1.5 ชั่วโมง (90 นาที)" },
  { minutes: 120, label: "2 hours (120 min)", labelTh: "2 ชั่วโมง (120 นาที)" },
] as const;

export const ONSITE_CAMPUS_SPOTS = [
  "RMUTP Science & Technology Building (อาคารคณะวิทยาศาสตร์ฯ ชั้น 2 Co-Learning)",
  "RMUTP Central Library Quiet Study Zone",
  "RMUTP Computer Science Lab Commons",
] as const;

export const SKILL_REQUEST_ADMIN_THRESHOLD = 3;

export const SKILL_SUBTOPIC_PRESETS: Record<string, string[]> = {
  "ux-ui-design": [
    "Figma Auto Layout",
    "Wireframing",
    "Design Systems",
    "WCAG Accessibility",
    "Usability Testing",
  ],
  "web-development": [
    "React / Next.js",
    "TypeScript",
    "REST APIs",
    "Tailwind CSS",
    "Auth & Security",
  ],
  "mobile-app-development": [
    "Flutter",
    "React Native",
    "State Management",
    "Mobile Navigation",
    "Offline Storage",
  ],
  programming: [
    "Data Structures",
    "Algorithms & Big-O",
    "OOP Principles",
    "Python / Java",
    "Debugging & Recursion",
  ],
  "database-sql": [
    "ER Modeling",
    "Normalization (1NF-3NF)",
    "SQL JOINs",
    "Indexing & Query Tuning",
    "Prisma ORM",
  ],
  "ai-tools-usage": [
    "Prompt Structuring",
    "Output Verification",
    "Code Review with AI",
    "Study & Summarization",
    "Academic Integrity",
  ],
  "foreign-languages": [
    "Technical Reading",
    "English Presentations",
    "Git / PR Writing",
    "Interview Prep",
    "Documentation",
  ],
  "git-collaboration": [
    "Branching & Merging",
    "Pull Requests",
    "Merge Conflict Resolution",
    "Rebase vs Merge",
    "Code Review Etiquette",
  ],
};

export const SKILL_ALIAS_MAP: Record<string, string> = {
  // ux-ui-design
  figma: "ux-ui-design",
  ui: "ux-ui-design",
  ux: "ux-ui-design",
  "ux-ui": "ux-ui-design",
  "ui-ux": "ux-ui-design",
  uxui: "ux-ui-design",
  wireframe: "ux-ui-design",
  wireframing: "ux-ui-design",
  "design-system": "ux-ui-design",
  prototyping: "ux-ui-design",
  "adobe-xd": "ux-ui-design",
  "ฟิกม่า": "ux-ui-design",
  "ดีไซน์": "ux-ui-design",
  "ออกแบบ": "ux-ui-design",
  "ออกแบบเว็บ": "ux-ui-design",
  "ออกแบบแอป": "ux-ui-design",
  // web-development
  react: "web-development",
  reactjs: "web-development",
  "react-js": "web-development",
  next: "web-development",
  nextjs: "web-development",
  "next-js": "web-development",
  html: "web-development",
  css: "web-development",
  tailwind: "web-development",
  tailwindcss: "web-development",
  typescript: "web-development",
  javascript: "web-development",
  js: "web-development",
  ts: "web-development",
  node: "web-development",
  nodejs: "web-development",
  "node-js": "web-development",
  express: "web-development",
  frontend: "web-development",
  backend: "web-development",
  fullstack: "web-development",
  "full-stack": "web-development",
  web: "web-development",
  "web-dev": "web-development",
  "rest-api": "web-development",
  "เว็บ": "web-development",
  "เขียนเว็บ": "web-development",
  "พัฒนาเว็บ": "web-development",
  "รีแอค": "web-development",
  // mobile-app-development
  flutter: "mobile-app-development",
  dart: "mobile-app-development",
  "react-native": "mobile-app-development",
  reactnative: "mobile-app-development",
  android: "mobile-app-development",
  ios: "mobile-app-development",
  kotlin: "mobile-app-development",
  swift: "mobile-app-development",
  mobile: "mobile-app-development",
  "mobile-app": "mobile-app-development",
  "mobile-dev": "mobile-app-development",
  "แอป": "mobile-app-development",
  "แอพ": "mobile-app-development",
  "มือถือ": "mobile-app-development",
  "พัฒนาแอป": "mobile-app-development",
  "ฟลัตเตอร์": "mobile-app-development",
  // programming
  python: "programming",
  java: "programming",
  c: "programming",
  cpp: "programming",
  "c-plus-plus": "programming",
  oop: "programming",
  algorithm: "programming",
  algorithms: "programming",
  dsa: "programming",
  "data-structures": "programming",
  coding: "programming",
  "problem-solving": "programming",
  "เขียนโปรแกรม": "programming",
  "โค้ดดิ้ง": "programming",
  "อัลกอริทึม": "programming",
  "ไพธอน": "programming",
  "จาวา": "programming",
  // database-sql
  sql: "database-sql",
  mysql: "database-sql",
  postgres: "database-sql",
  postgresql: "database-sql",
  sqlite: "database-sql",
  prisma: "database-sql",
  database: "database-sql",
  databases: "database-sql",
  db: "database-sql",
  rdbms: "database-sql",
  "er-diagram": "database-sql",
  "ฐานข้อมูล": "database-sql",
  "เอสคิวแอล": "database-sql",
  // ai-tools-usage
  ai: "ai-tools-usage",
  chatgpt: "ai-tools-usage",
  gpt: "ai-tools-usage",
  llm: "ai-tools-usage",
  prompt: "ai-tools-usage",
  prompting: "ai-tools-usage",
  "prompt-engineering": "ai-tools-usage",
  claude: "ai-tools-usage",
  gemini: "ai-tools-usage",
  copilot: "ai-tools-usage",
  "ai-tools": "ai-tools-usage",
  "เอไอ": "ai-tools-usage",
  "พรอมต์": "ai-tools-usage",
  // foreign-languages
  english: "foreign-languages",
  ielts: "foreign-languages",
  toeic: "foreign-languages",
  japanese: "foreign-languages",
  chinese: "foreign-languages",
  language: "foreign-languages",
  languages: "foreign-languages",
  "technical-english": "foreign-languages",
  "english-speaking": "foreign-languages",
  "ภาษาอังกฤษ": "foreign-languages",
  "อังกฤษ": "foreign-languages",
  "ภาษาต่างประเทศ": "foreign-languages",
  // git-collaboration
  git: "git-collaboration",
  github: "git-collaboration",
  gitlab: "git-collaboration",
  "pull-request": "git-collaboration",
  "pull-requests": "git-collaboration",
  "version-control": "git-collaboration",
  "git-workflow": "git-collaboration",
  "code-review": "git-collaboration",
  "กิต": "git-collaboration",
  "กิตฮับ": "git-collaboration",
};

/**
 * Normalizes arbitrary skill names/slugs into a deterministic kebab-case slug.
 */
export function normalizeSkillSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize("NFKC")
    .replace(/\./g, "")
    .replace(/[^a-z0-9\u0E00-\u0E7F]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Maps a raw skill input or alias (e.g. "React.js", "Figma", "SQL") to an existing
 * standardized SkillTag slug, or returns null when no standardized match applies.
 */
export function findMatchingCoreSkillSlug(raw: string): string | null {
  const trimmedLower = raw.trim().toLowerCase();
  if (!trimmedLower) return null;
  if (trimmedLower === "c++") return "programming";

  const slug = normalizeSkillSlug(raw);
  if (!slug) return null;

  const directTag = SKILL_TAGS.find(
    (tag) =>
      tag.slug === slug ||
      normalizeSkillSlug(tag.name) === slug ||
      tag.nameTh.trim().toLowerCase() === trimmedLower
  );
  if (directTag) return directTag.slug;

  if (SKILL_ALIAS_MAP[slug]) {
    return SKILL_ALIAS_MAP[slug];
  }

  const compact = slug.replace(/-/g, "");
  if (SKILL_ALIAS_MAP[compact]) {
    return SKILL_ALIAS_MAP[compact];
  }

  return null;
}

export function parseJsonArray<T>(
  raw: string | null | undefined,
  fallback: T[] = []
): T[] {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

export function getAvailabilityLabel(slotId: string): string {
  return AVAILABILITY_SLOTS.find((s) => s.id === slotId)?.label ?? slotId;
}

/**
 * Optimal String Alignment (Damerau-Levenshtein) edit distance.
 * Counts single-character insertions, deletions, substitutions, and adjacent
 * transpositions (e.g. "figam" <-> "figma") each as cost 1.
 */
export function damerauLevenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  const lenA = a.length;
  const lenB = b.length;
  if (lenA === 0) return lenB;
  if (lenB === 0) return lenA;

  const dp: number[][] = Array.from({ length: lenA + 1 }, () =>
    new Array<number>(lenB + 1).fill(0)
  );

  for (let i = 0; i <= lenA; i++) dp[i][0] = i;
  for (let j = 0; j <= lenB; j++) dp[0][j] = j;

  for (let i = 1; i <= lenA; i++) {
    const chA = a[i - 1];
    for (let j = 1; j <= lenB; j++) {
      const chB = b[j - 1];
      const cost = chA === chB ? 0 : 1;

      let best = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );

      if (i > 1 && j > 1 && chA === b[j - 2] && a[i - 2] === chB) {
        best = Math.min(best, dp[i - 2][j - 2] + 1);
      }

      dp[i][j] = best;
    }
  }

  return dp[lenA][lenB];
}

export const levenshteinDistance = damerauLevenshteinDistance;

export interface FuzzySkillCandidate {
  id?: string;
  slug: string;
  name: string;
  nameTh?: string | null;
  isCore?: boolean;
  subtopics?: string[];
}

export type FuzzyMatchKind =
  | "EXACT"
  | "ALIAS"
  | "PREFIX"
  | "SUBSTRING"
  | "FUZZY";

export interface FuzzySkillMatch {
  id?: string;
  slug: string;
  name: string;
  nameTh: string | null;
  distance: number;
  matchKind: FuzzyMatchKind;
  matchedTerm: string;
  score: number;
}

type SearchTermSource = "PRIMARY" | "ALIAS" | "SUBTOPIC" | "TOKEN";

interface SearchableTerm {
  display: string;
  lower: string;
  slug: string;
  compact: string;
  source: SearchTermSource;
  sourcePriority: number;
}

interface TermMatchResult {
  distance: number;
  matchKind: FuzzyMatchKind;
  matchedTerm: string;
  score: number;
  sourcePriority: number;
}

const SOURCE_PRIORITY: Record<SearchTermSource, number> = {
  PRIMARY: 0,
  ALIAS: 1,
  SUBTOPIC: 2,
  TOKEN: 3,
};

const ALIASES_BY_SKILL_SLUG: Map<string, string[]> = (() => {
  const map = new Map<string, string[]>();
  for (const [alias, slug] of Object.entries(SKILL_ALIAS_MAP)) {
    const existing = map.get(slug);
    if (existing) {
      existing.push(alias);
    } else {
      map.set(slug, [alias]);
    }
  }
  return map;
})();

function normalizeLower(raw: string): string {
  return raw.trim().toLowerCase().normalize("NFKC");
}

function getAdaptiveMaxDistance(queryLen: number, override?: number): number {
  if (queryLen <= 2) return 0;
  const maxAllowed =
    override !== undefined ? Math.max(0, Math.floor(override)) : 2;
  if (queryLen <= 4) return Math.min(1, maxAllowed);
  return Math.min(2, maxAllowed);
}

function isOrderedSubsequence(needle: string, haystack: string): boolean {
  let ni = 0;
  for (let hi = 0; hi < haystack.length && ni < needle.length; hi++) {
    if (haystack[hi] === needle[ni]) {
      ni++;
    }
  }
  return ni === needle.length;
}

function extractSearchTokens(text: string): string[] {
  const parts = text.split(/[\s/&,()\-–—:]+/);
  const seen = new Set<string>();
  const tokens: string[] = [];

  const pushToken = (rawToken: string) => {
    const cleaned = rawToken.replace(
      /^[^a-zA-Z0-9\u0E00-\u0E7F]+|[^a-zA-Z0-9\u0E00-\u0E7F]+$/g,
      ""
    );
    if (cleaned.length < 2) return;
    const key = normalizeLower(cleaned);
    if (!key || seen.has(key)) return;
    seen.add(key);
    tokens.push(cleaned);
  };

  for (const part of parts) {
    if (!part) continue;
    pushToken(part);
    if (part.includes(".")) {
      pushToken(part.replace(/\./g, ""));
      const dotParts = part.split(".");
      for (const dp of dotParts) {
        pushToken(dp);
      }
    }
  }

  return tokens;
}

function buildSearchableTerm(
  raw: string,
  source: SearchTermSource
): SearchableTerm | null {
  const display = raw.trim();
  if (!display) return null;
  const lower = normalizeLower(display);
  if (!lower) return null;
  const slug = normalizeSkillSlug(display);
  const compact = slug.replace(/-/g, "");
  return {
    display,
    lower,
    slug,
    compact,
    source,
    sourcePriority: SOURCE_PRIORITY[source],
  };
}

function evaluateQueryAgainstTerms(
  query: string,
  terms: SearchableTerm[],
  maxDistanceOverride?: number
): TermMatchResult | null {
  const rawInputLower = normalizeLower(query);
  if (!rawInputLower) return null;
  const rawLower = rawInputLower === "c++" ? "cpp" : rawInputLower;

  const slugQuery = normalizeSkillSlug(rawLower);
  const compactQuery = slugQuery.replace(/-/g, "");
  const queryLen = compactQuery.length || slugQuery.length || rawLower.length;
  const maxDist = getAdaptiveMaxDistance(queryLen, maxDistanceOverride);
  const allowAnchoredSubsequence =
    queryLen >= 3 &&
    queryLen <= 4 &&
    (maxDistanceOverride === undefined || maxDistanceOverride >= 2);

  let best: TermMatchResult | null = null;

  const consider = (candidate: TermMatchResult) => {
    if (
      !best ||
      candidate.score > best.score ||
      (candidate.score === best.score &&
        (candidate.distance < best.distance ||
          (candidate.distance === best.distance &&
            candidate.sourcePriority < best.sourcePriority)))
    ) {
      best = candidate;
    }
  };

  for (const term of terms) {
    // 1. Exact / Alias / Full-subtopic / Exact-token match
    const isExactForm =
      rawLower === term.lower ||
      (slugQuery.length > 0 && slugQuery === term.slug) ||
      (compactQuery.length > 0 && compactQuery === term.compact);

    if (isExactForm) {
      if (term.source === "PRIMARY") {
        consider({
          distance: 0,
          matchKind: "EXACT",
          matchedTerm: term.display,
          score: 100,
          sourcePriority: term.sourcePriority,
        });
      } else if (term.source === "ALIAS") {
        consider({
          distance: 0,
          matchKind: "ALIAS",
          matchedTerm: term.display,
          score: 95,
          sourcePriority: term.sourcePriority,
        });
      } else if (term.source === "SUBTOPIC") {
        consider({
          distance: 0,
          matchKind: "PREFIX",
          matchedTerm: term.display,
          score: 88,
          sourcePriority: term.sourcePriority,
        });
      } else {
        consider({
          distance: 0,
          matchKind: "SUBSTRING",
          matchedTerm: term.display,
          score: 80,
          sourcePriority: term.sourcePriority,
        });
      }
      continue;
    }

    // 2. Prefix match (including query extending a multi-char primary slug, e.g. "Cybersecurity Basics" -> "Cybersecurity")
    const isPrefix =
      term.lower.startsWith(rawLower) ||
      (slugQuery.length > 0 && term.slug.startsWith(slugQuery)) ||
      (compactQuery.length > 0 && term.compact.startsWith(compactQuery)) ||
      (term.source === "PRIMARY" &&
        term.slug.length >= 4 &&
        slugQuery.startsWith(`${term.slug}-`));

    if (isPrefix) {
      consider({
        distance: 0,
        matchKind: "PREFIX",
        matchedTerm: term.display,
        score: 88,
        sourcePriority: term.sourcePriority,
      });
      continue;
    }

    // 3. Substring match (disabled for <= 2-char queries to keep short queries exact/prefix-only)
    if (queryLen >= 3) {
      const isSubstring =
        term.lower.includes(rawLower) ||
        (slugQuery.length >= 3 && term.slug.includes(slugQuery)) ||
        (compactQuery.length >= 3 && term.compact.includes(compactQuery));

      if (isSubstring) {
        consider({
          distance: 0,
          matchKind: "SUBSTRING",
          matchedTerm: term.display,
          score: 80,
          sourcePriority: term.sourcePriority,
        });
        continue;
      }
    }

    // 4. Deterministic Damerau-Levenshtein fuzzy match
    if (maxDist === 0 && !allowAnchoredSubsequence) continue;

    const pairs: Array<[string, string]> = [[rawLower, term.lower]];
    if (slugQuery && term.slug && (slugQuery !== rawLower || term.slug !== term.lower)) {
      pairs.push([slugQuery, term.slug]);
    }
    if (
      compactQuery &&
      term.compact &&
      (compactQuery !== slugQuery || term.compact !== term.slug)
    ) {
      pairs.push([compactQuery, term.compact]);
    }

    let bestDist = Infinity;

    for (const [q, t] of pairs) {
      if (!q || t.length < 3) continue;

      if (maxDist > 0 && Math.abs(q.length - t.length) <= maxDist) {
        const dist = damerauLevenshteinDistance(q, t);
        if (dist > 0 && dist <= maxDist && dist < bestDist) {
          bestDist = dist;
        }
      }

      // Anchored vowel-dropped abbreviation check (e.g. "rct" -> "react", "pytn" -> "python")
      if (
        allowAnchoredSubsequence &&
        bestDist > 2 &&
        q.length >= 3 &&
        q.length <= 4 &&
        t.length === q.length + 2 &&
        t[0] === q[0] &&
        t[t.length - 1] === q[q.length - 1] &&
        isOrderedSubsequence(q, t)
      ) {
        bestDist = 2;
      }
    }

    if (bestDist < Infinity) {
      const score =
        bestDist === 1 ? 72 : bestDist === 2 ? 60 : Math.max(40, 60 - (bestDist - 2) * 10);
      consider({
        distance: bestDist,
        matchKind: "FUZZY",
        matchedTerm: term.display,
        score,
        sourcePriority: term.sourcePriority,
      });
    }
  }

  return best;
}

/**
 * Deterministic, zero-AI fuzzy skill matcher combining exact, alias, prefix,
 * substring, and Damerau-Levenshtein typo matching across English & Thai terms.
 */
export function fuzzyMatchSkills(
  query: string,
  candidates: FuzzySkillCandidate[] = SKILL_TAGS,
  options?: { maxDistance?: number; limit?: number }
): FuzzySkillMatch[] {
  const limit = options?.limit ?? 5;
  if (!query.trim() || limit <= 0) return [];

  const bestBySlug = new Map<
    string,
    { match: FuzzySkillMatch; sourcePriority: number }
  >();

  for (const candidate of candidates) {
    const terms: SearchableTerm[] = [];
    const pushTerm = (raw: string | null | undefined, source: SearchTermSource) => {
      if (!raw) return;
      const built = buildSearchableTerm(raw, source);
      if (built) terms.push(built);
    };

    // Primary identifiers
    pushTerm(candidate.name, "PRIMARY");
    pushTerm(candidate.slug, "PRIMARY");
    pushTerm(candidate.nameTh, "PRIMARY");

    // Aliases mapped to this skill slug
    const aliases = ALIASES_BY_SKILL_SLUG.get(candidate.slug) ?? [];
    for (const alias of aliases) {
      pushTerm(alias, "ALIAS");
    }

    // Subtopics (explicit override or preset fallback)
    const subtopics =
      candidate.subtopics ?? SKILL_SUBTOPIC_PRESETS[candidate.slug] ?? [];
    for (const subtopic of subtopics) {
      pushTerm(subtopic, "SUBTOPIC");
    }

    // Individual word tokens from names & subtopics
    const tokenSources = [candidate.name, candidate.nameTh ?? "", ...subtopics];
    for (const text of tokenSources) {
      if (!text) continue;
      for (const token of extractSearchTokens(text)) {
        pushTerm(token, "TOKEN");
      }
    }

    const evaluation = evaluateQueryAgainstTerms(
      query,
      terms,
      options?.maxDistance
    );
    if (!evaluation) continue;

    const match: FuzzySkillMatch = {
      ...(candidate.id !== undefined ? { id: candidate.id } : {}),
      slug: candidate.slug,
      name: candidate.name,
      nameTh: candidate.nameTh ?? null,
      distance: evaluation.distance,
      matchKind: evaluation.matchKind,
      matchedTerm: evaluation.matchedTerm,
      score: evaluation.score,
    };

    const existing = bestBySlug.get(candidate.slug);
    if (
      !existing ||
      match.score > existing.match.score ||
      (match.score === existing.match.score &&
        (match.distance < existing.match.distance ||
          (match.distance === existing.match.distance &&
            evaluation.sourcePriority < existing.sourcePriority)))
    ) {
      bestBySlug.set(candidate.slug, {
        match,
        sourcePriority: evaluation.sourcePriority,
      });
    }
  }

  return Array.from(bestBySlug.values())
    .sort(
      (a, b) =>
        b.match.score - a.match.score ||
        a.match.distance - b.match.distance ||
        a.sourcePriority - b.sourcePriority ||
        a.match.slug.localeCompare(b.match.slug)
    )
    .slice(0, limit)
    .map((entry) => entry.match);
}

/**
 * Detects exact, prefix, substring, or Damerau-Levenshtein typo duplicates
 * against existing SkillRequests (e.g. "cyberscurity" -> "Cybersecurity & Network Basics").
 */
export function fuzzyMatchRequests<
  T extends {
    id: string;
    displayName: string;
    nameTh?: string | null;
    normalizedSlug?: string;
  },
>(
  query: string,
  requests: T[],
  options?: { maxDistance?: number; limit?: number }
): Array<{
  item: T;
  distance: number;
  matchKind: FuzzyMatchKind;
  matchedTerm: string;
}> {
  const limit = options?.limit ?? 5;
  if (!query.trim() || limit <= 0 || requests.length === 0) return [];

  const bestById = new Map<
    string,
    {
      item: T;
      distance: number;
      matchKind: FuzzyMatchKind;
      matchedTerm: string;
      score: number;
      sourcePriority: number;
    }
  >();

  for (const req of requests) {
    const terms: SearchableTerm[] = [];
    const pushTerm = (raw: string | null | undefined, source: SearchTermSource) => {
      if (!raw) return;
      const built = buildSearchableTerm(raw, source);
      if (built) terms.push(built);
    };

    const reqSlug = req.normalizedSlug || normalizeSkillSlug(req.displayName);
    pushTerm(req.displayName, "PRIMARY");
    pushTerm(reqSlug, "PRIMARY");
    pushTerm(req.nameTh, "PRIMARY");

    for (const token of extractSearchTokens(req.displayName)) {
      pushTerm(token, "TOKEN");
    }
    if (req.nameTh) {
      for (const token of extractSearchTokens(req.nameTh)) {
        pushTerm(token, "TOKEN");
      }
    }

    const evaluation = evaluateQueryAgainstTerms(
      query,
      terms,
      options?.maxDistance
    );
    if (!evaluation) continue;

    const existing = bestById.get(req.id);
    if (
      !existing ||
      evaluation.score > existing.score ||
      (evaluation.score === existing.score &&
        (evaluation.distance < existing.distance ||
          (evaluation.distance === existing.distance &&
            evaluation.sourcePriority < existing.sourcePriority)))
    ) {
      bestById.set(req.id, {
        item: req,
        distance: evaluation.distance,
        matchKind: evaluation.matchKind,
        matchedTerm: evaluation.matchedTerm,
        score: evaluation.score,
        sourcePriority: evaluation.sourcePriority,
      });
    }
  }

  return Array.from(bestById.values())
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.distance - b.distance ||
        a.sourcePriority - b.sourcePriority ||
        a.item.id.localeCompare(b.item.id)
    )
    .slice(0, limit)
    .map(({ item, distance, matchKind, matchedTerm }) => ({
      item,
      distance,
      matchKind,
      matchedTerm,
    }));
}
