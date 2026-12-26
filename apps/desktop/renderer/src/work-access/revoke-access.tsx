import { useRef, useState } from 'react';

type Props = { workId: number; member: string; revision: number;
  revoke(input: { requestId: string; workId: number; member: string; revision: number; personal: false; mobile: false }): Promise<void>;
  refresh(): void };
export function RevokeAccess(props: Props) {
  return <Revoke key={JSON.stringify([props.workId,props.member,props.revision])} {...props} />;
}
function Revoke({ workId, member, revision, revoke, refresh }: Props) {
  const [status,setStatus] = useState('');
  const [busy,setBusy] = useState(false);
  const request = useRef('');
  async function run() {
    if (busy) return;
    request.current ||= crypto.randomUUID();
    setBusy(true);
    try {
      await revoke({ requestId: request.current, workId, member, revision, personal:false, mobile:false });
      setStatus('已撤销电脑与手机访问。'); refresh();
    } catch { setStatus('结果待确认。请按原请求核对。'); }
    finally { setBusy(false); }
  }
  return <section><button type="button" disabled={busy} onClick={() => void run()}>撤销 {member} 的终端访问</button>
    <p role="status">{status}</p></section>;
}
