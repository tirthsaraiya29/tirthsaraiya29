const login = "tirthsaraiya29";
const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error("GITHUB_TOKEN is required");

const now = new Date();
const from = new Date(now.getTime() - 364 * 86400000).toISOString();
const to = now.toISOString();

const query = `query($login:String!,$from:DateTime!,$to:DateTime!){
  user(login:$login){
    name
    followers{totalCount}
    repositories(ownerAffiliations:OWNER,privacy:PUBLIC,first:100){
      totalCount
      nodes{
        stargazerCount
        forkCount
        languages(first:10,orderBy:{field:SIZE,direction:DESC}){
          edges{size node{name color}}
        }
      }
    }
    contributionsCollection(from:$from,to:$to){
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalPullRequestReviewContributions
      contributionCalendar{
        totalContributions
        weeks{contributionDays{date contributionCount}}
      }
    }
  }
  prs:search(query:"author:tirthsaraiya29 is:pr",type:ISSUE,first:1){issueCount}
  issues:search(query:"author:tirthsaraiya29 is:issue",type:ISSUE,first:1){issueCount}
}`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    authorization: "Bearer " + token,
    "content-type": "application/json",
    "user-agent": "profile-dashboard",
  },
  body: JSON.stringify({ query, variables: { login, from, to } }),
});

if (!res.ok) throw new Error("GitHub GraphQL HTTP " + res.status + ": " + (await res.text()));
const body = await res.json();
if (body.errors && body.errors.length) throw new Error(body.errors.map((e) => e.message).join("; "));

const u = body.data.user;
if (!u) throw new Error("GitHub user not found");

const repos = u.repositories.nodes;
const c = u.contributionsCollection;
const days = c.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
const sum = (k) => repos.reduce((n, r) => n + r[k], 0);
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const lm = new Map();
for (const r of repos) {
  for (const e of r.languages.edges) {
    const x = lm.get(e.node.name) || { bytes: 0, color: e.node.color || "#e5a176" };
    x.bytes += e.size;
    lm.set(e.node.name, x);
  }
}

const top = [...lm]
  .map(([name, x]) => ({ name, ...x }))
  .sort((a, b) => b.bytes - a.bytes)
  .slice(0, 6);
const total = top.reduce((n, x) => n + x.bytes, 0) || 1;

let streak = 0;
let longest = 0;
let run = 0;
for (const d of days) {
  run = d.contributionCount ? run + 1 : 0;
  longest = Math.max(longest, run);
}
for (let i = days.length - 1; i >= 0; i--) {
  if (days[i].contributionCount) streak++;
  else if (streak || days[i].date < now.toISOString().slice(0, 10)) break;
}

const metrics = [
  ["PUBLIC REPOSITORIES", repos.length, "owned · public"],
  ["STARS EARNED", sum("stargazerCount"), "across owned repositories"],
  ["FORKS", sum("forkCount"), "community copies"],
  ["COMMITS", c.totalCommitContributions, "past 12 months"],
  ["PULL REQUESTS", body.data.prs.issueCount, "authored · all time"],
  ["ISSUES OPENED", body.data.issues.issueCount, "authored · all time"],
  ["CODE REVIEWS", c.totalPullRequestReviewContributions, "past 12 months"],
  ["CONTRIBUTIONS", c.contributionCalendar.totalContributions, "past 12 months"],
];

const cards = metrics
  .map((m, i) => {
    const x = 30 + (i % 4) * 234;
    const y = 104 + Math.floor(i / 4) * 88;
    return (
      '<g><rect x="' +
      x +
      '" y="' +
      y +
      '" width="220" height="76" rx="12" fill="#111316" stroke="#262a31"/>' +
      '<text x="' +
      (x + 14) +
      '" y="' +
      (y + 20) +
      '" class="label">' +
      m[0] +
      "</text>" +
      '<text x="' +
      (x + 14) +
      '" y="' +
      (y + 49) +
      '" class="value">' +
      Number(m[1]).toLocaleString("en-US") +
      "</text>" +
      '<text x="' +
      (x + 14) +
      '" y="' +
      (y + 65) +
      '" class="note">' +
      m[2] +
      "</text></g>"
    );
  })
  .join("");

let lx = 30;
const bar = top
  .map((x) => {
    const w = (920 * x.bytes) / total;
    const s = '<rect x="' + lx + '" y="315" width="' + w + '" height="9" fill="' + esc(x.color) + '"/>';
    lx += w;
    return s;
  })
  .join("");

