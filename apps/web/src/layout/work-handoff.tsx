import { useState, type ComponentProps } from 'react';
import { AssignedWorks, readAssignedTodo } from '../inbox/assigned-works.tsx';
import { SupplementForm } from '../supplement/supplement-form.tsx';

type Detail = Parameters<ComponentProps<typeof AssignedWorks>['openTodo']>[0];

export function WorkHandoff({ scope, csrf }: { scope: string; csrf: string }) {
  const [detail,setDetail] = useState<Detail | null>(null);
  async function refresh() {
    if (!detail) return;
    try {
      const next = await readAssignedTodo(detail.todo.todoId, AbortSignal.timeout(10000));
      setDetail(current => current === detail ? next : current);
    } catch { setDetail(current => current === detail ? null : current); }
  }
  return <>
    <AssignedWorks embedded scope={scope} openTodo={setDetail} clearDetail={() => setDetail(null)} />
    {detail && <SupplementForm scope={scope} csrf={csrf} todo={detail.todo} materials={[detail.document]}
      refresh={refresh} />}
  </>;
}
