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

describe('products: price above 0', () => {
    let admin;

    before(startDb);
    after(stopDb);
    beforeEach(async () => {
        await clearDb();
        admin = await makeUser({ isAdmin: true });
    });

    const create = (price) =>
        request(app)
            .post('/products')
            .set(bearer(admin.token))
            .send({ name: 'Matcha A', description: 'Ceremonial', price });
    const update = (id, body) =>
        request(app).patch(`/products/${id}/update`).set(bearer(admin.token)).send(body);

    it('P8 POST /products with price 0 answers 400 "Price must be more than 0." and creates nothing', async () => {
        const res = await create(0);
        assert.equal(res.status, 400);
        assert.deepEqual(res.body, { error: 'Price must be more than 0.' });
        assert.equal(await Product.countDocuments({}), 0);
    });

    it('P9 POST /products keeps the old 400 text for -1 and text prices; 0.01 is created', async () => {
        for (const price of [-1, '5']) {
            const res = await create(price);
            assert.equal(res.status, 400);
            assert.deepEqual(res.body, { error: 'Price must be a non-negative number' });
        }
        assert.equal(await Product.countDocuments({}), 0);

        const ok = await create(0.01);
        assert.equal(ok.status, 201);
        assert.equal(ok.body.price, 0.01);
    });

    it('P10 PATCH /products/:id/update with price 0 answers 400 and saves nothing; -1 keeps its text; 9 is 200', async () => {
        const product = await makeProduct({ price: 12.5 });

        const zero = await update(product._id, { price: 0 });
        assert.equal(zero.status, 400);
        assert.deepEqual(zero.body, { error: 'Price must be more than 0.' });
        assert.equal((await Product.findById(product._id)).price, 12.5);

        const negative = await update(product._id, { name: 'Renamed', price: -1 });
        assert.equal(negative.status, 400);
        assert.deepEqual(negative.body, { error: 'Price must be a non-negative number' });
        const unchanged = await Product.findById(product._id);
        assert.equal(unchanged.price, 12.5);
        assert.equal(unchanged.name, 'Matcha A');

        const ok = await update(product._id, { price: 9 });
        assert.equal(ok.status, 200);
        assert.equal((await Product.findById(product._id)).price, 9);

        const noPrice = await update(product._id, { name: 'Matcha Z' });
        assert.equal(noPrice.status, 200);
    });

    it('P11 POST /products/search-by-price still accepts minPrice 0', async () => {
        await makeProduct({ price: 5 });

        const res = await request(app)
            .post('/products/search-by-price')
            .send({ minPrice: 0, maxPrice: 10 });
        assert.equal(res.status, 200);
        assert.equal(res.body.length, 1);
    });
});
