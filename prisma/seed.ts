import {
  DifficultyLevel,
  PreferredMode,
  PrismaClient,
  QuestionType,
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

const prisma = new PrismaClient();

interface SeedQuestionSpec {
  id: string;
  skillSlug: string;
  questionType: QuestionType;
  difficulty: DifficultyLevel;
  prompt: string;
  options: unknown;
  correctAnswer: unknown;
  explanation: string;
}

const QUIZ_QUESTIONS: SeedQuestionSpec[] = [
  // ================= UX/UI Design (6) =================
  {
    id: "q-uxui-1",
    skillSlug: "ux-ui-design",
    questionType: QuestionType.SINGLE_CHOICE,
    difficulty: DifficultyLevel.EASY,
    prompt: "Which WCAG 2.1 minimum contrast ratio is required for normal body text (Level AA)?",
    options: [
      { id: "a", label: "2.5 : 1" },
      { id: "b", label: "3.0 : 1" },
      { id: "c", label: "4.5 : 1" },
      { id: "d", label: "7.5 : 1" },
    ],
    correctAnswer: "c",
    explanation: "WCAG 2.1 Level AA requires at least 4.5:1 contrast for normal text and 3:1 for large text.",
  },
  {
    id: "q-uxui-2",
    skillSlug: "ux-ui-design",
    questionType: QuestionType.SINGLE_CHOICE,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "In Figma, what is the primary benefit of Auto Layout on component frames?",
    options: [
      { id: "a", label: "Automatically generates backend SQL tables" },
      { id: "b", label: "Dynamically resizes padding, spacing, and alignment when content changes" },
      { id: "c", label: "Converts vector icons into raster PNG files" },
      { id: "d", label: "Disables responsive breakpoints on mobile frames" },
    ],
    correctAnswer: "b",
    explanation: "Auto Layout keeps spacing, padding, and alignment responsive when text or child elements grow or shrink.",
  },
  {
    id: "q-uxui-3",
    skillSlug: "ux-ui-design",
    questionType: QuestionType.MULTI_CHOICE,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "Which practices are part of Jakob Nielsen's 10 Usability Heuristics? (Select all that apply)",
    options: [
      { id: "a", label: "Visibility of system status" },
      { id: "b", label: "Error prevention before irreversible actions" },
      { id: "c", label: "Forcing users to memorize command codes across screens" },
      { id: "d", label: "Consistency and standards across UI patterns" },
    ],
    correctAnswer: ["a", "b", "d"],
    explanation: "Nielsen's heuristics include system status visibility, error prevention, and consistency—recognition rather than recall.",
  },
  {
    id: "q-uxui-4",
    skillSlug: "ux-ui-design",
    questionType: QuestionType.MULTI_CHOICE,
    difficulty: DifficultyLevel.HARD,
    prompt: "Which deliverables belong to the UX discovery and wireframing stages before high-fidelity visual polish?",
    options: [
      { id: "a", label: "User flow diagram" },
      { id: "b", label: "Low-fidelity wireframe" },
      { id: "c", label: "Final production CSS bundle minification" },
      { id: "d", label: "Task usability test script" },
    ],
    correctAnswer: ["a", "b", "d"],
    explanation: "User flows, low-fidelity wireframes, and usability test scripts validate structure before visual polish or bundling.",
  },
  {
    id: "q-uxui-5",
    skillSlug: "ux-ui-design",
    questionType: QuestionType.MATCHING,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "Match each UX/UI concept with its practical role in a design workflow.",
    options: {
      left: [
        { id: "L1", label: "Design Token" },
        { id: "L2", label: "Information Architecture" },
        { id: "L3", label: "Interactive Prototype" },
      ],
      right: [
        { id: "R1", label: "Organizes navigation hierarchy and content grouping" },
        { id: "R2", label: "Stores reusable color, spacing, and typography values" },
        { id: "R3", label: "Simulates clickable screen transitions for user testing" },
      ],
    },
    correctAnswer: { L1: "R2", L2: "R1", L3: "R3" },
    explanation: "Design tokens standardize visual variables, IA structures navigation, and prototypes test interaction flows.",
  },
  {
    id: "q-uxui-6",
    skillSlug: "ux-ui-design",
    questionType: QuestionType.MATCHING,
    difficulty: DifficultyLevel.EASY,
    prompt: "Match each UI state to what the interface should communicate to the student user.",
    options: {
      left: [
        { id: "L1", label: "Empty State" },
        { id: "L2", label: "Loading Skeleton" },
        { id: "L3", label: "Validation Error State" },
      ],
      right: [
        { id: "R1", label: "Shows layout placeholders while async data is fetched" },
        { id: "R2", label: "Explains why no items appear and offers a clear next CTA" },
        { id: "R3", label: "Highlights the invalid field with actionable correction text" },
      ],
    },
    correctAnswer: { L1: "R2", L2: "R1", L3: "R3" },
    explanation: "Clear empty, loading, and validation states prevent user confusion during peer sessions.",
  },

  // ================= Web Development (6) =================
  {
    id: "q-web-1",
    skillSlug: "web-development",
    questionType: QuestionType.SINGLE_CHOICE,
    difficulty: DifficultyLevel.EASY,
    prompt: "Which HTTP status code is most appropriate when a POST request successfully creates a new resource?",
    options: [
      { id: "a", label: "200 OK" },
      { id: "b", label: "201 Created" },
      { id: "c", label: "304 Not Modified" },
      { id: "d", label: "422 Unprocessable Entity" },
    ],
    correctAnswer: "b",
    explanation: "201 Created specifically indicates that a new resource was created by the request.",
  },
  {
    id: "q-web-2",
    skillSlug: "web-development",
    questionType: QuestionType.SINGLE_CHOICE,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "In Next.js App Router, why should sensitive database queries stay in Server Components or Route Handlers?",
    options: [
      { id: "a", label: "Client Components cannot render JSX elements" },
      { id: "b", label: "Server execution keeps DB credentials and private queries off the browser bundle" },
      { id: "c", label: "Browser JavaScript does not support JSON parsing" },
      { id: "d", label: "Tailwind CSS only compiles inside Route Handlers" },
    ],
    correctAnswer: "b",
    explanation: "Keeping DB access on the server prevents leaking secrets or exposing raw database access to browsers.",
  },
  {
    id: "q-web-3",
    skillSlug: "web-development",
    questionType: QuestionType.MULTI_CHOICE,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "Which measures help protect a web application against XSS and CSRF attacks? (Select all that apply)",
    options: [
      { id: "a", label: "Setting HttpOnly and SameSite attributes on session cookies" },
      { id: "b", label: "Escaping or sanitizing untrusted user-supplied HTML" },
      { id: "c", label: "Storing plaintext passwords in localStorage" },
      { id: "d", label: "Validating and authorizing every API mutation on the server" },
    ],
    correctAnswer: ["a", "b", "d"],
    explanation: "HttpOnly/SameSite cookies, output escaping, and server-side authorization protect against XSS and CSRF.",
  },
  {
    id: "q-web-4",
    skillSlug: "web-development",
    questionType: QuestionType.MULTI_CHOICE,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "Which semantic HTML elements improve accessibility for screen readers and keyboard navigation?",
    options: [
      { id: "a", label: "<nav> for primary navigation landmarks" },
      { id: "b", label: "<main> for the primary page content" },
      { id: "c", label: "<div onClick> without role or keyboard handler for submit actions" },
      { id: "d", label: "<button type=\"button\"> for interactive triggers" },
    ],
    correctAnswer: ["a", "b", "d"],
    explanation: "Landmark tags (<nav>, <main>) and native <button> elements give built-in keyboard and screen reader support.",
  },
  {
    id: "q-web-5",
    skillSlug: "web-development",
    questionType: QuestionType.MATCHING,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "Match each HTTP method with its standard RESTful responsibility.",
    options: {
      left: [
        { id: "L1", label: "GET" },
        { id: "L2", label: "PATCH" },
        { id: "L3", label: "DELETE" },
      ],
      right: [
        { id: "R1", label: "Applies a partial update to an existing record" },
        { id: "R2", label: "Retrieves data without mutating server state" },
        { id: "R3", label: "Removes an existing resource" },
      ],
    },
    correctAnswer: { L1: "R2", L2: "R1", L3: "R3" },
    explanation: "GET is safe/read-only, PATCH updates fields partially, and DELETE removes a resource.",
  },
  {
    id: "q-web-6",
    skillSlug: "web-development",
    questionType: QuestionType.MATCHING,
    difficulty: DifficultyLevel.HARD,
    prompt: "Match each React/Next.js mechanism to when you should use it.",
    options: {
      left: [
        { id: "L1", label: "useEffect" },
        { id: "L2", label: "Server Component" },
        { id: "L3", label: "revalidatePath" },
      ],
      right: [
        { id: "R1", label: "Fetching initial database records directly on the server" },
        { id: "R2", label: "Refreshing cached server-rendered route data after a mutation" },
        { id: "R3", label: "Synchronizing a client component with an external browser API" },
      ],
    },
    correctAnswer: { L1: "R3", L2: "R1", L3: "R2" },
    explanation: "Server Components read data directly, useEffect syncs browser side effects, and revalidatePath refreshes Next.js cache.",
  },

  // ================= Mobile App Development (6) =================
  {
    id: "q-mobile-1",
    skillSlug: "mobile-app-development",
    questionType: QuestionType.SINGLE_CHOICE,
    difficulty: DifficultyLevel.EASY,
    prompt: "In Flutter, which widget is best suited for rendering a long scrollable list lazily on demand?",
    options: [
      { id: "a", label: "Column" },
      { id: "b", label: "ListView.builder" },
      { id: "c", label: "Stack" },
      { id: "d", label: "SizedBox" },
    ],
    correctAnswer: "b",
    explanation: "ListView.builder creates list items lazily as they scroll into view, keeping memory usage low.",
  },
  {
    id: "q-mobile-2",
    skillSlug: "mobile-app-development",
    questionType: QuestionType.SINGLE_CHOICE,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "Why should heavy JSON parsing or image processing avoid running on the mobile UI thread?",
    options: [
      { id: "a", label: "It blocks frame rendering, causing dropped frames and jank" },
      { id: "b", label: "Mobile OS kernels disallow JSON entirely" },
      { id: "c", label: "It automatically deletes local SQLite databases" },
      { id: "d", label: "It switches the app from dark mode to light mode" },
    ],
    correctAnswer: "a",
    explanation: "Blocking the main UI thread prevents 60/120fps rendering and causes frozen gestures or ANRs.",
  },
  {
    id: "q-mobile-3",
    skillSlug: "mobile-app-development",
    questionType: QuestionType.MULTI_CHOICE,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "Which practices improve mobile app reliability on unstable campus Wi-Fi or 4G networks?",
    options: [
      { id: "a", label: "Showing clear loading, retry, and offline fallback states" },
      { id: "b", label: "Setting request timeouts on HTTP clients" },
      { id: "c", label: "Storing auth tokens in secure OS storage (Keychain / Keystore)" },
      { id: "d", label: "Ignoring all HTTP error status codes silently" },
    ],
    correctAnswer: ["a", "b", "c"],
    explanation: "Timeouts, retryable offline UX, and secure token storage make mobile apps resilient and safe.",
  },
  {
    id: "q-mobile-4",
    skillSlug: "mobile-app-development",
    questionType: QuestionType.MULTI_CHOICE,
    difficulty: DifficultyLevel.HARD,
    prompt: "Which items belong to responsive mobile layout design across small phones and tablets?",
    options: [
      { id: "a", label: "Respecting SafeArea insets (notches and home indicator)" },
      { id: "b", label: "Using flexible sizing instead of fixed pixel widths everywhere" },
      { id: "c", label: "Minimum ~44-48dp touch target sizes for buttons" },
      { id: "d", label: "Hardcoding screen height to 667px" },
    ],
    correctAnswer: ["a", "b", "c"],
    explanation: "SafeArea, flexible constraints, and accessible touch targets ensure usability across devices.",
  },
  {
    id: "q-mobile-5",
    skillSlug: "mobile-app-development",
    questionType: QuestionType.MATCHING,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "Match each mobile architecture concept with its purpose.",
    options: {
      left: [
        { id: "L1", label: "Deep Link" },
        { id: "L2", label: "Secure Storage" },
        { id: "L3", label: "State Management" },
      ],
      right: [
        { id: "R1", label: "Keeps UI in sync with user session and fetched data" },
        { id: "R2", label: "Opens a specific in-app screen from a URL or notification" },
        { id: "R3", label: "Encrypts sensitive credentials using device Keychain/Keystore" },
      ],
    },
    correctAnswer: { L1: "R2", L2: "R3", L3: "R1" },
    explanation: "Deep links route directly into screens, secure storage protects tokens, and state management drives UI updates.",
  },
  {
    id: "q-mobile-6",
    skillSlug: "mobile-app-development",
    questionType: QuestionType.MATCHING,
    difficulty: DifficultyLevel.EASY,
    prompt: "Match each React Native / Flutter lifecycle event with what typically happens there.",
    options: {
      left: [
        { id: "L1", label: "App Mount / initState" },
        { id: "L2", label: "Background Pause" },
        { id: "L3", label: "Unmount / dispose" },
      ],
      right: [
        { id: "R1", label: "Canceling timers, controllers, and stream subscriptions" },
        { id: "R2", label: "Initializing screen listeners and initial data fetch" },
        { id: "R3", label: "Saving draft state when the user switches to another app" },
      ],
    },
    correctAnswer: { L1: "R2", L2: "R3", L3: "R1" },
    explanation: "Initializing on mount, saving drafts on pause, and cleaning listeners on dispose prevents memory leaks.",
  },

  // ================= Programming (6) =================
  {
    id: "q-prog-1",
    skillSlug: "programming",
    questionType: QuestionType.SINGLE_CHOICE,
    difficulty: DifficultyLevel.EASY,
    prompt: "What is the average time complexity of looking up a key in a hash table / JavaScript Map?",
    options: [
      { id: "a", label: "O(1)" },
      { id: "b", label: "O(log n)" },
      { id: "c", label: "O(n)" },
      { id: "d", label: "O(n^2)" },
    ],
    correctAnswer: "a",
    explanation: "Hash-based lookup achieves O(1) average-case time complexity.",
  },
  {
    id: "q-prog-2",
    skillSlug: "programming",
    questionType: QuestionType.SINGLE_CHOICE,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "Which data structure operates strictly in LIFO (Last-In, First-Out) order?",
    options: [
      { id: "a", label: "Queue" },
      { id: "b", label: "Stack" },
      { id: "c", label: "Min-Heap" },
      { id: "d", label: "Adjacency List" },
    ],
    correctAnswer: "b",
    explanation: "A Stack pushes and pops elements at the top, following Last-In First-Out.",
  },
  {
    id: "q-prog-3",
    skillSlug: "programming",
    questionType: QuestionType.MULTI_CHOICE,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "Which debugging habits help CS students isolate bugs systematically instead of guessing?",
    options: [
      { id: "a", label: "Creating a minimal reproducible test case" },
      { id: "b", label: "Checking boundary inputs (empty array, 0, null, max size)" },
      { id: "c", label: "Using breakpoints or targeted assertions to inspect variable state" },
      { id: "d", label: "Deleting all unit tests whenever one fails" },
    ],
    correctAnswer: ["a", "b", "c"],
    explanation: "Minimal reproductions, boundary cases, and state inspection systematically pinpoint root causes.",
  },
  {
    id: "q-prog-4",
    skillSlug: "programming",
    questionType: QuestionType.MULTI_CHOICE,
    difficulty: DifficultyLevel.HARD,
    prompt: "Which conditions are required for Binary Search to work correctly on an array?",
    options: [
      { id: "a", label: "The array must be sorted in a known order" },
      { id: "b", label: "Random O(1) index access is available" },
      { id: "c", label: "All elements must be prime numbers" },
      { id: "d", label: "Midpoint index calculation avoids integer overflow" },
    ],
    correctAnswer: ["a", "b", "d"],
    explanation: "Binary search relies on sorted order, indexed access, and safe midpoint bounds.",
  },
  {
    id: "q-prog-5",
    skillSlug: "programming",
    questionType: QuestionType.MATCHING,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "Match each algorithm or data structure with its best-fit problem.",
    options: {
      left: [
        { id: "L1", label: "Breadth-First Search (BFS)" },
        { id: "L2", label: "Hash Set" },
        { id: "L3", label: "Merge Sort" },
      ],
      right: [
        { id: "R1", label: "Checking duplicate IDs in O(1) average time" },
        { id: "R2", label: "Finding shortest path in an unweighted graph" },
        { id: "R3", label: "Guaranteed O(n log n) stable sorting" },
      ],
    },
    correctAnswer: { L1: "R2", L2: "R1", L3: "R3" },
    explanation: "BFS finds shortest unweighted paths, Hash Sets detect duplicates fast, and Merge Sort is stable O(n log n).",
  },
  {
    id: "q-prog-6",
    skillSlug: "programming",
    questionType: QuestionType.MATCHING,
    difficulty: DifficultyLevel.EASY,
    prompt: "Match each Object-Oriented Programming principle with its description.",
    options: {
      left: [
        { id: "L1", label: "Encapsulation" },
        { id: "L2", label: "Polymorphism" },
        { id: "L3", label: "Abstraction" },
      ],
      right: [
        { id: "R1", label: "Exposing essential behavior while hiding implementation details" },
        { id: "R2", label: "Bundling state and methods while restricting direct internal access" },
        { id: "R3", label: "Allowing different types to respond to the same interface" },
      ],
    },
    correctAnswer: { L1: "R2", L2: "R3", L3: "R1" },
    explanation: "Encapsulation protects internals, polymorphism shares interfaces, and abstraction simplifies complexity.",
  },

  // ================= AI Tools Usage (6) =================
  {
    id: "q-ai-1",
    skillSlug: "ai-tools-usage",
    questionType: QuestionType.SINGLE_CHOICE,
    difficulty: DifficultyLevel.EASY,
    prompt: "When using an AI assistant to study a Computer Science topic at RMUTP, what is the best ethical practice?",
    options: [
      { id: "a", label: "Submit AI-generated assignment code untouched without reading it" },
      { id: "b", label: "Ask for concept explanations, trace examples, and verify every line yourself" },
      { id: "c", label: "Paste private student passwords and API keys into public prompts" },
      { id: "d", label: "Assume every citation or library method returned by an LLM exists" },
    ],
    correctAnswer: "b",
    explanation: "Ethical AI use focuses on learning, verifying outputs, protecting privacy, and avoiding academic dishonesty.",
  },
  {
    id: "q-ai-2",
    skillSlug: "ai-tools-usage",
    questionType: QuestionType.SINGLE_CHOICE,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "What is an LLM 'hallucination' in software development?",
    options: [
      { id: "a", label: "A hardware GPU overheat warning" },
      { id: "b", label: "Confidently fabricating nonexistent APIs, facts, or citations" },
      { id: "c", label: "A CSS animation transition delay" },
      { id: "d", label: "Compressing prompt tokens automatically" },
    ],
    correctAnswer: "b",
    explanation: "Hallucinations happen when a model produces plausible-sounding but false facts or nonexistent APIs.",
  },
  {
    id: "q-ai-3",
    skillSlug: "ai-tools-usage",
    questionType: QuestionType.MULTI_CHOICE,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "Which elements make a technical learning prompt clearer and more accurate? (Select all that apply)",
    options: [
      { id: "a", label: "Stating your goal, language/framework version, and constraints" },
      { id: "b", label: "Providing the exact error message and minimal code snippet" },
      { id: "c", label: "Asking for step-by-step reasoning and edge cases to test" },
      { id: "d", label: "Including production .env secrets and database credentials" },
    ],
    correctAnswer: ["a", "b", "c"],
    explanation: "Context, constraints, exact errors, and test cases improve clarity; never share secrets or credentials.",
  },
  {
    id: "q-ai-4",
    skillSlug: "ai-tools-usage",
    questionType: QuestionType.MULTI_CHOICE,
    difficulty: DifficultyLevel.HARD,
    prompt: "Before accepting AI-suggested code in a student project, which verification steps should you perform?",
    options: [
      { id: "a", label: "Read and understand every control-flow branch" },
      { id: "b", label: "Run type checks, unit tests, and edge-case inputs" },
      { id: "c", label: "Check official documentation for any unfamiliar package or flag" },
      { id: "d", label: "Skip testing if the code looks nicely formatted" },
    ],
    correctAnswer: ["a", "b", "c"],
    explanation: "Code review, automated tests, and doc verification catch subtle bugs and hallucinated APIs.",
  },
  {
    id: "q-ai-5",
    skillSlug: "ai-tools-usage",
    questionType: QuestionType.MATCHING,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "Match each prompting technique with how it helps a learner.",
    options: {
      left: [
        { id: "L1", label: "Few-Shot Examples" },
        { id: "L2", label: "Role + Constraint Framing" },
        { id: "L3", label: "Socratic Hint Mode" },
      ],
      right: [
        { id: "R1", label: "Guides the student with questions instead of giving away the answer" },
        { id: "R2", label: "Demonstrates the exact input/output format expected" },
        { id: "R3", label: "Sets beginner level, language, and scope boundaries" },
      ],
    },
    correctAnswer: { L1: "R2", L2: "R3", L3: "R1" },
    explanation: "Few-shot shows format, framing sets level/constraints, and Socratic mode builds real understanding.",
  },
  {
    id: "q-ai-6",
    skillSlug: "ai-tools-usage",
    questionType: QuestionType.MATCHING,
    difficulty: DifficultyLevel.EASY,
    prompt: "Match each AI risk category to its concrete mitigation.",
    options: {
      left: [
        { id: "L1", label: "Data Privacy Leak" },
        { id: "L2", label: "Fabricated References" },
        { id: "L3", label: "Over-reliance" },
      ],
      right: [
        { id: "R1", label: "Verify papers and docs directly from primary sources" },
        { id: "R2", label: "Redact personal IDs, tokens, and student codes before prompting" },
        { id: "R3", label: "Practice solving exercises from scratch without assistance" },
      ],
    },
    correctAnswer: { L1: "R2", L2: "R1", L3: "R3" },
    explanation: "Redacting sensitive info, checking primary docs, and independent practice keep AI usage healthy.",
  },

  // ================= Foreign Languages (6) =================
  {
    id: "q-lang-1",
    skillSlug: "foreign-languages",
    questionType: QuestionType.SINGLE_CHOICE,
    difficulty: DifficultyLevel.EASY,
    prompt: "In technical documentation, what does the phrase 'deprecated' mean?",
    options: [
      { id: "a", label: "Newly released and recommended for all new apps" },
      { id: "b", label: "Discouraged from use and planned for future removal" },
      { id: "c", label: "Automatically encrypted by the compiler" },
      { id: "d", label: "Guaranteed to run 10x faster" },
    ],
    correctAnswer: "b",
    explanation: "Deprecated features still exist temporarily for compatibility but should be replaced before removal.",
  },
  {
    id: "q-lang-2",
    skillSlug: "foreign-languages",
    questionType: QuestionType.SINGLE_CHOICE,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "Which English sentence is clearest for a Git commit message or PR description?",
    options: [
      { id: "a", label: "fix stuff maybe work now" },
      { id: "b", label: "Fix null pointer when mentor has no scheduled slots" },
      { id: "c", label: "asdfghjkl final v2 real" },
      { id: "d", label: "changed file because yes" },
    ],
    correctAnswer: "b",
    explanation: "Specific imperative English descriptions explain both the change and the scenario clearly.",
  },
  {
    id: "q-lang-3",
    skillSlug: "foreign-languages",
    questionType: QuestionType.MULTI_CHOICE,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "Which phrases are polite and constructive during an English peer code review?",
    options: [
      { id: "a", label: "Could we extract this validation into a shared helper to avoid duplication?" },
      { id: "b", label: "Nice clean test coverage! One small suggestion on edge-case handling:" },
      { id: "c", label: "This code is terrible, rewrite everything." },
      { id: "d", label: "What happens here if the array is empty?" },
    ],
    correctAnswer: ["a", "b", "d"],
    explanation: "Constructive English feedback focuses on the code behavior, asks clarifying questions, and suggests improvements politely.",
  },
  {
    id: "q-lang-4",
    skillSlug: "foreign-languages",
    questionType: QuestionType.MULTI_CHOICE,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "Which sections belong in a clear English README for a university software project?",
    options: [
      { id: "a", label: "Project overview and core learning/product purpose" },
      { id: "b", label: "Prerequisites and local setup instructions" },
      { id: "c", label: "Private database passwords for production" },
      { id: "d", label: "Tech stack and architecture summary" },
    ],
    correctAnswer: ["a", "b", "d"],
    explanation: "A good README explains purpose, setup steps, and architecture while keeping secrets out.",
  },
  {
    id: "q-lang-5",
    skillSlug: "foreign-languages",
    questionType: QuestionType.MATCHING,
    difficulty: DifficultyLevel.EASY,
    prompt: "Match each English software term with its meaning.",
    options: {
      left: [
        { id: "L1", label: "Prerequisite" },
        { id: "L2", label: "Workaround" },
        { id: "L3", label: "Bottleneck" },
      ],
      right: [
        { id: "R1", label: "A temporary solution that bypasses a known limitation" },
        { id: "R2", label: "A requirement needed before starting a task or setup" },
        { id: "R3", label: "A point in a system that limits overall performance" },
      ],
    },
    correctAnswer: { L1: "R2", L2: "R1", L3: "R3" },
    explanation: "Understanding common technical vocabulary helps students read official English docs fluently.",
  },
  {
    id: "q-lang-6",
    skillSlug: "foreign-languages",
    questionType: QuestionType.MATCHING,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "Match each English presentation transition phrase to its role in a project demo.",
    options: {
      left: [
        { id: "L1", label: "\"To illustrate this workflow...\"" },
        { id: "L2", label: "\"In contrast to our earlier approach...\"" },
        { id: "L3", label: "\"To summarize our key takeaway...\"" },
      ],
      right: [
        { id: "R1", label: "Comparing design trade-offs" },
        { id: "R2", label: "Introducing a live walkthrough or example" },
        { id: "R3", label: "Closing with main conclusions" },
      ],
    },
    correctAnswer: { L1: "R2", L2: "R1", L3: "R3" },
    explanation: "Signposting phrases keep technical presentations structured and easy to follow.",
  },

  // ================= Database & SQL (6) =================
  {
    id: "q-db-1",
    skillSlug: "database-sql",
    questionType: QuestionType.SINGLE_CHOICE,
    difficulty: DifficultyLevel.EASY,
    prompt: "Which SQL clause filters grouped aggregate rows (such as COUNT(*) > 2) after GROUP BY?",
    options: [
      { id: "a", label: "WHERE" },
      { id: "b", label: "HAVING" },
      { id: "c", label: "ORDER BY" },
      { id: "d", label: "DISTINCT" },
    ],
    correctAnswer: "b",
    explanation: "WHERE filters individual rows before grouping, whereas HAVING filters aggregated groups.",
  },
  {
    id: "q-db-2",
    skillSlug: "database-sql",
    questionType: QuestionType.SINGLE_CHOICE,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "What does a FOREIGN KEY constraint enforce between two relational tables?",
    options: [
      { id: "a", label: "Referential integrity so child rows reference valid parent keys" },
      { id: "b", label: "Automatic JSON serialization of all text columns" },
      { id: "c", label: "Deletion of all indexes on the table" },
      { id: "d", label: "Sorting rows alphabetically by default" },
    ],
    correctAnswer: "a",
    explanation: "Foreign keys guarantee that linked records point to existing parent rows.",
  },
  {
    id: "q-db-3",
    skillSlug: "database-sql",
    questionType: QuestionType.MULTI_CHOICE,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "Which properties make up database ACID transactions?",
    options: [
      { id: "a", label: "Atomicity" },
      { id: "b", label: "Consistency" },
      { id: "c", label: "Isolation" },
      { id: "d", label: "Durability" },
    ],
    correctAnswer: ["a", "b", "c", "d"],
    explanation: "ACID stands for Atomicity, Consistency, Isolation, and Durability.",
  },
  {
    id: "q-db-4",
    skillSlug: "database-sql",
    questionType: QuestionType.MULTI_CHOICE,
    difficulty: DifficultyLevel.HARD,
    prompt: "Which practices prevent SQL injection and N+1 query bottlenecks in backend code?",
    options: [
      { id: "a", label: "Using parameterized queries or ORM query builders like Prisma" },
      { id: "b", label: "Eagerly including related records or batching lookups instead of querying inside loops" },
      { id: "c", label: "Concatenating raw req.body strings into SQL statements" },
      { id: "d", label: "Adding indexes on frequently filtered foreign key columns" },
    ],
    correctAnswer: ["a", "b", "d"],
    explanation: "Parameterized queries prevent injection, while batching/joins and indexes eliminate N+1 slowdowns.",
  },
  {
    id: "q-db-5",
    skillSlug: "database-sql",
    questionType: QuestionType.MATCHING,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "Match each SQL JOIN type with the rows it returns.",
    options: {
      left: [
        { id: "L1", label: "INNER JOIN" },
        { id: "L2", label: "LEFT JOIN" },
        { id: "L3", label: "CROSS JOIN" },
      ],
      right: [
        { id: "R1", label: "All rows from the left table plus matching right rows (or NULL)" },
        { id: "R2", label: "Only rows with matching keys in both tables" },
        { id: "R3", label: "Cartesian product pairing every row of both tables" },
      ],
    },
    correctAnswer: { L1: "R2", L2: "R1", L3: "R3" },
    explanation: "INNER matches both, LEFT preserves all left rows, and CROSS produces the Cartesian product.",
  },
  {
    id: "q-db-6",
    skillSlug: "database-sql",
    questionType: QuestionType.MATCHING,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "Match each normalization normal form with its primary rule.",
    options: {
      left: [
        { id: "L1", label: "1NF" },
        { id: "L2", label: "2NF" },
        { id: "L3", label: "3NF" },
      ],
      right: [
        { id: "R1", label: "No transitive dependencies between non-key attributes" },
        { id: "R2", label: "Atomic column values with no repeating groups" },
        { id: "R3", label: "Non-key attributes depend on the whole primary key" },
      ],
    },
    correctAnswer: { L1: "R2", L2: "R3", L3: "R1" },
    explanation: "1NF requires atomic values, 2NF removes partial dependencies, and 3NF removes transitive dependencies.",
  },

  // ================= Git & Team Workflow (6) =================
  {
    id: "q-git-1",
    skillSlug: "git-collaboration",
    questionType: QuestionType.SINGLE_CHOICE,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "You accidentally committed your latest local change directly to 'main' instead of a feature branch, and have NOT pushed yet. Which sequence safely moves that commit to a new branch 'feat/quiz' while keeping 'main' clean?",
    options: [
      { id: "a", label: "git branch feat/quiz && git reset --hard HEAD~1 && git switch feat/quiz" },
      { id: "b", label: "git push --force origin main immediately" },
      { id: "c", label: "Delete the .git folder and run git init again" },
      { id: "d", label: "Run git clean -fd to discard all tracked files" },
    ],
    correctAnswer: "a",
    explanation: "Creating the branch first preserves the commit pointer, resetting main moves main back one commit, and switching puts you on feat/quiz.",
  },
  {
    id: "q-git-2",
    skillSlug: "git-collaboration",
    questionType: QuestionType.SINGLE_CHOICE,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "A teammate runs 'git status' and sees 'HEAD detached at a3f9c12' after checking out an older commit hash to debug a regression. What happens if they make a new commit without creating a branch first?",
    options: [
      { id: "a", label: "Git automatically merges the commit into 'main' on the next pull" },
      { id: "b", label: "The commit is not attached to any named branch and can be orphaned if they switch away" },
      { id: "c", label: "Git permanently blocks editing any file in the working tree" },
      { id: "d", label: "The remote origin branch is automatically deleted" },
    ],
    correctAnswer: "b",
    explanation: "In detached HEAD state, new commits have no branch reference; running 'git switch -c fix/debug' saves them on a named branch.",
  },
  {
    id: "q-git-3",
    skillSlug: "git-collaboration",
    questionType: QuestionType.MULTI_CHOICE,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "When resolving a merge conflict on a Pull Request branch, which steps are required for a clean resolution? (Select all that apply)",
    options: [
      { id: "a", label: "Inspect both '<<<<<<<' (current) and '>>>>>>>' (incoming) blocks to keep the intended logic" },
      { id: "b", label: "Remove all conflict markers (<<<<<<<, =======, >>>>>>>) before staging the file" },
      { id: "c", label: "Run the app or tests after editing, then stage with 'git add' and commit" },
      { id: "d", label: "Keep '=======' markers in the file so TypeScript compiles both versions" },
    ],
    correctAnswer: ["a", "b", "c"],
    explanation: "Leaving conflict markers breaks syntax and builds; always reconcile logic, remove markers, verify tests, then stage and commit.",
  },
  {
    id: "q-git-4",
    skillSlug: "git-collaboration",
    questionType: QuestionType.MULTI_CHOICE,
    difficulty: DifficultyLevel.HARD,
    prompt: "Which team Git practices prevent leaked secrets and painful merge conflicts in a student capstone repository? (Select all that apply)",
    options: [
      { id: "a", label: "Ignoring .env, local SQLite files, and node_modules/ in .gitignore before committing" },
      { id: "b", label: "Keeping Pull Requests focused on one feature or bugfix with clear testing notes" },
      { id: "c", label: "Running 'git push --force' onto shared 'main' whenever a teammate's commit conflicts" },
      { id: "d", label: "Fetching and syncing with 'main' regularly instead of diverging for weeks" },
    ],
    correctAnswer: ["a", "b", "d"],
    explanation: "Proper .gitignore rules, small scoped PRs, and frequent syncing keep team collaboration safe; force-pushing shared main overwrites teammates' work.",
  },
  {
    id: "q-git-5",
    skillSlug: "git-collaboration",
    questionType: QuestionType.MATCHING,
    difficulty: DifficultyLevel.MEDIUM,
    prompt: "Match each Git troubleshooting command with the team problem it solves.",
    options: {
      left: [
        { id: "L1", label: "git stash push -m \"wip\"" },
        { id: "L2", label: "git revert <commit>" },
        { id: "L3", label: "git diff main...HEAD" },
      ],
      right: [
        { id: "R1", label: "Safely creates a new commit that undoes a buggy commit already pushed to main" },
        { id: "R2", label: "Temporarily shelves uncommitted edits so you can switch branches cleanly" },
        { id: "R3", label: "Reviews all changes introduced on your feature branch since branching from main" },
      ],
    },
    correctAnswer: { L1: "R2", L2: "R1", L3: "R3" },
    explanation: "git stash shelves WIP edits, git revert safely undoes shared history without rewriting it, and triple-dot diff shows branch changes.",
  },
  {
    id: "q-git-6",
    skillSlug: "git-collaboration",
    questionType: QuestionType.MATCHING,
    difficulty: DifficultyLevel.EASY,
    prompt: "Match each Pull Request review action with when a peer reviewer should choose it.",
    options: {
      left: [
        { id: "L1", label: "Approve" },
        { id: "L2", label: "Request Changes" },
        { id: "L3", label: "Comment" },
      ],
      right: [
        { id: "R1", label: "Code has a bug, broken build, or missing edge-case check that blocks merge" },
        { id: "R2", label: "Ask a clarifying question or leave a minor non-blocking suggestion" },
        { id: "R3", label: "Logic, tests, and readability look solid and safe to merge" },
      ],
    },
    correctAnswer: { L1: "R3", L2: "R1", L3: "R2" },
    explanation: "Clear PR review statuses communicate whether feedback is blocking or advisory.",
  },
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

  // 3. Quiz Questions (48 rich questions across all 8 skills)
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
      displayName: "Ajarn CS Moderator (ผู้ดูแลระบบ)",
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
      displayName: "Ajarn CS Moderator (ผู้ดูแลระบบ)",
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