const legend = top
  .map((x, i) => {
    const px = 30 + (i % 3) * 310;
    const py = 350 + Math.floor(i / 3) * 22;
    return (
      '<circle cx="' +
      (px + 4) +
      '" cy="' +
      (py - 4) +
      '" r="4" fill="' +
      esc(x.color) +
      '"/>' +
      '<text x="' +
      (px + 15) +
      '" y="' +
      py +
      '" class="lang">' +
      esc(x.name) +
      ' <tspan class="muted">' +
      ((100 * x.bytes) / total).toFixed(1) +
      "%</tspan></text>"
    );
  })
  .join("");

const fromMs = new Date(days[0].date + "T00:00:00Z").getTime();
const heat = days
  .map((d) => {
    const dt = new Date(d.date + "T00:00:00Z");
    const i = Math.floor((dt.getTime() - fromMs) / 86400000);
    const n = d.contributionCount;
    const color =
      n === 0
        ? "#181b20"
        : n < 3
          ? "#4b2e1e"
          : n < 6
            ? "#844729"
            : n < 10
              ? "#c17145"
              : "#e5a176";
    return (
      '<rect x="' +
      (30 + Math.floor(i / 7) * 15) +
      '" y="' +
      (420 + dt.getUTCDay() * 15) +
      '" width="11" height="11" rx="2" fill="' +
      color +
      '"><title>' +
      d.date +
      ": " +
      n +
      " contributions</title></rect>"
    );
  })
  .join("");

const months = [];
let prev = "";
days.forEach((d, i) => {
  const dt = new Date(d.date + "T00:00:00Z");
  const m = dt.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
  if (m !== prev && dt.getUTCDay() === 0) {
    months.push('<text x="' + (30 + Math.floor(i / 7) * 15) + '" y="408" class="tiny">' + m + "</text>");
    prev = m;
  }
});

const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="980" height="540" viewBox="0 0 980 540" role="img" aria-labelledby="title desc">' +
  '<title id="title">' +
  esc(u.name || login) +
  ": GitHub activity dashboard</title>" +
  '<desc id="desc">Repositories, stars, forks, commits, pull requests, issues, reviews, contributions and language distribution.</desc>' +
  "<style>" +
  'text{font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}' +
  ".title{font-size:23px;font-weight:700;fill:#f5f6f8}" +
  ".sub{font-size:10px;fill:#8b919c;letter-spacing:1.4px}" +
  ".label{font-size:9px;font-weight:700;fill:#8b919c;letter-spacing:.8px}" +
  ".value{font-size:24px;font-weight:700;fill:#f5f6f8}" +
  ".note,.tiny{font-size:9px;fill:#7b828e}" +
  ".section{font-size:11px;font-weight:700;fill:#e5a176;letter-spacing:1px}" +
  ".lang{font-size:11px;font-weight:600;fill:#d8dce2}" +
  ".muted{font-weight:400;fill:#8b919c}" +
  "</style>" +
  '<rect width="980" height="540" rx="20" fill="#090a0c" stroke="#262a31"/>' +
  '<rect x="30" y="27" width="4" height="42" rx="2" fill="#e5a176"/>' +
  '<text x="47" y="46" class="title">GitHub activity / ' +
  esc(u.name || login) +
  "</text>" +
  '<text x="47" y="65" class="sub">ENGINEERING FOOTPRINT · LIVE PROFILE SNAPSHOT</text>' +
  '<text x="950" y="44" text-anchor="end" class="tiny">UPDATED ' +
  now.toISOString() +
  "</text>" +
  cards +
  '<text x="30" y="294" class="section">LANGUAGE DISTRIBUTION</text>' +
  '<rect x="30" y="315" width="920" height="9" rx="4.5" fill="#181b20"/>' +
  bar +
  legend +
  '<text x="30" y="397" class="section">DAILY CONTRIBUTIONS · LAST 12 MONTHS</text>' +
  months.join("") +
  heat +
  '<text x="30" y="527" class="tiny">Current streak: ' +
  streak +
  " days · Longest streak: " +
  longest +
  " days · " +
  u.followers.totalCount +
  " followers · " +
  c.totalPullRequestContributions +
  " PR contributions this year</text></svg>";

const fs = await import("node:fs/promises");
await fs.mkdir("profile", { recursive: true });
await fs.writeFile("profile/dashboard.svg.tmp", svg);
await fs.rename("profile/dashboard.svg.tmp", "profile/dashboard.svg");
console.log(
  "Generated dashboard: " +
    repos.length +
    " repos, " +
    sum("stargazerCount") +
    " stars, " +
    c.totalCommitContributions +
    " commits (12 months)."
);
