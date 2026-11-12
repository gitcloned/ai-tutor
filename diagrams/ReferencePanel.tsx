import type {DiagramDefinition} from './types';

export function Reference({diagram,syntax}:{diagram:DiagramDefinition;syntax:string}){
 const ref=diagram.reference;
 return <section className="reference">
  <h2>Command</h2><pre>{ref.command}</pre>{ref.note&&<p>{ref.note}</p>}
  <h2>Attributes</h2>
  <div className="reference-table"><table><thead><tr><th>Exact attribute</th><th>Format & meaning</th><th>Example</th><th>Studio default</th></tr></thead><tbody>
   {ref.attributes.map(a=><tr key={a.name}><td><code>{a.name}</code></td><td><code>{a.format}</code><p>{a.description}</p></td><td><code>{a.example}</code></td><td><code>{a.defaultValue}</code></td></tr>)}
  </tbody></table></div>
  <h2>Actions</h2>{ref.actions.length?<div className="reference-table"><table><thead><tr><th>Exact literal / ID</th><th>What it does</th><th>Usage</th><th>Available in</th></tr></thead><tbody>
   {ref.actions.map(a=><tr key={a.literal}><td><code>{a.literal}</code></td><td>{a.description}</td><td><code>{a.example}</code></td><td>{a.scope}</td></tr>)}
  </tbody></table></div>:<p>No actions. Apply or run the source to redraw.</p>}
  <h2>Interaction events</h2>
  {ref.events.length?ref.events.map(e=><article className="event-reference" key={e.name}>
   <h3><code>{e.name}</code></h3>
   <p><strong>When:</strong> {e.when}</p><p><strong>Purpose:</strong> {e.purpose}</p><p><strong>Delivery:</strong> {e.delivery}</p>
   <div className="reference-table"><table><thead><tr><th>Payload field</th><th>Type</th><th>Meaning</th></tr></thead><tbody>
    {e.parameters.map(p=><tr key={p.name}><td><code>{p.name}</code></td><td><code>{p.type}</code></td><td>{p.description}</td></tr>)}
   </tbody></table></div><h4>Example payload</h4><pre>{JSON.stringify(e.example,null,2)}</pre>
  </article>):<p>No interaction events. This diagram renders static content.</p>}
  <p className="hint">The inspector also logs Studio lifecycle events: configuration-applied and syntax-applied (type only), and action-completed (type and action). These are local playground diagnostics, not student answers.</p>
  <h2>Current lesson syntax</h2><pre>{syntax}</pre>
 </section>;
}
