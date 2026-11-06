const Cart = require('../models/Cart');
const mongoose = require('mongoose');
const { errorHandler } = require('../auth');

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

    if (!Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).send({ error: 'Quantity must be a positive integer' });
    }

    if (typeof subtotal !== 'number' || subtotal < 0) {
        return res.status(400).send({ error: 'Subtotal must be a non-negative number' });
    }

    return Cart.findOne({ userId: req.user.id })
        .then((cart) => {
            if (!cart) {
                cart = new Cart({ userId: req.user.id, cartItems: [], totalPrice: 0 });
            }

            const item = cart.cartItems.find((cartItem) => cartItem.productId.equals(productId));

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
        })
        .catch((error) => errorHandler(error, req, res));
};
