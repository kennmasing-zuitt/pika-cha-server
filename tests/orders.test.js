const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
    app,
    request,
    startDb,
    stopDb,
    clearDb,
    makeUser,
    makeProduct,
    bearer,
    addLine,
    models: { Cart, Order, Product },
} = require('./helpers');

describe('orders: checkout', () => {
    let admin;
    let shopper;
    let matchaA;
    let matchaB;

    before(startDb);
    after(stopDb);
    beforeEach(async () => {
        await clearDb();
        admin = await makeUser({ isAdmin: true });
        shopper = await makeUser();
        matchaA = await makeProduct();
        matchaB = await makeProduct({ name: 'Matcha B', price: 20 });
    });

    const checkout = (token = shopper.token) =>
        request(app).post('/orders/checkout').set(bearer(token));

    it('O1 checkout with an active cart answers 201 "Ordered Successfully" and creates one order', async () => {
        await addLine(shopper.token, matchaA, 2);
        await addLine(shopper.token, matchaB, 1);

        const res = await checkout();
        assert.equal(res.status, 201);
        assert.deepEqual(res.body, { message: 'Ordered Successfully' });

        const orders = await Order.find({});
        assert.equal(orders.length, 1);
        assert.equal(orders[0].productsOrdered.length, 2);
        assert.equal(orders[0].totalPrice, 45);
    });

    it('O2 checkout after a product was archived answers 400 "Remove unavailable items to check out." with no order', async () => {
        await addLine(shopper.token, matchaA, 2);
        await addLine(shopper.token, matchaB, 1);
        await Product.updateOne(
            { _id: matchaB._id },
            { isActive: false, unavailableReason: 'out_of_stock' },
        );
        const cartBefore = await Cart.findOne({ userId: shopper.user._id }).lean();

        const res = await checkout();
        assert.equal(res.status, 400);
        assert.deepEqual(res.body, { message: 'Remove unavailable items to check out.' });
        assert.equal(await Order.countDocuments({}), 0);

        const cartAfter = await Cart.findOne({ userId: shopper.user._id }).lean();
        assert.deepEqual(cartAfter, cartBefore);
    });

    it('O3 checkout after a product was deleted answers 400 with no order', async () => {
        await addLine(shopper.token, matchaA, 1);
        await Product.deleteOne({ _id: matchaA._id });

        const res = await checkout();
        assert.equal(res.status, 400);
        assert.deepEqual(res.body, { message: 'Remove unavailable items to check out.' });
        assert.equal(await Order.countDocuments({}), 0);
    });

    it('O4 kept answers: no cart 404, empty cart 404, admin 403, guest 401', async () => {
        const noCart = await checkout();
        assert.equal(noCart.status, 404);
        assert.deepEqual(noCart.body, { message: 'Cart not found.' });

        await addLine(shopper.token, matchaA, 1);
        await request(app).put('/cart/clear-cart').set(bearer(shopper.token));
        const empty = await checkout();
        assert.equal(empty.status, 404);
        assert.deepEqual(empty.body, { message: 'No Items to Checkout.' });

        assert.equal((await checkout(admin.token)).status, 403);
        assert.equal((await request(app).post('/orders/checkout')).status, 401);
    });
});
