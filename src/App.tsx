import { useEffect, useMemo, useState } from 'react';
import { CreateDrawView } from './components/CreateDrawView';
import { HomeWelcomeView } from './components/HomeWelcomeView';
import { ParticipantView } from './components/ParticipantView';
import { decodeDrawToken, extractTokenFromLocation } from './lib/secretSanta';
import { loadLastCreatedDraw, loadLastDrawSession } from './lib/storage';

function readTokenFromWindow(): string | null {
  if (typeof window === 'undefined') return null;
  return extractTokenFromLocation(window.location.search, window.location.hash);
}

export function App() {
  const [token, setToken] = useState<string | null>(() => readTokenFromWindow());
  const [homeScreen, setHomeScreen] = useState<'welcome' | 'create' | 'recover'>('welcome');

  useEffect(() => {
    const handlePopState = () => {
      const nextToken = readTokenFromWindow();
      setToken(nextToken);
      if (!nextToken) {
        setHomeScreen('welcome');
      }
    };
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handlePopState);
    };
  }, []);

  const lastSession = useMemo(() => {
    if (token !== null) return null;
    const candidate = loadLastDrawSession();
    if (!candidate) return null;
    return decodeDrawToken(candidate.token).ok ? candidate : null;
  }, [token, homeScreen]);

  const lastCreatedDraw = useMemo(() => {
    if (token !== null) return null;
    const candidate = loadLastCreatedDraw();
    if (!candidate) return null;
    return decodeDrawToken(candidate.token).ok ? candidate : null;
  }, [token, homeScreen]);

  const handleOpenToken = (nextToken: string) => {
    const nextUrl = `${window.location.pathname}?s=${nextToken}`;
    window.history.pushState(null, '', nextUrl);
    setToken(nextToken);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoHome = () => {
    window.history.pushState(null, '', window.location.pathname || '/');
    setToken(null);
    setHomeScreen('welcome');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <main className="app-root">
      {token ? (
        <ParticipantView key={token} token={token} onGoHome={handleGoHome} />
      ) : homeScreen === 'welcome' ? (
        <HomeWelcomeView
          lastSession={lastSession}
          lastCreatedDraw={lastCreatedDraw}
          onResumeToken={handleOpenToken}
          onStartOrganizer={() => setHomeScreen('create')}
          onOpenLastCreated={() => setHomeScreen('recover')}
        />
      ) : (
        <CreateDrawView
          key={homeScreen}
          initialToken={homeScreen === 'recover' ? lastCreatedDraw?.token : null}
          onOpenToken={handleOpenToken}
          onBackHome={() => setHomeScreen('welcome')}
        />
      )}
    </main>
  );
}

export default App;
