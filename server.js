// Lancement local : node server.js  ->  http://localhost:3000
const app = require('./src/app');
const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Pret sur http://localhost:${port}  (stockage : ${require('./src/store').backend})`));
