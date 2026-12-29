import React from 'react';

const UndoButton = ({ onClick, label }) => (
    <button
        onClick={(e) => { e.stopPropagation(); onClick(); }}
        onKeyDown={(e) => e.stopPropagation()}
        aria-label={label}
        title={label}
        style={{
            padding: '4px 10px', borderRadius: '12px', border: '1px solid var(--purple-text)',
            background: 'var(--input-bg)', color: 'var(--purple-text)',
            fontSize: '12px', fontWeight: 'bold', cursor: 'pointer'
        }}
    >
        ↩ Undo
    </button>
);

export default UndoButton;
