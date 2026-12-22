const fs = require('node:fs');
const path = require('node:path');

const LOG_DIR = path.resolve(process.cwd(), 'logs');
const LOG_FILE = path.join(LOG_DIR, 'application.log');

function requestLogger(req, _res, next) {
  const timestamp = new Date().toISOString();
  const entry = `[${timestamp}] ${req.method} ${req.path}\n`;
  console.log(entry.trimEnd());
  fs.mkdir(LOG_DIR, { recursive: true }, function onDirectoryCreated(mkdirError) {
    if (mkdirError) {
      console.error('[Logger] Could not create application log directory:', mkdirError.message);
      return;
    }
    fs.appendFile(LOG_FILE, entry, 'utf8', function onLogWritten(writeError) {
      if (writeError) {
        console.error('[Logger] Could not append application log:', writeError.message);
      }
    });
  });
  next();
}

module.exports = { requestLogger };
