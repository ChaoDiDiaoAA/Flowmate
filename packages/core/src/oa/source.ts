import { isDeepStrictEqual } from 'node:util';
import type { TransactionSQL } from 'bun';
import { z } from 'zod';
import { InvoiceWorkDisposeItemRequestSchema, OperationKey, type Principal } from '@flowmate/contracts';
import { expenseReference, expenseSnapshot, type ExpenseReference, type ReviewRequest, type TransferRequest } from '../../../contracts/src/oa-source.ts';

export type ExpenseScope = Principal & { workspaceId: string };
export class SourceError extends Error {
  constructor(readonly status: number, code: string) { super(code); }
}
const missing = (): never => { throw new SourceError(404,'not_found'); };
const invalid = (): never => { throw new SourceError(422,'invalid_source'); };
const conflict = (): never => { throw new SourceError(409,'request_conflict'); };
const face = z.object({ number:OperationKey, seller:z.string().trim().min(1), currency:z.literal('CNY'),
  net:z.string(), tax:z.string(), total:z.string() });
const receipt = face.extend({
  orgId:OperationKey, workspaceId:OperationKey, userId:OperationKey, invoiceId:OperationKey, expenseId:OperationKey,
  reviewId:OperationKey, reviewVersion:z.number().int().positive(), accepted:z.literal(true), disposition:z.literal('accepted'),
  candidateId:z.number().int().positive(), acceptedCandidateId:z.number().int().positive(),
  candidateSequence:z.number().int().positive(), reviewedSequence:z.number().int().positive(),
  ...expenseReference.shape,
});

function minor(value:string) {
  const parts = /^(0|[1-9]\d{0,13})(?:\.(\d{1,2}))?$/.exec(value);
  if (!parts) return invalid();
  const result = Number(parts[1] + (parts[2] ?? '').padEnd(2,'0'));
  if (!Number.isSafeInteger(result)) return invalid();
  return result;
}

function amounts(invoice:z.infer<typeof face>) {
  const taxMinor = minor(invoice.tax), amountMinor = minor(invoice.net) + taxMinor;
  if (!amountMinor || amountMinor !== minor(invoice.total)) return invalid();
  return { amountMinor, taxMinor };
}

export function checkReview(raw:unknown, review:ReviewRequest) {
  const invoice = face.safeParse(raw);
  if (!invoice.success) return invalid();
  const { amountMinor, taxMinor } = amounts(invoice.data);
  if (invoice.data.number !== review.number || invoice.data.seller !== review.seller ||
      amountMinor !== review.amountMinor || taxMinor !== review.taxMinor) invalid();
}

/** Read the accepted candidate from the trusted repository. Request amounts never enter this calculation. */
export function resolveExpense(scope:ExpenseScope, ref:ExpenseReference, stored:unknown) {
  if (!scope.roles.includes('applicant')) return missing();
  const parsed = receipt.safeParse(stored);
  if (!parsed.success) return invalid();
  const row = parsed.data;
  if (row.orgId !== scope.orgId || row.workspaceId !== scope.workspaceId || row.userId !== scope.userId ||
      row.workId !== ref.workId || row.itemId !== ref.itemId) return missing();
  if (row.dispositionRequestId !== ref.dispositionRequestId || row.documentVersion !== ref.documentVersion ||
      row.reviewVersion !== ref.documentVersion || row.candidateId !== row.acceptedCandidateId ||
      row.candidateSequence !== row.reviewedSequence) return invalid();
  return expenseSnapshot.parse({ ...expenseReference.parse(ref), expenseId:row.expenseId, invoiceId:row.invoiceId,
    reviewId:row.reviewId, currency:row.currency, ...amounts(row) });
}

