import {
  PreferredMode,
  PrismaClient,
  ReportStatus,
  SessionMode,
  SessionStatus,
  SkillDirection,
  SkillLevel,
  SkillRequestStatus,
  UserRole,
} from "@prisma/client";
import { hashPassword } from "../src/lib/auth";
import { SKILL_CATEGORIES, SKILL_TAGS } from "../src/lib/skills";
import { QUIZ_BANK_PART_1, type SeedQuestionSpec } from "./data/quiz-bank-1";
import { QUIZ_BANK_PART_2 } from "./data/quiz-bank-2";

const prisma = new PrismaClient();

const QUIZ_QUESTIONS: SeedQuestionSpec[] = [
  ...QUIZ_BANK_PART_1,
  ...QUIZ_BANK_PART_2,
];

async function main() {
  console.log("Seeding RMUTP Sci-ExchengeSkill database...");

  // 1. Skill Categories
  const categoryMap = new Map<string, string>();
  for (const cat of SKILL_CATEGORIES) {
    const saved = await prisma.skillCategory.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        nameTh: cat.nameTh,
        description: cat.description,
        sortOrder: cat.sortOrder,
      },
      create: {
        slug: cat.slug,
        name: cat.name,
        nameTh: cat.nameTh,
        description: cat.description,
        sortOrder: cat.sortOrder,
      },
    });
    categoryMap.set(cat.slug, saved.id);
  }

  // 2. Skill Tags
  const tagMap = new Map<string, string>();
  for (const tag of SKILL_TAGS) {
    const categoryId = categoryMap.get(tag.categorySlug);
    if (!categoryId) {
      throw new Error(`Missing category for skill tag ${tag.slug}`);
    }
    const saved = await prisma.skillTag.upsert({
      where: { slug: tag.slug },
      update: {
        categoryId,
        name: tag.name,
        nameTh: tag.nameTh,
        description: tag.description,
        isCore: tag.isCore,
      },
      create: {
        categoryId,
        slug: tag.slug,
        name: tag.name,
        nameTh: tag.nameTh,
        description: tag.description,
        isCore: tag.isCore,
      },
    });
    tagMap.set(tag.slug, saved.id);
  }

  // 3. Quiz Questions (240 rich questions across all 8 skills — 30 per skill)
  for (const q of QUIZ_QUESTIONS) {
    const skillTagId = tagMap.get(q.skillSlug);
    if (!skillTagId) {
      throw new Error(`Missing skillTag for question ${q.id}`);
    }
    await prisma.quizQuestion.upsert({
      where: { id: q.id },
      update: {
        skillTagId,
        questionType: q.questionType,
        difficulty: q.difficulty,
        prompt: q.prompt,
        optionsJson: JSON.stringify(q.options),
        correctAnswerJson: JSON.stringify(q.correctAnswer),
        explanation: q.explanation,
      },
      create: {
        id: q.id,
        skillTagId,
        questionType: q.questionType,
        difficulty: q.difficulty,
        prompt: q.prompt,
        optionsJson: JSON.stringify(q.options),
        correctAnswerJson: JSON.stringify(q.correctAnswer),
        explanation: q.explanation,
      },
    });
  }

  // 4. Users (Demo Admin + Demo Student + 6 realistic RMUTP CS students)
  const demoStudentPassword = hashPassword("RmutpDemo2026!");
  const demoAdminPassword = hashPassword("RmutpAdmin2026!");
  const peerPassword = hashPassword("RmutpPeer2026!");

  const adminUser = await prisma.user.upsert({
    where: { email: "admin.cs@rmutp.ac.th" },
    update: {
      displayName: "Ajarn CS Moderator (ผู้ดูแลระบบ วิทย์คอม)",
      displayNameTh: "ผู้ดูแลระบบ วิทย์คอม",
      displayNameEn: "Ajarn CS Moderator",
      role: UserRole.ADMIN,
      emailVerified: true,
      major: "Computer Science",
      yearLevel: 4,
      bio: "Faculty & senior CS moderator overseeing academic integrity and safe peer mentoring on RMUTP Sci-ExchengeSkill.",
      preferredMode: PreferredMode.BOTH,
      availableSlots: JSON.stringify(["WED_19_21", "SAT_09_12"]),
      sessionDurationPref: 60,
    },
    create: {
      id: "user-admin-demo",
      email: "admin.cs@rmutp.ac.th",
      emailVerified: true,
      verificationCode: "000000",
      passwordHash: demoAdminPassword,
      displayName: "Ajarn CS Moderator (ผู้ดูแลระบบ วิทย์คอม)",
      displayNameTh: "ผู้ดูแลระบบ วิทย์คอม",
      displayNameEn: "Ajarn CS Moderator",
      studentCode: "STAFF-CS01",
      major: "Computer Science",
      yearLevel: 4,
      bio: "Faculty & senior CS moderator overseeing academic integrity and safe peer mentoring on RMUTP Sci-ExchengeSkill.",
      preferredMode: PreferredMode.BOTH,
      availableSlots: JSON.stringify(["WED_19_21", "SAT_09_12"]),
      sessionDurationPref: 60,
      avgRating: 5.0,
      punctualityScore: 100,
      reviewCount: 0,
      role: UserRole.ADMIN,
    },
  });

  const demoStudent = await prisma.user.upsert({
    where: { email: "somchai.demo@mail.rmutp.ac.th" },
    update: {
      displayName: "Somchai Jaidee (สมชาย ใจดี)",
      displayNameTh: "สมชาย ใจดี",
      displayNameEn: "Somchai Jaidee",
      emailVerified: true,
      studentCode: "6611400101",
      major: "Computer Science",
      yearLevel: 2,
      bio: "Year 2 CS student building full-stack TypeScript apps and looking to improve Figma UX/UI and spoken technical English.",
      preferredMode: PreferredMode.BOTH,
      availableSlots: JSON.stringify(["MON_19_21", "WED_19_21", "SAT_13_16"]),
      sessionDurationPref: 60,
      portfolioUrl: "https://github.com/rmutp-cs-somchai",
      portfolioItems: JSON.stringify([
        {
          title: "CS Lab Attendance Tracker",
          url: "https://github.com/rmutp-cs-somchai/lab-tracker",
          description: "Next.js + SQLite mini-project for tracking lab check-ins.",
        },
      ]),
      avgRating: 4.8,
      punctualityScore: 96,
      reviewCount: 4,
    },
    create: {
      id: "user-student-demo",
      email: "somchai.demo@mail.rmutp.ac.th",
      emailVerified: true,
      verificationCode: "123456",
      passwordHash: demoStudentPassword,
      displayName: "Somchai Jaidee (สมชาย ใจดี)",
      displayNameTh: "สมชาย ใจดี",
      displayNameEn: "Somchai Jaidee",
      studentCode: "6611400101",
      major: "Computer Science",
      yearLevel: 2,
      bio: "Year 2 CS student building full-stack TypeScript apps and looking to improve Figma UX/UI and spoken technical English.",
      preferredMode: PreferredMode.BOTH,
      availableSlots: JSON.stringify(["MON_19_21", "WED_19_21", "SAT_13_16"]),
      sessionDurationPref: 60,
      portfolioUrl: "https://github.com/rmutp-cs-somchai",
      portfolioItems: JSON.stringify([
        {
          title: "CS Lab Attendance Tracker",
          url: "https://github.com/rmutp-cs-somchai/lab-tracker",
          description: "Next.js + SQLite mini-project for tracking lab check-ins.",
        },
      ]),
      avgRating: 4.8,
      punctualityScore: 96,
      reviewCount: 4,
      role: UserRole.STUDENT,
    },
  });

  const peerProfiles = [
    {
      id: "user-nattapong",
      email: "nattapong.k@mail.rmutp.ac.th",
      displayName: "Nattapong Kongsri (ณัฐพงศ์ คงศรี)",
      displayNameTh: "ณัฐพงศ์ คงศรี",
      displayNameEn: "Nattapong Kongsri",
      studentCode: "6511400208",
      yearLevel: 3,
      bio: "Senior Year 3 CS student focused on Next.js, REST APIs, and PostgreSQL/SQLite schema design. Happy to mentor evening sessions!",
      preferredMode: PreferredMode.BOTH,
      availableSlots: ["MON_19_21", "WED_19_21", "FRI_19_21", "SAT_13_16"],
      sessionDurationPref: 90,
      portfolioUrl: "https://github.com/nattapong-rmutp",
      portfolioItems: [
        {
          title: "RMUTP Room Booking API",
          url: "https://github.com/nattapong-rmutp/room-booking",
          description: "TypeScript + Prisma backend with transactional slot locking.",
        },
        {
          title: "SQL Query Visualizer Notes",
          url: "https://github.com/nattapong-rmutp/sql-notes",
          description: "Interactive cheat sheets for JOINs and indexing.",
        },
      ],
      avgRating: 4.9,
      punctualityScore: 98,
      reviewCount: 8,
      isFlagged: false,
      flagReason: null as string | null,
    },
    {
      id: "user-pimchanok",
      email: "pimchanok.s@mail.rmutp.ac.th",
      displayName: "Pimchanok Srisai (พิมพ์ชนก ศรีใส)",
      displayNameTh: "พิมพ์ชนก ศรีใส",
      displayNameEn: "Pimchanok Srisai",
      studentCode: "6511400314",
      yearLevel: 3,
      bio: "UX/UI lead for our faculty hackathon team and IELTS 7.0 speaker. Love reviewing wireframes, Figma components, and English presentations.",
      preferredMode: PreferredMode.ONSITE,
      availableSlots: ["TUE_19_21", "THU_19_21", "SAT_09_12", "SAT_13_16"],
      sessionDurationPref: 60,
      portfolioUrl: "https://www.figma.com/@pimchanok_rmutp",
      portfolioItems: [
        {
          title: "Campus Shuttle Design System",
          url: "https://www.figma.com/@pimchanok_rmutp/shuttle-ui",
          description: "WCAG AA accessible component library in Figma.",
        },
      ],
      avgRating: 4.85,
      punctualityScore: 96,
      reviewCount: 6,
      isFlagged: false,
      flagReason: null as string | null,
    },
    {
      id: "user-kittisak",
      email: "kittisak.p@mail.rmutp.ac.th",
      displayName: "Kittisak Phromma (กิตติศักดิ์ พรหมมา)",
      displayNameTh: "กิตติศักดิ์ พรหมมา",
      displayNameEn: "Kittisak Phromma",
      studentCode: "6411400419",
      yearLevel: 4,
      bio: "Year 4 CS student specializing in Flutter mobile apps and Data Structures & Algorithms interview prep.",
      preferredMode: PreferredMode.ONLINE,
      availableSlots: ["MON_19_21", "THU_19_21", "SUN_13_16", "SUN_19_21"],
      sessionDurationPref: 120,
      portfolioUrl: "https://github.com/kittisak-mobile",
      portfolioItems: [
        {
          title: "RMUTP Bus Alert App",
          url: "https://github.com/kittisak-mobile/bus-alert",
          description: "Cross-platform Flutter app with offline schedule caching.",
        },
      ],
      avgRating: 4.7,
      punctualityScore: 95,
      reviewCount: 5,
      isFlagged: false,
      flagReason: null as string | null,
    },
    {
      id: "user-waranya",
      email: "waranya.t@mail.rmutp.ac.th",
      displayName: "Waranya Thongdee (วรัญญา ทองดี)",
      displayNameTh: "วรัญญา ทองดี",
      displayNameEn: "Waranya Thongdee",
      studentCode: "6511400502",
      yearLevel: 3,
      bio: "Practicing ethical AI workflows for studying CS concepts, prompt structuring, and React frontend development.",
      preferredMode: PreferredMode.BOTH,
      availableSlots: ["TUE_19_21", "WED_19_21", "SAT_19_21", "SUN_09_12"],
      sessionDurationPref: 60,
      portfolioUrl: "https://github.com/waranya-cs",
      portfolioItems: [
        {
          title: "Ethical Prompting Study Guide",
          url: "https://github.com/waranya-cs/ethical-ai-guide",
          description: "Checklist for verifying code explanations without academic dishonesty.",
        },
      ],
      avgRating: 4.9,
      punctualityScore: 100,
      reviewCount: 7,
      isFlagged: false,
      flagReason: null as string | null,
    },
    {
      id: "user-thanawat",
      email: "thanawat.m@mail.rmutp.ac.th",
      displayName: "Thanawat Meekham (ธนวัฒน์ มีขำ)",
      displayNameTh: "ธนวัฒน์ มีขำ",
      displayNameEn: "Thanawat Meekham",
      studentCode: "6711400115",
      yearLevel: 1,
      bio: "Freshman CS student eager to learn C++/Python algorithms, SQL joins, and team Git workflows. Can help peers with beginner English reading.",
      preferredMode: PreferredMode.ONSITE,
      availableSlots: ["MON_19_21", "FRI_19_21", "SAT_09_12", "SUN_13_16"],
      sessionDurationPref: 60,
      portfolioUrl: null,
      portfolioItems: [],
      avgRating: 4.5,
      punctualityScore: 92,
      reviewCount: 2,
      isFlagged: false,
      flagReason: null as string | null,
    },
    {
      id: "user-chanakan",
      email: "chanakan.r@mail.rmutp.ac.th",
      displayName: "Chanakan Rattana (ชนกานต์ รัตนะ)",
      displayNameTh: "ชนกานต์ รัตนะ",
      displayNameEn: "Chanakan Rattana",
      studentCode: "6611400622",
      yearLevel: 2,
      bio: "CS Year 2 student exploring web development and database fundamentals.",
      preferredMode: PreferredMode.ONLINE,
      availableSlots: ["FRI_19_21", "SUN_19_21"],
      sessionDurationPref: 60,
      portfolioUrl: null,
      portfolioItems: [],
      avgRating: 2.3,
      punctualityScore: 55,
      reviewCount: 3,
      isFlagged: true,
      flagReason: "Low peer rating (2.3/5) and repeated punctuality/report alerts",
    },
  ];

  for (const p of peerProfiles) {
    await prisma.user.upsert({
      where: { email: p.email },
      update: {
        displayName: p.displayName,
        displayNameTh: p.displayNameTh,
        displayNameEn: p.displayNameEn,
        emailVerified: true,
        studentCode: p.studentCode,
        yearLevel: p.yearLevel,
        bio: p.bio,
        preferredMode: p.preferredMode,
        availableSlots: JSON.stringify(p.availableSlots),
        sessionDurationPref: p.sessionDurationPref,
        portfolioUrl: p.portfolioUrl,
        portfolioItems: JSON.stringify(p.portfolioItems),
        avgRating: p.avgRating,
        punctualityScore: p.punctualityScore,
        reviewCount: p.reviewCount,
        isFlagged: p.isFlagged,
        flagReason: p.flagReason,
      },
      create: {
        id: p.id,
        email: p.email,
        emailVerified: true,
        verificationCode: "654321",
        passwordHash: peerPassword,
        displayName: p.displayName,
        displayNameTh: p.displayNameTh,
        displayNameEn: p.displayNameEn,
        studentCode: p.studentCode,
        major: "Computer Science",
        yearLevel: p.yearLevel,
        bio: p.bio,
        preferredMode: p.preferredMode,
        availableSlots: JSON.stringify(p.availableSlots),
        sessionDurationPref: p.sessionDurationPref,
        portfolioUrl: p.portfolioUrl,
        portfolioItems: JSON.stringify(p.portfolioItems),
        avgRating: p.avgRating,
        punctualityScore: p.punctualityScore,
        reviewCount: p.reviewCount,
        isFlagged: p.isFlagged,
        flagReason: p.flagReason,
        role: UserRole.STUDENT,
      },
    });
  }

  // 5. User Skills (TEACH & LEARN)
  const skillAssignments: Array<{
    userId: string;
    skillSlug: string;
    direction: SkillDirection;
    level: SkillLevel;
    isVerified: boolean;
    verifiedScore: number | null;
    portfolioNote?: string;
  }> = [
    // Demo Student (Somchai)
    {
      userId: demoStudent.id,
      skillSlug: "programming",
      direction: SkillDirection.TEACH,
      level: SkillLevel.INTERMEDIATE,
      isVerified: true,
      verifiedScore: 83,
      portfolioNote: "Completed CS201 Data Structures with TypeScript & C++ exercises.",
    },
    {
      userId: demoStudent.id,
      skillSlug: "web-development",
      direction: SkillDirection.TEACH,
      level: SkillLevel.INTERMEDIATE,
      isVerified: false,
      verifiedScore: null,
      portfolioNote: "Built Next.js lab check-in prototype; ready to take verification quiz.",
    },
    {
      userId: demoStudent.id,
      skillSlug: "ux-ui-design",
      direction: SkillDirection.LEARN,
      level: SkillLevel.BEGINNER,
      isVerified: false,
      verifiedScore: null,
      portfolioNote: "Figma Auto Layout, Design Systems",
    },
    {
      userId: demoStudent.id,
      skillSlug: "foreign-languages",
      direction: SkillDirection.LEARN,
      level: SkillLevel.BEGINNER,
      isVerified: false,
      verifiedScore: null,
      portfolioNote: "Technical English, English Presentations",
    },
    // Nattapong
    {
      userId: "user-nattapong",
      skillSlug: "web-development",
      direction: SkillDirection.TEACH,
      level: SkillLevel.ADVANCED,
      isVerified: true,
      verifiedScore: 92,
      portfolioNote: "Next.js App Router, REST APIs, and TypeScript mentorship.",
    },
    {
      userId: "user-nattapong",
      skillSlug: "database-sql",
      direction: SkillDirection.TEACH,
      level: SkillLevel.ADVANCED,
      isVerified: true,
      verifiedScore: 88,
      portfolioNote: "Schema normalization and Prisma query optimization.",
    },
    {
      userId: "user-nattapong",
      skillSlug: "git-collaboration",
      direction: SkillDirection.TEACH,
      level: SkillLevel.ADVANCED,
      isVerified: false,
      verifiedScore: null,
      portfolioNote: "GitHub branching, Pull Request reviews, and resolving merge conflicts.",
    },
    {
      userId: "user-nattapong",
      skillSlug: "mobile-app-development",
      direction: SkillDirection.LEARN,
      level: SkillLevel.BEGINNER,
      isVerified: false,
      verifiedScore: null,
    },
    // Pimchanok
    {
      userId: "user-pimchanok",
      skillSlug: "ux-ui-design",
      direction: SkillDirection.TEACH,
      level: SkillLevel.ADVANCED,
      isVerified: true,
      verifiedScore: 95,
      portfolioNote: "Figma Auto Layout, WCAG contrast audits, and usability flows.",
    },
    {
      userId: "user-pimchanok",
      skillSlug: "foreign-languages",
      direction: SkillDirection.TEACH,
      level: SkillLevel.ADVANCED,
      isVerified: true,
      verifiedScore: 90,
      portfolioNote: "Technical English presentations and documentation review.",
    },
    {
      userId: "user-pimchanok",
      skillSlug: "web-development",
      direction: SkillDirection.LEARN,
      level: SkillLevel.INTERMEDIATE,
      isVerified: false,
      verifiedScore: null,
    },
    // Kittisak
    {
      userId: "user-kittisak",
      skillSlug: "mobile-app-development",
      direction: SkillDirection.TEACH,
      level: SkillLevel.ADVANCED,
      isVerified: true,
      verifiedScore: 90,
      portfolioNote: "Flutter state management and offline-first mobile storage.",
    },
    {
      userId: "user-kittisak",
      skillSlug: "programming",
      direction: SkillDirection.TEACH,
      level: SkillLevel.ADVANCED,
      isVerified: true,
      verifiedScore: 86,
      portfolioNote: "Algorithm walkthroughs, BFS/DFS, and debugging habits.",
    },
    {
      userId: "user-kittisak",
      skillSlug: "ai-tools-usage",
      direction: SkillDirection.LEARN,
      level: SkillLevel.BEGINNER,
      isVerified: false,
      verifiedScore: null,
    },
    // Waranya
    {
      userId: "user-waranya",
      skillSlug: "ai-tools-usage",
      direction: SkillDirection.TEACH,
      level: SkillLevel.ADVANCED,
      isVerified: true,
      verifiedScore: 94,
      portfolioNote: "Ethical study prompting, output verification, and code review workflows.",
    },
    {
      userId: "user-waranya",
      skillSlug: "web-development",
      direction: SkillDirection.TEACH,
      level: SkillLevel.INTERMEDIATE,
      isVerified: true,
      verifiedScore: 82,
      portfolioNote: "React component architecture and Tailwind CSS layout systems.",
    },
    {
      userId: "user-waranya",
      skillSlug: "ux-ui-design",
      direction: SkillDirection.LEARN,
      level: SkillLevel.BEGINNER,
      isVerified: false,
      verifiedScore: null,
    },
    // Thanawat
    {
      userId: "user-thanawat",
      skillSlug: "foreign-languages",
      direction: SkillDirection.TEACH,
      level: SkillLevel.INTERMEDIATE,
      isVerified: true,
      verifiedScore: 78,
      portfolioNote: "Technical English reading comprehension for CS freshmen.",
    },
    {
      userId: "user-thanawat",
      skillSlug: "programming",
      direction: SkillDirection.LEARN,
      level: SkillLevel.BEGINNER,
      isVerified: false,
      verifiedScore: null,
    },
    {
      userId: "user-thanawat",
      skillSlug: "database-sql",
      direction: SkillDirection.LEARN,
      level: SkillLevel.BEGINNER,
      isVerified: false,
      verifiedScore: null,
    },
    // Chanakan
    {
      userId: "user-chanakan",
      skillSlug: "web-development",
      direction: SkillDirection.TEACH,
      level: SkillLevel.BEGINNER,
      isVerified: false,
      verifiedScore: null,
    },
    {
      userId: "user-chanakan",
      skillSlug: "database-sql",
      direction: SkillDirection.LEARN,
      level: SkillLevel.BEGINNER,
      isVerified: false,
      verifiedScore: null,
    },
  ];

  for (const item of skillAssignments) {
    const skillTagId = tagMap.get(item.skillSlug);
    if (!skillTagId) continue;

    await prisma.userSkill.upsert({
      where: {
        userId_skillTagId_direction: {
          userId: item.userId,
          skillTagId,
          direction: item.direction,
        },
      },
      update: {
        level: item.level,
        isVerified: item.isVerified,
        verifiedScore: item.verifiedScore,
        verifiedAt: item.isVerified ? new Date("2026-10-15T10:00:00Z") : null,
        portfolioNote: item.portfolioNote ?? null,
      },
      create: {
        userId: item.userId,
        skillTagId,
        direction: item.direction,
        level: item.level,
        isVerified: item.isVerified,
        verifiedScore: item.verifiedScore,
        verifiedAt: item.isVerified ? new Date("2026-10-15T10:00:00Z") : null,
        portfolioNote: item.portfolioNote ?? null,
      },
    });
  }

  // 6. Seed QuizAttempt for Somchai's verified Programming skill
  const progTagId = tagMap.get("programming")!;
  await prisma.quizAttempt.upsert({
    where: { id: "attempt-demo-prog-1" },
    update: {},
    create: {
      id: "attempt-demo-prog-1",
      userId: demoStudent.id,
      skillTagId: progTagId,
      questionIdsJson: JSON.stringify([
        "q-prog-1",
        "q-prog-2",
        "q-prog-3",
        "q-prog-4",
        "q-prog-5",
        "q-prog-6",
      ]),
      answersJson: JSON.stringify({
        "q-prog-1": "a",
        "q-prog-2": "b",
        "q-prog-3": ["a", "b", "c"],
        "q-prog-4": ["a", "b", "d"],
        "q-prog-5": { L1: "R2", L2: "R1", L3: "R3" },
        "q-prog-6": { L1: "R1", L2: "R3", L3: "R2" },
      }),
      scorePercent: 83,
      passed: true,
      startedAt: new Date("2026-10-15T09:50:00Z"),
      submittedAt: new Date("2026-10-15T10:00:00Z"),
      durationSec: 600,
    },
  });

  // 7. MatchSessions + ChatMessages + Reviews
  const uxuiTagId = tagMap.get("ux-ui-design")!;
  const webTagId = tagMap.get("web-development")!;
  const dbTagId = tagMap.get("database-sql")!;

  const completedSession = await prisma.matchSession.upsert({
    where: { id: "session-seed-completed-1" },
    update: {},
    create: {
      id: "session-seed-completed-1",
      requesterId: demoStudent.id,
      mentorId: "user-pimchanok",
      skillTagId: uxuiTagId,
      mode: SessionMode.ONSITE,
      scheduledStart: new Date("2026-11-28T13:00:00Z"),
      durationMin: 60,
      locationOrLink: "RMUTP Science & Technology Building ชั้น 2 Co-Learning",
      topicNote: "Reviewing wireframe hierarchy and WCAG contrast for our CS capstone.",
      learningAgreementAccepted: true,
      status: SessionStatus.COMPLETED,
      requesterCheckedIn: true,
      mentorCheckedIn: true,
    },
  });

  const completedSession2 = await prisma.matchSession.upsert({
    where: { id: "session-seed-completed-2" },
    update: {},
    create: {
      id: "session-seed-completed-2",
      requesterId: "user-waranya",
      mentorId: "user-pimchanok",
      skillTagId: uxuiTagId,
      mode: SessionMode.ONSITE,
      scheduledStart: new Date("2026-12-01T13:00:00Z"),
      durationMin: 60,
      locationOrLink: "RMUTP Science & Technology Building ชั้น 2 Co-Learning",
      topicNote: "Figma Auto Layout components, design systems, and usability review.",
      learningAgreementAccepted: true,
      status: SessionStatus.COMPLETED,
      requesterCheckedIn: true,
      mentorCheckedIn: true,
    },
  });

  const acceptedSession = await prisma.matchSession.upsert({
    where: { id: "session-seed-accepted-2" },
    update: {},
    create: {
      id: "session-seed-accepted-2",
      requesterId: demoStudent.id,
      mentorId: "user-nattapong",
      skillTagId: dbTagId,
      mode: SessionMode.ONLINE,
      scheduledStart: new Date("2026-12-12T19:30:00Z"),
      durationMin: 90,
      locationOrLink: "https://meet.google.com/rmutp-cs-db-session",
      topicNote: "Practicing SQL JOIN queries and Prisma schema relations (concepts only).",
      learningAgreementAccepted: true,
      status: SessionStatus.ACCEPTED,
      requesterCheckedIn: false,
      mentorCheckedIn: false,
    },
  });

  await prisma.matchSession.upsert({
    where: { id: "session-seed-pending-3" },
    update: {},
    create: {
      id: "session-seed-pending-3",
      requesterId: "user-thanawat",
      mentorId: demoStudent.id,
      skillTagId: tagMap.get("programming")!,
      mode: SessionMode.ONSITE,
      scheduledStart: new Date("2026-12-14T13:30:00Z"),
      durationMin: 60,
      locationOrLink: "RMUTP Central Library Quiet Study Zone",
      topicNote: "Understanding recursion trace trees and stack frames.",
      learningAgreementAccepted: true,
      status: SessionStatus.PENDING,
      requesterCheckedIn: false,
      mentorCheckedIn: false,
    },
  });

  // Chat messages for accepted session
  await prisma.chatMessage.upsert({
    where: { id: "chat-seed-1" },
    update: {},
    create: {
      id: "chat-seed-1",
      sessionId: acceptedSession.id,
      senderId: demoStudent.id,
      content: "สวัสดีครับพี่ณัฐพงศ์! วันเสาร์/พุธ 19:30 น. ผมอยากฝึกทำความเข้าใจ INNER JOIN กับ LEFT JOIN เพิ่มครับ",
    },
  });

  await prisma.chatMessage.upsert({
    where: { id: "chat-seed-2" },
    update: {},
    create: {
      id: "chat-seed-2",
      sessionId: acceptedSession.id,
      senderId: "user-nattapong",
      content: "ยินดีเลยครับน้องสมชาย เตรียมโจทย์ตัวอย่างที่อยากลอง trace มาคุยกันในลิงก์ Meet ได้เลยนะ",
    },
  });

  // Reviews for completed sessions
  await prisma.review.upsert({
    where: {
      sessionId_reviewerId: {
        sessionId: completedSession.id,
        reviewerId: demoStudent.id,
      },
    },
    update: {},
    create: {
      id: "review-seed-1",
      sessionId: completedSession.id,
      reviewerId: demoStudent.id,
      targetUserId: "user-pimchanok",
      rating: 5,
      punctualityRating: 5,
      comment: "พี่พิมพ์ชนกอธิบายหลัก Contrast และ Auto Layout เข้าใจง่ายมาก ตรงเวลาและช่วยไกด์แนวคิดได้ดีครับ",
    },
  });

  await prisma.review.upsert({
    where: {
      sessionId_reviewerId: {
        sessionId: completedSession2.id,
        reviewerId: "user-waranya",
      },
    },
    update: {},
    create: {
      id: "review-seed-2",
      sessionId: completedSession2.id,
      reviewerId: "user-waranya",
      targetUserId: "user-pimchanok",
      rating: 5,
      punctualityRating: 5,
      comment: "พี่พิมพ์ชนกช่วยแนะนำ Figma Auto Layout และ Design Systems เข้าใจง่ายและตรงเวลามากค่ะ",
    },
  });

  // 8. Q&A Posts & Comments
  const qnaPost1 = await prisma.qnAPost.upsert({
    where: { id: "qna-seed-1" },
    update: {},
    create: {
      id: "qna-seed-1",
      authorId: "user-thanawat",
      skillTagId: dbTagId,
      title: "ความแตกต่างระหว่าง WHERE กับ HAVING ใน SQL ใช้ยังไงไม่ให้สับสน?",
      body: "เวลาเขียน query ที่มี GROUP BY แล้วบางทีใช้ WHERE แล้ว error แต่ย้ายไป HAVING แล้วผ่าน อยากเข้าใจหลักการทำงานเบื้องหลังครับ",
      isResolved: true,
    },
  });

  await prisma.qnAComment.upsert({
    where: { id: "qna-comment-1" },
    update: {},
    create: {
      id: "qna-comment-1",
      postId: qnaPost1.id,
      authorId: "user-nattapong",
      body: "จำง่ายๆ ตามลำดับการทำงานของ SQL ครับ: WHERE กรอง 'แถวเดี่ยว' ก่อนทำ GROUP BY ส่วน HAVING กรอง 'กลุ่มที่ถูก SUM/COUNT แล้ว' หลัง GROUP BY ครับ",
      isHelpful: true,
    },
  });

  const qnaPost2 = await prisma.qnAPost.upsert({
    where: { id: "qna-seed-2" },
    update: {},
    create: {
      id: "qna-seed-2",
      authorId: demoStudent.id,
      skillTagId: webTagId,
      title: "Next.js App Router: Server Component vs Client Component ควรแยกตรงไหนดี?",
      body: "กำลังออกแบบโปรเจกต์วิชากับเพื่อนครับ อยากรู้แนวทางแยก boundary ระหว่าง Server กับ Client Component ให้ปลอดภัยและไม่โหลด JS เกินจำเป็น",
      isResolved: false,
    },
  });

  await prisma.qnAComment.upsert({
    where: { id: "qna-comment-2" },
    update: {},
    create: {
      id: "qna-comment-2",
      postId: qnaPost2.id,
      authorId: "user-waranya",
      body: "แนะนำให้ดึงข้อมูล Prisma ใน Server Component ด้านบน แล้วส่งเฉพาะ props ที่จำเป็นลงไปให้ Client Component เล็กๆ ที่มีปุ่มกดหรือ form state ครับ",
      isHelpful: true,
    },
  });

  // 9. Moderation Reports (1 OPEN, 1 RESOLVED)
  await prisma.report.upsert({
    where: { id: "report-seed-1" },
    update: {},
    create: {
      id: "report-seed-1",
      reporterId: "user-thanawat",
      targetUserId: "user-chanakan",
      reason: "NO_SHOW_OR_LATE",
      details: "ไม่มาตามเวลานัดหมายออนไลน์ 2 ครั้งและไม่แจ้งล่วงหน้าในแชท",
      status: ReportStatus.OPEN,
    },
  });

  await prisma.report.upsert({
    where: { id: "report-seed-2" },
    update: {},
    create: {
      id: "report-seed-2",
      reporterId: "user-waranya",
      targetUserId: "user-chanakan",
      reason: "HOMEWORK_FOR_HIRE",
      details: "ส่งข้อความสอบถามให้ช่วยทำไฟล์ส่งอาจารย์แทนทั้งหมด ซึ่งผิดกฎการเรียนรู้ร่วมกัน",
      status: ReportStatus.RESOLVED,
      adminNote: "Warned user and flagged account under RMUTP academic integrity rules.",
    },
  });

  // 10. Skill Requests & Votes (1 >= 3 threshold for /admin triage, 1 < 3 threshold)
  const softwareDevCatId = categoryMap.get("software-development")!;

  const cyberSkillRequest = await prisma.skillRequest.upsert({
    where: { normalizedSlug: "cybersecurity-network" },
    update: {},
    create: {
      id: "skill-req-cybersecurity-network",
      normalizedSlug: "cybersecurity-network",
      displayName: "Cybersecurity & Network Basics",
      nameTh: "ความปลอดภัยไซเบอร์และเครือข่ายพื้นฐาน",
      categoryId: softwareDevCatId,
      description:
        "OWASP Top 10 web security, TCP/IP packet analysis, Linux firewall setup, and defensive lab practices.",
      requestCount: 3,
      status: SkillRequestStatus.PENDING,
      createdById: demoStudent.id,
    },
  });

  for (const voterId of [demoStudent.id, "user-nattapong", "user-waranya"]) {
    await prisma.skillRequestVote.upsert({
      where: {
        requestId_userId: {
          requestId: cyberSkillRequest.id,
          userId: voterId,
        },
      },
      update: {},
      create: {
        requestId: cyberSkillRequest.id,
        userId: voterId,
      },
    });
  }

  const gameDevSkillRequest = await prisma.skillRequest.upsert({
    where: { normalizedSlug: "game-dev-unity" },
    update: {},
    create: {
      id: "skill-req-game-dev-unity",
      normalizedSlug: "game-dev-unity",
      displayName: "Game Development (Unity/C#)",
      nameTh: "การพัฒนาเกมด้วย Unity และ C#",
      categoryId: softwareDevCatId,
      description:
        "2D/3D game loops, Unity physics, C# scripting patterns, and scene optimization for student prototypes.",
      requestCount: 1,
      status: SkillRequestStatus.PENDING,
      createdById: "user-thanawat",
    },
  });

  await prisma.skillRequestVote.upsert({
    where: {
      requestId_userId: {
        requestId: gameDevSkillRequest.id,
        userId: "user-thanawat",
      },
    },
    update: {},
    create: {
      requestId: gameDevSkillRequest.id,
      userId: "user-thanawat",
    },
  });

  console.log("Seed completed successfully.");
  console.log("Demo Student: somchai.demo@mail.rmutp.ac.th / RmutpDemo2026!");
  console.log("Demo Admin:   admin.cs@rmutp.ac.th / RmutpAdmin2026!");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
