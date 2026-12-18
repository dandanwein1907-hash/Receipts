/** Text utilities shared by stats, retrieval and the AI excerpt builder. */

const seg = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
const PICTO = /\p{Extended_Pictographic}/u;

export function extractEmojis(text: string): string[] {
  if (!PICTO.test(text)) return [];
  const out: string[] = [];
  if (seg) {
    for (const { segment } of seg.segment(text)) if (PICTO.test(segment)) out.push(segment.replace(/[\u{1F3FB}-\u{1F3FF}]/gu, ""));
  } else {
    for (const m of text.matchAll(/\p{Extended_Pictographic}/gu)) out.push(m[0]);
  }
  return out;
}

export const STOPWORDS = new Set(
  (
    "a an the and or but if then so to of in on at by for with from up down out over under again further once here there when where why how all any both each few more most other some such no nor not only own same than too very s t can will just don should now i me my myself we our ours ourselves you your yours yourself yourselves he him his himself she her hers herself it its itself they them their theirs themselves what which who whom this that these those am is are was were be been being have has had having do does did doing would could ought i'm you're he's she's it's we're they're i've you've we've they've i'd you'd he'd she'd we'd they'd i'll you'll he'll she'll we'll they'll isn't aren't wasn't weren't hasn't haven't hadn't doesn't don't didn't won't wouldn't shan't shouldn't can't cannot couldn't mustn't let's that's who's what's here's there's when's where's why's how's im u ur its dont cant didnt wont thats yeah yes ok okay oh also like get got go going one really much well even still back know think want need make see say said gonna wanna lets would'nt about just thing things actually " +
    // Hebrew
    "של את על עם זה זאת זו אני אתה את הוא היא אנחנו אתם אתן הם הן לא כן גם רק מה מי איך למה כי אבל או אם יש אין כל עוד כבר פה שם היה היתה הייתי להיות אז ככה כמו טוב בסדר אוקיי סתם ממש יותר פשוט עכשיו כאן אותו אותה אותי אותך לי לך לו לה לנו להם שלי שלך שלו שלה שלנו הזה הזאת זה מה שזה אחד אחת כאילו נו יאללה וגם אבל או עם בלי"
  ).split(" "),
);

/** Chat filler that's still worth showing in "signature phrases" but not top words. */
export const FILLER = new Set(["lol", "lmao", "haha", "hahaha", "omg", "bro", "dude", "lmfao", "xd", "fr", "ngl", "tbh", "idk", "rn", "k", "kk", "ya", "yea", "yeh", "nah"]);

const WORD = /[\p{L}][\p{L}\p{N}'’]*/gu;

export function tokens(text: string): string[] {
  return (text.toLowerCase().match(WORD) ?? []).map((w) => w.replace(/’/g, "'"));
}

export function wordCount(text: string): number {
  return (text.match(WORD) ?? []).length;
}

export const LAUGH = /\b(l+o+l+|lmf?a+o+|ha(ha)+h?|he(he)+|ja(ja)+|kk{3,}|rofl|💀|😂|🤣|😭|dead|i'm crying|im crying|crying)\b|💀|😂|🤣|😭|ח{3,}|ההה+|מתתי|אני מת|אני מתה|קורע|קרעת/i;
export const DISAGREE = /\b(no+|nope|wrong|actually|not true|that's not|thats not|disagree|you're wrong|ur wrong|bro what|what\?|be serious|cap|stop lying|absolutely not|hell no|nah)\b|לא נכון|ממש לא|מה פתאום|בכלל לא|אתה טועה|את טועה|שטויות|על מה אתה מדבר|על מה את מדברת|די נו|חלאס/i;
export const HEDGE = /\b(maybe|idk|i guess|i think|probably|not sure|kinda|sort of|perhaps|possibly|overthinking|what if|wait)\b|אולי|נראה לי|לא בטוח|לא בטוחה|אני חושב|אני חושבת|רגע|מה אם/i;
export const APOLOGY = /\b(sorry|sry|my bad|apologies|oops|mb)\b|סליחה|סורי|מצטער|מצטערת|אשמתי|טעות שלי/i;
export const CONFUSED = /\b(what\?+|huh|wdym|what do you mean|i don't get it|i dont get it|confused|explain|context\?|wait what|\?\?+)|מה זאת אומרת|לא הבנתי|לא מבין|לא מבינה|מה\?+|הא\?|רגע מה/i;
export const SUPPORT = /\b(you got this|proud of you|are you ok|you ok|here for you|that sucks|sending love|i'm sorry|im sorry|hugs|❤️|🫂)|אוהב אותך|אוהבת אותך|גאה בך|גאה בכם|את בסדר|אתה בסדר|אני פה בשבילך|מחבק|מחבקת|חיבוק|באסה/i;

export function isCaps(text: string): boolean {
  const letters = text.replace(/[^\p{L}]/gu, "");
  if (letters.length < 5) return false;
  const upper = letters.replace(/[^\p{Lu}]/gu, "").length;
  return upper / letters.length > 0.8;
}

export function dayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function topN<T extends string>(counts: Map<T, number>, n: number, min = 1) {
  return [...counts.entries()]
    .filter(([, c]) => c >= min)
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, n);
}
