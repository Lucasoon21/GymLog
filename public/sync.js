export const SYNC_BASELINE_KEY = 'gymlog.sync.baseline.v1';

export async function syncFingerprint(text) {
  const hash = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash),byte => byte.toString(16).padStart(2,'0')).join('');
}

export function syncDirection({ local,remote,revision,baseline,hasLocal,canUpload }) {
  if (remote === null) return canUpload ? 'upload' : 'unreadable';
  if (local === remote) return 'current';
  if (!hasLocal || (canUpload && baseline?.local === local)) return 'download';
  if (baseline?.revision === revision && canUpload) return 'upload';
  return 'conflict';
}

export async function syncRequest(key, upload) {
  const headers = { Authorization:'Bearer ' + key };
  if (upload) {
    headers['Content-Type'] = 'application/json';
    headers['If-Match'] = '"' + upload.revision + '"';
  }
  const response = await fetch('./api/sync',{
    method:upload ? 'PUT' : 'GET',headers,body:upload?.body,
    cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)
  });
  if (!response.ok) {
    const messages = {
      401:'Klucz synchronizacji jest nieprawidłowy.',
      404:'Synchronizacja jest wyłączona na tym serwerze.',
      409:'Kopia na serwerze uległa zmianie. Uruchom synchronizację ponownie.',
      413:'Kopia przekracza limit synchronizacji 10 MB.'
    };
    throw new Error(messages[response.status] ?? 'Serwer nie mógł zsynchronizować danych.');
  }
  if (!response.headers.get('Content-Type')?.startsWith('application/json')) {
    throw new Error('Ten adres nie udostępnia serwera synchronizacji GymLog.');
  }
  const result = await response.json();
  if (!/^(?:0|[a-f0-9-]{36})$/.test(result.revision)) throw new Error('Nieprawidłowa odpowiedź serwera.');
  return result;
}
