/* ==================================================================
 *  Startup file for Hostinger's Node.js app
 *  ------------------------------------------------------------------
 *  hPanel asks for an "Application startup file". Point it at this
 *  one. It boots the same production server as `next start`, and
 *  listens on the PORT that Hostinger provides.
 *
 *  If your panel lets you set a start command instead, `npm start`
 *  does exactly the same thing and you can ignore this file.
 * ================================================================== */

const { createServer } = require('node:http');
const next = require('next');

const port = Number.parseInt(process.env.PORT || '3000', 10);
const hostname = process.env.HOSTNAME || '0.0.0.0';

const app = next({ dev: false, dir: __dirname, hostname, port });
const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    createServer((req, res) => {
      handle(req, res).catch((error) => {
        console.error('Request failed:', error);
        res.statusCode = 500;
        res.end('Internal Server Error');
      });
    }).listen(port, hostname, () => {
      console.log(`Y&ME ready on http://${hostname}:${port}`);
    });
  })
  .catch((error) => {
    console.error('Failed to start the server:', error);
    process.exit(1);
  });
