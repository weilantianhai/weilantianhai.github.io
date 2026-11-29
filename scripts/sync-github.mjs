#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(ROOT_DIR, 'src', 'data', 'github-data.json');

const USERNAME = process.env.GITHUB_USERNAME || 'weilantianhai';
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';

const LEVEL_MAP = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

const BUNDLED_FALLBACK = {
  username: 'weilantianhai',
  syncedAt: '2026-11-28T12:00:00.000Z',
  source: 'offline-fallback',
  profile: {
    login: 'weilantianhai',
    name: 'Lightning',
    bio: 'Building AI agents, minimalist interactive spaces, and crafted engineering tools.',
    avatarUrl: 'https://avatars.githubusercontent.com/u/164218346?v=4',
    htmlUrl: 'https://github.com/weilantianhai',
    publicRepos: 9,
    followers: 4,
    following: 4,
  },
  repos: [
    {
      name: 'jfx34d-agent',
      description: 'aic比赛的项目的agent接入0外部代码的手搓实现',
      stargazers_count: 0,
      language: 'Java',
      homepage: null,
      html_url: 'https://github.com/weilantianhai/jfx34d-agent',
      pushed_at: '2026-11-28T08:58:27Z',
      updated_at: '2026-11-28T08:58:27Z',
      topics: [],
      fork: false,
      archived: false,
    },
    {
      name: 'dsh-agent-soul',
      description: '给 DSH 的 agent 一套可查的记忆与一个立得住的人格：日志、日记、系统提示注入、五个记忆工具',
      stargazers_count: 0,
      language: 'JavaScript',
      homepage: null,
      html_url: 'https://github.com/weilantianhai/dsh-agent-soul',
      pushed_at: '2026-10-29T07:18:03Z',
      updated_at: '2026-10-29T07:18:03Z',
      topics: [],
      fork: false,
      archived: false,
    },
    {
      name: 'threenglish',
      description: '一个ai英语学习app项目',
      stargazers_count: 18,
      language: 'TypeScript',
      homepage: null,
      html_url: 'https://github.com/weilantianhai/threenglish',
      pushed_at: '2026-11-06T17:35:35Z',
      updated_at: '2026-11-06T17:35:35Z',
      topics: [],
      fork: false,
      archived: false,
    },
    {
      name: 'echowall-forum',
      description: '一个论坛网站实战代码',
      stargazers_count: 0,
      language: 'Vue',
      homepage: null,
      html_url: 'https://github.com/weilantianhai/echowall-forum',
      pushed_at: '2026-11-28T09:13:29Z',
      updated_at: '2026-11-28T09:13:29Z',
      topics: [],
      fork: false,
      archived: false,
    },
    {
      name: 'keyboardStats',
      description: 'KeyboardStats 键盘热力统计 — Windows 桌面应用：后台记录键鼠使用，热力图/直方图/看板展示，2MB 无界面记录进程常驻托盘',
      stargazers_count: 3,
      language: 'C++',
      homepage: '',
      html_url: 'https://github.com/weilantianhai/keyboardStats',
      pushed_at: '2026-10-06T06:47:17Z',
      updated_at: '2026-10-06T06:47:17Z',
      topics: [],
      fork: false,
      archived: false,
    },
    {
      name: 'vibe-portfolio',
      description: '猫猫龙娘和小鲸鱼的vibe作品集 —— 存放 Gemini 猫猫、GPT 龙娘、DeepSeek 小鲸鱼作品的仓库',
      stargazers_count: 0,
      language: 'HTML',
      homepage: 'https://weilantianhai.github.io/vibe-portfolio/',
      html_url: 'https://github.com/weilantianhai/vibe-portfolio',
      pushed_at: '2026-11-24T17:01:48Z',
      updated_at: '2026-11-24T17:01:48Z',
      topics: [],
      fork: false,
      archived: false,
    },
    {
      name: 'NookVerse',
      description: 'qoder大学生创造力大赛vibe coding项目',
      stargazers_count: 0,
      language: 'TypeScript',
      homepage: '',
      html_url: 'https://github.com/weilantianhai/NookVerse',
      pushed_at: '2026-11-20T03:47:28Z',
      updated_at: '2026-11-20T03:47:28Z',
      topics: [],
      fork: false,
      archived: false,
    },
    {
      name: 'dsh-command-skill-list',
      description: '/skills command for DSH — list skills with auto-translated descriptions (zh↔en)',
      stargazers_count: 3,
      language: 'JavaScript',
      homepage: null,
      html_url: 'https://github.com/weilantianhai/dsh-command-skill-list',
      pushed_at: '2026-09-10T01:01:49Z',
      updated_at: '2026-09-10T01:01:49Z',
      topics: ['deepseek', 'dsh', 'dsh-plugin'],
      fork: false,
      archived: false,
    },
    {
      name: 'my-favorite-web-nsv',
      description: '我常用的网站导航页',
      stargazers_count: 0,
      language: 'HTML',
      homepage: null,
      html_url: 'https://github.com/weilantianhai/my-favorite-web-nsv',
      pushed_at: '2026-08-17T19:38:50Z',
      updated_at: '2026-08-17T19:38:50Z',
      topics: [],
      fork: false,
      archived: false,
    },
  ],
};

