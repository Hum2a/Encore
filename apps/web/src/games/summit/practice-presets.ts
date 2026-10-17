/** Summit practice picker presets (X01). */
export type SummitPracticePresetId = 'today' | 'random-hard' | 'counter-types' | 'revenge';

export function summitPracticeNeedsPicker(searchParams: URLSearchParams): boolean {
  if (searchParams.get('token')) return false;
  if (searchParams.get('seed')) return false;
  if (searchParams.get('today')) return false;
  if (searchParams.get('preset')) return false;
  return true;
}

export function summitPracticePresetUrl(
  gameId: string,
  preset: SummitPracticePresetId,
  today: string,
): string {
  const token = crypto.randomUUID();
  switch (preset) {
    case 'today':
      return `/${gameId}/practice?today=${encodeURIComponent(today)}`;
    case 'random-hard':
      return `/${gameId}/practice?difficulty=hard&token=${encodeURIComponent(token)}`;
    case 'counter-types':
      return `/${gameId}/practice?preset=counter-types&token=${encodeURIComponent(token)}`;
    case 'revenge':
      return `/${gameId}/practice?preset=revenge&token=${encodeURIComponent(token)}`;
  }
}
