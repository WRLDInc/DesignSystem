// The shapes Nav.astro and Foot.astro take. Keep one NavData per site and give it to both, on every page: an edit there changes the whole site.
// `attrs` are extra attributes for a link, such as the hook a chat widget listens for. They cannot replace the ones the components set.
// `acts` marks a link that does something on the page, such as opening the chat. Its address is only where it leads without scripts, so it is never marked as the current page.
export type NavLink = { label: string; href: string; icon: string; text: string; attrs?: Record<string, string>; acts?: true };
export type NavArt = 'mark' | 'chat' | 'rack' | 'cut' | 'keys';
export type NavMenu = { label: string; id: string; card: { title: string; cta: string; href: string; art: NavArt }; links: NavLink[] };
export type NavItem = NavMenu | { label: string; href: string };
export type NavData = { sub: string; home: { label: string; href: string }; items: NavItem[]; search?: { label: string; href: string }; signin?: { label: string; href: string }; cta: { label: string; href: string } };

/** The menu a page belongs to: the one with the link closest to its path, so a page without a link of its own still lights the menu it lives under. */
export const menuFor = (items: NavItem[], path = ''): NavItem | undefined => {
	let found: NavItem | undefined, best = 1;
	for (const item of items) for (const href of 'links' in item ? [item.card.href, ...item.links.map((l) => l.href)] : [item.href]) {
		const at = href.startsWith('/') ? href.replace(/[?#].*/, '') : '';
		// Whole path segments only: /system is not on the way to /systems/.
		const under = path === at || path.startsWith(at.endsWith('/') ? at : `${at}/`);
		if (at.length > best && under) [found, best] = [item, at.length];
	}
	return found;
};
