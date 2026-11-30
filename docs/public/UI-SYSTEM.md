[English](UI-SYSTEM.md) | [简体中文](UI-SYSTEM.zh-CN.md) · [Documentation](README.md)

# UI system

## Workbench structure

The workbench uses three columns on each page. The left column contains navigation. The middle column contains the current page. The right column contains the assistant. On the conversation page, the middle column contains the messages and input field. The right column contains the model, thinking level, and current material. On other pages, the right column contains the same conversation and input field. [Desktop layout](../../apps/desktop/renderer/src/app.tsx) · [Style definitions](../../apps/desktop/renderer/src/styles.css)

| Area | Purpose |
|---|---|
| Main conversation | Default view for composing messages and reading the selected conversation |
| Personal Agent | Local and cloud Work, Assistant configuration, per-invoice Todo and approvals, attempts, history and timeline |
| Invoices / Workspace | Original/parsed/result review and material/candidate context |
| Processing History | Saved processing Runs and business outcomes |
| Chats / recent chats | List/manage saved Sessions or open one in the main conversation canvas |
| Deep Research | Plan, Research steps, Evidence, Report and associated Assistant |
| Activity | Business actions, results, and items that need confirmation, in time order |
| Models | Provider/model setup and explicit connection checks |
| Evaluation | Dedicated configuration, execution and saved quality results |
| Prompts / Skills / Extensions | Resource selection, readiness and controlled capabilities |
| Settings | User/theme, model, runtime, research preferences and Long-term memory under Connections |

**New chat** creates a Session and opens the main conversation. Opening a recent chat or an entry in **Chats** also returns to that canvas. The global **Evaluation** entry remains available in both the conversation and business views.

On the first start, the chat view shows shortcuts to invoice work, invoices, and deep research. When a saved page is available, the app opens that page. Use the controls at the top of the assistant to select a model and a supported thinking level for the next request. The controls are disabled while a request runs. The app shows interface labels in Simplified Chinese.

## Layout and themes

The default widths of the navigation column and the assistant column are 240 px and 380 px. The minimum widths of the assistant column and the middle column are 300 px and 360 px.

Below 1200 px, navigation uses a 64 px column with icons. Expanding the navigation makes its column wider. All three columns stay visible.

The assistant separator is always available. The navigation separator is available at widths of 1200 px and more. Drag a separator or use the Left and Right keys to change the width by 10 px. Hold Shift to change it by 50 px. Double-click the separator or press Home to restore the default width. A change to the window size keeps the saved column widths for use when space permits. [Column width code](../../apps/desktop/renderer/src/panel-layout.tsx)

Light, dark and system themes use shared background, surface, text, border, accent, positive, warning and negative variables. Text and headings share the system font stack; numeric values use a monospace stack. Reuse existing variables rather than page-specific colors. Theme and pane preferences are not business execution state.

## State and interaction

- Browsing pages/history and refreshing tools is observational; it does not imply Send or model execution.
- Opening the default conversation view alone does not create a Session or start a Run. **New chat** creates the Session; sending input is a separate operation.
- Each draft belongs to its session. Changing pages keeps that draft in the current window.
- Input belongs to a specific Session/context. Late replies must not attach an old workspace or result to a new selection.
- A valid saved research page and task may be restored after the Host is ready. An unavailable task is reported, and a delayed restore does not replace a newer user selection or draft; restoration does not start research.
- **Web search** defaults to off in **New research**. The selected task also has a switch. The Host accepts a change only after confirming that the task's Runs and tools have stopped. Turning it on requires Host Tavily credentials; turning it off does not. The task, Assistant session, local selection and history remain. Send the question in Assistant to generate a new plan and confirm it before investigating. **Plan → Web requests to Tavily** lists the search terms, date ranges, ranks and specified URLs. Review the terms and URLs for private information before confirming.
- Citations have the same numbers in the report, Markdown, and PDF. Select a citation to see the source, date, and quote. Open the saved passage to see it on the evidence page.
- The report shows the answer, important limits, and conflicts in the evidence. Select a saved report version to read it or export it. You can export reports with sentence citations as PDF. Saved reports remain available after you turn off web search.
- **Research steps** displays saved step status, errors and source links. **Continue research** is shown for a confirmed plan with pending, failed or interrupted steps and can be enabled only when the selected research Session, model and runtime are ready, no Run is active, and the page is not loading or saving. See [Deep Research](workflows.md#deep-research).
- Send, Stop, Fill with Agent, Save, Accept and Export are distinct operations. Visible field values do not prove a committed candidate.
- Loading, errors, missing evidence, unavailable history and unconfirmed stopping retain their meanings; a missing reply is not success or permission for a new execution.
- Unsaved invoice edits stay in memory; Save/Discard is explicit when leaving.
- The invoice work page shows the status of each invoice and actions that need a decision. You can stop the current operation, continue the work, or cancel the work. Use the other views to read saved task results, messages, and business actions. [Personal Agent](personal-agent.md)

Child cards show actual lifecycle and single-child Stop; details live in [Subagents](subagents.md). Delivery states are described in [Workflows](workflows.md).

## Accessibility conventions and limits

Keep native buttons, inputs, textareas, selects and semantic headings. Existing controls provide visible keyboard focus; pane separators have a focus target, orientation, accessible label and current/min/max values. Preserve keyboard behavior for menus/selects/resizing, meaningful labels, disabled/busy states and textual errors rather than color alone.

Reuse existing field/notice patterns. Name the affected operation without exposing credentials or raw private payloads. These conventions and controlled Electron tests do not constitute an assistive-technology or WCAG conformance audit.

Verification entry points: [workbench interaction E2E](../../tests/desktop/ui-workbench.e2e.test.ts), [research E2E](../../tests/desktop/research.e2e.test.ts), [workspace focus tests](../../tests/desktop/workspace-focus.unit.test.ts), [layout tests](../../tests/desktop/panel-layout.unit.test.ts), [layout E2E](../../tests/desktop/panel-layout.e2e.test.ts), [theme E2E](../../tests/desktop/theme.e2e.test.ts), [Subagent E2E](../../tests/desktop/subagents.e2e.test.ts), [form E2E](../../tests/desktop/invoice-form.e2e.test.ts), [test guide](../../tests/README.md). Their existence does not imply every viewport, screen reader or OS configuration has been verified.
