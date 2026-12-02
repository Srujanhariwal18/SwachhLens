import { useState } from 'react';

async function loadModel() {
  const { pipeline, env } = await import('@huggingface/transformers');
  env.allowLocalModels = false;
  return pipeline('zero-shot-image-classification','Xenova/clip-vit-base-patch32',{dtype:'q8', device:'wasm'});
}
let model: ReturnType<typeof loadModel> | undefined;

export function PhotoAdvice({source, labels, before}: {source:string; labels:string[]; before?:string|null}) {
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  async function analyze() {
    setBusy(true);
    try {
      const classify = await (model ??= loadModel().catch(error => { model = undefined; throw error; }));
      async function describe(url:string) {
        const best = (await classify(url,labels)).flat()[0];
        return best.score < 0.5 ? 'Uncertain' : best.label;
      }
      const result = await describe(source);
      setMessage(before ? 'Before: '+await describe(before)+' / After: '+result : result);
    } catch {
      setMessage('Analysis unavailable. Review the photo manually.');
    } finally { setBusy(false); }
  }
  return <div className="p-3 text-xs space-y-1 bg-secondary/40 rounded-xl">
    <button type="button" className="font-bold underline" disabled={busy || !labels.length} onClick={analyze}>
      {busy ? 'Analyzing...' : 'Check photo with AI'}
    </button>
    <p>Optional on-device CLIP analysis. First use downloads a large model. Check suggestions manually.</p>
    <p role="status">{message}</p>
  </div>;
}
