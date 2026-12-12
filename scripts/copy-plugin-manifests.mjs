import {readdirSync,copyFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
function copy(source,target){for(const entry of readdirSync(source,{withFileTypes:true})){
 if(entry.isDirectory())copy(join(source,entry.name),join(target,entry.name));
 else if(entry.name==='package.json'){mkdirSync(target,{recursive:true});copyFileSync(join(source,entry.name),join(target,entry.name));}
}}
copy('src/plugins','dist/plugins');
