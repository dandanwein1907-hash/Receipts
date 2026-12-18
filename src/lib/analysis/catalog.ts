import type { MomentCategory, RoastIntensity } from "@/lib/types";

/** The 18 ranking categories. `signal` hints which deterministic stats back it. */
export const RANKINGS = [
  { key: "main_character", title: "The Main Character", hint: "the chat revolves around them; most replies received, most topics started" },
  { key: "npc", title: "The NPC", hint: "present, predictable, short repeated lines, rarely drives anything" },
  { key: "yapper", title: "The Biggest Yapper", hint: "sheer message volume and bursts" },
  { key: "ghost", title: "The Ghost", hint: "disappears for long stretches then reappears" },
  { key: "comedian", title: "The Comedian", hint: "others laugh right after their messages (laughsCaused)" },
  { key: "instigator", title: "The Professional Instigator", hint: "posts bait, hot takes, stirs people up on purpose" },
  { key: "chaos", title: "The Most Chaotic", hint: "caps, late-night tangents, abrupt pivots" },
  { key: "therapist", title: "The Group Therapist", hint: "check-ins, support, mediation" },
  { key: "overthinker", title: "The Biggest Overthinker", hint: "hedges, what-ifs, debating with themselves" },
  { key: "dry_texter", title: "The Dry Texter", hint: "shortest average messages, 'k', 'ok'" },
  { key: "argument_starter", title: "Starts the Most Arguments", hint: "openers that trigger disagreement" },
  { key: "confused", title: "Never Understands Anything", hint: "asks what's going on, misses context" },
  { key: "attention_seeker", title: "The Biggest Attention Seeker", hint: "demands responses, caps at people, @s" },
  { key: "unpredictable", title: "The Most Unpredictable", hint: "replies that nobody saw coming" },
  { key: "subject_changer", title: "Most Likely to Change the Subject", hint: "'anyway', 'unrelated but', topic pivots" },
  { key: "leader", title: "The Unofficial Group Leader", hint: "organizes, decides, gets things done" },
  { key: "pointless_yapper", title: "Biggest Yapper With No Point", hint: "many messages, little conclusion" },
  { key: "questionable", title: "Sends the Most Questionable Messages", hint: "out-of-pocket, unhinged, 1am philosophy" },
] as const;

export type RankingKey = (typeof RANKINGS)[number]["key"];

export const MOMENT_LABEL: Record<MomentCategory, string> = {
  funniest: "Funniest conversation",
  embarrassing: "Most embarrassing moment",
  plot_twist: "Biggest plot twist",
  random: "Most random conversation",
  unnecessary_argument: "Most unnecessary argument",
  legendary_message: "Most legendary message",
  misunderstanding: "Biggest misunderstanding",
  chaotic: "Most chaotic sequence",
  comeback: "Most unexpected comeback",
  out_of_pocket: "Most out-of-pocket message",
  awkward: "Most awkward moment",
};

export const MOMENT_CATEGORIES = Object.keys(MOMENT_LABEL) as MomentCategory[];

export const INTENSITIES: Array<{ key: RoastIntensity; label: string; blurb: string }> = [
  { key: "friendly", label: "Friendly", blurb: "Grandma-safe. Mostly." },
  { key: "savage", label: "Savage", blurb: "Group-chat-screenshot energy." },
  { key: "unhinged", label: "Absolutely unhinged", blurb: "Still kind underneath. Barely." },
];

export const MOST_LIKELY_QUESTIONS = [
  "Who would survive a zombie apocalypse?",
  "Who would accidentally become famous?",
  "Who would get arrested for something stupid?",
  "Who would disappear without explanation?",
  "Who would become a millionaire?",
  "Who would forget their own birthday?",
];
