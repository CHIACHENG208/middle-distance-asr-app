import React, { createContext, useContext, useMemo } from 'react';
import { loadAppState } from '../utils/storage';
import { ConfigProvider, useConfig } from './ConfigContext';
import { AuthProvider, useAuth } from './AuthContext';
import { TeamDataProvider, useTeamData } from './TeamDataContext';

export { useConfig } from './ConfigContext';
export { useAuth } from './AuthContext';
export { useTeamData } from './TeamDataContext';

const AppContext = createContext(null);

function AppContextBridge({ children }) {
  const config = useConfig();
  const auth = useAuth();
  const team = useTeamData();

  const value = useMemo(
    () => ({
      ...config,
      ...auth,
      ...team,
    }),
    [config, auth, team]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function AppProvider({ children }) {
  const initialState = useMemo(() => loadAppState(), []);

  return (
    <ConfigProvider initialAppConfig={initialState.appConfig}>
      <AuthProvider>
        <TeamDataProvider initialState={initialState}>
          <AppContextBridge>{children}</AppContextBridge>
        </TeamDataProvider>
      </AuthProvider>
    </ConfigProvider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp 必須在 AppProvider 內呼叫');
  return ctx;
}

export function useOptionalApp() {
  return useContext(AppContext);
}
