/** Escrita atómica: ficheiro temporário na mesma pasta → fsync → rename → fsync da pasta. */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

/**
 * @param {string} file
 * @param {string|Buffer} data
 */
export async function writeFileAtomic(file, data) {
  const dir = path.dirname(file);
  const tmp = path.join(
    dir,
    `.${path.basename(file)}.${crypto.randomBytes(6).toString('hex')}.tmp`,
  );
  const handle = await fs.open(tmp, 'wx', 0o640);
  try {
    await handle.writeFile(data);
    await handle.sync();
  } finally {
    await handle.close();
  }
  try {
    await fs.rename(tmp, file);
  } catch (err) {
    await fs.rm(tmp, { force: true });
    throw err;
  }
  await fsyncDir(dir);
}

export async function fsyncDir(dir) {
  let handle;
  try {
    handle = await fs.open(dir, 'r');
    await handle.sync();
  } catch {
    // Alguns sistemas de ficheiros não permitem fsync a pastas: não é crítico.
  } finally {
    await handle?.close();
  }
}

export const writeJsonAtomic = (file, value) =>
  writeFileAtomic(file, JSON.stringify(value, null, 2) + '\n');

export async function readJson(file) {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

export async function exists(file) {
  try {
    await fs.access(file);
    return true;
  } catch {
    return false;
  }
}
