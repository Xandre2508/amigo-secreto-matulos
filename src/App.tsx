import { useEffect, useMemo, useState } from 'react';
import { CreateDrawView } from './components/CreateDrawView';
import { HomeWelcomeView } from './components/HomeWelcomeView';
import { ParticipantView } from './components/ParticipantView';
import { decodeDrawToken, extractTokenFromLocation } from './lib/secretSanta';
import { loadLastCreatedDraw, loadLastDrawSession } from './lib/storage';

type HomeScreen = 'welcome' | 'create' | 'recover';

function readRouteFromWindow(): { token: string | null; homeScreen: HomeScreen } {
  if (typeof window === 'undefined') {
    return { token: null, homeScreen: 'welcome' };
  }
  const token = extractTokenFromLocation(window.location.search, window.location.hash);
  if (token) {
    return { token, homeScreen: 'welcome' };
  }
  if (window.location.hash === '#criar') {
    return { token: null, homeScreen: 'create' };
  }
  if (window.location.hash === '#partilhar') {
    return { token: null, homeScreen: 'recover' };
  }
  return { token: null, homeScreen: 'welcome' };
}

export function App() {
  const [route, setRoute] = useState<{ token: string | null; homeScreen: HomeScreen }>(() =>
    readRouteFromWindow(),
  );

  useEffect(() => {
    const handlePopState = () => {
      setRoute(readRouteFromWindow());
    };
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handlePopState);
    };
  }, []);

  const { token, homeScreen } = route;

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

  const navigateHomeScreen = (nextScreen: HomeScreen) => {
    const basePath = window.location.pathname || '/';
    const hash = nextScreen === 'create' ? '#criar' : nextScreen === 'recover' ? '#partilhar' : '';
    window.history.pushState(null, '', `${basePath}${hash}`);
    setRoute({ token: null, homeScreen: nextScreen });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenToken = (nextToken: string) => {
    const nextUrl = `${window.location.pathname || '/'}?s=${nextToken}`;
    window.history.pushState(null, '', nextUrl);
    setRoute({ token: nextToken, homeScreen: 'welcome' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <main className="app-root">
      {token ? (
        <ParticipantView
          key={token}
          token={token}
          onGoHome={() => navigateHomeScreen('welcome')}
        />
      ) : homeScreen === 'welcome' ? (
        <HomeWelcomeView
          lastSession={lastSession}
          lastCreatedDraw={lastCreatedDraw}
          onResumeToken={handleOpenToken}
          onStartOrganizer={() => navigateHomeScreen('create')}
          onOpenLastCreated={() => navigateHomeScreen('recover')}
        />
      ) : (
        <CreateDrawView
          key={homeScreen}
          initialToken={homeScreen === 'recover' ? lastCreatedDraw?.token : null}
          onDrawGenerated={() => {
            const basePath = window.location.pathname || '/';
            window.history.replaceState(null, '', `${basePath}#partilhar`);
          }}
          onOpenToken={handleOpenToken}
          onBackHome={() => navigateHomeScreen('welcome')}
        />
      )}
    </main>
  );
}

export default App;
