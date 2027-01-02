// Loyalty levels 0-5: label, colour, icon and description
export const LOYALTY_INFO = [
    { level: 0, label: 'Hostile',  color: '#b71c1c', icon: '💢', desc: 'Constantly tries to escape. Ignores or attacks trainer. Disobeys in battle.' },
    { level: 1, label: 'Wary',     color: '#e65100', icon: '😒', desc: 'Unfriendly but not hostile. Occasionally ignores commands, chooses different moves.' },
    { level: 2, label: 'Neutral',  color: '#f57f17', icon: '😐', desc: 'Obedient but not close. Sees trainer as a means to food and shelter. Performs well in battle.' },
    { level: 3, label: 'Friendly', color: '#2e7d32', icon: '😊', desc: 'Obeys commands, protects allies. Values trainer as much as trainer values them.' },
    { level: 4, label: 'Bonded',   color: '#1565c0', icon: '💙', desc: 'Closest relationship — knows what trainer expects, very happy. Almost always acts optimally.' },
    { level: 5, label: 'Perfect',  color: '#6a1b9a', icon: '💜', desc: 'Perfect understanding. Proactive — almost acts without command. A rare, lifetime bond.' },
];
