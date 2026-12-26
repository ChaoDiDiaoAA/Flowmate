import type {SQL} from 'bun';

const scope='instance_id,workspace_id,tenant_id';
const connection='FOREIGN KEY ('+scope+',connection_id) REFERENCES pa.oa_connection';
const claim='FOREIGN KEY ('+scope+',claim_id) REFERENCES pa.oa_claim';
const version='FOREIGN KEY ('+scope+',claim_id,revision) REFERENCES pa.oa_version';
const fields={
  connection:`connection_id text NOT NULL, provider text NOT NULL CHECK(provider IN ('feishu','dingtalk')),
    org_id text NOT NULL,app_id text NOT NULL,secret_ref text,template_id text,template_revision bigint,
    epoch bigint NOT NULL CHECK(epoch>=0),revision bigint NOT NULL DEFAULT 1,enabled boolean NOT NULL DEFAULT false,
    PRIMARY KEY(${scope},connection_id),UNIQUE(${scope},connection_id,provider,org_id,app_id)`,
  identity:`connection_id text NOT NULL,user_id text NOT NULL,platform_user text NOT NULL,department text,
    valid_until timestamptz NOT NULL,revision bigint NOT NULL DEFAULT 1,
    PRIMARY KEY(${scope},connection_id,user_id),UNIQUE(${scope},connection_id,platform_user),${connection}`,
  claim:`claim_id text NOT NULL,expense_id text NOT NULL,owner_id text NOT NULL,revision bigint NOT NULL DEFAULT 1 CHECK(revision>0),
    phase text NOT NULL DEFAULT 'DRAFT',state_seq bigint NOT NULL DEFAULT 0 CHECK(state_seq>=0),
    PRIMARY KEY(${scope},claim_id),UNIQUE(tenant_id,expense_id),UNIQUE(${scope},claim_id,expense_id)`,
  claim_item:`claim_id text NOT NULL,expense_id text NOT NULL,work_id bigint NOT NULL,item_id bigint NOT NULL,
    document_id bigint NOT NULL,document_version text NOT NULL,candidate_id bigint NOT NULL,candidate_sequence bigint NOT NULL,
    disposition_request_id text NOT NULL,amount_minor bigint NOT NULL CHECK(amount_minor>0),currency text NOT NULL CHECK(currency='CNY'),
    PRIMARY KEY(${scope},claim_id),UNIQUE(tenant_id,expense_id),
    FOREIGN KEY(${scope},claim_id,expense_id) REFERENCES pa.oa_claim(${scope},claim_id,expense_id),
    FOREIGN KEY(instance_id,workspace_id,work_id,item_id,candidate_id) REFERENCES pa.candidates,
    FOREIGN KEY(instance_id,workspace_id,work_id,document_id,document_version) REFERENCES pa.source_files,
    FOREIGN KEY(instance_id,workspace_id,work_id,disposition_request_id) REFERENCES pa.operations`,
  version:`claim_id text NOT NULL,revision bigint NOT NULL CHECK(revision>0),connection_id text NOT NULL,
    snapshot jsonb NOT NULL,template_revision bigint,confirmed_by text,confirmed_at timestamptz,external_ref text,
    PRIMARY KEY(${scope},claim_id,revision),UNIQUE(${scope},claim_id,revision,connection_id),${claim},${connection}`,
  session_bindings:`claim_id text NOT NULL,session_id text NOT NULL,archived boolean NOT NULL DEFAULT false,
    PRIMARY KEY(${scope},claim_id),UNIQUE(${scope},session_id),${claim}`,
  operation:`operation_id text NOT NULL,claim_id text NOT NULL,revision bigint NOT NULL,request_id text NOT NULL,
    actor_id text NOT NULL,intent jsonb NOT NULL,effect text NOT NULL,receipt jsonb,
    PRIMARY KEY(${scope},operation_id),UNIQUE(${scope},actor_id,request_id),UNIQUE(${scope},claim_id,revision,effect),${version}`,
  outbox:`operation_id text NOT NULL,state text NOT NULL DEFAULT 'QUEUED',fence bigint NOT NULL DEFAULT 0 CHECK(fence>=0),
    lease_until timestamptz,next_attempt timestamptz,owner_id text,
    PRIMARY KEY(${scope},operation_id),FOREIGN KEY(${scope},operation_id) REFERENCES pa.oa_operation`,
  instance:`claim_id text NOT NULL,revision bigint NOT NULL,connection_id text NOT NULL,external_id text NOT NULL,
    provider text NOT NULL,org_id text NOT NULL,app_id text NOT NULL,raw_status text,raw_result text,observed_at timestamptz,
    PRIMARY KEY(${scope},claim_id,revision),UNIQUE(provider,org_id,app_id,external_id),
    FOREIGN KEY(${scope},connection_id,provider,org_id,app_id) REFERENCES pa.oa_connection(${scope},connection_id,provider,org_id,app_id),
    FOREIGN KEY(${scope},claim_id,revision,connection_id) REFERENCES pa.oa_version(${scope},claim_id,revision,connection_id)`,
  inbox:`connection_id text NOT NULL,event_key text NOT NULL,external_id text NOT NULL,occurred_at timestamptz,
    received_at timestamptz NOT NULL DEFAULT now(),payload jsonb NOT NULL,processed_at timestamptz,
    PRIMARY KEY(${scope},connection_id,event_key),${connection}`,
  cursor:`connection_id text NOT NULL,template_id text NOT NULL,window_start timestamptz NOT NULL,
    window_end timestamptz NOT NULL,cursor_value text,PRIMARY KEY(${scope},connection_id,template_id,window_start,window_end),${connection}`,
  claim_events:`claim_id text NOT NULL,seq bigint NOT NULL CHECK(seq>0),revision bigint NOT NULL,external_id text,task_id text,
    action text NOT NULL,actor_id text,occurred_at timestamptz NOT NULL,source text NOT NULL,opinion_ref text,
    PRIMARY KEY(${scope},claim_id,seq),${version}`,
  projection:`claim_id text NOT NULL,seq bigint NOT NULL,consumer text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY(${scope},claim_id,seq,consumer),FOREIGN KEY(${scope},claim_id,seq) REFERENCES pa.oa_claim_events`,
  audit:`audit_id bigint GENERATED ALWAYS AS IDENTITY,actor_id text NOT NULL,role_name text NOT NULL,source text NOT NULL,
    trace_id text NOT NULL,revision bigint,reason text NOT NULL,previous_state text,next_state text,created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY(${scope},audit_id)`,
};
const mutable:Partial<Record<keyof typeof fields,string>>={
  connection:'template_id,template_revision,revision,enabled,secret_ref',
  identity:'platform_user,department,valid_until,revision',claim:'revision,phase,state_seq',
  session_bindings:'archived',version:'confirmed_by,confirmed_at,external_ref',operation:'receipt',
  outbox:'state,fence,lease_until,next_attempt,owner_id',instance:'raw_status,raw_result,observed_at',
  inbox:'processed_at',cursor:'cursor_value',
};

