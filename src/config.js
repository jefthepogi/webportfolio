// ✏️  All of your content lives here. Edit this file, then style it in styles.css.

export const site = {
  title: "~my little launcher~",
  tagline: "every link i need, one click away",
  marquee: "welcome to my corner of the web!!  best viewed at any size, on any browser  ",
  lastUpdated: "2026-01-01",
  visitors: 1337,
};

export const groups = [
  {
    title: "daily",
    links: [
      { name: "Mail", url: "https://mail.example.com", note: "inbox" },
      { name: "Calendar", url: "https://calendar.example.com", note: "schedule" },
      { name: "Notes", url: "https://notes.example.com", note: "scratchpad" },
    ],
  },
  {
    title: "internet",
    links: [
      { name: "Neocities", url: "https://neocities.org", note: "home sweet home" },
      { name: "Wikipedia", url: "https://wikipedia.org", note: "rabbit holes" },
      { name: "Wayback Machine", url: "https://web.archive.org", note: "old web" },
    ],
  },
  {
    title: "projects",
    links: [
      { name: "GitHub", url: "https://github.com", note: "code" },
      { name: "My Blog", url: "https://blog.example.com", note: "words" },
    ],
  },
];

// Small badge-style links shown in the footer (think 88x31 buttons).
export const buttons = [
  { label: "made with react", url: "https://react.dev" },
  { label: "hosted on neocities", url: "https://neocities.org" },
  { label: "no ai slop", url: "#" },
];
