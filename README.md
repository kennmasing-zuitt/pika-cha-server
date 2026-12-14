# csp2-640-masing-te

## Tests

`npm test` runs the API tests (Node's test runner, supertest, an in-memory MongoDB). They create their own data and never use `.env` or Atlas. To use an installed `mongod` instead of downloading one:

```
MONGOMS_SYSTEM_BINARY=/path/to/mongod npm test
```
