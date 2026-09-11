import { Button } from '../components/Button';
import BladeVisual from '../components/BladeVisual';
import { FactoryIcon, ShieldIcon, RulerIcon } from '../components/Icons';
import Reveal from '../components/Reveal';

export default function About() {
  return <>
    <section className="page-hero about-hero"><div className="shell"><div className="eyebrow light-eyebrow">About Selco</div><h1>Industrial cutting solutions<br/>for standard and custom requirements.</h1><p>Selco Blade Industries supplies bandknife blades, paper cutting blades and related industrial cutting products.</p></div></section>
    <section className="section about-intro"><div className="shell about-grid"><Reveal><div className="eyebrow">How we serve requirements</div><h2>Choose a listed product or send the exact specification you need.</h2><p>Standard catalogue products can be ordered directly. Requirements involving custom dimensions, non-standard specifications or commercial bulk pricing can be submitted through the quotation workflow for review.</p><Button to="/products" variant="outline">Explore products</Button></Reveal><Reveal className="about-art" delay={100}><BladeVisual type="loop"/></Reveal></div></section>
    <section className="section values-section"><div className="shell values-grid"><Reveal as="article"><RulerIcon/><span>01</span><h3>Specification</h3><p>Product dimensions and technical attributes are recorded as structured specifications for clearer selection and review.</p></Reveal><Reveal as="article" delay={80}><FactoryIcon/><span>02</span><h3>Manufacturing</h3><p>Made-to-order workflows can be tracked from approval through production and quality check.</p></Reveal><Reveal as="article" delay={160}><ShieldIcon/><span>03</span><h3>Traceability</h3><p>Orders, quotations, payments, invoices and shipments retain their historical transaction details.</p></Reveal></div></section>
    <section className="section"><div className="shell about-note"><div><div className="eyebrow">Need a specific blade?</div><h2>Send the requirement to Selco.</h2></div><p>Share the application, dimensions, quantity and machine details through Request a Quote. The request can then be reviewed before commercial pricing is confirmed.</p><Button to="/quote">Request a quotation</Button></div></section>
  </>;
}