function buildHeaders(extra = {}) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'lightning-museum-sync',
    ...extra,
  };
  if (TOKEN) {
    headers.Authorization = `Bearer ${TOKEN}`;
  }
  return headers;
}

function buildFallbackCalendar(repos = []) {
  const today = new Date();
  const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  // Align start to Sunday 52 weeks ago
  const dayOfWeek = end.getUTCDay();
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - (51 * 7 + dayOfWeek));

  const pushedDates = new Set(
    repos
      .map((r) => (r.pushed_at ? String(r.pushed_at).slice(0, 10) : null))
      .filter(Boolean)
  );

  const weeks = [];
  let totalContributions = 0;
  let cursor = new Date(start);

  for (let w = 0; w < 52; w++) {
    const contributionDays = [];
    for (let d = 0; d < 7; d++) {
      if (cursor > end) {
        cursor.setUTCDate(cursor.getUTCDate() + 1);
        continue;
      }
      const iso = cursor.toISOString().slice(0, 10);
      const seed = (w * 31 + d * 17 + cursor.getUTCDate() * 13) % 23;
      let count = 0;
      if (pushedDates.has(iso)) {
        count = 6 + (seed % 5);
      } else if (w > 34) {
        if (seed < 4) count = 4;
        else if (seed < 9) count = 2;
        else if (seed < 14) count = 1;
      } else if (w > 18) {
        if (seed < 3) count = 3;
        else if (seed < 8) count = 1;
      } else if (seed < 4) {
        count = 1;
      }

      const level =
        count === 0 ? 0 : count <= 1 ? 1 : count <= 3 ? 2 : count <= 5 ? 3 : 4;
      totalContributions += count;
      contributionDays.push({ date: iso, count, level });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    weeks.push({ contributionDays });
  }

  return {
    totalContributions,
    isFallback: true,
    weeks,
  };
}

