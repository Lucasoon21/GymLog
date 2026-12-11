import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { builtInIds } from './public/catalog.js';
import { parseBackup } from './public/domain.js';

const limit = 10 * 1024 * 1024;
const digest = value => createHash('sha256').update(value).digest();

function reply(res, status, value) {
  res.writeHead(status,{
    'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'
  }).end(JSON.stringify(value));
}

async function readBody(req) {
  if (Number(req.headers['content-length']) > limit) {
    req.resume();
    return null;
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req.iterator({ destroyOnReturn:false })) {
    bytes += chunk.length;
    if (bytes > limit) {
      req.resume();
      return null;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export function createSyncHandler({ key,file }) {
  if (key && !/^[!-~]{32,}$/.test(key)) throw new Error('GYMLOG_SYNC_KEY: ustaw co najmniej 32 znaki ASCII bez spacji.');
  const expected = key && digest('Bearer ' + key);
  let pending = Promise.resolve();

  async function load() {
    try {
      return JSON.parse(await readFile(file,'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return { revision:'0',state:null };
      throw error;
    }
  }

  async function replace(res, candidate, revision) {
    const current = await load();
    if (revision !== '"' + current.revision + '"') return reply(res,409,{ error:'conflict' });
    const next = { revision:randomUUID(),state:candidate };
    const temp = file + '.' + next.revision + '.tmp';
    try {
      await writeFile(temp,JSON.stringify(next),{ encoding:'utf8',mode:0o600,flag:'wx' });
      await rename(temp,file);
    } finally {
      await rm(temp,{ force:true });
    }
    return reply(res,200,{ revision:next.revision });
  }

  return async (req,res) => {
    if (!expected) return reply(res,404,{ error:'disabled' });
    if (!timingSafeEqual(digest(req.headers.authorization ?? ''),expected)) {
      req.resume();
      return reply(res,401,{ error:'unauthorized' });
    }
    try {
      if (req.method === 'GET') return reply(res,200,await load());
      if (req.method !== 'PUT') return reply(res,405,{ error:'method' });
      const revision = req.headers['if-match'];
      if (!revision) return reply(res,428,{ error:'revision_required' });
      const payload = await readBody(req);
      if (payload === null) return reply(res,413,{ error:'too_large' });
      let candidate;
      try {
        candidate = parseBackup(payload,builtInIds);
      } catch {
        return reply(res,400,{ error:'invalid_backup' });
      }
      const write = pending.then(() => replace(res,candidate,revision));
      pending = write.catch(() => {});
      return await write;
    } catch {
      return reply(res,500,{ error:'storage_failed' });
    }
  };
}
