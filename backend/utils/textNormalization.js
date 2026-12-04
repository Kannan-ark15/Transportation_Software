const normalizeWhitespace = (value) => {
    if (value === null || value === undefined || typeof value !== 'string') return value;
    return value.replace(/\s+/g, ' ').trim();
};

const normalizeOwnerType = (value) => {
    const normalized = normalizeWhitespace(value);
    if (normalized === null || normalized === undefined || normalized === '') return normalized;

    const type = normalized.toLowerCase();
    if (type === 'own') return 'Own';
    if (type === 'dedicated') return 'Dedicated';
    if (type === 'market') return 'Market';
    return normalized;
};

module.exports = { normalizeWhitespace, normalizeOwnerType };
