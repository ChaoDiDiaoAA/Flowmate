import './mobile-claim.css';
import {ClaimEditor,type EditorProps} from '../../../../../../packages/ui/src/oa-applicant/claim-editor.tsx';
export function MobileClaim(props:EditorProps){
  return <ClaimEditor {...props} mobile={true}/>;
}
