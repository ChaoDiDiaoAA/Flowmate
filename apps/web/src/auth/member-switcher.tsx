export function refreshSession() {
  window.dispatchEvent(new Event('flowmate:session-change'));
  const channel = new BroadcastChannel('flowmate-session');
  channel.postMessage('refresh');
  channel.close();
}

// The authorized identity callback supplies both values in memory, never as URL parameters.
export async function exchangeAuthorization(grant: string, state: string) {
  const response = await fetch('/api/v1/auth/sessions', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ grant, state }), cache: 'no-store', redirect: 'error',
  });
  if (response.status === 201) refreshSession();
  return response.status;
}
