// ============================================================
// DetailModal Context
// ============================================================
// Separate from ModalContext because list rows and cards only need the stable
// showDetail callback and shouldn't re-render when some other modal opens.

import { createContext, useContext, useState, useCallback, useMemo } from 'react';

const DetailModalContext = createContext(null);

export const useDetailModal = () => {
    const context = useContext(DetailModalContext);
    if (!context) {
        throw new Error('useDetailModal must be used within DetailModalProvider');
    }
    return context;
};

export const DetailModalProvider = ({ children }) => {
    const [detailModal, setDetailModal] = useState({
        show: false,
        type: '',
        name: '',
        data: null
    });

    const showDetail = useCallback((type, name, data) => {
        setDetailModal({ show: true, type, name, data });
    }, []);

    const value = useMemo(() => ({
        detailModal,
        setDetailModal,
        showDetail
    }), [detailModal, setDetailModal, showDetail]);

    return (
        <DetailModalContext.Provider value={value}>
            {children}
        </DetailModalContext.Provider>
    );
};

export default DetailModalContext;
