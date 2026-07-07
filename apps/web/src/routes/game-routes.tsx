import { ArchiveList } from './archive-list.js';
import { GameHost } from './game-host.js';

export function DailyGame() {
  return <GameHost mode="daily" />;
}

export function PracticeGame() {
  return <GameHost mode="practice" />;
}

export function ArchiveGame() {
  return <ArchiveList />;
}

export function ArchiveByDate() {
  return <GameHost mode="archive" />;
}
