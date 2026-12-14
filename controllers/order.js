const Order = require('../models/Order');
const { errorHandler } = require('../auth');

const Cart = require('../models/Cart');
const Product = require('../models/Product');
const { isPurchasable } = require('../utils/purchase');

module.exports.createOrder = (req, res) => {
    return Cart.findOne({ userId: req.user.id })
        .then((cart) => {
            if (!cart) {
                return res.status(404).send({
                    message: 'Cart not found.',
                });
            }

            if (cart.cartItems.length === 0) {
                return res.status(404).send({
                    message: 'No Items to Checkout.',
                });
            }

            const productIds = cart.cartItems.map((item) => item.productId);

            return Product.find({ _id: { $in: productIds } }).then((products) => {
                const available = new Set(
                    products.filter(isPurchasable).map((product) => product._id.toString()),
                );

                if (!productIds.every((id) => available.has(id.toString()))) {
                    return res.status(400).send({
                        message: 'Remove unavailable items to check out.',
                    });
                }

                const order = new Order({
                    userId: req.user.id,
                    productsOrdered: cart.cartItems,
                    totalPrice: cart.totalPrice,
                });

                return order.save().then(() =>
                    res.status(201).send({
                        message: 'Ordered Successfully',
                    }),
                );
            });
        })
        .catch((error) => errorHandler(error, req, res));
};

module.exports.getAllOrders = (req, res) => {
    return Order.find({})
        .then((orders) => res.status(200).send({ orders }))
        .catch((error) => errorHandler(error, req, res));
};

module.exports.getUserOrders = (req, res) => {
    return Order.find({ userId: req.user.id })
        .then((orders) => {
            if (orders.length === 0) {
                return res.status(404).send({ message: 'No orders found' });
            }

            return res.status(200).send({ orders });
        })
        .catch((error) => errorHandler(error, req, res));
};
