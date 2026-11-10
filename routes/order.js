const express = require('express');
const orderController = require('../controllers/order');
const router = express.Router();
const { verify, verifyAdmin, verifyNonAdmin } = require('../auth');

// Create Order
router.post('/checkout', verify, verifyNonAdmin, orderController.createOrder);

// Admin Get All Orders
router.get('/all-orders', verify, verifyAdmin, orderController.getAllOrders);

module.exports = router;
