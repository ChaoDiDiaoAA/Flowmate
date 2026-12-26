/** Synthetic role labels are scoped to one run. They never grant application permissions. */
export function verificationActors(run: string) {
  const workspace = 'demo-' + run;
  return {
    finance: { workspace, member: workspace + '-finance' },
    applicant: { workspace, member: workspace + '-applicant' },
  };
}
