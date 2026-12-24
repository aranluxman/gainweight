import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import App from './App';
import { AuthProvider, useAuth } from './state/auth';
import { StoreProvider } from './state/store';
import { ToastProvider } from './state/toast';
import { Frame, NewPassword, SignIn } from './pages/SignIn';
import { Onboarding } from './pages/Onboarding';
import { Logo, PrimaryButton } from './components/ui';

registerSW({ immediate: true });

function Root() {
  const { user, recovering, doneRecovering } = useAuth();
  if (user === undefined) return <Splash />;
  if (!user) return <SignIn />;
  if (recovering) return <NewPassword onDone={doneRecovering} />;
  return (
    <StoreProvider
      key={user.id}
      user={user}
      loading={<Splash />}
      failed={(retry) => (
        <Frame>
          <h1 className="title text-[30px] font-bold">Can’t reach your account</h1>
          <p className="mt-3 text-[16px] leading-relaxed text-muted">Check your internet. Your data is safe.</p>
          <PrimaryButton className="mt-7" onClick={retry}>Try again</PrimaryButton>
        </Frame>
      )}
      onboarding={(finish) => <Onboarding user={user} onFinish={finish} />}
    >
      <App />
    </StoreProvider>
  );
}

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center" role="status" aria-label="Loading">
      <span className="animate-pulse"><Logo size={76} /></span>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <AuthProvider>
        <Root />
      </AuthProvider>
    </ToastProvider>
  </StrictMode>,
);
