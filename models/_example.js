const mongoose = require('mongoose');

const exampleSchema = new mongoose.Schema({
    name: String,
    status: {
        type: String,
        default: 'pending',
    },
});

module.exports = mongoose.model('Example', exampleSchema);
