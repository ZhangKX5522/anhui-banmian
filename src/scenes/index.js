// 场景表：0 = 片头，1..20 = 格，21 = 片尾。精做时把占位替换为对应场景文件即可。
import intro from './intro.js';
import outro from './outro.js';
import { makePlaceholder } from './placeholder.js';

export const SCENES = [intro];
for (let k = 1; k <= 20; k++) SCENES.push(makePlaceholder(k));
SCENES.push(outro);
