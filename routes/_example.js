const express = require('express');
const exampleController = require('../controllers/_example');

const router = express.Router();

router.get('/', exampleController.getAllExamples);

router.post('/', exampleController.createExample);

router.delete('/:id', exampleController.deleteExample);

router.patch('/:id', exampleController.updateExample);

module.exports = router;
