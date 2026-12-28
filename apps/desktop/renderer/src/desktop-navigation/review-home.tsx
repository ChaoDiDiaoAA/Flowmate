import { useLayoutEffect, useRef, useState } from 'react';
import type { DocumentSnapshot } from '@flowmate/contracts';
import './review-home.css';

const starters = [
  ['核对票面金额','复算金额和税额','对照已选原件，复算未税金额、税额和价税合计，标出差异。','M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4M5 12h14'],
  ['交叉研究原件','检查缺件与证据','交叉核对已选材料，列出缺件和对应原件的页码。','M6 20H4V3h10l5 5v4M14 3v6h5m-1 9 4 4m-4-7a4 4 0 1 1-8 0 4 4 0 1 1 8 0'],
  ['追溯处理记录','查回版本和处置','请按时间列出当前票据的处理步骤、版本和处置依据。','M6 4h6M6 8h5M6 12h4M4 2v20h14v-7M11 17l1-4L21 4l-3-3-9 9z']
] as const;

type Props = {
  documents: readonly DocumentSnapshot[];
  folder: string;
  draft(prompt: string): void;
  openFile(id: number): void;
  open(view: 'personal'|'workspace'|'research'|'workspace-detail'|'tasks'): void;
  newChat(documentId?:number): void;
  disabled: boolean;
};

export function ReviewHome({ documents, folder, draft, open, openFile, newChat, disabled }: Props) {
  const originals = documents.filter(item=>item.status==='available'&&!item.isHidden);
  return <div className="welcome" data-testid="assistant-start-actions">
    <div className="welcome-content">
      <section className="morning">
        <div>
          <small>{new Date().toLocaleDateString('zh-CN',{month:'long',day:'numeric'})}　/　{folder || '本地工作区'}</small>
          <h1 aria-label="工作台" id="conversation-home-title">今天先核对哪一笔？</h1>
          <p>{originals.length ? <>当前列表有 <b>{originals.length} 张</b> 可查阅原件。选择票据，核对金额和处理结果。</>
            : '从发票原件开始复核，或在右侧助手中继续当前对话。'}</p>
          <button className="primary" onClick={()=>draft('请根据当前已授权的票据生成复核晨报，列出金额、缺件和待处理事项。')}>生成复核晨报　↗</button>
        </div>
        <div className="sheet-art" aria-hidden="true">
          <div className="back-paper"/>
          <article><span>电子发票</span><i/><i/><i/><b>{originals.length ? originals.length+' 张原件' : '待导入'}</b>
            <svg viewBox="0 0 24 24"><path d="m5 12 5 5 10-11" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"/></svg>
          </article>
        </div>
      </section>
      <button className="personal-route" aria-label="打开 Personal Agent" onClick={()=>open('personal')}>Personal Agent　·　查看持续事项与恢复进度　↗</button>
      <div className="space"><h2>常用财务任务</h2><small>点击填入右侧对话</small></div>
      <div className="starters">{starters.map(([title,description,prompt,path])=>
        <button key={title} onClick={()=>draft(prompt)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d={path}/></svg>
          <strong>{title}</strong><small>{description}</small>
          <svg viewBox="0 0 16 16" width="16" height="16" stroke="currentColor" strokeWidth="1.6" fill="none" aria-hidden="true"><path d="M4 12l8-8M5 4h7v7"/></svg>
        </button>)}</div>
      <div className="space"><h2>从原件发起会话</h2><button aria-label="打开发票" onClick={()=>open('workspace')}>上传发票 ↗</button></div>
      {originals.slice(0,3).map(item=><div className="starter-file" key={item.documentRef.id}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M5 2h10l4 4v16H5zM14 2v6h5M8 12h8M8 16h6"/></svg>
        <div><strong>{item.displayName}</strong><small>{item.pageCount} 页　/　{item.documentRef.version}</small></div>
        <button onClick={()=>openFile(item.documentRef.id)}>原件</button>
        <button className="create-from-original" disabled={disabled} onClick={()=>newChat(item.documentRef.id)}>创建会话</button>
      </div>)}
      {!originals.length && <button className="starter-file empty-original" onClick={()=>open('workspace')}>
        <span>＋</span><div><strong>导入发票原件</strong><small>在本机选择材料文件夹，导入后核对票面信息。</small></div><span>›</span>
      </button>}
      <div className="home-tools">
        <button aria-label="准备新对话" onClick={()=>newChat()} disabled={disabled}>新建对话</button>
        <button aria-label="打开工作区" onClick={()=>open('workspace-detail')}>原件工作台</button>
        <button aria-label="打开深度研究" onClick={()=>open('research')}>深度研究</button>
        <button onClick={()=>open('tasks')}>查看处理历史</button>
      </div>
    </div>
  </div>;
}

export function ConversationDialog(props: {
  documents: readonly DocumentSnapshot[];
  directory: string;
  selectedId?: number;
  onClose(): void;
  onCreate(title:string, directory:string, original?:DocumentSnapshot['documentRef']): Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [directory, setDirectory] = useState(props.directory);
  const [error, setError] = useState('');
  const originals = props.documents.filter(item=>item.status==='available' && !item.isHidden);
  const [original, setOriginal] = useState(() => originals.find(item=>item.documentRef.id===props.selectedId)?.documentRef);
  useLayoutEffect(() => { dialog.current?.showModal(); }, []);
  async function chooseDirectory() {
    setError('');
    try {
      const result = await window.flowmate.chooseWorkingDirectory();
      if (!result.ok) throw Error();
      if (result.data) setDirectory(result.data);
    } catch { setError('无法打开文件夹，请重新选择。'); }
  }
  return <dialog ref={dialog} className="desktop-create" aria-labelledby="create-chat-title" onCancel={props.onClose}>
    <form onSubmit={event => {
      event.preventDefault();
      if (!dialog.current?.open) return;
      dialog.current.close();
      void props.onCreate(String(new FormData(event.currentTarget).get('title') ?? '').trim(),directory,original);
    }}>
      <header><h2 id="create-chat-title">新建对话</h2>
        <button type="button" aria-label="关闭" onClick={props.onClose}>×</button></header>
      <div><strong>工作区文件夹</strong>
        <button type="button" className="directory-choice" onClick={()=>void chooseDirectory()}>
          <span>{directory.split(/[\\/]/).at(-1) || '选择本机文件夹'}</span>⌄
        </button>
      </div>
      <aside><b>{directory || '本地工作区'}</b>
        {directory && <button type="button" onClick={()=>setDirectory('')}>移除</button>}
        <p>仅在发送时使用所选目录。新对话不会复制其他会话的消息或草稿。</p>
        {error && <p role="alert">{error}</p>}</aside>
      <label>对话名称<input name="title" maxLength={120} placeholder="选填，例如 12 月差旅复核" /></label>
      <div><strong>关联工作区原件</strong>
        <div className="document-choices">
          {originals.map(({documentRef,displayName,pageCount})=>{
            const selected = original?.id===documentRef.id && original.version===documentRef.version;
            return <button key={documentRef.id} type="button" aria-pressed={selected}
              onClick={()=>setOriginal(selected ? undefined : documentRef)}>
              <b>{displayName}</b><small>{pageCount} 页 · 版本 {documentRef.version}</small>
            </button>;
          })}
          {!originals.length && <p>暂无可用原件。创建后可在发票页导入。</p>}
        </div>
      </div>
      <footer><button type="button" onClick={props.onClose}>取消</button>
        <button className="desktop-primary" type="submit">创建并打开</button></footer>
    </form>
  </dialog>;
}
