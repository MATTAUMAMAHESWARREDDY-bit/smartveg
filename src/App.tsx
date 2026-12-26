import React from 'react';
import { Layout } from './components/Layout';
import { SmartVegProvider, useSmartVeg } from './context/SmartVegContext';
import { AlertsPage } from './pages/AlertsPage';
import { DashboardPage } from './pages/DashboardPage';
import { DeviceManagementPage } from './pages/DeviceManagementPage';
import { FreshnessGuidePage } from './pages/FreshnessGuidePage';
import { FreshnessPredictionPage } from './pages/FreshnessPredictionPage';
import { LiveMonitoringPage } from './pages/LiveMonitoringPage';
import { StorageModePage } from './pages/StorageModePage';

const ActivePageView: React.FC = () => {
  const { activePage } = useSmartVeg();

  switch (activePage) {
    case 'dashboard':
      return <DashboardPage />;
    case 'live-monitoring':
      return <LiveMonitoringPage />;
    case 'storage-mode':
      return <StorageModePage />;
    case 'alerts':
      return <AlertsPage />;
    case 'freshness-guide':
      return <FreshnessGuidePage />;
    case 'freshness-prediction':
      return <FreshnessPredictionPage />;
    case 'device-management':
      return <DeviceManagementPage />;
    default:
      return <DashboardPage />;
  }
};

export function App() {
  return (
    <SmartVegProvider>
      <Layout>
        <ActivePageView />
      </Layout>
    </SmartVegProvider>
  );
}

export default App;
