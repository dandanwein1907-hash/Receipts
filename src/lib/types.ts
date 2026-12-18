/**
 * Core domain model for Receipts.
 *
 * Three layers, kept strictly separate:
 *   1. ParsedChat  — what we actually extracted from the upload (facts)
 *   2. ChatStats   — deterministic numbers computed from ParsedChat (facts)
 *   3. CaseAnalysis — LLM interpretation & comedy, always pointing back at
 *                    real message ids as evidence (interpretation)
 *
 * Nothing in layer 3 may invent a number or a quote. Quotes are always
 * resolved from ParsedChat by message id at render time, never copied from
 * model output.
 */

export type Platform =
  | "whatsapp"
  | "discord"
  | "telegram"
  | "instagram"
  | "messenger"
  | "tiktok"
  | "csv"
  | "json"
  | "paste"
  | "unknown";

/** What kind of content a message holds. Placeholders are counted, never "analyzed". */
export type MessageKind =
  | "text"
  | "media" // "<Media omitted>", image placeholders
  | "voice" // voice-note placeholders
  | "sticker"
  | "gif"
  | "link"
  | "poll"
  | "deleted" // "This message was deleted"
  | "system"; // "X added Y", "Messages are end-to-end encrypted"

export interface Reaction {
  emoji: string;
  /** participant id, when the export says who reacted */
  by?: string;
}

export interface Message {
  /** dense index into ParsedChat.messages; stable for the life of a case */
  id: number;
  /** epoch ms, or null when the export had no usable timestamp */
  ts: number | null;
  authorId: string;
  text: string;
  kind: MessageKind;
  /** id of the message this replies to, when the export says so explicitly */
  replyTo?: number;
  /** participant ids mentioned via @name */
  mentions?: string[];
  reactions?: Reaction[];
  edited?: boolean;
}

export interface Participant {
  id: string;
  /** every raw sender string that maps to this person (name changes, numbers) */
  aliases: string[];
  displayName: string;
  /** index into the person palette */
  colorIndex: number;
  /** excluded people still appear in stats but get no profile/roast */
  included: boolean;
  /** true for senders like "System" or bots */
  isSystem?: boolean;
}

/** What the source format can tell us. Drives "not enough evidence" messaging. */
export interface Capabilities {
  timestamps: boolean;
  explicitReplies: boolean;
  reactions: boolean;
  mentions: boolean;
  mediaPlaceholders: boolean;
}

export interface ParseWarning {
  code: string;
  message: string;
  /** line numbers (1-based) in the source, when relevant */
  lines?: number[];
}

export interface ParsedChat {
  platform: Platform;
  title?: string;
  messages: Message[];
  participants: Participant[];
  capabilities: Capabilities;
  warnings: ParseWarning[];
  /** first and last timestamps, when known */
  range?: { start: number; end: number };
}

/* ─────────────── Layer 2: deterministic statistics ─────────────── */

export interface PersonStats {
  participantId: string;
  messages: number;
  words: number;
  avgWords: number;
  avgChars: number;
  questions: number; // messages containing "?"
  capsMessages: number; // mostly-uppercase messages
  emojis: number;
  topEmojis: Array<{ emoji: string; count: number }>;
  topWords: Array<{ word: string; count: number }>;
  topPhrases: Array<{ phrase: string; count: number }>;
  longestBurst: number; // most consecutive messages
  conversationsStarted: number;
  repliesReceived: number;
  mediaCount: number;
  voiceCount: number;
  deletedCount: number;
  linkCount: number;
  activeHours: number[]; // 24 buckets
  activeDays: number[]; // 7 buckets, 0 = Sunday
  /** median minutes to reply after someone else spoke */
  medianReplyMinutes: number | null;
  /** behavioral signals — deterministic regex/sequence counts, not AI */
  signals: {
    laughsCaused: number; // others laughed right after their message
    laughsGiven: number; // their messages that are laughter
    reactionsReceived: number;
    reactionsGiven: number;
    questionsIgnored: number; // questions nobody answered before the convo died
    conversationKills: number; // last word before a long silence
    lateNight: number; // messages 00:00–04:59
    apologies: number;
    disagreements: number;
    hedges: number;
    confusion: number;
    support: number;
    mentionsMade: number;
    mentionsReceived: number;
    shortMessages: number; // ≤ 2 words
    longMessages: number; // ≥ 40 words
  };
  longestMessageId: number | null;
  shortestAvgRank?: number;
}

export interface Interaction {
  from: string;
  to: string;
  /** times `from` spoke directly after `to` within a conversation window */
  replies: number;
  /** explicit @mentions from → to */
  mentions: number;
}

export interface Conversation {
  id: number;
  startId: number;
  endId: number;
  starterId: string;
  messageCount: number;
  participants: string[];
  start: number | null;
  end: number | null;
  laughs: number;
  disagreements: number;
  caps: number;
  questions: number;
}

