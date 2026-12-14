const { describe, it, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const {
    app,
    request,
    startDb,
    stopDb,
    clearDb,
    makeUser,
    bearer,
    models: { User },
} = require('./helpers');

describe('users: all [admin]', () => {
    let admin;
    let shopper;

    before(startDb);
    after(stopDb);
    beforeEach(async () => {
        await clearDb();
        admin = await makeUser({ isAdmin: true });
        shopper = await makeUser();
    });

    it('U1 admin GET /users/all answers 200 { users } with id, names, email and isAdmin only', async () => {
        const second = await makeUser();
        await User.updateOne({ _id: second.user._id }, { firstName: 'Mika', lastName: 'Tan' });

        const res = await request(app).get('/users/all').set(bearer(admin.token));
        assert.equal(res.status, 200);
        assert.deepEqual(Object.keys(res.body), ['users']);
        assert.equal(res.body.users.length, await User.countDocuments({}));
        assert.equal(res.body.users.length, 3);

        for (const entry of res.body.users) {
            assert.deepEqual(Object.keys(entry).sort(), [
                '_id',
                'email',
                'firstName',
                'isAdmin',
                'lastName',
            ]);
        }

        const byId = new Map(res.body.users.map((entry) => [entry._id, entry]));
        assert.deepEqual(byId.get(String(admin.user._id)), {
            _id: String(admin.user._id),
            firstName: 'Test',
            lastName: 'Admin',
            email: admin.user.email,
            isAdmin: true,
        });
        assert.deepEqual(byId.get(String(shopper.user._id)), {
            _id: String(shopper.user._id),
            firstName: 'Test',
            lastName: 'Shopper',
            email: shopper.user.email,
            isAdmin: false,
        });
        assert.equal(byId.get(String(second.user._id)).firstName, 'Mika');
        assert.equal(byId.get(String(second.user._id)).lastName, 'Tan');
    });

    it('U2 shopper GET /users/all answers 403 and a guest answers 401', async () => {
        const forbidden = await request(app).get('/users/all').set(bearer(shopper.token));
        assert.equal(forbidden.status, 403);
        assert.deepEqual(forbidden.body, { auth: 'Failed', message: 'Action Forbidden' });

        const guest = await request(app).get('/users/all');
        assert.equal(guest.status, 401);
    });
});
