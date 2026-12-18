/**
 * SAMPLE DATA — a fictional friend group. Every name and message here is
 * invented for demo mode. It is rendered as a WhatsApp export and fed
 * through the real parser + stats engine, so demo numbers are real counts
 * of this fake chat.
 */

type Line = [who: string, text: string, gapMin?: number];
interface Scene {
  /** days after 2025-01-04 */
  day: number;
  /** start time, 24h "HH:MM" */
  at: string;
  lines: Line[];
}

const SCENES: Scene[] = [
  {
    day: 0,
    at: "21:12",
    lines: [
      ["Maya", "ok new year new us. group trip. this year. no excuses"],
      ["Maya", "i've already made a pinterest board"],
      ["Maya", "it has 214 pins"],
      ["Maya", "some of them are just vibes but still"],
      ["Priya", "I love this energy. Where are we thinking?", 3],
      ["Maya", "lisbon. or iceland. or a cabin. or lisbon in a cabin"],
      ["Jonah", "lisbon in a cabin is just a hostel with extra steps", 2],
      ["Priya", "😂😂"],
      ["Maya", "JONAH this is a safe space"],
      ["Jonah", "it was a safe space until you said 214 pins"],
      ["Theo", "k", 18],
      ["Maya", "k??? THEO THAT'S IT??"],
      ["Theo", "lisbon is fine"],
      ["Maya", "finally some participation"],
      ["Priya", "Let's do a poll so everyone feels heard"],
      ["Jonah", "priya runs this chat like a hostage negotiation"],
      ["Priya", "And yet you all keep coming out alive"],
      ["Jonah", "LMAO ok fair"],
    ],
  },
  {
    day: 2,
    at: "23:48",
    lines: [
      ["Maya", "ok random question"],
      ["Maya", "do you think pigeons know they're pigeons"],
      ["Maya", "like do they have a word for it"],
      ["Maya", "no wait hear me out"],
      ["Maya", "what if they think WE are the pigeons"],
      ["Jonah", "maya it's midnight why are you like this", 4],
      ["Maya", "the brain does not have an off switch jonah"],
      ["Jonah", "it clearly has an on switch that's stuck"],
      ["Priya", "Lol go to sleep both of you", 6],
      ["Maya", "can't. pigeons."],
      ["Theo", "they don't", 40],
      ["Maya", "THEO WHY ARE YOU AWAKE"],
      ["Theo", "pigeons"],
      ["Jonah", "💀💀💀"],
      ["Priya", "Theo with the comeback of the year and it's January 6th 😭"],
    ],
  },
  {
    day: 9,
    at: "18:30",
    lines: [
      ["Priya", "Hey everyone, how is everyone doing this week? Genuinely asking"],
      ["Maya", "honestly? a lot. work is chaos. my boss called a meeting about meetings"],
      ["Priya", "That sounds exhausting. Are you ok?"],
      ["Maya", "i'm ok i think. i just need to vent for like 10 messages"],
      ["Maya", "so basically"],
      ["Maya", "he scheduled it for 4:55pm on a friday"],
      ["Maya", "and the agenda was 'alignment'"],
      ["Maya", "aligned with WHAT"],
      ["Maya", "i aligned my soul with the exit"],
      ["Jonah", "the exit was the only thing on the agenda that made sense", 5],
      ["Maya", "LMAO exactly"],
      ["Priya", "You're allowed to set boundaries at work. Proud of you for even surviving that"],
      ["Theo", "quit", 25],
      ["Maya", "theo i cannot just QUIT"],
      ["Theo", "ok"],
      ["Jonah", "theo's career advice is just one word and a door"],
      ["Priya", "Hahaha"],
    ],
  },
  {
    day: 15,
    at: "14:02",
    lines: [
      ["Jonah", "hot take: cereal is soup"],
      ["Priya", "No."],
      ["Maya", "absolutely not"],
      ["Jonah", "it's a liquid with stuff in it. served in a bowl. eaten with a spoon. soup."],
      ["Maya", "by that logic a swimming pool with a guy in it is soup"],
      ["Jonah", "and you're telling me it isn't"],
      ["Priya", "I'm muting this chat"],
      ["Maya", "NO PRIYA DON'T LEAVE ME WITH HIM"],
      ["Jonah", "the guy in the pool is the crouton"],
      ["Maya", "😭😭😭"],
      ["Priya", "Ok that one got me 😂"],
      ["Jonah", "thank you i'll be here all week"],
      ["Theo", "cereal is not soup", 50],
      ["Jonah", "theo comes back an hour later to file a one line appeal"],
      ["Maya", "THE COURT HAS SPOKEN"],
      ["Jonah", "the court is one guy who says 'k'"],
      ["Priya", "Lmaooo"],
    ],
  },
  {
    day: 21,
    at: "20:15",
    lines: [
      ["Sam", "yo whats up guys"],
      ["Maya", "SAM?????"],
      ["Jonah", "he lives"],
      ["Priya", "Sam!! We missed you! How have you been?"],
      ["Maya", "sam we haven't heard from you since DECEMBER"],
      ["Sam", "been busy lol"],
      ["Jonah", "busy doing what, witness protection"],
      ["Sam", "anyway did anyone see the game last night"],
      ["Maya", "sam we are planning a TRIP. read up"],
      ["Sam", "oh nice where", 12],
      ["Maya", "it's in the chat. 300 messages up"],
      ["Sam", "ok ill read it later"],
      ["Jonah", "he will not read it later"],
      ["Priya", "Sam, we're thinking Lisbon in May. Does that work?"],
      ["Sam", "prob", 90],
    ],
  },
  {
    day: 22,
    at: "09:40",
    lines: [
      ["Priya", "Ok I made a doc with flight options, budget and a rough itinerary"],
      ["Priya", "Please everyone add your dates by Friday ❤️"],
      ["Maya", "PRIYA YOU ANGEL"],
      ["Maya", "i added mine. also i added a section called 'vibes'"],
      ["Priya", "I saw. It's 3 pages."],
      ["Maya", "the vibes are extensive"],
      ["Jonah", "i added mine and also a section called 'maya's vibes rebuttal'"],
      ["Maya", "you're banned from the doc"],
      ["Jonah", "you can't ban me from a google doc maya this isn't the colosseum"],
      ["Theo", "added", 300],
      ["Priya", "Thank you Theo 🙏"],
      ["Priya", "Sam?"],
      ["Priya", "Sam??", 600],
    ],
  },
  {
    day: 30,
    at: "22:05",
    lines: [
      ["Maya", "unrelated but i think i'm going to start a podcast"],
      ["Jonah", "you already have one. it's this group chat"],
      ["Priya", "😂😂😂"],
      ["Maya", "WOW"],
      ["Maya", "ok but genuinely what would it be about"],
      ["Jonah", "episode 1: pigeons. episode 2: alignment meetings. episode 3: 214 pins"],
      ["Maya", "that's actually a great lineup"],
      ["Maya", "wait"],
      ["Maya", "was that a roast or a pitch"],
      ["Jonah", "yes"],
      ["Theo", "both", 20],
      ["Maya", "THEO TWO WORDS IN ONE WEEK??"],
      ["Theo", "one word"],
      ["Maya", "it's the principle"],
    ],
  },
  {
    day: 37,
    at: "19:20",
    lines: [
      ["Maya", "ok so i need everyone's honest opinion"],
      ["Maya", "should i text him back"],
      ["Priya", "Who?"],
      ["Maya", "the guy from the climbing gym"],
      ["Maya", "he said 'haha nice' to my 4 paragraph message"],
      ["Jonah", "4 paragraphs to a guy you met on a wall"],
      ["Maya", "it was a VERY tall wall"],
      ["Priya", "Honestly, if he isn't matching your energy, you deserve someone who does"],
      ["Maya", "ok but what if he's just a dry texter"],
      ["Maya", "like theo"],
      ["Maya", "theo is a dry texter and we love him"],
      ["Theo", "i'm not a dry texter", 15],
      ["Jonah", "theo said that in 5 words which is his yearly allowance"],
      ["Maya", "THEO"],
      ["Priya", "Lmao Theo you literally replied 'k' to the trip"],
      ["Theo", "k was correct"],
      ["Jonah", "the man has never been wrong because he has never said enough to be wrong"],
      ["Maya", "😭😭 that's so real"],
      ["Priya", "Maya, back to you. Do you WANT to text him?"],
      ["Maya", "yes"],
      ["Maya", "no"],
      ["Maya", "maybe"],
      ["Maya", "i'll overthink it for 3 days and then decide"],
      ["Priya", "That's the healthiest thing you've said all month"],
    ],
  },
  {
    day: 44,
    at: "16:45",
    lines: [
      ["Jonah", "who ate my leftovers at priya's"],
      ["Priya", "Not me. I'm a host, not a thief."],
      ["Maya", "i would NEVER"],
      ["Jonah", "maya your instagram story was literally a pad thai"],
      ["Maya", "that was a DIFFERENT pad thai"],
      ["Jonah", "same container. same fork. same crime."],
      ["Maya", "ok it might have been the same pad thai"],
      ["Jonah", "THE AUDACITY"],
      ["Maya", "it was in the fridge for 2 days jonah i thought it was abandoned"],
      ["Jonah", "it was MARINATING"],
      ["Priya", "Leftover pad thai does not marinate Jonah"],
      ["Jonah", "priya whose side are you on"],
      ["Priya", "The side of food safety"],
      ["Theo", "i ate it", 35],
      ["Maya", "WHAT"],
      ["Jonah", "WHAT"],
      ["Priya", "THEO 😭"],
      ["Theo", "maya ate the other one"],
      ["Maya", "so it WAS a different pad thai i'm INNOCENT"],
      ["Jonah", "you're both going to prison"],
    ],
  },
  {
    day: 52,
    at: "12:10",
    lines: [
      ["Priya", "Flights are going up. Can everyone confirm by tonight?"],
      ["Maya", "confirmed!!! booking now"],
      ["Jonah", "confirmed"],
      ["Theo", "confirmed"],
      ["Priya", "Sam?"],
      ["Jonah", "sam's read receipts are on and that's the scariest part"],
      ["Maya", "sam we can SEE YOU"],
      ["Priya", "Sam, no pressure, but we need to know by 9"],
      ["Sam", "yo sorry just saw this", 420],
      ["Sam", "whats the date again"],
      ["Priya", "May 14-19. It's pinned. And in the doc. And I sent it 4 times."],
      ["Sam", "ah ok"],
      ["Sam", "i think i have a wedding that weekend"],
      ["Maya", "SAM"],
      ["Jonah", "sam has had a wedding every weekend since 2021"],
      ["Priya", "Hahaha"],
      ["Sam", "ill try to make it work"],
    ],
  },
  {
    day: 60,
    at: "00:31",
    lines: [
      ["Maya", "can't sleep. thinking about how ancient romans never saw a lemon"],
      ["Maya", "wait is that true"],
      ["Maya", "no they had lemons. never mind"],
      ["Maya", "ok what about the fact that we're all just meat that learned to worry"],
      ["Jonah", "maya the 1am philosophy hotline is closed", 10],
      ["Maya", "you answered tho"],
      ["Jonah", "i am the hotline"],
      ["Maya", "lmaooo"],
      ["Priya", "Both of you. Bed. Now.", 30],
      ["Jonah", "yes mom"],
    ],
  },
  {
    day: 71,
    at: "19:00",
    lines: [
      ["Jonah", "new rule: whoever sends the most messages this month pays for the first dinner in lisbon"],
      ["Maya", "that's targeted harassment"],
      ["Jonah", "it's a tax"],
      ["Priya", "I'm honestly fine with this rule"],
      ["Maya", "PRIYA???"],
      ["Priya", "It's fair! It's math!"],
      ["Maya", "ok then i'll just stop texting"],
      ["Maya", "watch"],
      ["Maya", "starting now"],
      ["Maya", "ok starting NOW"],
      ["Jonah", "she lasted 0 seconds"],
      ["Priya", "😂😂😂😂"],
      ["Theo", "dinner's on maya", 22],
      ["Maya", "theo i will remember this"],
      ["Theo", "ok"],
    ],
  },
  {
    day: 80,
    at: "15:30",
    lines: [
      ["Priya", "Can I say something kind of serious for a second?"],
      ["Jonah", "of course"],
      ["Maya", "always"],
      ["Priya", "I've been feeling a bit like I'm the only one planning stuff, and it's a lot sometimes"],
      ["Priya", "Not mad, just wanted to say it"],
      ["Maya", "priya i'm so sorry. you're right. you carry us"],
      ["Jonah", "real. we'd be in a ditch without you. a lisbon ditch"],
      ["Theo", "i'll book the airport transfer", 8],
      ["Priya", "Wait really?"],
      ["Theo", "yes. done"],
      ["Maya", "THEO ACTUALLY DID A THING"],
      ["Jonah", "the quiet ones always come through in the third act"],
      ["Priya", "Thank you guys ❤️ that means a lot"],
      ["Sam", "i can do the restaurant list", 200],
      ["Maya", "SAM???"],
      ["Jonah", "sam you understood the assignment for the first time in recorded history"],
      ["Priya", "Love you all 🫂"],
    ],
  },
  {
    day: 96,
    at: "22:20",
    lines: [
      ["Jonah", "update: sam's restaurant list is one restaurant"],
      ["Sam", "its a really good restaurant"],
      ["Maya", "SAM IT'S A NANDO'S"],
      ["Sam", "a portuguese nandos tho"],
      ["Jonah", "he's not wrong technically"],
      ["Priya", "Hahahaha I'm crying"],
      ["Maya", "i'm making a new list. it'll be short. 30 places max"],
      ["Jonah", "maya's 'short' list will have a table of contents"],
      ["Maya", "and an appendix. and you'll LIKE IT"],
      ["Theo", "nandos is fine", 45],
      ["Maya", "THEO NO"],
      ["Sam", "theo gets it"],
      ["Jonah", "theo and sam forming an alliance of men who say three words a month"],
      ["Priya", "The quiet coalition 😂"],
    ],
  },
  {
    day: 120,
    at: "08:05",
    lines: [
      ["Priya", "LISBON IN ONE WEEK 🇵🇹"],
      ["Maya", "AAAAAAAAAA"],
      ["Maya", "i packed already"],
      ["Maya", "i've packed 3 times"],
      ["Maya", "the suitcase has a suitcase"],
      ["Jonah", "the suitcase has a podcast"],
      ["Maya", "LMAO"],
      ["Sam", "wait is it next week", 60],
      ["Priya", "Sam."],
      ["Jonah", "SAM"],
      ["Maya", "SAM I WILL DRIVE TO YOUR HOUSE"],
      ["Sam", "jk jk im ready"],
      ["Sam", "mostly"],
      ["Theo", "see you all at the airport", 30],
      ["Jonah", "theo said 6 words. something big is happening"],
      ["Priya", "Love this group ❤️"],
    ],
  },
];

const BASE = new Date(2025, 0, 4).getTime();

/** Deterministic pseudo-random so the demo is identical on every device. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

function fmt(ts: number) {
  const d = new Date(ts);
  let h = d.getHours();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${d.getMonth() + 1}/${d.getDate()}/${String(d.getFullYear()).slice(2)}, ${h}:${String(d.getMinutes()).padStart(2, "0")} ${ampm}`;
}

/** The demo chat as a WhatsApp Android-style export. */
export function demoChatText(): string {
  const r = rng(42);
  const out: string[] = [`${fmt(BASE)} - Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them.`, `${fmt(BASE + 60000)} - Priya created group "lisbon or bust 🇵🇹"`];
  for (const s of SCENES) {
    const [hh, mm] = s.at.split(":").map(Number);
    let t = BASE + s.day * 864e5 + (hh * 60 + mm) * 60000;
    for (const [who, text, gap] of s.lines) {
      t += (gap ?? (r() < 0.7 ? 0 : 1)) * 60000;
      out.push(`${fmt(t)} - ${who}: ${text}`);
    }
  }
  return out.join("\n");
}
