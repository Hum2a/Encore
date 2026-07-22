import { Route, Routes } from 'react-router-dom';
import { AuthSignIn } from './routes/auth.js';
import { AuthVerify } from './routes/auth-verify.js';
import { ArchiveByDate, ArchiveGame, DailyGame, PracticeGame } from './routes/game-routes.js';
import { Home } from './routes/home.js';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/auth" element={<AuthSignIn />} />
      <Route path="/auth/verify" element={<AuthVerify />} />
      <Route path="/:game" element={<DailyGame />} />
      <Route path="/:game/practice" element={<PracticeGame />} />
      <Route path="/:game/archive" element={<ArchiveGame />} />
      <Route path="/:game/d/:date" element={<ArchiveByDate />} />
    </Routes>
  );
}
