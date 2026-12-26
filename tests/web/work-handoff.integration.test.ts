import { expect, test } from 'bun:test';
import { createWebApi } from '../../apps/web-api/src/entry.ts';

test('inbox reads use the authenticated business boundary and never trust forwarded identity or a forged write', async () => {
  const origin = 'https://workspace.test';
  const calls: string[] = [];
  const api = createWebApi({ origin,audit:()=>{}, operations:{ async lookupOperation(){ return null; },async waitForChange(){} },
    source:{
      async lookup(token) { return token === 'trusted' ? { userId:'alice',orgId:'finance',csrf:'original',
        expiresAt:new Date(Date.now()+60000).toISOString() } : null; },
      async membership(_user,orgId) { return {orgId,roles:['applicant']}; },
      async memberships() { return {items:[],next:null}; },
      async redeem(){ return null; }, async rotate(){return null;}, async revoke(){},
    }, business:async (request,actor) => {
      calls.push(actor.userId + ' ' + new URL(request.url).pathname);
      expect(request.headers.get('Cookie')).toBeNull();
      expect(request.headers.get('X-User')).toBeNull();
      return Response.json({items:[],next:null});
    } });
  const headers = {origin,Cookie:'__Host-flowmate=trusted','X-User':'mallory'};
  for (const path of ['todos','todos/71','works','works/7']) {
    expect((await api(new Request(origin+'/api/v1/me/'+path,{headers}))).status).toBe(200);
  }
  expect((await api(new Request(origin+'/api/v1/me/memberships',{headers}))).status).toBe(200);
  expect((await api(new Request(origin+'/api/v1/me/todos'))).status).toBe(401);
  expect((await api(new Request(origin+'/api/v1/works/7/items/1/todos/71/supplements',{method:'POST',headers}))).status).toBe(403);
  expect(calls).toEqual(['alice /api/v1/me/todos','alice /api/v1/me/todos/71','alice /api/v1/me/works','alice /api/v1/me/works/7']);
});