/** Use the caller's scoped business transaction so that a changed disposition cannot race the transfer. */
export async function readExpense(tx:TransactionSQL, scope:ExpenseScope, ref:ExpenseReference) {
  if (!scope.roles.includes('applicant') || !/^[1-9]\d{0,15}$/.test(ref.workId) || !/^[1-9]\d{0,15}$/.test(ref.itemId)) return missing();
  const [row] = await tx`SELECT i.facts AS item,i.disposition,i.decision,c.facts AS candidate,c.candidate_id,c.sequence,
      f.facts AS original,f.document_id,f.version,o.request,o.receipt
    FROM pa.works w JOIN pa.items i USING(instance_id,workspace_id,work_id)
    JOIN pa.source_files f USING(instance_id,workspace_id,work_id)
    JOIN pa.candidates c USING(instance_id,workspace_id,work_id,item_id)
    LEFT JOIN pa.operations o ON o.instance_id=w.instance_id AND o.workspace_id=w.workspace_id
      AND o.work_id=w.work_id AND o.request_id=${ref.dispositionRequestId}
    WHERE w.workspace_id::text=${scope.workspaceId} AND w.org_id=${scope.orgId} AND w.user_id=${scope.userId}
      AND w.work_id=${ref.workId} AND i.item_id=${ref.itemId} AND w.status<>'cancelled'
      AND f.document_id::text=i.facts->>'document_id' AND f.version=i.facts->>'document_version'
      AND c.candidate_id::text=i.decision#>>'{candidateRef,id}' AND c.sequence::text=i.decision#>>'{candidateRef,sequence}'
    FOR SHARE OF w,i`;
  if (!row) return missing();
  const request = InvoiceWorkDisposeItemRequestSchema.safeParse(row.request);
  if (!request.success || request.data.decision.kind !== 'accepted' || !row.receipt?.receipt ||
      request.data.requestId !== ref.dispositionRequestId || String(request.data.workId) !== ref.workId ||
      String(request.data.itemId) !== ref.itemId || !isDeepStrictEqual(request.data.decision,row.decision)) return invalid();
  const candidate = row.candidate, acceptance = request.data.decision.acceptRequest;
  if (candidate.job_id !== acceptance.jobId || !row.original.expenseId || row.receipt.revision!==request.data.expectedRevision+1) return invalid();
  const fields = JSON.parse(candidate.fields_json);
  return resolveExpense(scope,ref,{
    ...scope, workId:String(request.data.workId), itemId:String(request.data.itemId), dispositionRequestId:request.data.requestId,
    invoiceId:String(row.document_id), documentVersion:Number(String(row.version).replace(/^v/,'')), reviewId:acceptance.operationRef,
    reviewVersion:candidate.documentVersion, expenseId:row.original.expenseId, accepted:candidate.status==='accepted',
    disposition:row.disposition, candidateId:Number(row.candidate_id), acceptedCandidateId:acceptance.candidateId,
    candidateSequence:Number(row.sequence), reviewedSequence:candidate.sequence,
    number:fields.invoiceNumber?.normalized, seller:fields.sellerName?.normalized,currency:fields.currency?.normalized,
    net:fields.netAmount?.normalized,tax:fields.taxAmount?.normalized,total:fields.totalAmount?.normalized,
  });
}

// The existing controller transaction serializes transfer IDs across Works in the workspace.
export function expenseTransfers(store:{transaction<T>(run:(tx:TransactionSQL)=>Promise<T>):Promise<T>}) {
  const {transaction}=store;
  async function lookup(tx:TransactionSQL, scope:ExpenseScope, id:string, key?:string) {
    if (!scope.roles.includes('applicant')) return missing();
    const [row] = await tx`SELECT o.request,o.receipt FROM pa.operations o JOIN pa.works w USING(instance_id,workspace_id,work_id)
      WHERE w.workspace_id::text=${scope.workspaceId} AND w.user_id=${scope.userId} AND w.org_id=${scope.orgId}
      AND o.request->>'kind'='oa-transfer' AND (o.request->>'transferId'=${id} OR o.request->>'key'=${key ?? null})`;
    return row;
  }
  return {
    async accept(scope:ExpenseScope,key:string, input:TransferRequest) {
      const {transferId,...ref}=input;
      return transaction(async tx=>{
        const expense=await readExpense(tx,scope,ref);
        const request={kind:'oa-transfer',key,transferId,expense};
        const previous=await lookup(tx,scope,transferId,key);
        if(previous){
          if(!isDeepStrictEqual(previous.request,request))return conflict();
          return previous.receipt;
        }
        const value={receipt:crypto.randomUUID(),expenseId:expense.expenseId};
        const saved=await tx`INSERT INTO pa.operations(instance_id,workspace_id,work_id,request_id,request,receipt)
          SELECT instance_id,workspace_id,work_id,${JSON.stringify(['oa-transfer',transferId])},
          ${JSON.stringify(request)}::text::jsonb,${JSON.stringify(value)}::text::jsonb
          FROM pa.works WHERE work_id=${ref.workId} AND workspace_id::text=${scope.workspaceId}
            AND org_id=${scope.orgId} AND user_id=${scope.userId} RETURNING request_id`;
        if(saved.length!==1)return missing();
        return value;
      });
    },
    async find(scope:ExpenseScope,id:string) {
      return transaction(async tx=>{
        const row=await lookup(tx,scope,id);
        if(!row)return missing();
        return {state:'accepted' as const,receipt:row.receipt.receipt};
      });
    }
  };
}
