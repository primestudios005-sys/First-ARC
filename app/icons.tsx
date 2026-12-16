const paths = {
  today: "M6 3v4m12-4v4M4 10h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1m4 10 2 2 4-4",
  dashboard: "M3 17a9 9 0 0 1 14-7m2 2a9 9 0 0 1 2 5M12 17l4-5M3 21h18",
  goals: "M20 12a8 8 0 1 1-8-8m4 8a4 4 0 1 1-4-4m0 4 7-7m-3 0h3v3",
  activities: "M9 6h11M9 12h11M9 18h11M4 6h1m-1 6h1m-1 6h1",
  week: "M4 19h16M6 15v-4m6 4V5m6 10V8",
  partners: "M15 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2m17 0v-2a4 4 0 0 0-3-4M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0m3-4a4 4 0 0 1 0 8",
  sun: "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5m-2 7a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z",
  moon: "M20 15a8.8 8.8 0 0 1-11-11 8.5 8.5 0 1 0 11 11Z",
} as const;

export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} />
  </svg>;
}
