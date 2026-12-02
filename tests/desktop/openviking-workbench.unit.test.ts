import { describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { openVikingManagement } from '../../packages/contracts/src/openviking-management.ts';
import {
  openVikingWorkbenchGroups,
  openVikingWorkbenchSections,
  openVikingRowTarget,
  openVikingPageInput,
} from '../../apps/desktop/renderer/src/openviking-workbench-operations.ts';
import { OpenVikingResult } from '../../apps/desktop/renderer/src/openviking-workbench-results.tsx';

describe('OpenViking workbench navigation', () => {
  test('places each management operation at one entry across the seven groups', () => {
    const methods = openVikingWorkbenchGroups.flatMap(group => group.sections.flatMap(section => [...section.methods]));
    expect(openVikingWorkbenchGroups.map(group => group.sections.flatMap(section => [...section.methods]).length))
      .toEqual([26, 16, 12, 4, 23, 6, 9]);
    expect(Object.keys(openVikingManagement).sort()).toEqual([...methods].sort());
  });

  test('derives workbench actions from the verified role', () => {
    expect(openVikingWorkbenchSections('P').map(group => group.id))
      .toEqual(['resources', 'sessions', 'skills', 'packs', 'access']);
    const accountGroups = openVikingWorkbenchSections('A');
    const accountMethods = accountGroups.flatMap(group => group.sections.flatMap(section => [...section.methods]));
    expect(accountMethods).toContain('AdminListGroups');
    expect(accountMethods).not.toContain('AdminDeleteAccount');
    const systemGroups = openVikingWorkbenchSections('S');
    expect(systemGroups.flatMap(group => group.sections.flatMap(section => [...section.methods]))).toContain('AdminMigrate');
  });

  test('retains search fields across explicit page changes', () => {
    expect(openVikingPageInput('AdminListUsersWithOptions', { name: 'alice', page: 2, limit: 20, accountId: 'team' }, 1))
      .toEqual({ name: 'alice', page: 3, limit: 20, accountId: 'team' });
    expect(openVikingPageInput('ListPage', { uri: 'viking://resources', offset: 20, limit: 20, tags: ['manual'] }, -1))
      .toEqual({ uri: 'viking://resources', offset: 0, limit: 20, tags: ['manual'] });
    expect(openVikingPageInput('ListTasks', {}, 1)).toBeUndefined();
  });

  test('uses the selected resource or the verified account for object actions', () => {
    expect(openVikingRowTarget('Search', { uri: 'viking://resources/manual', name: '手册' }, {}))
      .toMatchObject({ name: '手册', sectionId: 'resource', fields: { uri: 'viking://resources/manual' } });
    expect(openVikingRowTarget('AdminListUsersWithOptions', { user_id: 'alice' }, { accountId: 'team' }))
      .toMatchObject({ name: 'alice', sectionId: 'users', fields: { accountId: 'team', userId: 'alice' } });
    expect(openVikingRowTarget('AdminListGroupMembers', 'alice', { groupId: 'editors' }))
      .toMatchObject({ name: 'alice', sectionId: 'groups', fields: { groupId: 'editors', userId: 'alice' } });
    expect(openVikingRowTarget('Search', { uri: 'https://example.test/hidden-key' }, {})).toBeUndefined();
    expect(openVikingRowTarget('TreePage', { uri: 'viking://resources/team/deep', isDir: true }, {}))
      .toMatchObject({ directory: true, fields: { uri: 'viking://resources/team/deep' } });
  });

  test('renders authorized plain text and hides receipt and credential metadata in results', () => {
    const task = renderToStaticMarkup(createElement(OpenVikingResult, { method: 'GetTask', input: {}, result: {
      status: 'completed', task_id: 'synthetic-internal-task', api_key: 'synthetic-secret',
      result: { uri: 'https://service.test/doc?token=synthetic-query-secret', user_key: 'synthetic-user-key' },
    } }));
    expect(task).toContain('已完成');
    expect(task).toContain('https://service.test/doc');
    expect(task).not.toContain('synthetic-');
    const content = renderToStaticMarkup(createElement(OpenVikingResult, {
      method: 'Read', input: {}, result: '<b>需要按原文阅读</b>',
    }));
    expect(content).toContain('&lt;b&gt;需要按原文阅读&lt;/b&gt;');
  });
});
