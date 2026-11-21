// ✏️  All of your content lives here. Edit this file, then style it in styles.css.

export const site = {
  name: "yeye",
  title: "JEP",
  tagline: "a digital homestead belonging from yours truly, ",
  // marquee: "welcome to my corner of the web!!  best viewed at any size, on any browser  ",
  lastUpdated: "2026-01-01",
  visitors: 1337,
};

// TODO: Replace with fetch from the Cloudflare D1 database
export const groups = [
  {
    title: "Commissions",
    links: [
      { name: "Art", url: "https://mail.example.com", note: "I'll illustrate for you" },
      { name: "Code", url: "https://calendar.example.com", note: "I'll program for you" },
    ],
  },
  {
    title: "Socials",
    links: [
      { name: "Youtube", url: "https://web.archive.org", note: "subcribe pls" },
      { name: "Facebook", url: "https://facebook.com", note: "granny's tinder" },
      { name: "GitHub", url: "https://github.com", note: "see my past and ongoing software projects" },
      { name: "LinkedIn", url: "https://blog.example.com", note: "professional larper" },
    ],
  },
];

// Small badge-style links shown in the footer (think 88x31 buttons).
export const buttons = [
  { label: "made with react", url: "https://react.dev" },
  { label: "hosted on neocities", url: "https://neocities.org" },
  { label: "no ai slop", url: "#" },
];
