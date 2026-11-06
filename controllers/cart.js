const Cart = require('../models/Cart');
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
