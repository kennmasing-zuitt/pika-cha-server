const Order = require('../models/Order');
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
