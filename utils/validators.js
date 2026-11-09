const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== '';

const isNonNegativeNumber = (value) => Number.isFinite(value) && value >= 0;

const isPositiveInteger = (value) => Number.isInteger(value) && value >= 1;

const validateProductFields = (body, isPartial) => {
    const { name, description, price } = body ?? {};

    if (!(isPartial && name === undefined) && !isNonEmptyString(name)) {
        return 'Name must be a non-empty string';
    }

    if (!(isPartial && description === undefined) && !isNonEmptyString(description)) {
        return 'Description must be a non-empty string';
    }

    if (!(isPartial && price === undefined) && !isNonNegativeNumber(price)) {
        return 'Price must be a non-negative number';
    }

    return null;
};

module.exports = {
    isNonEmptyString,
    isNonNegativeNumber,
    isPositiveInteger,
    validateProductFields,
};
