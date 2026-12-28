import {expect, test} from 'bun:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {EvaluationModels} from '../../apps/desktop/renderer/src/evaluation-models.tsx';
import {InstructionDraft} from '../../apps/desktop/renderer/src/prompt.tsx';

test('execution and scoring retain separate settings while the inactive role is hidden', () => {
  for (const role of ['agent','judge'] as const) {
    const page=renderToStaticMarkup(createElement(EvaluationModels,{
      revision:3, settings:undefined, credentials:undefined, ready:false, selectedRole:role,
      onSaved:async()=>{throw Error('unexpected save')},
    }));
    const visibleRoles:string[]=[];
    let disabled=0;
    new HTMLRewriter()
      .on('section:not([hidden]) > form',{element(node){visibleRoles.push(node.getAttribute('aria-label')??'')}})
      .on('form button[type="submit"][disabled]',{element(){disabled++}})
      .transform(page);
    expect(visibleRoles).toEqual([role==='agent'?'评测执行模型设置':'评测评分模型设置']);
    expect(disabled).toBe(2);
  }
});

test('instruction conflicts keep the draft available for comparison without publishing it', () => {
  const page=renderToStaticMarkup(createElement(InstructionDraft,{
    title:'发票复核指令', version:'v3', body:'先检查 <原件>。', stale:true,
  }));
  expect(page).toContain('指令版本已变化');
  expect(page).toContain('先检查 &lt;原件&gt;。');
  expect(page).toContain('预览新版本');
  expect(page).not.toContain('新版本已保存');
});
