import {useEffect, useRef, useState} from 'react';
import {z} from 'zod';
import {OperationKey} from '../../../../../../packages/contracts/src/operation-envelope';
import {providerSchema} from '../../../../../../packages/contracts/src/oa-connection';
import type {LedgerProps} from '../../../../../../packages/ui/src/oa-finance/approval-ledger';

const capability = z.object({
  management:z.object({id:OperationKey,revision:z.number().positive().int().safe(),scope:z.array(OperationKey).max(1000)}).optional(),
  provider:providerSchema, read:z.boolean(), send:z.boolean(), templates:z.array(z.string()), checkedAt:z.string(),
});
const templates = z.object({binding:z.enum(['active','missing']), templates:z.array(z.string())});

export function ConnectionStatus({connection,request,select}:{connection?:LedgerProps['connection'];request:LedgerProps['request'];select(value:LedgerProps['connection']):void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const current = useRef<AbortController | null>(null);
  const [notice,setNotice] = useState('');
  useEffect(() => () => current.current?.abort(), []);

  async function check(provider:'feishu'|'dingtalk') {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    const signal = AbortSignal.any([controller.signal,AbortSignal.timeout(10000)]);
    setNotice('正在核对连接…');
    select(undefined);
    try {
      const query = '?provider=' + provider;
      const response = await request('capabilities' + query,{signal});
      if (!response.ok) throw Error();
      const data = capability.parse(await response.json());
      if (data.provider !== provider) throw Error();
      let message = (provider === 'feishu' ? '飞书' : '钉钉') + ' · ' + (data.read ? '允许读取' : '禁止读取')
        + ' · ' + (data.send ? '允许发送' : '禁止发送');
      const target=data.management&&data.read ? {...data.management,provider,read:data.read} : connection;
      if (target?.provider === provider && data.read) {
        const reply = await request('connections/' + encodeURIComponent(target.id) + '/templates' + query,{signal});
        if (!reply.ok) throw Error();
        const bound = templates.parse(await reply.json());
        const visible = bound.templates.filter(id => data.templates.includes(id));
        if(!signal.aborted && data.send && bound.binding==='active' && visible.length)select(target);
        message += bound.binding === 'active' && visible.length ? ' · 可用模板 ' + visible.join('、') : ' · 模板不可用';
      } else if (target?.provider !== provider) {
        message += '。未提供可修改的连接版本与授权范围。';
      }
      if (!signal.aborted) setNotice(message);
    } catch {
      if (!controller.signal.aborted) setNotice('无法核对连接，请检查工作区、平台和管理权限。');
    }
  }

  return <>
    <button onClick={() => {setNotice('');dialog.current?.showModal();}}>连接管理</button>
    <dialog aria-label="审批连接" ref={dialog} onClose={() => current.current?.abort()}>
      <header><h2>审批连接</h2><button onClick={() => dialog.current?.close()}>关闭</button></header>
      <p>核对当前成员的读取、发送和模板权限。停写只影响新发送，不撤回在途申请。</p>
      <button onClick={() => void check('feishu')}>检查飞书连接</button>
      <button onClick={() => void check('dingtalk')}>检查钉钉连接</button>
      <p role="status">{notice}</p>
    </dialog>
  </>;
}
