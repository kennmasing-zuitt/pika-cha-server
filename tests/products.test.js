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
    models: { Product },
} = require('./helpers');

describe('products: unavailableReason', () => {
    let admin;
    let shopper;

    before(startDb);
    after(stopDb);
    beforeEach(async () => {
        await clearDb();
        admin = await makeUser({ isAdmin: true });
        shopper = await makeUser();
    });

    const archive = (id, body, token = admin.token) => {
        const req = request(app).patch(`/products/${id}/archive`).set(bearer(token));
        return body === undefined ? req : req.send(body);
    };
    const activate = (id, token = admin.token) =>
        request(app).patch(`/products/${id}/activate`).set(bearer(token));
    const getOne = (id) => request(app).get(`/products/${id}`);

    it('P1 POST /products 201 returns unavailableReason null and every old field', async () => {
        const res = await request(app)
            .post('/products')
            .set(bearer(admin.token))
            .send({ name: 'Matcha A', description: 'Ceremonial', price: 12.5 });

        assert.equal(res.status, 201);
        assert.equal(res.body.unavailableReason, null);
        for (const field of ['_id', 'name', 'description', 'price', 'isActive', 'createdOn']) {
            assert.ok(field in res.body, `missing ${field}`);
        }
        assert.equal(res.body.isActive, true);
    });

    it('P2 a legacy document without the field answers null on GET /:id, /active and /all', async () => {
        const _id = new mongoose.Types.ObjectId();
        await Product.collection.insertOne({
            _id,
            name: 'Legacy',
            description: 'Old',
            price: 9,
            isActive: true,
            createdOn: new Date(),
        });

        const one = await getOne(_id);
        assert.equal(one.status, 200);
        assert.equal(one.body.unavailableReason, null);
        assert.equal(one.body.name, 'Legacy');
        assert.equal(one.body.isActive, true);

        const active = await request(app).get('/products/active');
        assert.equal(active.status, 200);
        assert.equal(active.body.length, 1);
        assert.equal(active.body[0].unavailableReason, null);

        const all = await request(app).get('/products/all').set(bearer(admin.token));
        assert.equal(all.status, 200);
        assert.equal(all.body[0].unavailableReason, null);
        assert.equal(all.body[0].price, 9);
    });

    for (const reason of ['out_of_stock', 'discontinued']) {
        it(`P3 archive with reason ${reason} stores it and GET returns it`, async () => {
            const product = await makeProduct();
            const res = await archive(product._id, { reason });

            assert.equal(res.status, 200);
            assert.deepEqual(res.body, { success: true, message: 'Product archived successfully' });

            const got = await getOne(product._id);
            assert.equal(got.status, 200);
            assert.equal(got.body.isActive, false);
            assert.equal(got.body.unavailableReason, reason);

            const all = await request(app).get('/products/all').set(bearer(admin.token));
            assert.equal(all.body[0].unavailableReason, reason);
        });
    }

    it('P3 archive with no body stores null', async () => {
        const product = await makeProduct();
        const res = await archive(product._id);

        assert.equal(res.status, 200);
        assert.equal(res.body.message, 'Product archived successfully');

        const got = await getOne(product._id);
        assert.equal(got.body.isActive, false);
        assert.equal(got.body.unavailableReason, null);
    });

    it('P4 re-archive with another reason answers "already archived" and stores the new reason', async () => {
        const product = await makeProduct();
        await archive(product._id, { reason: 'out_of_stock' });

        const res = await archive(product._id, { reason: 'discontinued' });
        assert.equal(res.status, 200);
        assert.equal(res.body.message, 'Product already archived');
        assert.equal(res.body.archivedProduct.unavailableReason, 'out_of_stock');

        const got = await getOne(product._id);
        assert.equal(got.body.unavailableReason, 'discontinued');
    });

    it('P5 archive with an invalid reason answers 400 { error } and changes nothing', async () => {
        const product = await makeProduct();

        for (const reason of ['sold_out', 5, '']) {
            const res = await archive(product._id, { reason });
            assert.equal(res.status, 400, `reason ${JSON.stringify(reason)}`);
            assert.equal(typeof res.body.error, 'string');
        }

        const got = await getOne(product._id);
        assert.equal(got.body.isActive, true);
        assert.equal(got.body.unavailableReason, null);
    });

    it('P6 activate after archive answers 200, sets isActive true and clears the reason', async () => {
        const product = await makeProduct();
        await archive(product._id, { reason: 'discontinued' });

        const res = await activate(product._id);
        assert.equal(res.status, 200);
        assert.deepEqual(res.body, { success: true, message: 'Product activated successfully' });

        const got = await getOne(product._id);
        assert.equal(got.body.isActive, true);
        assert.equal(got.body.unavailableReason, null);

        const again = await activate(product._id);
        assert.equal(again.status, 200);
        assert.equal(again.body.message, 'Product already active');
    });

    it('P7 kept answers: 404 unknown id, 500 malformed id, 403 shopper, 401 guest', async () => {
        const missing = new mongoose.Types.ObjectId();
        const product = await makeProduct();

        const a404 = await archive(missing, { reason: 'discontinued' });
        assert.equal(a404.status, 404);
        assert.deepEqual(a404.body, { error: 'Product not found' });

        const b404 = await activate(missing);
        assert.equal(b404.status, 404);
        assert.deepEqual(b404.body, { message: 'Product not found' });

        assert.equal((await archive('not-an-id', { reason: 'discontinued' })).status, 500);
        assert.equal((await activate('not-an-id')).status, 500);

        assert.equal((await archive(product._id, {}, shopper.token)).status, 403);
        assert.equal((await activate(product._id, shopper.token)).status, 403);

        assert.equal((await request(app).patch(`/products/${product._id}/archive`)).status, 401);
        assert.equal((await request(app).patch(`/products/${product._id}/activate`)).status, 401);
    });
});
