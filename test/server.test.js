import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { get as httpsGet } from 'node:https';
import { mkdtempSync, readFileSync, rmdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const env = { ...process.env, GYMLOG_HOST:'127.0.0.1', GYMLOG_PORT:'0',
  GYMLOG_SYNC_KEY:'', GYMLOG_TLS_CERT:'', GYMLOG_TLS_KEY:'' };

async function start(t,options = {}) {
  const child = spawn(process.execPath,['server.mjs'],{ env:{ ...env,...options },windowsHide:true });
  t.after(() => child.kill());
  const output = await Promise.race([
    once(child.stdout,'data'),
    once(child.stderr,'data').then(([error]) => { throw Error(error.toString()); })
  ]);
  return output[0].toString().trim().replace('GymLog: ','');
}

test('HTTP serves the app without TLS configuration', {timeout:10000}, async t => {
  const url = await start(t);
  assert.match(url,/^http:\/\/127\.0\.0\.1:\d+$/);
  const response = await fetch(url);
  assert.equal(response.status,200);
  assert.match(await response.text(),/GymLog/);
});

test('incomplete TLS configuration stops startup', () => {
  for (const key of ['GYMLOG_TLS_CERT','GYMLOG_TLS_KEY']) {
    const result = spawnSync(process.execPath,['server.mjs'],{
      env:{ ...env,[key]:'example.pem' },timeout:5000,encoding:'utf8',windowsHide:true
    });
    assert.equal(result.status,1);
    assert.match(result.stderr,/GYMLOG_TLS_CERT i GYMLOG_TLS_KEY/);
  }
});

test('HTTPS serves the application with a matching test certificate', {
  skip:!process.env.GYMLOG_TEST_OPENSSL,timeout:15000
}, async t => {
  const dir = mkdtempSync(join(tmpdir(),'gymlog-tls-'));
  const cert = join(dir,'cert.pem');
  const key = join(dir,'key.pem');
  t.after(() => {
    rmSync(cert,{force:true});
    rmSync(key,{force:true});
    rmdirSync(dir);
  });
  execFileSync(process.env.GYMLOG_TEST_OPENSSL,['req','-x509','-newkey','rsa:2048','-noenc',
    '-keyout',key,'-out',cert,'-days','1','-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1'],
    { windowsHide:true,stdio:'pipe',timeout:10000 });
  const url = await start(t,{ GYMLOG_TLS_CERT:cert,GYMLOG_TLS_KEY:key });
  assert.match(url,/^https:/);
  const [response] = await once(httpsGet(url + '/sw.js',{ca:readFileSync(cert)}),'response');
  assert.equal(response.statusCode,200);
  response.resume();
});
