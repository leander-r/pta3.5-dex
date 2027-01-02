import React, { useState } from 'react';

const CATEGORIES = ['Physical', 'Special', 'Status'];

/**
 * Pokémon Showdown's icon for a move category. Looks the same on every device, unlike
 * emoji. Pass `label` where no category text stands next to it: the icon then has a name
 * for screen readers, and the first letter shows if the image can't load.
 *
 * Exported cards keep emoji instead (CARD_TOKENS.categoryIcons): Showdown doesn't let
 * other sites read its images, so these icons would be missing from the saved picture.
 */
const MoveCategoryIcon = ({ category, size = 12, label = false }) => {
    const [broken, setBroken] = useState(false);
    // Styles are new in PTA3.5, so Showdown has no icon for them
    if (category === 'Style') return label ? <span title="Style">✦</span> : <span aria-hidden="true">✦</span>;
    if (!CATEGORIES.includes(category)) return null;
    if (broken) return label ? <span title={category}>{category.charAt(0)}</span> : null;
    return (
        <img
            src={`https://play.pokemonshowdown.com/sprites/categories/${category}.png`}
            alt={label ? category : ''}
            title={label ? category : undefined}
            onError={() => setBroken(true)}
            style={{ height: `${size}px`, width: 'auto', imageRendering: 'pixelated', borderRadius: '2px', verticalAlign: 'middle' }}
        />
    );
};

export default MoveCategoryIcon;
