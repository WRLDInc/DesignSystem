/**
 * The one footer of every WRLD site: the links they share, and the markup they go in. Change a link here, copy the kit
 * to each site, and it changes everywhere. astro/Foot.astro prints it in the Astro sites; scripts/build_site.mjs prints
 * it on wrld.design. What a site brings itself: its name, a line about it, contact details, a row of its own pages and
 * its legal line.
 *
 * @typedef {object} FootLink
 * @property {string} label
 * @property {string} href Always the full address. On the site it belongs to, it is printed as a path.
 * @property {string} [tag] A word or two after the label.
 * @property {string} [full] The whole name, where the label is only the end of one (".host").
 * @property {(string | [mark: string, href: string, name: string])[]} [marks] Small marks after the link, from logos/. With an address, a mark is a link of its own.
 * @property {string} [attr] An attribute for a site's script to find the link by.
 *
 * @typedef {{ label: string, links: FootLink[] }} FootColumn
 * @typedef {{ text: string, tone: 'success' | 'warning' | 'danger' }} FootStatus
 */

const CLIENT_AREA = 'https://wrld.host/clientarea.php';
const SCREEN_SHARE = 'https://wrld.getscreen.me';
const ONBOARD = 'https://go.wrld.tech/onboard';
export const STATUS_PAGE = 'https://status.wrld.host';

/** @type {FootColumn[]} */
export const columns = [
  {
    label: 'WRLD [dot]',
    links: [
      ['tech', 'flagship'],
      ['host', 'cloud + domains'],
      ['design', 'design + dev'],
      ['ai', 'business AI'],
      ['one', 'unified'],
      ['support', '24/7', 'https://help.wrld.tech'],
      ['tel', 'VoIP + UCaaS'],
      ['domains', '.com to .tld'],
      ['marketing', 'online presence'],
      ['partners', 'directory'],
      ['vet', 'specialty services'],
      ['help', 'self-serve KB'],
      ['press', 'WordPress'],
    ].map(([end, tag, href = `https://wrld.${end}`]) => ({ label: `.${end}`, full: `wrld.${end}`, tag, href })),
  },
  {
    label: 'Clients & partners',
    links: [
      { label: 'Quick ticket', href: 'https://wrld.tech/quick-ticket/' },
      { label: 'Manage tickets', href: 'https://portal.wrld.tech' },
      { label: 'Account login', href: CLIENT_AREA },
      { label: 'Manage licenses', href: CLIENT_AREA },
      { label: 'Manage website', href: CLIENT_AREA },
      { label: 'Open diagnostic ticket', tag: 'agent', href: 'tier2tickets://run', marks: ['windows'] },
      { label: 'Quick screen share', href: SCREEN_SHARE, marks: ['windows', 'apple', 'android'] },
      {
        label: 'Onboard device', href: ONBOARD,
        marks: [
          ['apple', `${ONBOARD}?device=mac`, 'Onboard a Mac'],
          ['windows', `${ONBOARD}?device=windows`, 'Onboard a Windows PC'],
          ['phone', `${ONBOARD}?device=mobile`, 'Onboard a phone or tablet'],
        ],
      },
      { label: 'Roadmap & feature requests', href: 'https://roadmap.wrld.tech' },
      { label: 'Report a bug', href: 'https://wrld.tech/contact/?reason=support', attr: 'data-gleap-bug' },
      { label: 'Schedule a consult', href: 'https://calendar.wrld.tech' },
    ],
  },
  {
    label: 'Services',
    links: [
      { label: 'Managed IT & MSP', href: 'https://wrld.tech/services/managed-it/' },
      { label: 'vCTO services', href: 'https://wrld.tech/services/it-consulting/' },
      { label: 'Web development', href: 'https://wrld.tech/services/web-development/' },
      { label: 'Automation & AI', href: 'https://wrld.tech/services/automation-ai/' },
      { label: 'Sovereign AI', href: 'https://wrld.tech/services/sovereign-ai/' },
      { label: 'Hosting & domains', href: 'https://wrld.tech/services/cloud-hosting/' },
      { label: 'VoIP & connectivity', href: 'https://wrld.tech/services/voip/' },
      { label: 'Systems design', href: 'https://wrld.tech/services/systems-design/' },
      { label: 'Financing', href: 'https://wrld.tech/services/hardware/' },
      { label: 'Savings review', href: 'https://wrld.tech/savings-calculator/' },
      { label: 'Problems we fix', href: 'https://wrld.tech/services/problems/' },
    ],
  },
  {
    label: 'Resources',
    links: [
      { label: 'Knowledgebase', href: 'https://help.wrld.tech' },
      { label: 'Guides & walkthroughs', href: 'https://guides.wrld.tech' },
      { label: 'Booking calendar', href: 'https://calendar.wrld.tech', marks: ['calendar'] },
      { label: 'SecureSend passwords', href: 'https://securesend.wrld.tech', marks: ['lock'] },
      { label: 'Ridge’s referrals', href: 'https://wrld.one/referrals', marks: ['coins'] },
      { label: 'News & blog', href: 'https://wrld.tech/blog/' },
      { label: 'Service areas', href: 'https://wrld.tech/service-areas/' },
      { label: 'Portfolio & projects', href: 'https://wrld.tech/projects/' },
      { label: 'Partner network', href: 'https://wrld.tech/partners/' },
      { label: 'System status', href: STATUS_PAGE, attr: 'data-status' },
    ],
  },
];

