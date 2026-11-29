export type ThemeMode = 'swiss-light' | 'blueprint-dark';

export type PavilionId = 'works' | 'notes' | 'gallery' | 'about';

export type ArtifactType =
  | 'tesseract'
  | 'soul-archive'
  | 'word-wave'
  | 'echo-wall'
  | 'keycap-matrix'
  | 'vibe-prism'
  | 'nook-cube'
  | 'monolith';

export interface HallPavilionPreviewItem {
  kicker: string;
  title: string;
  meta: string;
  href: string;
  external?: boolean;
}

export interface HallPavilionData {
  id: PavilionId;
  indexNo: string;
  code: string;
  title: string;
  subtitle: string;
  summary: string;
  href: string;
  ctaLabel: string;
  accentHex: string;
  metrics: { label: string; value: string }[];
  previewItems: HallPavilionPreviewItem[];
}

export interface GitHubRepo {
  name: string;
  description: string | null;
  stargazers_count: number;
  forks_count?: number;
  language: string | null;
  homepage: string | null;
  html_url: string;
  pushed_at: string;
  updated_at: string;
  created_at?: string;
  default_branch?: string;
  license?: string | null;
  readme?: string | null;
  topics: string[];
  fork: boolean;
  archived: boolean;
}

export interface ContributionDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface ContributionWeek {
  contributionDays: ContributionDay[];
}

export interface ContributionCalendar {
  totalContributions: number;
  isFallback: boolean;
  weeks: ContributionWeek[];
}

export interface GitHubProfile {
  login: string;
  name: string | null;
  bio: string | null;
  avatarUrl: string;
  htmlUrl: string;
  publicRepos: number;
  followers: number;
  following: number;
}

export interface GitHubDataSnapshot {
  username: string;
  syncedAt: string;
  source:
    | 'github-api'
    | 'github-public-contributions'
    | 'github-rest-with-fallback-calendar'
    | 'offline-fallback';
  profile: GitHubProfile;
  repos: GitHubRepo[];
  contributions: ContributionCalendar;
}

export interface ProjectMetaConfig {
  repo: string;
  artifactType: ArtifactType;
  accentColor?: string;
}

export interface ExhibitionProject {
  slug: string;
  repo: string;
  catalogNo: string;
  year: string;
  featured: boolean;
  order: number;
  artifactType: ArtifactType;
  accentColor: string;
  displayName: string;
  subtitle: string;
  highlightSummary: string;
  architectureNotes: string[];
  customTags: string[];
  stars: number;
  forks: number;
  license: string | null;
  defaultBranch: string;
  language: string;
  updatedAt: string;
  homepage: string | null;
  htmlUrl: string;
  topics: string[];
  readme: string | null;
  relatedNoteId?: string;
}

export type GalleryCategory = '绘画作品' | '摄影作品' | '收藏图片';

export interface GalleryPhoto {
  id: string;
  title: string;
  src: string;
  thumbSrc?: string;
  width?: number;
  height?: number;
  category: GalleryCategory;
  date: string;
  location: string;
  caption: string;
  aspectRatio: '3/4' | '4/3' | '4/5' | '1/1' | '16/10';
  camera: string;
}

export interface SlashCommandItem {
  id: string;
  command: string;
  label: string;
  description: string;
  category: '导航' | '动作' | '展品' | '笔记';
  href?: string;
  action?: 'toggle-theme';
  keywords?: string[];
}