export interface ChatStats {
  totalMessages: number;
  totalWords: number;
  people: PersonStats[];
  interactions: Interaction[];
  conversations: Conversation[];
  activeHours: number[];
  activeDays: number[];
  /** [weekday 0=Sun][hour] message counts */
  hourDay: number[][];
  /** messages per calendar day, ISO date → count */
  daily: Record<string, number>;
  topEmojis: Array<{ emoji: string; count: number }>;
  topWords: Array<{ word: string; count: number }>;
  topPhrases: Array<{ phrase: string; count: number }>;
  longestStreakDays: number;
  longestStreak: { start: string; end: string } | null;
  busiestDay: { date: string; count: number } | null;
  /** biggest single-person run of consecutive messages */
  burstRecord: { participantId: string; count: number; startId: number } | null;
  longestConversationId: number | null;
  /** messages that got the most laughs/reactions/replies — quote candidates */
  hotMessages: Array<{ id: number; score: number; laughs: number; reactions: number }>;
  kinds: Record<string, number>;
  activeDayCount: number;
  computedAt: number;
}

/* ─────────────── Layer 3: AI interpretation ─────────────── */

/** Every claim the model makes is tagged so the UI can label it honestly. */
export type Basis = "fact" | "interpretation" | "entertainment";

export interface Evidence {
  /** message ids from ParsedChat — rendered by looking up the real message */
  messageIds: number[];
  /** short explanation of why these messages support the claim */
  note: string;
}

export interface Ranking {
  key: string; // e.g. "main_character"
  title: string;
  winners: string[]; // participant ids (multiple allowed)
  explanation: string;
  evidence: Evidence[];
  /** optional deterministic stat backing, e.g. "412 messages, 31% of chat" */
  statLine?: string;
  confidence: "low" | "medium" | "high";
}

export interface PersonProfile {
  participantId: string;
  headline: string;
  energy: string;
  communicationStyle: string;
  humorStyle: string;
  vocabulary: string[];
  habits: string[];
  strengths: string[];
  funnyWeaknesses: string[];
  signatureBehavior: string;
  groupRole: string;
  howTheyInteract: string;
  signaturePhrases: string[];
  iconicMessageIds: number[];
  evidence: Evidence[];
}

export type RoastIntensity = "friendly" | "savage" | "unhinged";

export interface Roast {
  participantId: string;
  intensity: RoastIntensity;
  lines: Array<{ text: string; evidence?: Evidence }>;
}

export type MomentCategory =
  | "funniest"
  | "embarrassing"
  | "plot_twist"
  | "random"
  | "unnecessary_argument"
  | "legendary_message"
  | "misunderstanding"
  | "chaotic"
  | "comeback"
  | "out_of_pocket"
  | "awkward";

export interface Moment {
  category: MomentCategory;
  title: string;
  explanation: string;
  /** contiguous message id range, resolved from the real chat */
  startId: number;
  endId: number;
  highlightIds: number[];
  comedyRating: number; // 1–10, playful
}

export interface QuoteExhibit {
  messageId: number;
  category: string;
  context: string;
  comedyScore: number; // 1–10
}

export interface Trial {
  defendantId: string;
  charge: string;
  evidence: Evidence[];
  prosecution: string;
  defense: string;
  verdict: "guilty" | "not_guilty" | "hung_jury";
  sentence: string;
}

export interface MostLikely {
  question: string;
  participantId: string;
  reasoning: string;
  evidence?: Evidence;
}

export interface Compatibility {
  a: string;
  b: string;
  /** playful estimate, never presented as a measurement */
  score: number;
  humor: string;
  style: string;
  summary: string;
}

export interface GroupDynamics {
  summary: string;
  groupPersonality: string;
  insideJokes: Array<{ name: string; explanation: string; participants: string[]; evidence: Evidence[] }>;
  moodShifters: Array<{ participantId: string; how: string; evidence: Evidence[] }>;
  frequentDisagreements: Array<{ a: string; b: string; about: string; evidence: Evidence[] }>;
  overlooked: Array<{ participantId: string; note: string }>;
}

export interface CaseAnalysis {
  model: string;
  generatedAt: number;
  /** how much of the chat the model actually saw */
  coverage: { messagesSampled: number; chunks: number; totalMessages: number };
  dynamics?: GroupDynamics;
  profiles: PersonProfile[];
  rankings: Ranking[];
  moments: Moment[];
  quotes: QuoteExhibit[];
  roasts: Roast[];
  trials: Trial[];
  mostLikely: MostLikely[];
  compatibility: Compatibility[];
}

/* ─────────────── The case (one uploaded chat) ─────────────── */

export type CaseStatus = "imported" | "stats_ready" | "analyzing" | "analyzed" | "error";

export interface CaseFile {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  status: CaseStatus;
  /** demo cases are seeded sample data and must be labeled as such everywhere */
  isDemo: boolean;
  source: { platform: Platform; fileName?: string; bytes?: number };
  chat: ParsedChat;
  stats?: ChatStats;
  analysis?: CaseAnalysis;
  /** saved Investigator Q&A for this case */
  investigations?: Investigation[];
  error?: string;
}

export interface Investigation {
  question: string;
  answer: string;
  /** ids sent as excerpts (for showing receipts) */
  excerptIds: number[];
  mode: "ai" | "search";
  at: number;
}

/** Lightweight index row so we can list cases without loading every chat. */
export interface CaseSummary {
  id: string;
  title: string;
  createdAt: number;
  status: CaseStatus;
  isDemo: boolean;
  platform: Platform;
  messageCount: number;
  participantCount: number;
}
