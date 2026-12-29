// ============================================================
// Modals Container Component
// ============================================================
// Renders all app-level modals in one place (extracted from App.jsx).
// Each modal is lazy-loaded — its JS chunk is fetched only when the
// modal is first opened, not at app startup.

import React, { lazy, Suspense } from 'react';

const HelpModal           = lazy(() => import('../modals/HelpModal.jsx'));
const CustomFeatureModal  = lazy(() => import('../modals/CustomFeatureModal.jsx'));
const CustomMoveModal    = lazy(() => import('../modals/CustomMoveModal.jsx'));
const CustomSpeciesModal = lazy(() => import('../modals/CustomSpeciesModal.jsx'));
const CustomOriginModal  = lazy(() => import('../modals/CustomOriginModal.jsx'));
const MoveLearnModal     = lazy(() => import('../modals/MoveLearnModal.jsx'));
const CardExportModal    = lazy(() => import('../modals/CardExportModal.jsx'));
const DetailModal        = lazy(() => import('../modals/DetailModal.jsx'));
const BulkExpModal       = lazy(() => import('../modals/BulkExpModal.jsx'));
const ConfirmModal       = lazy(() => import('../modals/ConfirmModal.jsx'));
const ComparisonModal    = lazy(() => import('../modals/ComparisonModal.jsx'));
const SaveLoadModal      = lazy(() => import('../modals/SaveLoadModal.jsx'));
const PrintSheetModal    = lazy(() => import('../modals/PrintSheetModal.jsx'));
const GettingStartedModal = lazy(() => import('../modals/GettingStartedModal.jsx'));
const HelpHubModal        = lazy(() => import('../modals/HelpHubModal.jsx'));

// null fallback: modals appear when the user triggers them, so a loading
// spinner inside the modal would be jarring. The chunk is small enough
// that the delay is imperceptible after the first open.
const ModalsContainer = () => (
    <Suspense fallback={null}>
        <CustomFeatureModal />
        <CustomMoveModal />
        <CustomSpeciesModal />
        <CustomOriginModal />
        <MoveLearnModal />
        <CardExportModal />
        <DetailModal />
        <BulkExpModal />
        <ComparisonModal />
        <SaveLoadModal />
        <PrintSheetModal />
        <ConfirmModal />
        <HelpModal />
        <GettingStartedModal />
        <HelpHubModal />
    </Suspense>
);

export default ModalsContainer;
