const express = require('express');
const cartController = require('../controllers/cart');
const { verify, verifyNonAdmin } = require('../auth');

const router = express.Router();

router.get('/get-cart', verify, verifyNonAdmin, cartController.getUserCart);

module.exports = router;
