export type WorkProfile = {
  location: string; personalAgentId: number; revision: number; model: string | null;
  thinking: string; budget: number; childLimit: number; skills: readonly string[];
  device?: 'desktop' | 'browser';
};

export function WorkProfileSummary({ profile }: { profile: WorkProfile }) {
  return <section aria-label="助手配置">
    <h3>助手配置</h3>
    <dl>
      <dt>办理位置</dt><dd>{profile.location}</dd>
      <dt>模型</dt><dd>{profile.model ?? '原模型不可用'}</dd>
      <dt>思考级别</dt><dd>{profile.thinking}</dd>
      <dt>模型调用预算</dt><dd>{profile.budget} 次</dd>
      <dt>子任务上限</dt><dd>{profile.childLimit}</dd>
      <dt>技能</dt><dd>{profile.skills.join('、') || '无'}</dd>
      <dt>互斥设备</dt><dd>{profile.device === 'desktop' ? '桌面控制' : profile.device === 'browser' ? '浏览器读取' : '未启用'}</dd>
    </dl>
    <p>创建后保留本次配置。切换办理位置不会迁移已有事项。</p>
  </section>;
}
