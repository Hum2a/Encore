import { useSearchParams } from 'react-router-dom';
import { ArchiveList } from './archive-list.js';
import { GameHost } from './game-host.js';

export function DailyGame() {
  return <GameHost mode="daily" />;
}

export function PracticeGame() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? params.get('seed') ?? 'practice';
  return <GameHost key={token} mode="practice" />;
}

export function ArchiveGame() {
  return <ArchiveList />;
}

export function ArchiveByDate() {
  return <GameHost mode="archive" />;
}
