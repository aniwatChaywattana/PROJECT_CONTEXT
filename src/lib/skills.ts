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
  // git-collaboration
  git: "git-collaboration",
  github: "git-collaboration",
  gitlab: "git-collaboration",
  "pull-request": "git-collaboration",
  "pull-requests": "git-collaboration",
  "version-control": "git-collaboration",
  "git-workflow": "git-collaboration",
  "code-review": "git-collaboration",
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
