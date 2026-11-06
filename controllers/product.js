const Product = require('../models/Product');
const { errorHandler } = require('../auth');

module.exports.createProduct = (req, res) => {
    const newProduct = new Product({
        name: req.body?.name,
        description: req.body?.description,
        price: req.body?.price,
    });

    return newProduct
        .save()
        .then((product) => res.status(201).send(product))
        .catch((error) => errorHandler(error, req, res));
};
