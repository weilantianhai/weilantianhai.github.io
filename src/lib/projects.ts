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

function mergeRepoWithMeta(meta: ProjectMetaConfig, repoMap: Map<string, GitHubRepo>): ExhibitionProject {
  const live = repoMap.get(meta.repo.toLowerCase());
  return {
    slug: meta.slug || meta.repo,
    repo: meta.repo,
    catalogNo: meta.catalogNo,
    year: meta.year,
    featured: meta.featured,
    order: meta.order,
    artifactType: meta.artifactType,
    accentColor: meta.accentColor,
    displayName: meta.displayName,
    subtitle: meta.subtitle,
    highlightSummary: meta.highlightSummary || live?.description || '暂无简介',
    architectureNotes: meta.architectureNotes ?? [],
    customTags: meta.customTags ?? [],
    stars: live?.stargazers_count ?? 0,
    language: live?.language ?? 'Code',
    updatedAt: live?.pushed_at || live?.updated_at || snapshot.syncedAt,
    homepage: live?.homepage && live.homepage.trim().length > 0 ? live.homepage : null,
    htmlUrl: live?.html_url || `https://github.com/${snapshot.username}/${meta.repo}`,
    topics: live?.topics ?? [],
    relatedNoteId: meta.relatedNoteId,
  };
}

export function getGitHubSnapshot(): GitHubDataSnapshot {
  return snapshot;
}

export function getAllProjects(): ExhibitionProject[] {
  const repoMap = new Map<string, GitHubRepo>();
  for (const repo of snapshot.repos) {
    repoMap.set(repo.name.toLowerCase(), repo);
  }

  const configuredNames = new Set(metaConfigs.map((item) => item.repo.toLowerCase()));
  const merged = metaConfigs
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((meta) => mergeRepoWithMeta(meta, repoMap));

  // Automatically include newly added public GitHub repos not yet listed in projects-meta.json
  let extraIndex = merged.length + 1;
  for (const repo of snapshot.repos) {
    if (configuredNames.has(repo.name.toLowerCase()) || repo.fork || repo.archived) continue;
    merged.push({
      slug: repo.name,
      repo: repo.name,
      catalogNo: `NO.${String(extraIndex++).padStart(2, '0')}`,
      year: (repo.pushed_at || snapshot.syncedAt).slice(0, 4),
      featured: false,
      order: 900 + extraIndex,
      artifactType: 'monolith',
      accentColor: '#B59B78',
      displayName: repo.name,
      subtitle: repo.language ? `${repo.language} Repository` : 'GitHub Repository',
      highlightSummary: repo.description || '来自 GitHub 的开源仓库作品。',
      architectureNotes: [],
      customTags: repo.topics.length ? repo.topics : repo.language ? [repo.language] : ['GitHub'],
      stars: repo.stargazers_count,
      language: repo.language || 'Code',
      updatedAt: repo.pushed_at || repo.updated_at,
      homepage: repo.homepage && repo.homepage.trim().length > 0 ? repo.homepage : null,
      htmlUrl: repo.html_url,
      topics: repo.topics,
    });
  }

  return merged;
}

export function getFeaturedProjects(): ExhibitionProject[] {
  return getAllProjects().filter((project) => project.featured);
}

export function getProjectBySlug(slug: string): ExhibitionProject | undefined {
  return getAllProjects().find((project) => project.slug === slug);
}
