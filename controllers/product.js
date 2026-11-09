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

module.exports.updateProduct = (req, res) => {
    const updatedProduct = {
        name: req.body.name,
        description: req.body.description,
        price: req.body.price,
    };

    return Product.findByIdAndUpdate(req.params.productID, updatedProduct)
        .then((product) => {
            if (product) {
                res.status(200).send({ success: true, message: 'Product updated successfully' });
            } else {
                res.status(404).send({ error: 'Product not found' });
            }
        })
        .catch((error) => errorHandler(error, req, res));
};

module.exports.archiveProduct = (req, res) => {
    const updateActiveField = {
        isActive: false,
    };

    return Product.findByIdAndUpdate(req.params.productId, updateActiveField)
        .then((product) => {
            if (product) {
                if (!product.isActive) {
                    return res.status(200).send({
                        message: 'Product already archived',
                        archivedProduct: product,
                    });
                }

                return res.status(200).send({
                    success: true,
                    message: 'Product archived successfully',
                });
            } else {
                return res.status(404).send({ error: 'Product not found' });
            }
        })
        .catch((error) => errorHandler(error, req, res));
};

module.exports.activateProduct = (req, res) => {
    const updateActiveField = {
        isActive: true,
    };

    return Product.findByIdAndUpdate(req.params.productId, updateActiveField)
        .then((product) => {
            if (product) {
                if (product.isActive) {
                    return res.status(200).send({
                        message: 'Product already active',
                        activateProduct: product,
                    });
                }

                return res.status(200).send({
                    success: true,
                    message: 'Product activated successfully',
                });
            } else {
                return res.status(404).send({ message: 'Product not found' });
            }
        })
        .catch((error) => errorHandler(error, req, res));
};

module.exports.searchProductsByName = (req, res) => {
    const { name } = req.body ?? {};

    if (typeof name !== 'string' || name.trim() === '') {
        return res.status(400).send({ error: 'Product name is required' });
    }

    const pattern = name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    return Product.find({ name: { $regex: pattern, $options: 'i' } })
        .then((products) => res.status(200).send(products))
        .catch((error) => errorHandler(error, req, res));
};
