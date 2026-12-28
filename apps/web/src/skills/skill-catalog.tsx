import { skillSamples } from '../../../../packages/core/src/skill-hub/router';
import { SkillTrial } from './skill-trial';

export default function SkillCatalog({scope,csrf}:{scope:string;csrf:string}) {
  return <div className="fm-task"><SkillTrial scope={scope} csrf={csrf} samples={skillSamples}/></div>;
}
