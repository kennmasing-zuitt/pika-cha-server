const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
    app,
    request,
    mongoose,
    startDb,
    stopDb,
    clearDb,
    makeUser,
    makeProduct,
    bearer,
    addLine,
    models: { Cart, Product },
} = require('./helpers');

describe('cart: availability and max 5', () => {
    let admin;
    let shopper;
    let matchaA;

    before(startDb);
    after(stopDb);
    beforeEach(async () => {
        await clearDb();
        admin = await makeUser({ isAdmin: true });
        shopper = await makeUser();
        matchaA = await makeProduct();
    });

    const update = (productId, newQuantity, token = shopper.token) =>
        request(app)
            .patch('/cart/update-cart-quantity')
            .set(bearer(token))
            .send({ productId: String(productId), newQuantity });
    const lineOf = async (product) => {
        const cart = await Cart.findOne({ userId: shopper.user._id });
        return cart?.cartItems.find((item) => item.productId.equals(product._id));
    };

    it('C1 add-to-cart for an inactive product answers 400 "Product is not available" and creates no cart', async () => {
        const archived = await makeProduct({
            name: 'Matcha B',
            isActive: false,
            unavailableReason: 'discontinued',
        });
        const res = await addLine(shopper.token, archived, 1);

        assert.equal(res.status, 400);
        assert.deepEqual(res.body, { message: 'Product is not available' });
        assert.equal(await Cart.countDocuments({}), 0);
    });

    it('C2 add-to-cart for a missing product id answers 400 "Product is not available"', async () => {
        const res = await addLine(
            shopper.token,
            { _id: new mongoose.Types.ObjectId(), price: 5 },
            1,
        );

        assert.equal(res.status, 400);
        assert.deepEqual(res.body, { message: 'Product is not available' });
        assert.equal(await Cart.countDocuments({}), 0);
    });

    it('C3 add 5 answers 201 with quantity 5; add 6 in one call answers 400 "Limited supply: max 5"', async () => {
        const ok = await addLine(shopper.token, matchaA, 5);
        assert.equal(ok.status, 201);
        assert.equal(ok.body.message, 'Item added to cart successfully');
        assert.equal(ok.body.cart.cartItems[0].quantity, 5);

        await Cart.deleteMany({});
        const tooMany = await addLine(shopper.token, matchaA, 6);
        assert.equal(tooMany.status, 400);
        assert.deepEqual(tooMany.body, { message: 'Limited supply: max 5' });
        assert.equal(await Cart.countDocuments({}), 0);
    });

    it('C4 add accumulates: 3 then 3 answers 400 and keeps the line; 3 then 2 answers 201 with quantity 5', async () => {
        const first = await addLine(shopper.token, matchaA, 3);
        assert.equal(first.status, 201);
        const totalBefore = first.body.cart.totalPrice;

        const second = await addLine(shopper.token, matchaA, 3);
        assert.equal(second.status, 400);
        assert.deepEqual(second.body, { message: 'Limited supply: max 5' });

        const kept = await Cart.findOne({ userId: shopper.user._id });
        assert.equal(kept.cartItems[0].quantity, 3);
        assert.equal(kept.totalPrice, totalBefore);

        const third = await addLine(shopper.token, matchaA, 2);
        assert.equal(third.status, 201);
        assert.equal(third.body.cart.cartItems[0].quantity, 5);
        assert.equal(third.body.cart.cartItems.length, 1);
    });

    it('C4 the limit is per product: 5 of one and 5 of another are both allowed', async () => {
        const matchaB = await makeProduct({ name: 'Matcha B', price: 20 });

        assert.equal((await addLine(shopper.token, matchaA, 5)).status, 201);
        const res = await addLine(shopper.token, matchaB, 5);
        assert.equal(res.status, 201);
        assert.equal(res.body.cart.cartItems.length, 2);
    });

    it('C5 update-cart-quantity 5 answers 200; 6 answers 400 "Limited supply: max 5" and keeps the line', async () => {
        await addLine(shopper.token, matchaA, 1);

        const ok = await update(matchaA._id, 5);
        assert.equal(ok.status, 200);
        assert.equal(ok.body.message, 'Item quantity updated successfully');
        assert.equal(ok.body.updatedCart.cartItems[0].quantity, 5);
        assert.equal(ok.body.updatedCart.totalPrice, 62.5);

        const tooMany = await update(matchaA._id, 6);
        assert.equal(tooMany.status, 400);
        assert.deepEqual(tooMany.body, { message: 'Limited supply: max 5' });
        assert.equal((await lineOf(matchaA)).quantity, 5);
    });

    it('C6 kept answers: invalid ids and quantities 400, admin 403, update for a product not in the cart 404', async () => {
        const badId = await request(app)
            .post('/cart/add-to-cart')
            .set(bearer(shopper.token))
            .send({ productId: 'nope', quantity: 1, subtotal: 1 });
        assert.equal(badId.status, 400);
        assert.deepEqual(badId.body, { error: 'Invalid product ID' });

        const zero = await addLine(shopper.token, matchaA, 0);
        assert.equal(zero.status, 400);
        assert.deepEqual(zero.body, { error: 'Quantity must be a positive integer' });

        const asAdmin = await addLine(admin.token, matchaA, 1);
        assert.equal(asAdmin.status, 403);

        await addLine(shopper.token, matchaA, 1);
        const other = await makeProduct({ name: 'Matcha B' });
        const notInCart = await update(other._id, 2);
        assert.equal(notInCart.status, 404);
        assert.deepEqual(notInCart.body, { message: 'Item not found in cart' });

        const zeroUpdate = await update(matchaA._id, 0);
        assert.equal(zeroUpdate.status, 400);
    });

    it('C6 an archived product already in the cart can still be lowered and removed', async () => {
        await addLine(shopper.token, matchaA, 3);
        await Product.updateOne({ _id: matchaA._id }, { isActive: false });

        assert.equal((await update(matchaA._id, 2)).status, 200);

        const removed = await request(app)
            .patch(`/cart/${matchaA._id}/remove-from-cart`)
            .set(bearer(shopper.token));
        assert.equal(removed.status, 200);
    });
});
