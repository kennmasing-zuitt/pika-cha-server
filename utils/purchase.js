const MAX_PER_PRODUCT = 5;

const UNAVAILABLE_REASONS = ['out_of_stock', 'discontinued'];

const isPurchasable = (product) => Boolean(product && product.isActive);

// undefined and null mean "no reason"; anything else must be one of the two values.
const isUnavailableReason = (value) =>
    value === undefined || value === null || UNAVAILABLE_REASONS.includes(value);

module.exports = { MAX_PER_PRODUCT, UNAVAILABLE_REASONS, isPurchasable, isUnavailableReason };
