import { useState, useRef } from 'react';

export const PAGE_SIZE = 30;

/** Splits a filtered list into pages. Goes back to the first page when `resetKey` changes. */
const usePagination = (items, resetKey, pageSize = PAGE_SIZE) => {
    const [page, setPage] = useState(0);
    const listRef = useRef(null);

    const [prevKey, setPrevKey] = useState(resetKey);
    if (prevKey !== resetKey) {
        setPrevKey(resetKey);
        setPage(0);
    }

    const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
    const current = Math.min(page, totalPages - 1); // the list may have shrunk
    const goToPage = (next) => {
        setPage(next);
        if (listRef.current) {
            listRef.current.scrollTop = 0;
            listRef.current.scrollIntoView?.({ block: 'start' });
        }
    };

    return {
        pageItems: items.slice(current * pageSize, (current + 1) * pageSize),
        listRef,
        pager: { page: current, totalPages, total: items.length, pageSize, goToPage }
    };
};

export default usePagination;
