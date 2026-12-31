"use strict";
const path = require("node:path");
function evidenceFilename(filename, hash) {
  if (!/^[a-f0-9]{64}$/.test(hash)) throw new Error("Invalid evidence SHA-256");
  const ext = path.extname(filename);
  const stem = path.basename(filename, ext).slice(0, 120);
  return stem + "_" + hash + ext;
}
module.exports = { evidenceFilename };
