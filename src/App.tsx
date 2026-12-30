import { useEffect, useState } from 'react';
import AuthScreen from './components/AuthScreen';
import DashboardScreen from './components/DashboardScreen';
import { onUnauthorized, setAccessToken } from './lib/api';
import type { User } from './types';

export default function App() {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    onUnauthorized(() => {
      setAccessToken(null);
      setUser(null);
    });
    return () => onUnauthorized(null);
  }, []);

  if (!user) {
    return <AuthScreen onAuthenticated={(authenticatedUser) => setUser(authenticatedUser)} />;
  }

  return (
    <DashboardScreen
      user={user}
      onSignedOut={() => {
        setAccessToken(null);
        setUser(null);
      }}
    />
  );
}
