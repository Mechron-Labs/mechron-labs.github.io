import { Logo, Wordmark } from "@/components/brand";
import { ControlPlane } from "@/components/control-plane";
import { Experience } from "@/components/experience";
import { RollLink } from "@/components/text-roll";
import { Film, VideoDialog } from "@/components/video-dialog";
import { CONTACT_URL } from "@/lib/brand";

const NAV = [["#robot", "Robot"], ["#learning", "Learning"], ["#control", "Control plane"], ["#film", "Film"]] as const;

// The on-site form only replaces Formz once e-mail is configured. Read at build time: redeploy after changing these.
const ONSITE = false; // static export (GitHub Pages): no server action, contact goes through Formz
const CONTACT = { href: CONTACT_URL, target: "_blank", rel: "noopener" };

export default function Home() {
  return (
    <>
      <a href="#robot" className="skip">Skip to content</a>
      <Experience />
      <header className="nav">
        <a href="#top" aria-label="Mechron, back to top"><Logo className="h-[15px] w-auto" /></a>
        <nav aria-label="Main">{NAV.map(([href, label]) => <RollLink key={href} href={href}>{label}</RollLink>)}</nav>
        <RollLink href={CONTACT.href} external={!ONSITE} className="nav-cta">Talk to us</RollLink>
      </header>

      <main id="top">
        <section data-beat="hero" className="beat dark">
          <div className="pin at-bl">
            <div className="copy hero">
              <h1>It learns<br />by hand.</h1>
              <p>A humanoid for physical work. People teach it, then it takes over.</p>
              <div className="row">
                <VideoDialog id="Y2WNm-Lk7WA" label="T-799, from zero to teleop" className="btn solid">Watch it work</VideoDialog>
                <a className="btn" {...CONTACT}>Talk to us</a>
              </div>
            </div>
          </div>
        </section>

        <section data-beat="reveal" id="robot" className="beat tall">
          <div className="pin at-bl"><div className="copy"><h2>Work happens<br />above the waist.</h2><p>T-799 is built for the bench.</p></div></div>
        </section>

        <section data-beat="face" className="beat">
          <div className="pin at-r"><div className="copy"><h2>It watches the whole&nbsp;job.</h2><p>Cameras on the head, on the wrist and overhead.</p></div></div>
        </section>

        <section data-beat="arm" className="beat">
          <div className="pin at-l"><div className="copy"><h2>A hundred commands a&nbsp;second.</h2><p>Every reply carries position, velocity, torque and temperature.</p></div></div>
        </section>

        <section data-beat="apart" className="beat">
          <div className="pin at-bl"><div className="copy"><h2>Swap a joint,<br />not a robot.</h2><p>Six motors in the arm, one 48-volt bus. Each comes off on its own.</p></div></div>
        </section>

        <section data-beat="task" className="beat long">
          <div className="pin at-l"><div className="copy"><h2>“Pick up<br />one bottle.”</h2><p>There are three on the table. A vision-language-action model reads the sentence, sees the scene and moves the arm.</p></div></div>
        </section>

        <section data-beat="teach" id="learning" className="beat long">
          <div className="pin at-r">
            <div className="copy wide">
              <h2>Drive it. Train it.<br />Let go.</h2>
              <ol className="steps">
                <li data-step data-active="true"><h3>Drive it</h3><p>A person runs the task with a controller. A few hundred takes.</p></li>
                <li data-step data-active="false"><h3>Train it</h3><p>A pretrained 450M-parameter model fine-tunes on them. One GPU.</p></li>
                <li data-step data-active="false"><h3>Let go</h3><p>The model drives the same controls, thirty times a second.</p></li>
              </ol>
            </div>
          </div>
        </section>

        <section data-beat="control" id="control" className="beat dark">
          <div className="pin at-r"><div className="copy wide"><h2>Nothing fails quietly.</h2><ControlPlane /></div></div>
        </section>

        <section data-beat="film" id="film" className="reel">
          <h2>No renders from here&nbsp;on.</h2>
          <div className="reel-grid">
            <Film id="Y2WNm-Lk7WA" src="/film/zero-to-teleop.jpg" title="From zero to teleop" note="Built in about ninety days." className="a" />
            <Film id="Kxyozb4YiPU" src="/film/t799-live.jpg" title="Mechron demo" note="T-799 runs a task, then asks how it went." className="b" />
          </div>
        </section>

        <section data-beat="end" className="beat dark end">
          <div className="pin at-b">
            <div className="copy center"><h2>Put it to work.</h2><a className="btn solid" {...CONTACT}>Talk to us</a></div>
          </div>
        </section>
      </main>

      <footer className="foot">
        <Wordmark className="foot-mark" />
        <div className="foot-row">
          <p>© 2026 Mechron</p>
          <nav aria-label="Footer">{NAV.map(([href, label]) => <a key={href} href={href}>{label}</a>)}</nav>
          <p className="legal">T-799 builds on <a href="https://github.com/kscalelabs/kbot" target="_blank" rel="noopener">K-Bot</a> by K-Scale Labs, open hardware under CERN-OHL-S v2. <a href="/models/NOTICE.txt">Model notice</a></p>
        </div>
      </footer>
    </>
  );
}
