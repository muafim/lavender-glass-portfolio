const paths = {
  code: <path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16" />,
  database: <><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/></>,
  table: <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 9v11"/></>,
  network: <><circle cx="12" cy="5" r="3"/><circle cx="5" cy="18" r="3"/><circle cx="19" cy="18" r="3"/><path d="m10 8-4 7m8-7 4 7M8 18h8"/></>,
  chart: <path d="M4 3v17h17M9 15V9m5 6V5m5 10v-3"/>,
  branch: <><circle cx="6" cy="5" r="2.5"/><circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M6 8v8m12-7c0 6-9 2-11 7"/></>,
  cube: <path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10"/>,
  layers: <path d="m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5"/>,
  up: <path d="M12 20V4m-7 7 7-7 7 7"/>,
  down: <path d="M12 4v16m-7-7 7 7 7-7"/>,
  copy: <><rect x="8" y="8" width="13" height="13" rx="3"/><path d="M16 5a2 2 0 0 0-2-2H6a3 3 0 0 0-3 3v8a2 2 0 0 0 2 2"/></>,
  work: <><rect x="2" y="7" width="20" height="14" rx="3"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M2 12q10 4 20 0M12 13v3"/></>,
  school: <path d="M2 9 12 4l10 5-10 5zM6 12v5q6 5 12 0v-5m4-3v7"/>,
  award: <><circle cx="12" cy="9" r="6.5"/><path d="m8 14-2 8 6-3 6 3-2-8M9.5 9l2 2 3-4"/></>,
  arrow: <path d="M5 19 19 5M6 5h13v13" />,
  download: <path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />,
  menu: <path d="M4 8h16M4 16h16" />,
  close: <path d="m5 5 14 14M19 5 5 19" />,
  email: <><rect x="2" y="4.5" width="20" height="15" rx="3"/><path d="m3 6 9 7 9-7"/></>,
  instagram: <><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17 7h.01"/></>,
  linkedin: <><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7.5 10v7m0-10v.1M11.5 10v7m0-4.1c0-3.9 5.5-4.1 5.5-.2V17"/></>,
  github: <path d="M9 21v-3.3c0-.9.2-1.4.7-2-3.3-.4-6.3-1.4-6.3-6.3 0-1.4.5-2.6 1.4-3.5-.3-1-.3-2.1.1-3.3 1.4-.2 3 .8 4 1.4a14 14 0 0 1 6.2 0c1-.6 2.6-1.6 4-1.4.4 1.2.4 2.3.1 3.3.9.9 1.4 2.1 1.4 3.5 0 4.9-3 5.9-6.3 6.3.5.6.7 1.1.7 2V21M9 19c-4.8 1.6-4.4-2.4-7-2.8"/>,
  image: <><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="2"/><path d="m4 18 5-5 3 3 5-6 4 5"/></>,
};
export function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
