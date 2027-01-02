import React from 'react';

/** Page controls for usePagination. Shows nothing when everything fits on one page. */
const Pager = ({ page, totalPages, total, pageSize, goToPage }) => {
    if (totalPages <= 1) return null;
    const button = (label, text, target, disabled) => (
        <button
            onClick={() => goToPage(target)}
            disabled={disabled}
            aria-label={label}
            style={{
                minWidth: '40px', minHeight: '40px', padding: '6px 12px', borderRadius: '6px',
                border: '1px solid var(--border-medium)', background: 'var(--input-bg)', color: 'var(--text-primary)',
                cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.4 : 1, fontSize: '13px'
            }}
        >{text}</button>
    );
    return (
        <nav aria-label="Pages" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginTop: '12px', flexWrap: 'wrap' }}>
            {button('First page', '«', 0, page === 0)}
            {button('Previous page', '‹', page - 1, page === 0)}
            <span aria-live="polite" style={{ fontSize: '12px', color: 'var(--text-muted)', padding: '0 4px', textAlign: 'center' }}>
                Page {page + 1} of {totalPages} ({page * pageSize + 1}–{Math.min((page + 1) * pageSize, total)} of {total})
            </span>
            {button('Next page', '›', page + 1, page >= totalPages - 1)}
            {button('Last page', '»', totalPages - 1, page >= totalPages - 1)}
        </nav>
    );
};

export default Pager;
