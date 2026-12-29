import React from 'react';

/** The app's one look for "nothing here yet". `compact` is for small panels and tiles. */
const EmptyState = ({ icon, title, children, compact, style }) => (
    <div className="empty-state" style={{ ...(compact && { padding: '18px 16px' }), ...style }}>
        <span className="empty-state-icon" aria-hidden="true" style={compact ? { fontSize: '28px', marginBottom: '6px' } : undefined}>{icon}</span>
        <p className="empty-state-title" style={{ marginBottom: children ? undefined : 0, ...(compact && { fontSize: '13px' }) }}>{title}</p>
        {children && <p className="empty-state-description">{children}</p>}
    </div>
);

export default EmptyState;
