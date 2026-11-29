import githubDataJson from '@/data/github-data.json';
import projectsMetaJson from '@/data/projects-meta.json';
import type {
  ExhibitionProject,
  GitHubDataSnapshot,
  GitHubRepo,
  ProjectMetaConfig,
} from '@/types/index';

const snapshot = githubDataJson as GitHubDataSnapshot;
const metaConfigs = projectsMetaJson as ProjectMetaConfig[];

function extractReadmeLead(readme: string | null | undefined): string | null {
  if (!readme) return null;
  const cleaned = readme
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');

  for (const rawLine of cleaned.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith('>') || /^[-*_]{3,}$/.test(line)) {
      continue;
    }
    const compact = line.replace(/\s+/g, ' ').replace(/[*`~]/g, '').trim();
    if (compact.length < 4) continue;
    return compact.length > 140 ? `${compact.slice(0, 140)}…` : compact;
  }
  return null;
}

function toProject(
  repo: GitHubRepo,
  index: number,
  hintMap: Map<string, ProjectMetaConfig>
): ExhibitionProject {
  const hint = hintMap.get(repo.name.toLowerCase());
  const homepage = repo.homepage && repo.homepage.trim().length > 0 ? repo.homepage.trim() : null;
  const description = repo.description?.trim() || extractReadmeLead(repo.readme) || '暂无仓库简介';
  const topics = Array.isArray(repo.topics) ? repo.topics : [];

  return {
    slug: repo.name,
    repo: repo.name,
    catalogNo: `NO.${String(index + 1).padStart(2, '0')}`,
    year: (repo.pushed_at || repo.updated_at || snapshot.syncedAt).slice(0, 4),
    featured: index < 6,
    order: index + 1,
    artifactType: hint?.artifactType ?? 'monolith',
    accentColor: hint?.accentColor ?? '#5B7A94',
    displayName: repo.name,
    subtitle: '',
    highlightSummary: description,
    architectureNotes: [],
    customTags: topics,
    stars: repo.stargazers_count ?? 0,
    forks: repo.forks_count ?? 0,
    license: repo.license ?? null,
    defaultBranch: repo.default_branch || 'main',
    language: repo.language || 'Code',
    updatedAt: repo.pushed_at || repo.updated_at || snapshot.syncedAt,
    homepage,
    htmlUrl: repo.html_url,
    topics,
    readme: repo.readme ?? null,
  };
}

export function getGitHubSnapshot(): GitHubDataSnapshot {
  return snapshot;
}

export function getAllProjects(): ExhibitionProject[] {
  const hintMap = new Map<string, ProjectMetaConfig>();
  for (const meta of metaConfigs) {
    hintMap.set(meta.repo.toLowerCase(), meta);
  }

  return snapshot.repos
    .filter((repo) => !repo.fork && !repo.archived)
    .slice()
    .sort((a, b) => {
      const ta = Date.parse(a.pushed_at || a.updated_at || '') || 0;
      const tb = Date.parse(b.pushed_at || b.updated_at || '') || 0;
      return tb - ta;
    })
    .map((repo, index) => toProject(repo, index, hintMap));
}

export function getFeaturedProjects(): ExhibitionProject[] {
  return getAllProjects().filter((project) => project.featured);
}

export function getProjectBySlug(slug: string): ExhibitionProject | undefined {
  return getAllProjects().find((project) => project.slug === slug);
}
