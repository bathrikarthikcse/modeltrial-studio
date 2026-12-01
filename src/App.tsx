import React from 'react';
import { AppErrorBoundary, AppShell } from './components/layout/AppShell';
import { DatasetExplorerPage } from './features/dataset-explorer/DatasetExplorerPage';
import { ExperimentArenaPage } from './features/experiment-arena/ExperimentArenaPage';
import { ExperimentHistoryPage } from './features/experiment-history/ExperimentHistoryPage';
import { ExplainabilityStudioPage } from './features/explainability/ExplainabilityStudioPage';
import { FeatureEngineeringPage } from './features/feature-engineering/FeatureEngineeringPage';
import { ModelEvaluationPage } from './features/model-evaluation/ModelEvaluationPage';
import { ModelLaboratoryPage } from './features/model-laboratory/ModelLaboratoryPage';
import { OverviewPage } from './features/overview/OverviewPage';
import { PreprocessingStudioPage } from './features/preprocessing/PreprocessingStudioPage';
import { ReportsExportsPage } from './features/reports/ReportsExportsPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { VisualizationStudioPage } from './features/visualization/VisualizationStudioPage';
import { LabProvider, useLab } from './store/LabContext';

const ActiveRouteView: React.FC = () => {
  const { activeRoute } = useLab();

  switch (activeRoute) {
    case 'overview':
      return <OverviewPage />;
    case 'explorer':
      return <DatasetExplorerPage />;
    case 'preprocessing':
      return <PreprocessingStudioPage />;
    case 'visualization':
      return <VisualizationStudioPage />;
    case 'feature-engineering':
      return <FeatureEngineeringPage />;
    case 'model-lab':
      return <ModelLaboratoryPage />;
    case 'evaluation':
      return <ModelEvaluationPage />;
    case 'arena':
      return <ExperimentArenaPage />;
    case 'explainability':
      return <ExplainabilityStudioPage />;
    case 'history':
      return <ExperimentHistoryPage />;
    case 'reports':
      return <ReportsExportsPage />;
    case 'settings':
      return <SettingsPage />;
    default:
      return <OverviewPage />;
  }
};

export default function App() {
  return (
    <AppErrorBoundary>
      <LabProvider>
        <AppShell>
          <ActiveRouteView />
        </AppShell>
      </LabProvider>
    </AppErrorBoundary>
  );
}
