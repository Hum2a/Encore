import { Route, Routes } from 'react-router-dom';
import { ArchiveByDate, ArchiveGame, DailyGame, PracticeGame } from './routes/game-routes.js';
import { Home } from './routes/home.js';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/:game" element={<DailyGame />} />
      <Route path="/:game/practice" element={<PracticeGame />} />
      <Route path="/:game/archive" element={<ArchiveGame />} />
      <Route path="/:game/d/:date" element={<ArchiveByDate />} />
    </Routes>
  );
}
