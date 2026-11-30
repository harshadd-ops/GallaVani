/** Minimal stroke icons (24px grid, currentColor). Kept inline so the app works offline. */
type P = { className?: string; size?: number; strokeWidth?: number };

const base = ({ size = 22, strokeWidth = 2, className = "" }: P) => ({
  width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth,
  strokeLinecap: "round" as const, strokeLinejoin: "round" as const, className, "aria-hidden": true,
});

export const MicIcon = (p: P) => (<svg {...base(p)}><rect x="9" y="2.5" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3.5" /></svg>);
export const BookIcon = (p: P) => (<svg {...base(p)}><path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H19v15H5.5A1.5 1.5 0 0 0 4 19.5z" /><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H19v-3M8 7h7M8 10.5h5" /></svg>);
export const ClockIcon = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>);
export const MenuIcon = (p: P) => (<svg {...base(p)}><path d="M4 6h16M4 12h16M4 18h16" /></svg>);
export const CounterIcon = (p: P) => (<svg {...base(p)}><path d="M3 10h18M5 10v10h14V10M3 10l2-6h14l2 6" /><path d="M9 20v-5h6v5" /></svg>);
export const CheckIcon = (p: P) => (<svg {...base(p)}><path d="M4.5 12.5l5 5 10-11" /></svg>);
export const XIcon = (p: P) => (<svg {...base(p)}><path d="M6 6l12 12M18 6L6 18" /></svg>);
export const UndoIcon = (p: P) => (<svg {...base(p)}><path d="M9 14L4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></svg>);
export const SendIcon = (p: P) => (<svg {...base(p)}><path d="M21 3L10 14M21 3l-7 18-4-7-7-4z" /></svg>);
export const KeyboardIcon = (p: P) => (<svg {...base(p)}><rect x="2.5" y="6" width="19" height="12" rx="2" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" /></svg>);
export const PlayIcon = (p: P) => (<svg {...base(p)}><path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none" /></svg>);
export const StopIcon = (p: P) => (<svg {...base(p)}><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none" /></svg>);
export const EyeOffIcon = (p: P) => (<svg {...base(p)}><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c5.5 0 9 7 9 7a16 16 0 0 1-3 3.8M6.5 6.6C4.2 8.1 3 12 3 12s3.5 7 9 7a9.6 9.6 0 0 0 4.3-1" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>);
export const EyeIcon = (p: P) => (<svg {...base(p)}><path d="M3 12s3.5-7 9-7 9 7 9 7-3.5 7-9 7-9-7-9-7z" /><circle cx="12" cy="12" r="3" /></svg>);
export const ReceiptIcon = (p: P) => (<svg {...base(p)}><path d="M6 2.5h12v19l-3-2-3 2-3-2-3 2z" /><path d="M9 7.5h6M9 11h6M9 14.5h4" /></svg>);
export const ChevronRight = (p: P) => (<svg {...base(p)}><path d="M9 5l7 7-7 7" /></svg>);
export const ChevronLeft = (p: P) => (<svg {...base(p)}><path d="M15 5l-7 7 7 7" /></svg>);
export const SearchIcon = (p: P) => (<svg {...base(p)}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>);
export const PlusIcon = (p: P) => (<svg {...base(p)}><path d="M12 5v14M5 12h14" /></svg>);
export const BagIcon = (p: P) => (<svg {...base(p)}><path d="M5 8h14l-1 13H6z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>);
export const SpeakerIcon = (p: P) => (<svg {...base(p)}><path d="M4 9.5h3.5L12 5v14l-4.5-4.5H4z" /><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" /></svg>);
export const NoiseIcon = (p: P) => (<svg {...base(p)}><path d="M3 12h2M7 8v8M11 5v14M15 8v8M19 10.5v3M21 12h0" /></svg>);
export const ShieldIcon = (p: P) => (<svg {...base(p)}><path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></svg>);
export const DownloadIcon = (p: P) => (<svg {...base(p)}><path d="M12 3.5v12M7 11l5 5 5-5M4.5 20.5h15" /></svg>);
export const ResetIcon = (p: P) => (<svg {...base(p)}><path d="M4 4v6h6" /><path d="M5.5 15a7.5 7.5 0 1 0 1.8-7.8L4 10" /></svg>);
export const ChartIcon = (p: P) => (<svg {...base(p)}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>);
export const InfoIcon = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.5h.01" /></svg>);
export const TrashIcon = (p: P) => (<svg {...base(p)}><path d="M4 6.5h16M9.5 6.5V4h5v2.5M6 6.5l1 14h10l1-14" /></svg>);
export const PhoneIcon = (p: P) => (<svg {...base(p)}><path d="M5 3.5h3.5l1.5 4.5-2.2 1.4a12 12 0 0 0 6.8 6.8l1.4-2.2 4.5 1.5V19a2 2 0 0 1-2 2A16.5 16.5 0 0 1 3 5.5a2 2 0 0 1 2-2z" /></svg>);
export const GlobeIcon = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" /></svg>);
export const UserIcon = (p: P) => (<svg {...base(p)}><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20a7 7 0 0 1 14 0" /></svg>);
export const WhatsAppIcon = (p: P) => (<svg {...base(p)}><path d="M4 20l1.3-4A8 8 0 1 1 8 18.8z" /><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-2-2l.8-1-1-2z" fill="currentColor" strokeWidth="1" /></svg>);
