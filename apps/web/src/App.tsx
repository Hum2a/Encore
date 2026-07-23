import { Route, Routes } from 'react-router-dom';
import { AuthSignIn } from './routes/auth.js';
import { AuthForgot } from './routes/auth-forgot.js';
import { AuthMagic } from './routes/auth-magic.js';
import { AuthReset } from './routes/auth-reset.js';
import { AuthSignUp } from './routes/auth-sign-up.js';
import { AuthVerify } from './routes/auth-verify.js';
import { CataloguePage } from './routes/catalogue.js';
import { ArchiveByDate, ArchiveGame, DailyGame, PracticeGame } from './routes/game-routes.js';
import { Home } from './routes/home.js';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/auth" element={<AuthSignIn />} />
      <Route path="/auth/sign-up" element={<AuthSignUp />} />
      <Route path="/auth/verify" element={<AuthVerify />} />
      <Route path="/auth/forgot" element={<AuthForgot />} />
      <Route path="/auth/reset" element={<AuthReset />} />
      <Route path="/auth/magic" element={<AuthMagic />} />
      <Route path="/:game/catalogue" element={<CataloguePage />} />
      <Route path="/:game" element={<DailyGame />} />
      <Route path="/:game/practice" element={<PracticeGame />} />
      <Route path="/:game/archive" element={<ArchiveGame />} />
      <Route path="/:game/d/:date" element={<ArchiveByDate />} />
    </Routes>
  );
}
