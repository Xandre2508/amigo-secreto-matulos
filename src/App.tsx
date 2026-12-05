import { useEffect, useState } from 'react';
import { CreateDrawView } from './components/CreateDrawView';
import { HomeWelcomeView } from './components/HomeWelcomeView';
import { ParticipantView } from './components/ParticipantView';
import { extractTokenFromLocation } from './lib/secretSanta';

function readTokenFromWindow(): string | null {
  if (typeof window === 'undefined') return null;
  return extractTokenFromLocation(window.location.search, window.location.hash);
}

export function App() {
  const [token, setToken] = useState<string | null>(() => readTokenFromWindow());
  const [homeScreen, setHomeScreen] = useState<'welcome' | 'create'>('welcome');

  useEffect(() => {
    const handlePopState = () => {
      setToken(readTokenFromWindow());
    };
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handlePopState);
    };
  }, []);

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
        <HomeWelcomeView onStartOrganizer={() => setHomeScreen('create')} />
      ) : (
        <CreateDrawView
          onOpenToken={handleOpenToken}
          onBackHome={() => setHomeScreen('welcome')}
        />
      )}
    </main>
  );
}

export default App;
