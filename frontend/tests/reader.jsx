import React from 'react';
import {createRoot} from 'react-dom/client';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '../src/index.css';
import Results from '../src/features/nfe/batch/Results';
import Reader from '../src/features/nfe/Reader';
import samples from '../../report/311/reader-cases.json';
const root=createRoot(document.getElementById('root'));
function show(){
  if (location.search === '?batch') {
    const total = 'infNFe/total/ICMSTot/vNF';
    const result = {columns:['numero',total], documents:2,items:2,filtered:2,count:2,
      rows:[{numero:'101',[total]:'100.00'},{numero:'102',[total]:'150.00'}],
      totals:{[total]:'250.00'}};
    root.render(<div className="nf"><Results query={{}} result={result} /></div>);
    return;
  }
  const key=location.hash.slice(1)||'i103-55-3-rich';
  root.render(<Reader key={key} note={samples[key]} back={()=>history.back()}/>);
}
window.addEventListener('hashchange',show);
show();
