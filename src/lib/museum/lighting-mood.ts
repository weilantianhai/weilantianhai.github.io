export function getLightingMoodLabel(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5.25 && h < 7.75) return '晨曦微光';
  if (h >= 7.75 && h < 11.0) return '清晨日光';
  if (h >= 11.0 && h < 14.25) return '正午天光';
  if (h >= 14.25 && h < 16.75) return '午后暖阳';
  if (h >= 16.75 && h < 18.75) return '金色黄昏';
  if (h >= 18.75 && h < 19.75) return '蓝调入夜';
  return '夜间室内';
}
