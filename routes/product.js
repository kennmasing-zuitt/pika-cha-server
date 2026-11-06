const express = require('express');
const productController = require('../controllers/product');
const { verify, verifyAdmin } = require('../auth');

const router = express.Router();

router.post('/', verify, verifyAdmin, productController.createProduct);

router.get('/all', verify, verifyAdmin, productController.getAllProducts);

module.exports = router;
