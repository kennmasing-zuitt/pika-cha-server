const Example = require('../models/_example');

const { errorHandler } = require('../auth');

module.exports.getAllExamples = (req, res) => {
    // Business logic
    return Example.find({})
        .then((result) => {
            if (result.length > 0) {
                return res.status(200).send(result);
            }

            return res.status(404).send({ message: 'No examples found' });
        })
        .catch((error) => errorHandler(error, req, res));
};

module.exports.createExample = (req, res) => {
    const newExample = new Example({
        name: req.body.name,
    });

    return newExample
        .save()
        .then((example) =>
            res.status(201).send({
                message: 'Example created successfully',
                example: example,
            }),
        )
        .catch((error) => errorHandler(error, req, res));
};

module.exports.deleteExample = (req, res) => {
    return Example.findByIdAndDelete(req.params.id)
        .then((example) => {
            if (example) {
                return res.status(200).send({ message: 'Example deleted successfully' });
            }

            return res.status(404).send({ message: 'Example not found' });
        })
        .catch((error) => errorHandler(error, req, res));
};

module.exports.updateExample = (req, res) => {
    return Example.findById(req.params.id)
        .then((example) => {
            if (!example) {
                return res.status(404).send({ message: 'Example not found' });
            }

            if (req.body.name !== undefined) {
                example.name = req.body.name;
            }

            return example.save().then((updatedExample) =>
                res.status(200).send({
                    message: 'Example updated successfully',
                    example: updatedExample,
                }),
            );
        })
        .catch((error) => errorHandler(error, req, res));
};
