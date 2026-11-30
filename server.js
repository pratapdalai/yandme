/* ==================================================================
 *  Optional Node.js entry point
 *  ------------------------------------------------------------------
 *  NOT used by Hostinger. Its Next.js deploy flow ignores the entry
 *  file and starts the Next server itself - leave that field blank.
 *
 *  This is here for any other host that insists on a plain .js entry
 *  point. It boots the same production server as `next start` and
 *  listens on the PORT it is given.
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
