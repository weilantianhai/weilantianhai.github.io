export interface ReadingTimeResult {
  minutes: number;
  words: number;
}

/**
 * Estimate reading time for mixed Chinese & English Markdown articles.
 */
export function estimateReadingTime(rawContent: string): ReadingTimeResult {
  const plain = rawContent
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_~\-|]/g, ' ');

  const cjkMatches = plain.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) ?? [];
  const latinMatches = plain
    .replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((token) => /[a-zA-Z0-9]/.test(token));

  const cjkCount = cjkMatches.length;
  const latinCount = latinMatches.length;
  const totalWords = cjkCount + latinCount;
  const minutes = Math.max(1, Math.ceil(cjkCount / 320 + latinCount / 200));

  return {
    minutes,
    words: totalWords,
  };
}
