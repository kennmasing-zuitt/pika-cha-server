const express = require('express');
const orderController = require('../controllers/order');
const router = express.Router();
const { verify, verifyAdmin, verifyNonAdmin } = require('../auth');

router.post('/checkout', verify, verifyNonAdmin, orderController.createOrder);

router.get('/all-orders', verify, verifyAdmin, orderController.getAllOrders);

router.get('/my-orders', verify, verifyNonAdmin, orderController.getUserOrders);

module.exports = router;
