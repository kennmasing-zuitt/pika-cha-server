const Order = require('../models/Order');
<<<<<<< HEAD
const mongoose = require('mongoose');
const { errorHandler } = require('../auth');
const Cart = require('../models/Cart');

// Create Order
module.exports.createOrder = (req, res) => {
    return Cart.findOne({ userId: req.user.id })
        .then((cart) => {

            if (!cart) {
                return res.status(404).send({
                    message: "Cart not found."
                });
            }

            if (cart.cartItems.length === 0) {
                return res.status(404).send({
                    message: "No Items to Checkout."
                });
            }

            const order = new Order({
                userId: req.user.id,
                productsOrdered: cart.cartItems,
                totalPrice: cart.totalPrice
            });

            return order.save().then((newOrder) =>
                res.status(201).send({
                    message: 'Ordered Successfully'
                })
            );
        })
        .catch((error) => errorHandler(error, req, res));
};

// Create Order as Admin
module.exports.getAllOrders = (req, res) => {
    return Order.find({})
        .then((orders) => res.status(200).send(orders))
        .catch((error) => errorHandler(error, req, res));
}
=======
const { errorHandler } = require('../auth');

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
>>>>>>> master
