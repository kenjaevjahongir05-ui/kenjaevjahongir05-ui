// Генерирует assets/stats.svg и assets/streak.svg из GitHub GraphQL API.
// Запуск: GITHUB_TOKEN=... USERNAME=... node scripts/stats.mjs
// Для проверки вёрстки без сети: node scripts/stats.mjs --demo
import { writeFileSync, mkdirSync } from "node:fs";

const USER = process.env.USERNAME || "kenjaevjahongir05-ui";
const C = { bg: "#ffffff", title: "#ff3860", text: "#363636", muted: "#7a7a7a", icon: "#ff3860", ring: "#ff3860", track: "#f2f2f2" };

async function gql(query, variables) {
  const r = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${process.env.GITHUB_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const j = await r.json();
  if (j.errors) throw new Error(JSON.stringify(j.errors));
  return j.data;
}

async function load() {
  const now = new Date();
  const created = (await gql(`query($l:String!){user(login:$l){createdAt}}`, { l: USER })).user.createdAt;
  const days = [];
  let totals = { commits: 0, prs: 0, issues: 0, reviews: 0, restricted: 0, contributions: 0, repos: 0 };
  // contributionsCollection отдаёт максимум год, поэтому идём годами от регистрации.
  for (let from = new Date(created); from < now; ) {
    const to = new Date(Math.min(+now, +from + 365 * 864e5));
    const d = await gql(
      `query($l:String!,$f:DateTime!,$t:DateTime!){user(login:$l){
        repositories(ownerAffiliations:OWNER){totalCount}
        contributionsCollection(from:$f,to:$t){
          totalCommitContributions totalPullRequestContributions totalIssueContributions
          totalPullRequestReviewContributions restrictedContributionsCount
          contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}`,
      { l: USER, f: from.toISOString(), t: to.toISOString() }
    );
    const c = d.user.contributionsCollection;
    totals.repos = d.user.repositories.totalCount;
    totals.commits += c.totalCommitContributions;
    totals.prs += c.totalPullRequestContributions;
    totals.issues += c.totalIssueContributions;
    totals.reviews += c.totalPullRequestReviewContributions;
    totals.restricted += c.restrictedContributionsCount;
    totals.contributions += c.contributionCalendar.totalContributions;
    for (const w of c.contributionCalendar.weeks) days.push(...w.contributionDays);
    from = to;
  }
  return { totals, days };
}

function demo() {
  const days = [];
  for (let i = 120; i >= 0; i--) days.push({ date: new Date(Date.now() - i * 864e5).toISOString().slice(0, 10), contributionCount: i % 9 === 0 ? 0 : (i * 7) % 5 });
  return { totals: { commits: 142, prs: 6, issues: 3, reviews: 1, restricted: 40, contributions: 190, repos: 3 }, days };
}

function streaks(daysRaw) {
  const map = new Map();
  for (const d of daysRaw) map.set(d.date, (map.get(d.date) || 0) + d.contributionCount);
  const days = [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  let longest = { len: 0, start: null, end: null }, run = { len: 0, start: null, end: null };
  for (const [date, n] of days) {
    if (n > 0) { run = run.len ? { ...run, len: run.len + 1, end: date } : { len: 1, start: date, end: date }; if (run.len > longest.len) longest = { ...run }; }
    else run = { len: 0, start: null, end: null };
  }
  // Текущая серия: сегодняшний день без вкладов её ещё не обрывает.
  let i = days.length - 1;
  if (i >= 0 && days[i][1] === 0) i--;
  let current = { len: 0, start: null, end: null };
  for (; i >= 0 && days[i][1] > 0; i--) current = { len: current.len + 1, start: days[i][0], end: current.end || days[i][0] };
  return { current, longest, first: days.find(([, n]) => n > 0)?.[0] };
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const fmt = (iso) => (iso ? new Date(iso + "T00:00:00Z").toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "UTC" }) : "—");
const font = `font-family="'Segoe UI', Ubuntu, 'Helvetica Neue', Sans-Serif"`;
const W = 467, H = 195;

const icons = {
  star: "M8 .25a.75.75 0 01.673.418l1.882 3.815 4.21.612a.75.75 0 01.416 1.279l-3.046 2.97.719 4.192a.75.75 0 01-1.088.791L8 12.347l-3.766 1.98a.75.75 0 01-1.088-.79l.72-4.194L.818 6.374a.75.75 0 01.416-1.28l4.21-.611L7.327.668A.75.75 0 018 .25z",
  commit: "M1.643 3.143L.427 1.927A.25.25 0 000 2.104V5.75c0 .138.112.25.25.25h3.646a.25.25 0 00.177-.427L2.715 4.215a6.5 6.5 0 11-1.18 4.458.75.75 0 10-1.493.154 8.001 8.001 0 101.6-5.684zM7.75 4a.75.75 0 01.75.75v2.992l2.028.812a.75.75 0 01-.557 1.392l-2.5-1A.75.75 0 017 8.25v-3.5A.75.75 0 017.75 4z",
  pr: "M7.177 3.073L9.573.677A.25.25 0 0110 .854v4.792a.25.25 0 01-.427.177L7.177 3.427a.25.25 0 010-.354zM3.75 2.5a.75.75 0 100 1.5.75.75 0 000-1.5zm-2.25.75a2.25 2.25 0 113 2.122v5.256a2.251 2.251 0 11-1.5 0V5.372A2.25 2.25 0 011.5 3.25zM11 2.5h-1V4h1a1 1 0 011 1v5.628a2.251 2.251 0 101.5 0V5A2.5 2.5 0 0011 2.5zm1 10.25a.75.75 0 111.5 0 .75.75 0 01-1.5 0zM3.75 12a.75.75 0 100 1.5.75.75 0 000-1.5z",
  issue: "M8 9.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM8 0a8 8 0 100 16A8 8 0 008 0zM1.5 8a6.5 6.5 0 1113 0 6.5 6.5 0 01-13 0z",
  repo: "M2 2.5A2.5 2.5 0 014.5 0h8.75a.75.75 0 01.75.75v12.5a.75.75 0 01-.75.75h-2.5a.75.75 0 110-1.5h1.75v-2h-8a1 1 0 00-.714 1.7.75.75 0 01-1.072 1.05A2.495 2.495 0 012 11.5v-9zm10.5-1V9h-8c-.356 0-.694.074-1 .208V2.5a1 1 0 011-1h8z",
};

function statsCard(t) {
  const rows = [
    ["star", "Всего вкладов", t.contributions],
    ["commit", "Коммиты", t.commits],
    ["pr", "Pull requests", t.prs],
    ["issue", "Issues", t.issues],
    ["repo", "Репозитории", t.repos],
  ];
  const grade = t.contributions >= 500 ? "A+" : t.contributions >= 200 ? "A" : t.contributions >= 80 ? "B+" : "B";
  const pct = Math.min(1, t.contributions / 500), r = 40, L = 2 * Math.PI * r;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" ${font}>
  <rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="4.5" fill="${C.bg}"/>
  <text x="25" y="35" font-size="18" font-weight="600" fill="${C.title}">Статистика GitHub</text>
  ${rows.map(([ic, label, v], i) => `<g transform="translate(25 ${60 + i * 25})">
    <svg viewBox="0 0 16 16" width="16" height="16" y="-12" fill="${C.icon}"><path d="${icons[ic]}"/></svg>
    <text x="25" font-size="14" font-weight="600" fill="${C.text}">${label}:</text>
    <text x="210" font-size="14" font-weight="700" fill="${C.text}">${v}</text></g>`).join("")}
  <g transform="translate(390 100)">
    <circle r="${r}" fill="none" stroke="${C.track}" stroke-width="6"/>
    <circle r="${r}" fill="none" stroke="${C.ring}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${L}" stroke-dashoffset="${L * (1 - pct)}" transform="rotate(-90)"/>
    <text text-anchor="middle" dominant-baseline="central" font-size="24" font-weight="800" fill="${C.text}">${grade}</text>
  </g>
</svg>`;
}

function streakCard(s, total) {
  const col = (x, big, label, sub, color) => `<g transform="translate(${x} 0)" text-anchor="middle">
    <text y="92" font-size="28" font-weight="700" fill="${color}">${big}</text>
    <text y="125" font-size="14" font-weight="600" fill="${color === C.title ? C.title : C.text}">${label}</text>
    <text y="148" font-size="12" fill="${C.muted}">${esc(sub)}</text></g>`;
  const range = (x) => (x.len ? `${fmt(x.start)} — ${fmt(x.end)}` : "—");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" ${font}>
  <rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="4.5" fill="${C.bg}"/>
  <line x1="155" y1="40" x2="155" y2="160" stroke="#e4e2e2"/><line x1="312" y1="40" x2="312" y2="160" stroke="#e4e2e2"/>
  ${col(78, total, "Всего вкладов", s.first ? `с ${fmt(s.first)}` : "—", C.text)}
  <g transform="translate(233 0)" text-anchor="middle">
    <circle cy="78" r="38" fill="none" stroke="${C.ring}" stroke-width="5"/>
    <text y="90" font-size="28" font-weight="700" fill="${C.text}">${s.current.len}</text>
    <text y="140" font-size="14" font-weight="700" fill="${C.title}">Текущая серия</text>
    <text y="162" font-size="12" fill="${C.muted}">${esc(range(s.current))}</text>
    <path transform="translate(-9 22) scale(1.1)" fill="${C.ring}" d="M8 0c1 4 5 5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>
  </g>
  ${col(390, s.longest.len, "Самая длинная", range(s.longest), C.text)}
</svg>`;
}

const data = process.argv.includes("--demo") ? demo() : await load();
const s = streaks(data.days);
mkdirSync("assets", { recursive: true });
writeFileSync("assets/stats.svg", statsCard(data.totals));
writeFileSync("assets/streak.svg", streakCard(s, data.totals.contributions));
console.log("ok", data.totals, { current: s.current.len, longest: s.longest.len });
