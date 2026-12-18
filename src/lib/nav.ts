export const SECTIONS = [
  { key: "overview", label: "Overview", href: "/dossier/overview", blurb: "The whole case on one page." },
  { key: "people", label: "People", href: "/dossier/people", blurb: "Suspect profiles. Everyone gets one." },
  { key: "rankings", label: "Rankings", href: "/dossier/rankings", blurb: "Superlatives nobody asked for." },
  { key: "drama", label: "Drama", href: "/dossier/drama", blurb: "Arguments, plot twists, crimes." },
  { key: "stats", label: "Statistics", href: "/dossier/stats", blurb: "Cold numbers. No opinions." },
  { key: "quotes", label: "Quote Museum", href: "/dossier/quotes", blurb: "Real messages, preserved forever." },
  { key: "courtroom", label: "Courtroom", href: "/dossier/courtroom", blurb: "The group chat stands trial." },
  { key: "wrapped", label: "Wrapped", href: "/dossier/wrapped", blurb: "The recap. Built to be screenshotted." },
  { key: "investigator", label: "Investigator", href: "/dossier/investigator", blurb: "Ask anything. Get receipts." },
] as const;

export type SectionKey = (typeof SECTIONS)[number]["key"];
