// ============================================================
// CLASS FEATURES: PTA3 → PTA3.5
// ============================================================
// The 3.5 Handbook replaced some class features, added others and moved a few to another level.
// Trainers made before that keep what they have until the player asks for the update.

const LEVEL = /^Level (\d+)$/i;

export const featureName = (feature) => (typeof feature === 'object' ? feature?.name : feature);

/** The class level at which a feature is granted, or null if it isn't granted any more. */
export const getFeatureLevel = (data) => {
    const match = (data?.prerequisites || '').match(LEVEL);
    return match ? parseInt(match[1]) : null;
};

/**
 * What the 3.5 rules change for this trainer: { lose: [names], gain: [names] }.
 * Only differences caused by the rules count. Features the player dropped for +1 to a stat
 * stay dropped, and custom features are never touched.
 */
export const getFeatureChanges35 = (trainer, allFeatures = {}) => {
    const classLevels = trainer?.classLevels || {};
    const owned = new Set((trainer?.features || []).map(featureName));
    const dropped = new Set(trainer?.droppedFeatures || []);
    const levelIn = (cls) => (cls in classLevels ? Math.max(1, classLevels[cls]) : 0);

    const lose = (trainer?.features || []).filter(f => typeof f === 'string').filter(name => {
        const data = allFeatures[name];
        if (!data) return false;
        if (data.retired) return true;
        // Now granted at a higher level than this trainer has reached
        return !!data.previousLevel && !data.movedFrom && levelIn(data.category) > 0
            && data.previousLevel <= levelIn(data.category) && getFeatureLevel(data) > levelIn(data.category);
    });

    const gain = Object.entries(allFeatures).filter(([name, data]) => {
        const level = getFeatureLevel(data);
        const classLevel = levelIn(data.category);
        if (!level || level > classLevel || owned.has(name) || dropped.has(name)) return false;
        if (level === 15 && data.category !== trainer.primaryBaseClass) return false;
        return data.since === '3.5' || !!data.movedFrom || data.previousLevel > classLevel;
    }).map(([name]) => name);

    return { lose, gain };
};

/** The trainer's feature list after applying getFeatureChanges35. */
export const applyFeatureChanges35 = (trainer, allFeatures) => {
    const { lose, gain } = getFeatureChanges35(trainer, allFeatures);
    const gone = new Set(lose);
    return [...(trainer.features || []).filter(f => typeof f !== 'string' || !gone.has(f)), ...gain];
};
