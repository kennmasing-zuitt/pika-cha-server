const Product = require('../models/Product');
const mongoose = require('mongoose');
const { errorHandler } = require('../auth');

const validateProductFields = (body, isPartial) => {
    const { name, description, price } = body ?? {};

    if (!(isPartial && name === undefined) && (typeof name !== 'string' || name.trim() === '')) {
        return 'Name must be a non-empty string';
    }

    if (
        !(isPartial && description === undefined) &&
        (typeof description !== 'string' || description.trim() === '')
    ) {
        return 'Description must be a non-empty string';
    }

    if (!(isPartial && price === undefined) && (typeof price !== 'number' || price < 0)) {
        return 'Price must be a non-negative number';
    }

    return null;
};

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
    const validationError = validateProductFields(req.body, false);

    if (validationError) {
        return res.status(400).send({ error: validationError });
    }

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
    if (!mongoose.isObjectIdOrHexString(req.params.productId)) {
        return res.status(400).send({ error: 'Invalid product ID' });
    }

    const validationError = validateProductFields(req.body, true);

    if (validationError) {
        return res.status(400).send({ error: validationError });
    }

    return Product.findById(req.params.productId)
        .then((product) => {
            if (!product) {
                return res.status(404).send({ error: 'Product not found' });
            }

            if (req.body?.name !== undefined) product.name = req.body.name;
            if (req.body?.description !== undefined) product.description = req.body.description;
            if (req.body?.price !== undefined) product.price = req.body.price;

            return product.save().then(() =>
                res.status(200).send({
                    success: true,
                    message: 'Product updated successfully',
                }),
            );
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

module.exports.searchProductsByPrice = (req, res) => {
    const { minPrice, maxPrice } = req.body ?? {};

    if (
        typeof minPrice !== 'number' ||
        typeof maxPrice !== 'number' ||
        minPrice < 0 ||
        maxPrice < 0
    ) {
        return res
            .status(400)
            .send({ error: 'minPrice and maxPrice must be non-negative numbers' });
    }

    if (minPrice > maxPrice) {
        return res.status(400).send({ error: 'minPrice must not be greater than maxPrice' });
    }

    return Product.find({ price: { $gte: minPrice, $lte: maxPrice } })
        .then((products) => res.status(200).send(products))
        .catch((error) => errorHandler(error, req, res));
};
