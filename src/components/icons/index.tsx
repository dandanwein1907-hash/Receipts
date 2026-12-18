/**
 * Receipts icon set. Hand-drawn on a 24px grid, 1.5px stroke, square caps —
 * slightly "case file" in feel (folders, tags, stamps) rather than generic UI.
 */
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };

function Base({ size = 20, children, ...rest }: P & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

/** Overview — dossier folder with a tab and a paperclip */
export const IconDossier = (p: P) => (
  <Base {...p}>
    <path d="M3 6.5h6l1.5 2H21V19H3z" />
    <path d="M3 10.5h18" />
    <path d="M16 4v6.5a1.5 1.5 0 0 0 3 0V5.5" />
  </Base>
);

/** People — two mugshot silhouettes with a height chart line */
export const IconSuspects = (p: P) => (
  <Base {...p}>
    <path d="M2.5 20.5h19" />
    <circle cx="8.5" cy="9" r="2.75" />
    <path d="M4 20.5c0-3 2-5 4.5-5s4.5 2 4.5 5" />
    <circle cx="16.5" cy="10" r="2.25" />
    <path d="M14.5 15.6c.6-.4 1.3-.6 2-.6 2.2 0 3.8 1.9 3.8 4.5" />
    <path d="M2.5 4.5h3M2.5 7.5h1.5" />
  </Base>
);

/** Rankings — podium with a star */
export const IconPodium = (p: P) => (
  <Base {...p}>
    <path d="M9 20.5V11h6v9.5M3 20.5V14.5h6M15 16.5h6v4M2 20.5h20" />
    <path d="m12 3.2.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z" />
  </Base>
);

/** Drama — speech bubble cracked by a bolt */
export const IconDrama = (p: P) => (
  <Base {...p}>
    <path d="M4 4.5h16v11H11l-4.5 4v-4H4z" />
    <path d="m13 6.5-2.5 4h3l-2.5 4" />
  </Base>
);

/** Statistics — bars on a ruled baseline with a tally */
export const IconLedger = (p: P) => (
  <Base {...p}>
    <path d="M3 20.5h18" />
    <path d="M6 20.5v-6M10 20.5V8M14 20.5v-9M18 20.5V4" />
  </Base>
);

/** Quote Museum — framed quotation mark on a hook */
export const IconFrame = (p: P) => (
  <Base {...p}>
    <path d="M12 2.5 8 6.5M12 2.5l4 4" />
    <rect x="3.5" y="6.5" width="17" height="14" />
    <path d="M9 11.5c-1 .3-1.5 1.1-1.5 2.2V16h2.5v-2.5H8M15 11.5c-1 .3-1.5 1.1-1.5 2.2V16H16v-2.5h-2" />
  </Base>
);

/** Courtroom — gavel */
export const IconGavel = (p: P) => (
  <Base {...p}>
    <path d="m9.5 4 5.5 5.5M7 6.5 12.5 12M8.25 5.25l5.5 5.5" />
    <path d="m11.5 9-8 8 2 2 8-8" />
    <path d="M13 20.5h8" />
  </Base>
);

/** Wrapped — cassette tape */
export const IconCassette = (p: P) => (
  <Base {...p}>
    <rect x="2.5" y="5.5" width="19" height="13" />
    <circle cx="8.5" cy="11" r="1.75" />
    <circle cx="15.5" cy="11" r="1.75" />
    <path d="M10.25 11h3.5M6.5 18.5l1.5-3h8l1.5 3" />
  </Base>
);

/** Investigator — magnifier over a chat line */
export const IconMagnifier = (p: P) => (
  <Base {...p}>
    <circle cx="10.5" cy="10.5" r="6" />
    <path d="m15 15 6 6" />
    <path d="M7.5 9.5h6M7.5 12h4" />
  </Base>
);

export const IconUpload = (p: P) => (
  <Base {...p}>
    <path d="M12 15.5V3.5M7 8.5l5-5 5 5" />
    <path d="M3.5 14.5v6h17v-6" />
  </Base>
);

/** Receipt with perforated bottom */
export const IconReceipt = (p: P) => (
  <Base {...p}>
    <path d="M5 2.5h14v19l-2.33-1.5-2.34 1.5L12 20l-2.33 1.5L7.33 20 5 21.5z" />
    <path d="M8.5 7h7M8.5 10.5h7M8.5 14h4" />
  </Base>
);

export const IconShield = (p: P) => (
  <Base {...p}>
    <path d="M12 2.5 4 5.5v6c0 4.6 3.4 8.4 8 10 4.6-1.6 8-5.4 8-10v-6z" />
    <path d="m8.5 12 2.5 2.5 4.5-5" />
  </Base>
);

export const IconTrash = (p: P) => (
  <Base {...p}>
    <path d="M3.5 6h17M9 6V3.5h6V6M5.5 6l1 15h11l1-15M10 10v7M14 10v7" />
  </Base>
);

export const IconSpark = (p: P) => (
  <Base {...p}>
    <path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5M5.3 5.3l3 3M15.7 15.7l3 3M18.7 5.3l-3 3M8.3 15.7l-3 3" />
  </Base>
);

export const IconArrowRight = (p: P) => (
  <Base {...p}>
    <path d="M4 12h15M13 6l6 6-6 6" />
  </Base>
);

export const IconClose = (p: P) => (
  <Base {...p}>
    <path d="m5 5 14 14M19 5 5 19" />
  </Base>
);

export const IconMenu = (p: P) => (
  <Base {...p}>
    <path d="M3 7h18M3 12h18M3 17h12" />
  </Base>
);

export const IconFlame = (p: P) => (
  <Base {...p}>
    <path d="M12 21.5c-4 0-6.5-2.6-6.5-6.2 0-3.8 3.2-5.6 3.7-9.8 2.3 1.4 3.8 3.6 3.8 6 1-.7 1.6-1.9 1.7-3.2 2 1.6 3.8 4.2 3.8 7 0 3.6-2.5 6.2-6.5 6.2Z" />
  </Base>
);

export const IconLock = (p: P) => (
  <Base {...p}>
    <rect x="4.5" y="10.5" width="15" height="10" />
    <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
  </Base>
);

export const IconWarning = (p: P) => (
  <Base {...p}>
    <path d="M12 3 2.5 20.5h19z" />
    <path d="M12 10v5M12 17.5v.5" />
  </Base>
);

export const IconFile = (p: P) => (
  <Base {...p}>
    <path d="M5 2.5h9.5l4.5 4.5v14.5H5z" />
    <path d="M14.5 2.5V7H19" />
  </Base>
);

export const IconPaste = (p: P) => (
  <Base {...p}>
    <rect x="5" y="4.5" width="14" height="17" />
    <path d="M9 4.5V2.5h6v2M8.5 10h7M8.5 13.5h7M8.5 17h4" />
  </Base>
);

export const IconShare = (p: P) => (
  <Base {...p}>
    <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" />
    <path d="M5 11.5v9h14v-9" />
  </Base>
);

export const NAV_ICONS = {
  overview: IconDossier,
  people: IconSuspects,
  rankings: IconPodium,
  drama: IconDrama,
  stats: IconLedger,
  quotes: IconFrame,
  courtroom: IconGavel,
  wrapped: IconCassette,
  investigator: IconMagnifier,
} as const;
