const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== '';

const isNonNegativeNumber = (value) => Number.isFinite(value) && value >= 0;

const isPositiveNumber = (value) => Number.isFinite(value) && value > 0;

const isPositiveInteger = (value) => Number.isInteger(value) && value >= 1;

const validateProductFields = (body, isPartial) => {
    const { name, description, price } = body ?? {};

    if (!(isPartial && name === undefined) && !isNonEmptyString(name)) {
        return 'Name must be a non-empty string';
    }

    if (!(isPartial && description === undefined) && !isNonEmptyString(description)) {
        return 'Description must be a non-empty string';
    }

    if (!(isPartial && price === undefined) && !isPositiveNumber(price)) {
        // Inputs refused before ECA-34 keep their text; only 0 gets the new one.
        // TODO(ECA-34): Kenneth confirms one price text for every refusal.
        return price === 0 ? 'Price must be more than 0.' : 'Price must be a non-negative number';
    }

    return null;
};

module.exports = {
    isNonEmptyString,
    isNonNegativeNumber,
    isPositiveInteger,
    isPositiveNumber,
    validateProductFields,
};
