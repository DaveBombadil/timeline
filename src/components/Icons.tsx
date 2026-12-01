import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };

const base = (size: number): SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  focusable: false,
});

export const Check = ({ size = 16, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M4.5 12.5l5 5 10-11" /></svg>
);

export const Plus = ({ size = 16, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M12 5v14M5 12h14" /></svg>
);

export const X = ({ size = 18, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M6 6l12 12M18 6L6 18" /></svg>
);

export const Upload = ({ size = 16, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M12 16V4M7 9l5-5 5 5" />
    <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
  </svg>
);

export const Download = ({ size = 16, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M12 4v12M7 11l5 5 5-5" />
    <path d="M4 20h16" />
  </svg>
);

export const Reset = ({ size = 16, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M3 12a9 9 0 1 0 3-6.7" />
    <path d="M3 4v5h5" />
  </svg>
);

export const Calendar = ({ size = 16, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <rect x="3.5" y="5" width="17" height="16" rx="2" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </svg>
);

export const Trash = ({ size = 16, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
  </svg>
);

export const Warning = ({ size = 16, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M12 4l9 16H3z" /><path d="M12 10v4.5M12 17.6v.4" />
  </svg>
);

export const Link = ({ size = 14, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1" />
    <path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1" />
  </svg>
);

/** Lucide "share" (https://lucide.dev/icons/share) — the standard share glyph. */
export const Share = ({ size = 16, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M12 2v13" />
    <path d="m16 6-4-4-4 4" />
    <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
  </svg>
);

export const Chevron = ({ size = 16, ...p }: P) => (
  <svg {...base(size)} {...p}><path d="M6 9l6 6 6-6" /></svg>
);

export const Lock = ({ size = 14, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <rect x="5" y="10.5" width="14" height="10" rx="2" />
    <path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3" />
  </svg>
);

export const Pencil = ({ size = 15, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M4 20h4l10-10-4-4L4 16z" /><path d="M13.5 6.5l4 4" />
  </svg>
);

export const Timeline = ({ size = 18, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M4 5v14h16" />
    <rect x="6.5" y="7.2" width="7" height="3" rx="1.5" />
    <rect x="10.5" y="12.2" width="8" height="3" rx="1.5" />
    <rect x="7.5" y="17.2" width="5" height="2.4" rx="1.2" />
  </svg>
);

export const ListIcon = ({ size = 18, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M9 6.5h11M9 12h11M9 17.5h11" />
    <path d="M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" strokeWidth="2.4" />
  </svg>
);

export const More = ({ size = 18, ...p }: P) => (
  <svg {...base(size)} {...p}>
    <path d="M5.5 12h.01M12 12h.01M18.5 12h.01" strokeWidth="2.6" />
  </svg>
);

