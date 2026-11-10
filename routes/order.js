const express = require('express');
const orderController = require('../controllers/order');
<<<<<<< HEAD
const router = express.Router();
const { verify, verifyAdmin, verifyNonAdmin } = require('../auth');

// Create Order
router.post('/checkout', verify, verifyNonAdmin, orderController.createOrder);

// Admin Get All Orders
router.get('/all-orders', verify, verifyAdmin, orderController.getAllOrders);
=======
const { verify, verifyNonAdmin } = require('../auth');

const router = express.Router();

router.get('/my-orders', verify, verifyNonAdmin, orderController.getUserOrders);
>>>>>>> master

module.exports = router;
