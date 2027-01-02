// ============================================================
// Toast Container Component
// ============================================================
// Renders toast notifications from the global toast utility

import React, { useState, useEffect, useCallback, useRef } from 'react';
import toast from '../../utils/toast.js';

const ToastContainer = () => {
    const [toasts, setToasts] = useState([]);

    // Timers and time left per toast, so hovering or focusing one pauses its countdown
    const timersRef = useRef({});

    const stop = (id) => {
        const timer = timersRef.current[id];
        clearTimeout(timer?.exit);
        clearTimeout(timer?.remove);
    };

    const start = useCallback((id, remaining) => {
        timersRef.current[id] = {
            remaining,
            startedAt: Date.now(),
            exit: setTimeout(() => {
                setToasts(prev => prev.map(x => x.id === id ? { ...x, exiting: true } : x));
            }, Math.max(remaining - 300, 0)),
            remove: setTimeout(() => {
                setToasts(prev => prev.filter(x => x.id !== id));
                delete timersRef.current[id];
            }, remaining)
        };
    }, []);

    useEffect(() => {
        const unsubscribe = toast.subscribe(t => {
            setToasts(prev => [...prev, { ...t, exiting: false }]);
            start(t.id, t.duration);
        });
        return () => {
            unsubscribe();
            Object.keys(timersRef.current).forEach(stop);
        };
    }, [start]);

    const pauseToast = (id) => {
        const timer = timersRef.current[id];
        if (!timer?.startedAt) return; // gone, or already paused by the other of hover/focus
        stop(id);
        timer.remaining = Math.max(timer.remaining - (Date.now() - timer.startedAt), 1000);
        timer.startedAt = null;
        setToasts(prev => prev.map(x => x.id === id ? { ...x, exiting: false } : x));
    };

    const resumeToast = (id, element) => {
        const timer = timersRef.current[id];
        // Stay paused while the pointer or the focus is still there
        if (!timer || timer.startedAt || element.matches(':hover') || element.contains(document.activeElement)) return;
        start(id, timer.remaining);
    };

    const dismissToast = useCallback((id) => {
        stop(id);
        start(id, 300);
    }, [start]);

    if (toasts.length === 0) return null;

    const typeStyles = {
        success: { bg: 'var(--tone-green-bg)', border: '#4caf50', icon: '\u2713', color: 'var(--tone-green-text)' },
        error: { bg: 'var(--tone-red-bg)', border: '#f44336', icon: '\u2717', color: 'var(--tone-red-text)' },
        warning: { bg: 'var(--tone-orange-bg)', border: '#ff9800', icon: '\u26A0', color: 'var(--tone-orange-text)' },
        info: { bg: 'var(--tone-blue-bg)', border: '#2196f3', icon: '\u2139', color: 'var(--tone-blue-text)' }
    };

    return (
        <div className="toast-container" style={{
            position: 'fixed',
            right: '16px',
            zIndex: 100000,
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            maxWidth: '400px',
            width: '90vw',
            pointerEvents: 'none'
        }}>
            {toasts.map(t => {
                const s = typeStyles[t.type] || typeStyles.info;
                return (
                    <div
                        key={t.id}
                        role={t.type === 'error' || t.type === 'warning' ? 'alert' : 'status'}
                        className={`toast-notification toast-${t.type}`}
                        style={{
                            background: s.bg,
                            border: `2px solid ${s.border}`,
                            borderRadius: '10px',
                            padding: '12px 16px',
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '10px',
                            boxShadow: 'var(--shadow-md)',
                            pointerEvents: 'auto',
                            animation: t.exiting ? 'toastOut 0.3s ease forwards' : 'toastIn 0.3s ease',
                            cursor: 'pointer',
                            whiteSpace: 'pre-line',
                            fontSize: '14px',
                            lineHeight: '1.4'
                        }}
                        onClick={() => dismissToast(t.id)}
                        onMouseEnter={() => pauseToast(t.id)}
                        onMouseLeave={(e) => resumeToast(t.id, e.currentTarget)}
                        onFocus={() => pauseToast(t.id)}
                        onBlur={(e) => {
                            // The focus has only moved once this handler is done
                            const element = e.currentTarget;
                            setTimeout(() => resumeToast(t.id, element));
                        }}
                    >
                        <span style={{
                            fontSize: '18px',
                            lineHeight: '1',
                            flexShrink: 0,
                            marginTop: '1px',
                            color: s.color
                        }}>{s.icon}</span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                            <span style={{ color: s.color, fontWeight: 500 }}>
                                {t.message}
                            </span>
                            {t.action && (
                                <div style={{ marginTop: '6px' }}>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            t.action.onClick();
                                            dismissToast(t.id);
                                        }}
                                        style={{
                                            padding: '3px 12px',
                                            background: s.color,
                                            color: s.bg,
                                            border: 'none',
                                            borderRadius: '4px',
                                            cursor: 'pointer',
                                            fontSize: '12px',
                                            fontWeight: 700
                                        }}
                                    >
                                        {t.action.label}
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export default ToastContainer;