/** Each mark is logos/<mark>.svg. @type {{ label: string, href: string, mark: string }[]} */
export const socials = [
  { label: 'GitHub', href: 'https://github.com/WRLDInc', mark: 'github' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/company/wrldtech', mark: 'linkedin' },
  { label: 'Facebook', href: 'https://www.facebook.com/WRLDTechCo', mark: 'facebook' },
  { label: 'Microsoft Teams', href: 'https://teams.microsoft.com/l/chat/0/0?users=contact@wrld.tech', mark: 'teams' },
  { label: 'Discord', href: 'https://discord.gg/jwQu7PAw5W', mark: 'discord' },
  { label: 'Email', href: 'mailto:contact@wrld.tech', mark: 'outlook' },
  { label: 'Email with Gmail', href: 'https://mail.google.com/mail/?view=cm&to=contact@wrld.tech', mark: 'gmail' },
  { label: 'iMessage', href: 'imessage:contact@wrld.tech', mark: 'imessage' },
];

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (/** @type {string} */ text) => text.replace(/[&<>"]/g, (c) => ENTITIES[/** @type {keyof typeof ENTITIES} */ (c)]);
const mark = (/** @type {string} */ name) => `<i data-mark="${name}"></i>`;

/**
 * @param {object} options
 * @param {string} options.site This site's address, such as https://wrld.tech. Links to it become paths.
 * @param {string} options.sub The word under WRLD in the lockup.
 * @param {string} options.line One sentence about the site.
 * @param {string} options.contact Markup for the address lines.
 * @param {string} options.end Markup for the legal line.
 * @param {{ label: string, links: { label: string, href: string }[] }} [options.here] A row of this site's own pages.
 * @param {FootStatus | null} [options.status] The live state, where the server knows it. Without it, js/foot.js reads it in the browser.
 * @param {FootColumn[]} [options.shared] Other columns, for a company that is not WRLD Tech Co.
 * @param {typeof socials} [options.profiles]
 */
export function footer({ site: address, sub, line, contact, end, here, status, shared = columns, profiles = socials }) {
  const site = address.replace(/\/$/, '');
  const at = (/** @type {string} */ href) => esc(href === site ? '/' : href.startsWith(`${site}/`) ? href.slice(site.length) : href);
  const word = status ? ` <span class="ft-state" data-tone="${status.tone}">${esc(status.text)}</span>` : '';

  const link = (/** @type {FootLink} */ { label, href, tag, full, marks = [], attr }) => {
    const own = marks.filter((m) => Array.isArray(m)), plain = marks.filter((m) => typeof m === 'string');
    const live = attr === 'data-status';
    const name = full ? ` aria-label="${esc(tag ? `${full} ${tag}` : full)}"` : '';
    const attrs = `${attr && !(live && status) ? ` ${attr}` : ''}${name}${href === site ? ' aria-current="true"' : ''}`;
    const after = `${tag ? `<small>${esc(tag)}</small>` : ''}${plain.map(mark).join('')}`; // stays on one line
    const a = `<a href="${at(href)}"${attrs}>${esc(label)}${after && (plain.length ? ` <span>${after}</span>` : ` ${after}`)}${live ? word : ''}</a>`;
    return own.length ? `<div>${a}<span>${own.map(([m, to, about]) => `<a href="${at(to)}" aria-label="${esc(about)}">${mark(m)}</a>`).join('')}</span></div>` : a;
  };
  const list = (/** @type {FootColumn} */ { label, links }) => `<nav aria-label="${esc(label)}"><b>${esc(label)}</b>${links.map(link).join('')}</nav>`;

  return `<footer class="ft"><div class="wrap">
<div class="ft-top">
<div class="ft-id"><span class="lockup"><span class="mark" aria-hidden="true"></span><span class="lockup-t"><b>WRLD</b> <small>${esc(sub)}</small></span></span><p>${esc(line)}</p><address>${contact}</address>${
    profiles.length ? `<div class="ft-social">${profiles.map((p) => `<a href="${esc(p.href)}" aria-label="${esc(p.label)}">${mark(p.mark)}</a>`).join('')}</div>` : ''}</div>
${shared.map(list).join('\n')}
</div>
${here ? `<nav class="ft-here" aria-label="${esc(here.label)}"><b>${esc(here.label)}</b>${here.links.map((l) => `<a href="${at(l.href)}">${esc(l.label)}</a>`).join('')}</nav>
` : ''}<div class="ft-end">${end}</div>
</div></footer>`;
}