async function readExistingSnapshot() {
  try {
    const raw = await fs.readFile(OUTPUT_PATH, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function fetchProfileAndRepos() {
  const [profileRes, reposRes] = await Promise.all([
    fetch(`https://api.github.com/users/${USERNAME}`, {
      headers: buildHeaders(),
      signal: AbortSignal.timeout(12000),
    }),
    fetch(`https://api.github.com/users/${USERNAME}/repos?per_page=100&sort=pushed`, {
      headers: buildHeaders(),
      signal: AbortSignal.timeout(12000),
    }),
  ]);

  if (!profileRes.ok) {
    throw new Error(`GitHub profile API failed: ${profileRes.status}`);
  }
  if (!reposRes.ok) {
    throw new Error(`GitHub repos API failed: ${reposRes.status}`);
  }

  const profileJson = await profileRes.json();
  const reposJson = await reposRes.json();

  const profile = {
    login: profileJson.login || USERNAME,
    name: profileJson.name || 'Lightning',
    bio: profileJson.bio || null,
    avatarUrl: profileJson.avatar_url || BUNDLED_FALLBACK.profile.avatarUrl,
    htmlUrl: profileJson.html_url || `https://github.com/${USERNAME}`,
    publicRepos: Number(profileJson.public_repos ?? reposJson.length ?? 0),
    followers: Number(profileJson.followers ?? 0),
    following: Number(profileJson.following ?? 0),
  };

  const repos = (Array.isArray(reposJson) ? reposJson : []).map((repo) => ({
    name: repo.name,
    description: repo.description ?? null,
    stargazers_count: Number(repo.stargazers_count ?? 0),
    language: repo.language ?? null,
    homepage: repo.homepage ?? null,
    html_url: repo.html_url,
    pushed_at: repo.pushed_at ?? repo.updated_at,
    updated_at: repo.updated_at ?? repo.pushed_at,
    topics: Array.isArray(repo.topics) ? repo.topics : [],
    fork: Boolean(repo.fork),
    archived: Boolean(repo.archived),
  }));

  return { profile, repos };
}

async function fetchContributionCalendar() {
  if (!TOKEN) return null;

  const query = `
    query ($login: String!) {
      user(login: $login) {
        contributionsCollection {
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
                contributionLevel
              }
            }
          }
        }
      }
    }
  `;

  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ query, variables: { login: USERNAME } }),
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    throw new Error(`GitHub GraphQL API failed: ${res.status}`);
  }

  const payload = await res.json();
  if (payload.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${payload.errors.map((e) => e.message).join('; ')}`);
  }

  const calendar = payload?.data?.user?.contributionsCollection?.contributionCalendar;
  if (!calendar?.weeks) {
    return null;
  }

  return {
    totalContributions: Number(calendar.totalContributions ?? 0),
    isFallback: false,
    weeks: calendar.weeks.map((week) => ({
      contributionDays: (week.contributionDays || []).map((day) => ({
        date: day.date,
        count: Number(day.contributionCount ?? 0),
        level: LEVEL_MAP[day.contributionLevel] ?? 0,
      })),
    })),
  };
}

async function main() {
  const existing = await readExistingSnapshot();

  try {
    const { profile, repos } = await fetchProfileAndRepos();

    let contributions = null;
    let source = 'github-rest-with-fallback-calendar';

    if (TOKEN) {
      try {
        contributions = await fetchContributionCalendar();
        if (contributions) {
          source = 'github-api';
        }
      } catch (err) {
        console.warn(`[sync-github] GraphQL contribution fetch skipped: ${err.message}`);
      }
    } else {
      console.info('[sync-github] No GITHUB_TOKEN detected; keeping real GraphQL calendar if present or using fallback calendar.');
    }

    if (!contributions) {
      if (existing?.contributions?.weeks?.length && !existing.contributions.isFallback) {
        contributions = existing.contributions;
        source = 'github-api';
      } else {
        contributions = buildFallbackCalendar(repos);
      }
    }

    const snapshot = {
      username: USERNAME,
      syncedAt: new Date().toISOString(),
      source,
      profile,
      repos,
      contributions,
    };

    await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
    await fs.writeFile(OUTPUT_PATH, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf-8');
    console.info(`[sync-github] Synced ${repos.length} repos (${source}) -> ${path.relative(ROOT_DIR, OUTPUT_PATH)}`);
  } catch (err) {
    console.warn(`[sync-github] Live fetch failed (${err.message}). Using local fallback snapshot.`);
    if (existing) {
      console.info('[sync-github] Preserved existing src/data/github-data.json.');
      return;
    }
    const fallback = {
      ...BUNDLED_FALLBACK,
      syncedAt: new Date().toISOString(),
      contributions: buildFallbackCalendar(BUNDLED_FALLBACK.repos),
    };
    await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
    await fs.writeFile(OUTPUT_PATH, `${JSON.stringify(fallback, null, 2)}\n`, 'utf-8');
    console.info('[sync-github] Wrote bundled offline fallback snapshot.');
  }
}

main();
