const Product = require('../models/Product');
const mongoose = require('mongoose');
const { errorHandler } = require('../auth');

module.exports.getProduct = (req, res) => {
    if (!mongoose.isObjectIdOrHexString(req.params.productId)) {
        return res.status(400).send({ error: 'Invalid product ID' });
    }

    return Product.findById(req.params.productId)
        .then((product) => {
            if (!product) {
                return res.status(404).send({ error: 'Product not found' });
            }

            return res.status(200).send(product);
        })
        .catch((error) => errorHandler(error, req, res));
};

module.exports.getActiveProducts = (req, res) => {
    return Product.find({ isActive: true })
        .then((products) => res.status(200).send(products))
        .catch((error) => errorHandler(error, req, res));
};

module.exports.getAllProducts = (req, res) => {
    return Product.find({})
        .then((products) => res.status(200).send(products))
        .catch((error) => errorHandler(error, req, res));
};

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
