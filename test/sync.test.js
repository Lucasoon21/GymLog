import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { blankState } from '../public/domain.js';
import { syncDirection, syncFingerprint } from '../public/sync.js';
import { createSyncHandler } from '../sync-server.mjs';

test('sync distinguishes first connection, changes on either device and conflicts', async () => {
  const first = await syncFingerprint('first');
  const second = await syncFingerprint('second');
  const initial = { local:first,remote:second,revision:'r2',hasLocal:true,canUpload:true };
  const direction = changes => syncDirection({ ...initial,...changes });
  assert.equal(direction({ hasLocal:false }),'download');
  assert.equal(direction({ remote:null }),'upload');
  assert.equal(direction({ remote:first }),'current');
  assert.equal(direction({ baseline:{ revision:'r1',local:first } }),'download');
  assert.equal(direction({ baseline:{ revision:'r2',local:second } }),'upload');
  assert.equal(direction({ baseline:{ revision:'r1',local:'different' } }),'conflict');
  assert.equal(direction({ canUpload:false,remote:null }),'unreadable');
});

test('sync protects its state and atomically accepts only one update for each revision', async t => {
  const dir = await mkdtemp(join(tmpdir(),'gymlog-sync-'));
  const file = join(dir,'state.json');
  const key = 'fixture-key-with-at-least-32-characters';
  const server = createServer(createSyncHandler({ key,file }));
  t.after(async () => {
    if (server.listening) await new Promise(resolve => server.close(resolve));
    await rm(file,{ force:true });
    await rmdir(dir);
  });
  await new Promise((resolve,reject) => {
    server.once('error',reject);
    server.listen(0,'127.0.0.1',resolve);
  });
  const address = 'http://127.0.0.1:' + server.address().port;
  const headers = { Authorization:'Bearer ' + key };
  const pull = () => fetch(address,{ headers });
  const push = (state,revision) => fetch(address,{
    method:'PUT',headers:{ ...headers,'If-Match':'"' + revision + '"','Content-Type':'application/json' },
    body:JSON.stringify(state)
  });

  assert.equal((await fetch(address)).status,401);
  const initial = await pull();
  assert.equal(initial.headers.get('cache-control'),'no-store');
  assert.deepEqual(await initial.json(),{ revision:'0',state:null });
  assert.equal((await push({ invalid:true },'0')).status,400);
  const state = blankState();
  state.settings.name = 'Telefon';
  const created = await push(state,'0');
  assert.equal(created.status,200);
  const { revision } = await created.json();
  assert.equal((await push(state,'0')).status,409);

  const edits = ['Komputer','Telefon po treningu'].map(name => ({
    ...state,settings:{ ...state.settings,name }
  }));
  const outcomes = await Promise.all(edits.map(edit => push(edit,revision)));
  assert.deepEqual(outcomes.map(result => result.status).sort(),[200,409]);
  const winning = outcomes.findIndex(result => result.ok);
  const saved = await (await pull()).json();
  assert.deepEqual(saved.state,edits[winning]);
  assert.notEqual(saved.revision,revision);
});