/** Provision only on an existing PA database. A second run preserves every approval and receipt. */
export async function migrateApprovalLedger(sql:SQL,database:string){
  if(!/^flowmate_pa(?:_test_[a-f0-9]{12})?$/.test(database))throw Error('invalid_database');
  await sql.begin(async tx=>{
    const [role]=await tx`SELECT current_database() AS db,current_user AS login`;
    if(role.db!==database||role.login!==database+'_migrator')throw Error('migration_role_required');
    await tx.unsafe('SET LOCAL ROLE '+database+'_owner');
    for(const name of Object.keys(fields) as (keyof typeof fields)[]){
      const table='pa.oa_'+name;
      await tx.unsafe(`CREATE TABLE IF NOT EXISTS ${table}(
        instance_id uuid NOT NULL,workspace_id uuid NOT NULL,tenant_id text NOT NULL,${fields[name]})`);
      await tx.unsafe('ALTER TABLE '+table+' ENABLE ROW LEVEL SECURITY');
      await tx.unsafe('DROP POLICY IF EXISTS approval_scope ON '+table);
      await tx.unsafe(`CREATE POLICY approval_scope ON ${table} TO ${database}_app USING (
        instance_id=nullif(current_setting('pa.instance',true),'')::uuid
        AND workspace_id=nullif(current_setting('pa.workspace',true),'')::uuid
        AND tenant_id=nullif(current_setting('pa.tenant',true),'')
      )`);
      const update=mutable[name]?', UPDATE ('+mutable[name]+')':'';
      await tx.unsafe('GRANT SELECT, INSERT'+update+' ON '+table+' TO '+database+'_app');
    }
  });
}
