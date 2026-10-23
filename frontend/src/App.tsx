import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactLenis, useLenis } from 'lenis/react';
import { ThemeProvider } from './hooks/useTheme';
import { AuthRoleProvider, useAuthRole } from './hooks/useAuthRole';
import { useAuth, useUser } from '@clerk/clerk-react';
import { BoardInteractionProvider } from './hooks/useBoardInteraction';
import { CityScene } from './scene/CityScene';
import { Navbar } from './components/Navbar';
import { RouteGuard } from './components/RouteGuard';
import { Landing } from './pages/Landing';
import { CitizenReport } from './pages/CitizenReport';
import { DriverDashboard } from './pages/DriverDashboard';
import { SupervisorVerification } from './pages/SupervisorVerification';
import { AuthPage } from './pages/Auth';
import { AdminDashboard } from './pages/AdminDashboard';
import { BinState } from './lib/constants';

const clerkPubKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
const isClerkLive = Boolean(clerkPubKey && clerkPubKey.startsWith('pk_') && !clerkPubKey.includes('sample'));

function ClerkSyncBridge() {
  const { syncClerkSession } = useAuthRole();
  const { isSignedIn, getToken } = useAuth();
  const { user } = useUser();

  useEffect(() => {
    if (isSignedIn && user) {
      syncClerkSession(getToken, user);
    }
  }, [isSignedIn, user, getToken, syncClerkSession]);

  return null;
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30,
      refetchOnWindowFocus: false,
    },
  },
});

function ScrollResetOnNavigate() {
  const { pathname } = useLocation();
  const lenis = useLenis();

  useEffect(() => {
    if (lenis) {
      lenis.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, lenis]);

  return null;
}

export function App() {
  // Shared state: when user centers/interacts with stages on the landing page, 3D bins synchronize!
  const [forcedState, setForcedState] = useState<BinState | null>(null);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthRoleProvider>
          {isClerkLive && <ClerkSyncBridge />}
          <BoardInteractionProvider>
            <BrowserRouter>
              <ReactLenis
                root
                options={{
                  lerp: 0.08,
                  duration: 1.2,
                  smoothWheel: true,
                  syncTouch: false,
                }}
              >
                <ScrollResetOnNavigate />
                <div className="relative min-h-screen bg-bg text-ink font-body selection:bg-accent selection:text-ink">
                  {/* Persistent 3D Hero City Canvas behind all pages */}
                  <CityScene forcedState={forcedState} />

                {/* Floating Glass Pill Navbar */}
                <Navbar />

                {/* Main Content Area: pointer-events-none on wrapper to allow clicks through to 3D canvas */}
                <main className="relative z-10 pointer-events-none">
                  <Routes>
                    <Route
                      path="/"
                      element={<Landing onStageChange={setForcedState} />}
                    />
                    <Route
                      path="/report"
                      element={<CitizenReport />}
                    />
                    <Route
                      path="/driver"
                      element={
                        <RouteGuard allowedRoles={['driver']}>
                          <DriverDashboard />
                        </RouteGuard>
                      }
                    />
                    <Route
                      path="/supervisor"
                      element={
                        <RouteGuard allowedRoles={['supervisor']}>
                          <SupervisorVerification />
                        </RouteGuard>
                      }
                    />
                    <Route
                      path="/admin"
                      element={
                        <RouteGuard allowedRoles={['admin']}>
                          <AdminDashboard />
                        </RouteGuard>
                      }
                    />
                    <Route
                      path="/sign-in"
                      element={<AuthPage mode="sign-in" />}
                    />
                    <Route
                      path="/sign-up"
                      element={<AuthPage mode="sign-up" />}
                    />
                    <Route
                      path="*"
                      element={<Landing onStageChange={setForcedState} />}
                    />
                  </Routes>
                </main>
              </div>
            </ReactLenis>
            </BrowserRouter>
          </BoardInteractionProvider>
        </AuthRoleProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
