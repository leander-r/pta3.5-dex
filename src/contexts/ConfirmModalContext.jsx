// ============================================================
// ConfirmModal Context
// ============================================================
// Separate from ModalContext because many components only need the stable
// showConfirm callback and shouldn't re-render when some other modal opens.

import { createContext, useContext, useState, useCallback, useMemo } from 'react';

const ConfirmModalContext = createContext(null);

export const useConfirmModal = () => {
    const context = useContext(ConfirmModalContext);
    if (!context) {
        throw new Error('useConfirmModal must be used within ConfirmModalProvider');
    }
    return context;
};

export const ConfirmModalProvider = ({ children }) => {
    const [confirmModal, setConfirmModal] = useState({
        show: false, title: '', message: '', confirmLabel: 'Confirm',
        cancelLabel: 'Cancel', danger: false, inputConfig: null,
        onConfirm: null, onCancel: null
    });

    const showConfirm = useCallback((options) => {
        setConfirmModal({
            show: true, confirmLabel: 'Confirm', cancelLabel: 'Cancel',
            danger: false, inputConfig: null, onConfirm: null, onCancel: null,
            ...options
        });
    }, []);

    const value = useMemo(() => ({
        confirmModal,
        setConfirmModal,
        showConfirm
    }), [confirmModal, setConfirmModal, showConfirm]);

    return (
        <ConfirmModalContext.Provider value={value}>
            {children}
        </ConfirmModalContext.Provider>
    );
};

export default ConfirmModalContext;
