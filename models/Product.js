const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Name is Required'],
    },
    description: {
        type: String,
        required: [true, 'Description is Required'],
    },
    price: {
        type: Number,
        required: [true, 'Price is Required'],
    },
    isActive: {
        type: Boolean,
        default: true,
    },
    unavailableReason: {
        type: String,
        enum: ['out_of_stock', 'discontinued', null],
        default: null,
    },
    createdOn: {
        type: Date,
        default: Date.now,
    },
});

module.exports = mongoose.model('Product', productSchema);
