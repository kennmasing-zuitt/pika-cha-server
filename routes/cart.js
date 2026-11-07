const express = require('express');
const cartController = require('../controllers/cart');
const { verify, verifyNonAdmin } = require('../auth');

const router = express.Router();

router.get('/get-cart', verify, verifyNonAdmin, cartController.getUserCart);

router.post('/add-to-cart', verify, verifyNonAdmin, cartController.addToCart);

router.patch('/update-cart-quantity', verify, verifyNonAdmin, cartController.updateCartQuantity);

module.exports = router;
