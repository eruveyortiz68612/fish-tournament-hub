// Fuzzy String Matching Using Natural Library
// Implemented by: Agent 4 (Reconciliation)

const natural = require('natural');

/**
 * Calculate Levenshtein similarity between two strings
 * @param {string} str1 - First string
 * @param {string} str2 - Second string
 * @returns {number} Similarity score (0.0 to 1.0)
 */
function levenshteinSimilarity(str1, str2) {
    if (!str1 || !str2) return 0;

    const normalized1 = normalizeString(str1);
    const normalized2 = normalizeString(str2);

    if (normalized1 === normalized2) return 1.0;

    const distance = natural.LevenshteinDistance(normalized1, normalized2);
    const maxLength = Math.max(normalized1.length, normalized2.length);

    if (maxLength === 0) return 0;

    const similarity = 1 - (distance / maxLength);
    return Math.max(0, Math.min(1, similarity)); // Clamp between 0 and 1
}

/**
 * Normalize string for comparison
 * @param {string} str - Input string
 * @returns {string} Normalized string
 */
function normalizeString(str) {
    if (!str) return '';

    return str
        .toLowerCase()
        .normalize('NFD') //  Remove accents
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s]/g, '') // Remove special characters
        .replace(/\s+/g, ' ') // Normalize whitespace
        .trim();
}

/**
 * Phonetic matching using Metaphone
 * @param {string} str1 - First string
 * @param {string} str2 - Second string
 * @returns {boolean} True if phonetically similar
 */
function phoneticMatch(str1, str2) {
    if (!str1 || !str2) return false;

    const metaphone = natural.Metaphone;
    const phonetic1 = metaphone.process(normalizeString(str1));
    const phonetic2 = metaphone.process(normalizeString(str2));

    return phonetic1 === phonetic2;
}

/**
 * Get best match from array of candidates
 * @param {string} target - Target string
 * @param {Array<string>} candidates - Array of candidate strings
 * @returns {object} { match: string, score: number }
 */
function getBestMatch(target, candidates) {
    if (!candidates || candidates.length === 0) {
        return { match: null, score: 0 };
    }

    let bestMatch = null;
    let bestScore = 0;

    for (const candidate of candidates) {
        const score = levenshteinSimilarity(target, candidate);
        if (score > bestScore) {
            bestScore = score;
            bestMatch = candidate;
        }
    }

    return { match: bestMatch, score: bestScore };
}

module.exports = {
    levenshteinSimilarity,
    normalizeString,
    phoneticMatch,
    getBestMatch
};
