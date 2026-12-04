export const normalizeWhitespace = (value) => {
    if (value === null || value === undefined || typeof value !== 'string') return value;
    return value.replace(/\s+/g, ' ').trim();
};

export const normalizeStringFields = (record = {}, fields = []) => {
    const normalized = { ...record };
    fields.forEach((field) => {
        normalized[field] = normalizeWhitespace(normalized[field]);
    });
    return normalized;
};
