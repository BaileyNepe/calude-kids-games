import type { ReactNode } from 'react';

const draw = (children: ReactNode, box = 24): ReactNode => (
  <svg className="icon" viewBox={`0 0 ${box} ${box}`} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export const Icon = {
  coin: () => (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill="#e39a00" />
      <circle cx="12" cy="11.2" r="10" fill="#ffd23e" />
      <circle cx="12" cy="11.2" r="7.2" fill="#ffe788" />
      <path d="M12 6.4l1.5 3 3.3.5-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.5z" fill="#e39a00" />
    </svg>
  ),
  cat: () => draw(<path d="M4 20V5l4.5 3.6h7L20 5v15c-2 1.4-5 2-8 2s-6-.6-8-2zM9 14v.4M15 14v.4M10.5 17.6c1 .7 2 .7 3 0" />),
  shirt: () => draw(<path d="M8.5 4L3 7.5l2.4 4.3L7.5 11v9h9v-9l2.1.8L21 7.5 15.5 4a3.6 3.6 0 0 1-7 0z" />),
  leap: () => draw(<path d="M3 18C6 8 14 5 20 10M20 4v6h-6" />),
  smile: () => draw(<><circle cx="12" cy="12" r="9" /><path d="M8.2 14c1.8 3 5.8 3 7.6 0M9 9.5v.2M15 9.5v.2" /></>),
  pals: () => draw(<><circle cx="8" cy="8" r="3.4" /><circle cx="17" cy="9" r="2.8" /><path d="M2.5 19.5c.4-3.8 2.6-5.7 5.5-5.7s5.1 1.9 5.5 5.7M16 14.6c3-.4 5.1 1.3 5.5 4.6" /></>),
  talk: () => draw(<><path d="M12 4c5 0 9 3.1 9 7.2s-4 7.2-9 7.2c-1 0-2-.1-2.9-.4L4.5 20.5l1-3.9C3.9 15.3 3 13.3 3 11.2 3 7.1 7 4 12 4z" /><path d="M8 11.3v.1M12 11.3v.1M16 11.3v.1" /></>),
  map: () => draw(<path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5L15 20l-6-2.5L3 20zM9 4v13.5M15 6.5V20" />),
  lock: () => draw(<><rect x="5" y="11" width="14" height="9.5" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>),
  chart: () => draw(<path d="M4 20h16M6.5 16v-3M12 16V5M17.5 16V9" />),
  gear: () => draw(<><path d="M4 7h9M18 7h2M4 17h2M11 17h9" /><circle cx="15.5" cy="7" r="2.5" /><circle cx="8.5" cy="17" r="2.5" /></>),
  home: () => draw(<path d="M10 5l-7 7 7 7M4 12h17" />),
  bulb: () => draw(<path d="M9 18h6M10 21.5h4M8.5 14.5a6 6 0 1 1 7 0c-.6.5-.9 1.1-.9 1.8v.2H9.4v-.2c0-.7-.3-1.3-.9-1.8z" />),
  speaker: () => draw(<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />),
  undo: () => draw(<path d="M8 5L4 9l4 4M4.5 9H14a5.5 5.5 0 0 1 0 11h-3" />),
  empty: () => draw(<path d="M5 7h14M10 4h4M7 7l1 13h8l1-13" />),
  back: () => draw(<path d="M9 5h12v14H9l-6-7zM12.5 9.5l5 5M17.5 9.5l-5 5" />),
  fraction: () => draw(<><rect x="8" y="2.5" width="8" height="7" rx="1.5" /><path d="M4 12.5h16" /><rect x="8" y="15.5" width="8" height="7" rx="1.5" /></>, 25),
  search: () => draw(<><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" /></>),
  close: () => draw(<path d="M6 6l12 12M18 6L6 18" />),
  up: () => draw(<path d="M12 19V5M6 11l6-6 6 6" />),
  down: () => draw(<path d="M12 5v14M6 13l6 6 6-6" />),
  left: () => draw(<path d="M19 12H5M11 6l-6 6 6 6" />),
  right: () => draw(<path d="M5 12h14M13 6l6 6-6 6" />),
  tick: () => draw(<path d="M5 12.5l5 5 9.5-11" />),
  chest: () => (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 10c0-4 2-6 5-6h8c3 0 5 2 5 6v9H3z" fill="currentColor" />
      <path d="M3 11h18" stroke="#fff" strokeWidth="1.6" />
      <rect x="10" y="9" width="4" height="5" rx="1" fill="#fff" />
    </svg>
  ),
};
