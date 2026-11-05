const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');

require('dotenv').config();

const users = [
    {
        firstName: 'Super',
        lastName: 'Admin',
        email: 'admin@mail.com',
        password: 'admin123',
        isAdmin: true,
        mobileNo: '09991234567',
    },
    {
        firstName: 'James',
        lastName: 'Doe',
        email: 'jamesdoe@mail.com',
        password: 'sample123',
        isAdmin: false,
        mobileNo: '09997654321',
    },
];

const seed = async () => {
    await mongoose.connect(process.env.MONGODB_STRING);

    for (const user of users) {
        await User.findOneAndUpdate(
            { email: user.email },
            { ...user, password: bcrypt.hashSync(user.password, 10) },
            { upsert: true, runValidators: true },
        );
        console.log(`Seeded ${user.email}`);
    }
};

seed()
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
