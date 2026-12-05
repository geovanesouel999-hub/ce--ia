function normalizePoints(input) {
  if(Array.isArray(input)) return input.map(p=>({x:Number(p.x),y:Number(p.y)}));
  if(typeof input!=="string") throw new TypeError("Forneça pontos ou CSV");
  const rows=input.trim().split(/\r?\n/), start=/^[a-z]/i.test(rows[0])?1:0;
  return rows.slice(start).filter(Boolean).map(row=>{const [x,y]=row.split(/[;,\t]/).map(Number);return{x,y};});
}
export function inspectChart(input,{windowSize=3}={}) {
  const points=normalizePoints(input);
  if(points.length<2||points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y))) throw new TypeError("São necessários dois pontos numéricos válidos");
  const n=points.length, mx=points.reduce((s,p)=>s+p.x,0)/n, my=points.reduce((s,p)=>s+p.y,0)/n;
  const den=points.reduce((s,p)=>s+(p.x-mx)**2,0);
  const slope=den?points.reduce((s,p)=>s+(p.x-mx)*(p.y-my),0)/den:0;
  const first=points[0].y,last=points[n-1].y,size=Math.max(2,Math.floor(windowSize));
  const movingAverage=points.map((p,i)=>i+1<size?null:points.slice(i+1-size,i+1).reduce((s,q)=>s+q.y,0)/size);
  return {count:n,min:Math.min(...points.map(p=>p.y)),max:Math.max(...points.map(p=>p.y)),first,last,change:last-first,direction:last>first?"alta":last<first?"queda":"estável",linearSlope:slope,movingAverage,points};
}
