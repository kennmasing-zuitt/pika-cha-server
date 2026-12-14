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
    models: { Cart, Order, Product, User },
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

describe('orders: all-orders', () => {
    let admin;
    let shopper;
    let other;
    let matchaA;

    before(startDb);
    after(stopDb);
    beforeEach(async () => {
        await clearDb();
        admin = await makeUser({ isAdmin: true });
        shopper = await makeUser();
        other = await makeUser();
        await User.updateOne({ _id: other.user._id }, { firstName: 'Mika', lastName: 'Tan' });
        matchaA = await makeProduct();
    });

    const checkout = (token) => request(app).post('/orders/checkout').set(bearer(token));
    const allOrders = (token = admin.token) =>
        request(app).get('/orders/all-orders').set(bearer(token));

    it('O5 all-orders adds user { email, firstName, lastName } to each order and keeps every old field', async () => {
        await addLine(shopper.token, matchaA, 2);
        await checkout(shopper.token);
        await addLine(other.token, matchaA, 1);
        await checkout(other.token);
        await addLine(shopper.token, matchaA, 3);
        await checkout(shopper.token);

        const res = await allOrders();
        assert.equal(res.status, 200);
        assert.equal(res.body.orders.length, 3);

        const expected = new Map([
            [
                String(shopper.user._id),
                { email: shopper.user.email, firstName: 'Test', lastName: 'Shopper' },
            ],
            [
                String(other.user._id),
                { email: other.user.email, firstName: 'Mika', lastName: 'Tan' },
            ],
        ]);

        for (const order of res.body.orders) {
            for (const field of [
                '_id',
                'userId',
                'productsOrdered',
                'totalPrice',
                'orderedOn',
                'status',
            ]) {
                assert.ok(field in order, `missing ${field}`);
            }
            assert.equal(typeof order.userId, 'string');
            assert.deepEqual(order.user, expected.get(order.userId));
            assert.deepEqual(Object.keys(order.user).sort(), ['email', 'firstName', 'lastName']);
            assert.equal(order.productsOrdered.length, 1);
            assert.equal(order.productsOrdered[0].productId, String(matchaA._id));
        }

        const totals = res.body.orders.map((order) => order.totalPrice).sort((a, b) => a - b);
        assert.deepEqual(totals, [12.5, 25, 62.5]); // checkout keeps the cart, so the 3rd order holds 2 + 3
    });

    it('O6 an order whose user was deleted answers user: null with the other fields intact', async () => {
        await addLine(other.token, matchaA, 2);
        await checkout(other.token);
        await addLine(shopper.token, matchaA, 1);
        await checkout(shopper.token);
        await User.deleteOne({ _id: other.user._id });

        const res = await allOrders();
        assert.equal(res.status, 200);
        assert.equal(res.body.orders.length, 2);

        const gone = res.body.orders.find((order) => order.userId === String(other.user._id));
        assert.equal(gone.user, null);
        assert.equal(gone.totalPrice, 25);
        assert.equal(gone.productsOrdered.length, 1);
        assert.ok(gone._id && gone.orderedOn && gone.status);

        const kept = res.body.orders.find((order) => order.userId === String(shopper.user._id));
        assert.equal(kept.user.email, shopper.user.email);
    });

    it('O7 all-orders: shopper 403, guest 401, no orders answers 200 with an empty list', async () => {
        assert.equal((await allOrders(shopper.token)).status, 403);
        assert.equal((await request(app).get('/orders/all-orders')).status, 401);

        const empty = await allOrders();
        assert.equal(empty.status, 200);
        assert.deepEqual(empty.body, { orders: [] });
    });
});
