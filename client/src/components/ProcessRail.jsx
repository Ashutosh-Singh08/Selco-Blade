const steps = [
  ['01', 'Select', 'Choose a standard configuration or submit your requirements.'],
  ['02', 'Order / Quote', 'Purchase a listed configuration or approve a custom quotation.'],
  ['03', 'Production', 'Approved orders enter Selco’s manufacturing workflow.'],
  ['04', 'Dispatch', 'Quality checked, prepared for shipment and tracked.']
];

export default function ProcessRail() {
  return <div className="process-rail">{steps.map(([n,t,c]) => <div className="process-step" key={n}><div className="process-number">{n}</div><div><h3>{t}</h3><p>{c}</p></div></div>)}</div>;
}
