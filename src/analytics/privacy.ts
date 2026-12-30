// The privacy notice, at /?privacy. When the site or its analytics change, update the notice and its date.
import { asset } from '../assets.ts'
import { $ } from '../interface/controls.ts'
import { themeButton,themes } from '../interface/theme.ts'
import { privacyLinks,trackPage } from './analytics.ts'
import './privacy.css'

const contact='support@codingventures.com'
const updated='30 December 2026'
const mail=`<a href="mailto:${contact}">${contact}</a>`
const outside=(url:string,name:string)=>`<a href="${url}" target="_blank" rel="noopener">${name}</a>`

export function privacy(){
  document.title='Privacy notice · Bricks Yard'
  $('#app').innerHTML=`<div id="privacy">
  <header id="bar"><a class="brand" href="./"><img src="${asset('mark.svg')}" alt=""><span>Bricks Yard</span></a><div class="spacer"></div>${themeButton}</header>
  <article>
    <h1>Privacy notice</h1>
    <p>Last updated: ${updated}</p>
    <p>This notice explains how bricksyard.app handles information. Kerem Karatal runs Bricks Yard and is responsible for the website and its analytics. Contact: ${mail}.</p>

    <h2>Hosting</h2>
    <p>Bricks Yard runs on Cloudflare. When you visit, Cloudflare processes technical request information such as your IP address, browser details and the requested address, to deliver and protect the website, and keeps request logs for a few days so we can fix errors. This happens whatever you choose in the analytics banner. Our legal basis is our legitimate interest in running and securing the website. See ${outside('https://www.cloudflare.com/privacypolicy/','Cloudflare’s privacy policy')}.</p>
    <p>The fonts, pictures and part shapes come from this site, so no other service sees them load.</p>

    <h2>Your sets</h2>
    <p>Your browser stores your sets, the parts you own, your building progress, the prices you checked, and settings such as the theme and the country to ship to. We have no accounts and no copy of these. Deleting a set in Sets removes it from your browser. Clearing the site’s data removes everything.</p>

    <h2>Design with AI</h2>
    <p>When you design or change a set with Claude, ChatGPT or Codex, we create an online draft for that app to work on. It holds the set’s name and piece target, the bricks you started from, the layout, the construction files and your answers to the app’s questions. The connector passes the draft between the app and your browser. When the app asks to see the set, your open page sends it a picture of the model. We keep the draft on Cloudflare until 30 days after its last change, then delete it. To limit how many drafts one address can start in a day, we also keep a code computed from the network address, which changes daily. Our legal basis is providing the service you asked for and protecting it from overuse.</p>
    <p>Your request, your photos and your conversation stay with the company that runs the app, under its own privacy policy. We don’t receive your photos.</p>

    <h2>Prices and orders</h2>
    <p>When you check prices, our server asks LEGO and Brick Service (welovewhatyoubuild.com) for you. It sends the country and the part numbers, and to Brick Service the quantities, too. The stores see our server and not your browser. We don’t keep these lists. You order and pay on the store’s own site, and we never see your address or payment details.</p>

    <h2>Outside links</h2>
    <p>Links to stores and AI apps open the other site, under that site’s policy.</p>

    <h2>Website analytics</h2>
    <p>We use PostHog’s EU service to learn how people find Bricks Yard and which sets and tools they enjoy. We count visits anonymously unless you choose No, and the analytics banner asks whether we may also store an analytics identifier in your browser.</p>
    <p><b>Until you answer,</b> we only count page views, and we store nothing for analytics in your browser. Each page view carries the page address, the kind of page, the name of the set if it is one of ours, which website or tagged link brought you here, and the time. To tell visits apart within one day, PostHog calculates a code on its servers from your network address, browser details and the website’s name, combined with a random value it replaces every day. PostHog does not keep your network address, a location, or your browser and device details with these page views, and the daily change means a returning visitor is counted again on another day. A page view waits in the page until you answer or leave. When you leave without answering, it is sent as described here. When you answer, it is handled as your answer says below. Nothing else you do on the website is sent. Our legal basis for this counting is our legitimate interest in knowing how many people visit and which sets they open.</p>
    <p><b>If you choose Yes,</b> PostHog stores a browser identifier in your browser’s local storage. It receives page views and when you leave a page, which website or tagged link brought you here, and a few actions: opening Design with AI, connecting an AI app or sending a request to it, and how far that set gets (we record which app, never the request), starting, copying or importing a set, changing one (we record the kind of change), checking off building steps (we record how far along the set is, in quarters), checking prices (we record the country to ship to and whether a store answered), replacing a part, downloading an order list (we record the store), exporting a set (we record the type of file), and opening an outside link (we record the website it goes to). This can include the page address, the event time, the browser identifier, browser and device information, and approximate location derived from your network address. The page you are on when you choose Yes is sent then, in the same way.</p>
    <p><b>If you choose No,</b> the website sends nothing more to PostHog, not even the anonymous count for the page you are on, and stores nothing for analytics in your browser except your choice.</p>
    <p>For a set you made, we send only that it is your own. Its name, bricks and private link never go to PostHog.</p>
    <p>We do not use analytics to record your screen, capture every click automatically, or identify you by name, and we do not use it for advertising or automated decisions. See ${outside('https://posthog.com/privacy','PostHog’s privacy policy')}.</p>
    <p>Offline guides and the other files you save have no analytics.</p>

    <h2>Your analytics choice</h2>
    <p>We save your Yes or No in your browser’s local storage so you are not asked on every visit, and PostHog keeps its own copy of it there. You can change it at any time with <b>Analytics choice</b> below, in How it works or in Help. Changing from Yes to No removes PostHog’s browser identifier and stops all analytics. If you clear your browser’s site data, your choice is removed too, and visits are counted anonymously again until you answer.</p>

    <h2>Sharing and retention</h2>
    <p>We do not sell personal information. Requests are handled by Cloudflare, which runs a global network, and analytics by PostHog’s EU service. Their policies describe their own service providers and any international transfers. PostHog deletes analytics events after one year under our current plan. If you email us, we use your address and message to reply, and keep them only as long as needed for that request or a legal obligation.</p>

    <h2>Your rights</h2>
    <p>Depending on where you live, you may ask to access, correct, delete or limit the use of personal information we hold about you, object to its use, or receive a copy of it. You can withdraw analytics consent at any time without affecting earlier processing. Email ${mail}. You may also complain to your local data protection authority.</p>

    <h2>Changes</h2>
    <p>We update this notice when the website or its data practices change. The date above shows the last revision.</p>
    ${privacyLinks()}
  </article></div>`
  themes(()=>{})
  trackPage('privacy')
}
