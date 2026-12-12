import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './lib/auth';
import { ProgressProvider } from './lib/progress';
import { PairProvider } from './lib/pair';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import VocabPage from './pages/VocabPage';
import KanjiPage from './pages/KanjiPage';
import GrammarPage from './pages/GrammarPage';
import BookPage from './pages/BookPage';
import EnglishPage from './pages/EnglishPage';
import PlanPage from './pages/PlanPage';
import PracticePage from './pages/PracticePage';
import GroupsPage from './pages/GroupsPage';
import ReadingPage from './pages/ReadingPage';
import GamesPage from './pages/GamesPage';
import StudyPage from './pages/StudyPage';
import QuizPage from './pages/QuizPage';
import StatsPage from './pages/StatsPage';
import './styles.css';

function NotFound() {
  return (
    <div className="session-done">
      <h1>Không tìm thấy trang</h1>
      <Link to="/" className="btn btn-primary">
        Về trang chủ
      </Link>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <PairProvider>
        <ProgressProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<HomePage />} />
              <Route path="vocab" element={<VocabPage />} />
              <Route path="kanji" element={<KanjiPage />} />
              <Route path="grammar" element={<GrammarPage />} />
              <Route path="books/:lang/:slug?" element={<BookPage />} />
              <Route path="english" element={<EnglishPage />} />
              <Route path="ielts" element={<Navigate to="/english?level=IELTS" replace />} />
              <Route path="plan" element={<PlanPage />} />
              <Route path="study" element={<StudyPage />} />
              <Route path="quiz" element={<QuizPage />} />
              <Route path="practice" element={<PracticePage />} />
              <Route path="groups/:id?" element={<GroupsPage />} />
              <Route path="reading/:id?" element={<ReadingPage />} />
              <Route path="games" element={<GamesPage />} />
              <Route path="stats" element={<StatsPage />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </ProgressProvider>
        </PairProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
