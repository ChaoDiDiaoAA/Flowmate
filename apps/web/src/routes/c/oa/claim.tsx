import {ClaimEditor,type EditorProps} from '../../../../../../packages/ui/src/oa-applicant/claim-editor.tsx';
export function ApplicantClaim(props:EditorProps){
  return <ClaimEditor {...props} mobile={false}/>;
}
