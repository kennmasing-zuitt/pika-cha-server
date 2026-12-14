const Cart = require('../models/Cart');
const mongoose = require('mongoose');
const { errorHandler } = require('../auth');
const Product = require('../models/Product');
const { isNonNegativeNumber, isPositiveInteger } = require('../utils/validators');
const { MAX_PER_PRODUCT, isPurchasable } = require('../utils/purchase');

const LIMIT_MESSAGE = `Limited supply: max ${MAX_PER_PRODUCT}`;

module.exports.getUserCart = (req, res) => {
    return Cart.findOne({ userId: req.user.id })
        .then((cart) => {
            if (!cart) {
                return res.status(404).send({ message: 'Cart not found' });
            }

            return res.status(200).send({ cart });
        })
        .catch((error) => errorHandler(error, req, res));
};

module.exports.addToCart = (req, res) => {
    const { productId, quantity, subtotal } = req.body ?? {};

    if (!mongoose.isObjectIdOrHexString(productId)) {
        return res.status(400).send({ error: 'Invalid product ID' });
    }

    if (!isPositiveInteger(quantity)) {
        return res.status(400).send({ error: 'Quantity must be a positive integer' });
    }

    if (!isNonNegativeNumber(subtotal)) {
        return res.status(400).send({ error: 'Subtotal must be a non-negative number' });
    }

    return Product.findById(productId)
        .then((product) => {
            if (!isPurchasable(product)) {
                return res.status(400).send({ message: 'Product is not available' });
            }

            return Cart.findOne({ userId: req.user.id }).then((cart) => {
                if (!cart) {
                    cart = new Cart({ userId: req.user.id, cartItems: [], totalPrice: 0 });
                }

                const item = cart.cartItems.find((cartItem) =>
                    cartItem.productId.equals(productId),
                );

                if ((item?.quantity ?? 0) + quantity > MAX_PER_PRODUCT) {
                    return res.status(400).send({ message: LIMIT_MESSAGE });
                }

                if (item) {
                    item.quantity += quantity;
                    item.subtotal += subtotal;
                } else {
                    cart.cartItems.push({ productId, quantity, subtotal });
                }

                cart.totalPrice = cart.cartItems.reduce(
                    (total, cartItem) => total + cartItem.subtotal,
                    0,
                );

                return cart.save().then((savedCart) =>
                    res.status(201).send({
                        message: 'Item added to cart successfully',
                        cart: savedCart,
                    }),
                );
            });
        })
        .catch((error) => errorHandler(error, req, res));
};

module.exports.updateCartQuantity = (req, res) => {
    const { productId, newQuantity } = req.body ?? {};

    if (!mongoose.isObjectIdOrHexString(productId)) {
        return res.status(400).send({ error: 'Invalid product ID' });
    }

    if (!isPositiveInteger(newQuantity)) {
        return res.status(400).send({ error: 'Quantity must be a positive integer' });
    }

    if (newQuantity > MAX_PER_PRODUCT) {
        return res.status(400).send({ message: LIMIT_MESSAGE });
    }

    return Cart.findOne({ userId: req.user.id })
        .then((cart) => {
            if (!cart) {
                return res.status(404).send({
                    message: 'Cart not found.',
                });
            }

            const cartItem = cart.cartItems.find((item) => item.productId.toString() === productId);

            if (!cartItem) {
                return res.status(404).send({
                    message: 'Item not found in cart',
                });
            }

            return Product.findById(productId).then((product) => {
                if (!product) {
                    return res.status(404).send({
                        message: 'Product not found.',
                    });
                }

                cartItem.quantity = newQuantity;
                cartItem.subtotal = newQuantity * product.price;

                cart.totalPrice = cart.cartItems.reduce((total, item) => total + item.subtotal, 0);

                return cart.save().then((updatedCart) => {
                    return res.status(200).send({
                        message: 'Item quantity updated successfully',
                        updatedCart: updatedCart,
                    });
                });
            });
        })
        .catch((error) => errorHandler(error, req, res));
};

module.exports.removeFromCart = (req, res) => {
    const { productId } = req.params;

    if (!mongoose.isObjectIdOrHexString(productId)) {
        return res.status(400).send({ error: 'Invalid product ID' });
    }

    return Cart.findOne({ userId: req.user.id })
        .then((cart) => {
            if (!cart) {
                return res.status(404).send({
                    message: 'Cart not found',
                });
            }

            const itemIndex = cart.cartItems.findIndex(
                (cartItem) => cartItem.productId.toString() === productId,
            );

            if (itemIndex === -1) {
                return res.status(404).send({
                    message: 'Item not found in cart',
                });
            }

            cart.cartItems.splice(itemIndex, 1);

            cart.totalPrice = cart.cartItems.reduce(
                (total, cartItem) => total + cartItem.subtotal,
                0,
            );

            return cart.save().then((savedCart) =>
                res.status(200).send({
                    message: 'Item removed from cart successfully',
                    updatedCart: savedCart,
                }),
            );
        })
        .catch((error) => errorHandler(error, req, res));
};

module.exports.clearCart = (req, res) => {
    return Cart.findOne({ userId: req.user.id })
        .then((cart) => {
            if (!cart) {
                return res.status(404).send({
                    message: 'Cart not found.',
                });
            }

            if (cart.cartItems.length === 0) {
                return res.status(404).send({
                    message: 'No items in cart.',
                });
            }

            cart.cartItems = [];

            cart.totalPrice = 0;

            return cart.save().then((savedCart) =>
                res.status(200).send({
                    message: 'Cart cleared successfully',
                    cart: savedCart,
                }),
            );
        })
        .catch((error) => errorHandler(error, req, res));
};
