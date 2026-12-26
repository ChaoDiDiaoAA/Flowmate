/** Lose only the first committed response, before the client reads its body. */
export function disconnectOnce(send: (request: Request) => Promise<Response>) {
  let lost = false;
  return async (request: Request) => {
    const response = await send(request);
    if (!lost && response.ok && request.method === 'POST') {
      lost = true;
      await response.body?.cancel();
      throw Error('response_lost');
    }
    return response;
  };
}
