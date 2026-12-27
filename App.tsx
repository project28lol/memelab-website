
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { AnimatedBackground } from './components/AnimatedBackground';
import { Footer } from './components/Footer';
import { LoadingScreen } from './components/LoadingScreen';
import { Navbar } from './components/Navbar';
import { useLatestRelease } from './hooks/useLatestRelease';
import { AboutPage } from './pages/AboutPage';
import { DownloadPage } from './pages/DownloadPage';
import { Home } from './pages/Home';

const OwnerConsole = lazy(() => import('./pages/OwnerConsole'));

const BASE_PATH = import.meta.env.BASE_URL;

function normalizePath(pathname: string): string {
  const cleaned = pathname.replace(/\/+$/, '') || '/';
  return cleaned.toLowerCase();
}

function getRoutePath(pathname: string): string {
  const basePath = BASE_PATH.replace(/\/+$/, '');

  const path = pathname.startsWith(basePath)
    ? pathname.slice(basePath.length) || '/'
    : pathname;

  return normalizePath(path);
}

function getPublicPath(path: string): string {
  const normalized = normalizePath(path);
  const basePath = BASE_PATH.replace(/\/+$/, '');

  if (normalized === '/') {
    return BASE_PATH;
  }

  return `${basePath}${normalized}`;
}

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() =>
    getRoutePath(window.location.pathname)
  );

  const [showIntro, setShowIntro] = useState<boolean>(() => {
    const initial = getRoutePath(window.location.pathname);
    return initial !== '/owner' && initial !== '/console';
  });

  const isOwnerRoute =
    currentPath === '/owner' || currentPath === '/console';

  const { release, loading, error, refresh } = useLatestRelease();

  const navigate = useCallback((path: string) => {
    const normalized = normalizePath(path);
    const publicPath = getPublicPath(normalized);

    if (window.location.pathname !== publicPath) {
      window.history.pushState({}, '', publicPath);
    }

    setCurrentPath(normalized);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(getRoutePath(window.location.pathname));
    };

    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  if (isOwnerRoute) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-black text-xs tracking-wide text-white/50">
            Loading console
          </div>
        }
      >
        <OwnerConsole onNavigate={navigate} />
      </Suspense>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col bg-black text-white">
      {showIntro && (
        <LoadingScreen onComplete={() => setShowIntro(false)} />
      )}

      <AnimatedBackground />

      <Navbar
        currentPath={currentPath}
        onNavigate={navigate}
      />

      <main className="flex-1">
        {currentPath === '/' ? (
          <Home
            release={release}
            loading={loading}
            error={error}
            onRetry={() => void refresh()}
            onNavigate={navigate}
          />
        ) : currentPath === '/about' ? (
          <AboutPage onNavigate={navigate} />
        ) : currentPath === '/download' ? (
          <DownloadPage
            release={release}
            loading={loading}
            error={error}
            onRetry={() => void refresh()}
          />
        ) : (
          <section className="mx-auto flex max-w-2xl flex-col items-center justify-center px-5 py-32 text-center">
            <p className="font-mono-tabular text-xs text-[#7B2CFF]">
              404
            </p>

            <h1 className="font-display mt-3 text-4xl font-medium tracking-tight text-white">
              Page not found
            </h1>

            <p className="mt-3 text-sm text-white/55">
              The page you requested does not exist on MemeLab.
            </p>

            <button
              type="button"
              onClick={() => navigate('/')}
              className="ml-btn-solid mt-8 h-11 rounded-full px-6 text-sm font-medium cursor-pointer"
            >
              Return home
            </button>
          </section>
        )}
      </main>

      <Footer onNavigate={navigate} />
    </div>
  );
}
