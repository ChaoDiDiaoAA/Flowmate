import { invoiceToolSchemas } from '@flowmate/contracts';
import type { InvoiceToolInput, InvoiceToolOutput, ToolDefinition } from '@flowmate/contracts';
import { appError } from '@flowmate/contracts';
import { unwrap, type InvoiceCandidateRepository, type InvoiceDocumentReader, type InvoiceDocumentRepository } from './definition.ts';
import { validateInvoiceCandidateResult } from './validate_invoice_candidate.ts';

/** Require the tax number in the seller section of the cited block. A buyer label ends that section. */
export function supportsSellerTaxId(text: string, value: string) {
  const expected = value.normalize('NFKC').trim().toUpperCase();
  if (!expected) return false;
  const sections = text.normalize('NFKC').toUpperCase().split(/购买方|购方|买方|\b(?:BUYER|PURCHASER|CUSTOMER)\b/);
  return sections.some(section => {
    const label = /(?:销售方|销方|卖方|\b(?:SELLER|VENDOR|SUPPLIER)\b)[^\n]*?(?:税号|纳税人识别号|统一社会信用代码|TAX\s*(?:ID|NUMBER)|VAT(?:\s*(?:ID|NUMBER))?)/.exec(section);
    if (!label) return false;
    const field = section.slice(label.index + label[0].length).trimStart().replace(/^[:：#]\s*/, '');
    return field.match(/^[A-Z0-9-]+/)?.[0] === expected;
  });
}

export const saveInvoiceCandidate = (documents: InvoiceDocumentReader, documentRepository: InvoiceDocumentRepository,
  candidates: InvoiceCandidateRepository, now: () => string) => ({
  name: 'save_invoice_candidate',
  version: '1',
  label: 'Save candidate',
  description: 'Revalidate a candidate\'s sources and rules, then save it locally for the current task. This is the only invoice Tool that saves a candidate; saving does not accept it. Copy source versions exactly from read tools, including all version components. An ambiguous field requires at least two evidence-backed alternatives and normalized=null; if no supported alternatives are available, retain missing or unreadable instead of inventing a value. Personal Master: when adopting a child report for a field, include childReportRefs with the original childRunId, fieldPath and supporting sourceRefs/inputIds. These record your adoption, not semantic correctness. Other entry points cannot claim child reports. On rejection, correct the reported field paths before another save.',
  inputSchema: invoiceToolSchemas.save_invoice_candidate.input,
  outputSchema: invoiceToolSchemas.save_invoice_candidate.output,
  effect: 'LOCAL_WRITE',
  executionMode: 'sequential',
  execute: async (input, call, context) => {
    if (!context.scope.allowedTools.includes('save_invoice_candidate'))
      throw appError('tool_access_denied', 'runtime', 'The run cannot save a candidate.', false);
    const validation = unwrap(await validateInvoiceCandidateResult(input, call, context, documents, documentRepository));
    if (call.signal.aborted) throw appError('agent_cancelled', 'runtime', 'The run was cancelled; no candidate was saved.', false,
      context.runId, context.sessionId, call.nativeToolCallId);
    if (!validation.saveable) {
      const sourceFailure = validation.violations.some((item) => item.code.startsWith('source_') || item.code === 'present_source_missing');
      const diagnostics = validation.violations.slice(0, 6).map(item => ({ code: item.code,
        fieldPaths: item.fieldPaths.slice(0, 6)
          .map(path => path.slice(0, 96)) }));
      throw appError(sourceFailure ? 'source_invalid' : 'tool_invalid_input', sourceFailure ? 'input' : 'tool',
        `${sourceFailure ? 'Candidate sources failed validation' : 'Candidate structure or normalized values are invalid'}; no candidate was saved. First validation errors: ${JSON.stringify(diagnostics)}. Expected documentRef: ${JSON.stringify(validation.documentRef)}. Copy the full source version from read tools without rewriting it.`, false,
        context.runId, context.sessionId, call.nativeToolCallId);
    }
    const seller = input.candidate.fields.sellerTaxId;
    if (seller.state === 'present') {
      const material = unwrap(await documents.readParsedForRun(input.documentId, context));
      const value = seller.normalized ?? seller.raw;
      const supported = value && seller.sources.some(source => {
        const block = material.parsed.pages.find(page => page.page === source.page)?.blocks.find(row => row.id === source.blockId);
        return source.version === material.document.documentRef.version && source.artifactId === material.document.parsedArtifactId
          && !!block && supportsSellerTaxId(block.text, value);
      });
      if (!supported) throw appError('source_invalid', 'input', 'The seller tax ID needs seller evidence. Leave an unknown value missing.', false,
        context.runId, context.sessionId, call.nativeToolCallId);
      if (call.signal.aborted) throw appError('agent_cancelled', 'runtime', 'The run was cancelled.', false);
    }
    const saved = unwrap(await candidates.save({ runId: context.runId, sessionId: context.sessionId,
      nativeToolCallId: call.nativeToolCallId, documentId: input.documentId, candidate: input.candidate,
      ...(input.childReportRefs === undefined ? {} : { childReportRefs: input.childReportRefs }),
      checks: validation.checks, issues: validation.issues, at: now() }, call));
    return saved.receipt;
  },
} satisfies ToolDefinition<InvoiceToolInput<'save_invoice_candidate'>, InvoiceToolOutput<'save_invoice_candidate'>>);
