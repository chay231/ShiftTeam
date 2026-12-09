import {useEffect} from 'react';
import {Route, Routes, useLocation} from 'react-router-dom';

import {AppShell} from '@astryxdesign/core/AppShell';
import {Theme} from '@astryxdesign/core/theme';

import {shiftteamTheme} from './theme/shiftteam';
import {ColorModeProvider, useColorMode} from './theme/colorMode';
import {PreferencesProvider} from './data/preferences';

import {AppHeader} from './components/layout/AppHeader';

import {HomePage} from './pages/HomePage';
import {InstructionPage} from './pages/InstructionPage';
import {CatalogPage} from './pages/CatalogPage';
import {ProfilePage} from './pages/ProfilePage';
import {AboutPage} from './pages/AboutPage';
import {NotFoundPage} from './pages/NotFoundPage';

function RoutedApp() {
  const {mode} = useColorMode();
  const location = useLocation();

  const isWorkspace = location.pathname.startsWith('/instruction/');

  useEffect(() => {
    window.scrollTo({top: 0, behavior: 'auto'});
  }, [location.pathname]);

  return (
    <Theme theme={shiftteamTheme} mode={mode}>
      <AppShell topNav={<AppHeader />} height={isWorkspace ? 'fill' : 'auto'} variant="surface">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/instruction/:id" element={<InstructionPage />} />
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AppShell>
    </Theme>
  );
}

export function App() {
  return (
    <ColorModeProvider>
      <PreferencesProvider>
        <RoutedApp />
      </PreferencesProvider>
    </ColorModeProvider>
  );
}
