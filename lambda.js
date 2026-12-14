const serverlessExpress = require('@codegenie/serverless-express');
const server = require('./index.js');

server.mongoose.connect(process.env.MONGODB_STRING);

exports.handler = serverlessExpress(server);
