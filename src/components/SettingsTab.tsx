import type { Category, Expense, Trip } from '../types';
import type { SettlementCloseoutSummary } from '../utils/settlement';
import type { ConfirmRequest } from './ConfirmDialog';
import { SettingsView, type ThemePref } from './SettingsView';

type Props = {
  categories: Category[];
  activeTripExpenses: Expense[];
  settlementCloseout?: SettlementCloseoutSummary;
  onAddCategory: (name: string, icon: string) => Promise<void>;
  onDeleteCategory: (categoryId: string, replacementCategoryId: string | null) => Promise<void>;
  onExportCsv: () => void;
  onOpenSplitwiseImport?: () => void;
  isAdmin: boolean;
  onOpenGlobalSettings?: () => void;
  onOpenSuperadminPortal?: () => void;
  onOpenOpsBugs?: () => void;

  themePref?: ThemePref;
  setThemePref?: (v: ThemePref) => void;
  onExportJson?: () => void;
  showImportArea?: boolean;
  setShowImportArea?: (v: boolean) => void;
  importJson?: string;
  setImportJson?: (v: string) => void;
  importStatus?: 'idle' | 'pending' | 'success' | 'error';
  importErrorMessage?: string | null;
  onImport?: (jsonOverride?: string) => void;
  onClearDatabase?: () => void;
  onLoadDemoTrip?: () => void;
  archivedTrips?: Trip[];
  onRestoreTrip?: (trip: Trip) => void;
  onDeleteTrip?: (trip: Trip) => void;
  userEmail?: string | null;
  onSignOut?: () => void;
  onDeleteAccount?: () => void;
  pwaInstallable?: boolean;
  onInstallApp?: () => void;
  onRequestConfirm?: (req: ConfirmRequest) => void;
  onOpenShareTrip?: () => void;
  onNavigateToBalances?: () => void;
  onOpenCloseout?: () => void;
  baseCurrency?: string;
  onOpenFxRates?: () => void;
  onOpenMediaGallery?: () => void;
  onOpenOfflineSnapshot?: () => void;
  onOpenDocumentVault?: () => void;
  onOpenLiveLocationShare?: () => void;
  onOpenTripWrapped?: () => void;
  isSurfaceVisible?: boolean;
  initialSubScreen?: 'categories' | 'recycle-bin' | null;
  onReturnToTripSettings?: () => void;
  onOpenTripSettings?: () => void;
};

export function SettingsTab({
  categories,
  activeTripExpenses,
  settlementCloseout,
  onAddCategory,
  onDeleteCategory,
  onExportCsv,
  onOpenSplitwiseImport,
  isAdmin,
  themePref = 'light',
  setThemePref = () => {},
  onExportJson,
  showImportArea,
  setShowImportArea,
  importJson,
  setImportJson,
  importStatus,
  importErrorMessage,
  onImport,
  onClearDatabase,
  onLoadDemoTrip,
  archivedTrips,
  onRestoreTrip,
  onDeleteTrip,
  userEmail,
  onSignOut,
  onDeleteAccount,
  pwaInstallable,
  onInstallApp,
  onOpenSuperadminPortal,
  onOpenOpsBugs,
  onRequestConfirm,
  onOpenShareTrip,
  onNavigateToBalances,
  onOpenCloseout,
  baseCurrency,
  onOpenFxRates,
  onOpenMediaGallery,
  onOpenOfflineSnapshot,
  onOpenDocumentVault,
  onOpenLiveLocationShare,
  onOpenTripWrapped,
  isSurfaceVisible = true,
  initialSubScreen,
  onReturnToTripSettings,
  onOpenTripSettings,
}: Props) {
  return (
    <SettingsView
      categories={categories}
      activeTripExpenses={activeTripExpenses}
      settlementCloseout={settlementCloseout}
      onAddCategory={onAddCategory}
      onDeleteCategory={onDeleteCategory}
      onExportCsv={onExportCsv}
      onOpenSplitwiseImport={onOpenSplitwiseImport}
      isAdmin={isAdmin}
      themePref={themePref}
      setThemePref={setThemePref}
      onExportJson={onExportJson}
      showImportArea={showImportArea}
      setShowImportArea={setShowImportArea}
      importJson={importJson}
      setImportJson={setImportJson}
      importStatus={importStatus}
      importErrorMessage={importErrorMessage}
      onImport={onImport}
      onClearDatabase={onClearDatabase}
      onLoadDemoTrip={onLoadDemoTrip}
      archivedTrips={archivedTrips}
      onRestoreTrip={onRestoreTrip}
      onDeleteTrip={onDeleteTrip}
      userEmail={userEmail}
      onSignOut={onSignOut}
      onDeleteAccount={onDeleteAccount}
      pwaInstallable={pwaInstallable}
      onInstallApp={onInstallApp}
      onOpenSuperadminPortal={onOpenSuperadminPortal}
      onOpenOpsBugs={onOpenOpsBugs}
      onRequestConfirm={onRequestConfirm}
      onOpenShareTrip={onOpenShareTrip}
      onNavigateToBalances={onNavigateToBalances}
      onOpenCloseout={onOpenCloseout}
      hasActiveTrip={true}
      baseCurrency={baseCurrency}
      onOpenFxRates={onOpenFxRates}
      onOpenMediaGallery={onOpenMediaGallery}
      onOpenOfflineSnapshot={onOpenOfflineSnapshot}
      onOpenDocumentVault={onOpenDocumentVault}
      onOpenLiveLocationShare={onOpenLiveLocationShare}
      onOpenTripWrapped={onOpenTripWrapped}
      isSurfaceVisible={isSurfaceVisible}
      initialSubScreen={initialSubScreen ?? null}
      onReturnToTripSettings={onReturnToTripSettings}
      onOpenTripSettings={onOpenTripSettings}
    />
  );
}
