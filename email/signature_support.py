"""WRLD.Support team signature for HubSpot Help Desk (team email channel).

    py -3 email/signature_support.py   # writes email/signatures/support/hubspot/*.html + email/dist/signature-support.html

Built from Ridge's signal-strip-v2 signature without the human-written badge: a team signature is
shared by every agent, so the badge's per-person claim does not belong on it.

HubSpot Help Desk team signatures personalize only the replying agent's name. The editor's
"Insert token" list offers {{ agent.fullName }}, {{ agent.firstName }} and {{ agent.lastName }};
agent job title, phone and email are not available, so the contact details are the team's own.
Everything else follows signature.py: inline styles, tables, PNGs hotlinked from wrld.design.
"""
from pathlib import Path
from urllib.parse import urlencode

from build import T, FONT_DISPLAY, FONT_BODY, ADDRESS, BRANDS, PORTAL_NEW_TICKET
from signature import (INK, MUTED, RULE, ACCENT, esc, a, eyebrow, dot, table, td, tr, gap, logo, mark, card,
                       button, properties_row, follow_row, confidentiality, LOGO_WHITE)

AGENT_FULL = "{{ agent.fullName }}"
AGENT_FIRST = "{{ agent.firstName }}"
AGENT_LAST = "{{ agent.lastName }}"
TEAM = "WRLD.Support"
COMPANY = "WRLD.Support · WRLD Inc."

B = BRANDS["tech"]
EMAIL = B["email"]
PRIORITY = (B["phone_sla"], f"tel:{B['phone_sla_tel']}")
OFFICE = (B["phone_std"], f"tel:{B['phone_std_tel']}")
HOURS = "Priority line 24/7 for covered clients. Standard line Mon–Fri, 9am–6pm CT."
HELP_CENTER = "https://help.wrld.tech"
STATUS = "https://status.wrld.host"
MAP_URL = "https://g.page/wrldtech"
TICKET = ("Open a ticket", PORTAL_NEW_TICKET)
DIRECTORY = ("View the WRLD Directory", "https://wrld.one/")

OUT = Path(__file__).parent / "signatures" / "support" / "hubspot"


def utm(base, campaign, design):
    return base + "?" + urlencode({"utm_source": "emailsignature", "utm_medium": "email",
                                   "utm_campaign": campaign, "utm_content": design, "utm_term": "support"})


def contact_rows():
    rows = [("Email", EMAIL, f"mailto:{EMAIL}", ""),
            ("Priority", *PRIORITY, "24/7 SLA"),
            ("Office", *OFFICE, ""),
            ("Visit", ADDRESS, MAP_URL, "")]
    out = ""
    for label, value, href, note in rows:
        tail = f'<span style="color:{MUTED};">&nbsp;&nbsp;{esc(note)}</span>' if note else ""
        out += tr(td(eyebrow(label), "width:60px;vertical-align:baseline;padding:1px 0;"),
                  td(a(value, href) + tail, "padding:1px 0;"))
    return table(out)


def band_name(name):
    return (f'<div style="font-family:{FONT_DISPLAY};font-size:15px;line-height:19px;font-weight:600;color:{T["mono0"]};">'
            f'{esc(name)}</div><div style="font-family:{FONT_BODY};font-size:11px;line-height:16px;color:{T["mono400"]};">'
            f'{esc(TEAM)} &middot; Service desk</div>')


def help_row(design):
    sep = f'<span style="color:{T["mono300"]};">&nbsp;|&nbsp;</span>'
    links = [("Help center", utm(HELP_CENTER, "help-center", design)), ("System status", STATUS),
             ("Support portal", "https://portal.wrld.tech")]
    return f'<span style="color:{MUTED};">help:</span>&nbsp;' + sep.join(a(l, h, MUTED) for l, h in links)


def buttons(design):
    return table(tr(button(TICKET[0], TICKET[1], "ink"),
                    '<td style="width:8px;font-size:0;">&nbsp;</td>',
                    button(DIRECTORY[0], utm(DIRECTORY[1], "wrld-directory", design), "accent")))


def full(name=AGENT_FULL):
    """Signal strip v2, badge removed: ink band with the white lockup and the agent, white body with team contacts."""
    design = "support-hubspot-full"
    band = table(tr(td(logo(LOGO_WHITE, 112), "vertical-align:middle;"),
                    td(band_name(name), "vertical-align:middle;text-align:right;")), extra="width:100%;")
    body = table(
        tr(td(eyebrow(COMPANY))) + gap(8) + tr(td(contact_rows()))
        + tr(td(esc(HOURS), f"font-size:11px;line-height:16px;color:{MUTED};padding-top:4px;")) + gap(10)
        + tr(td(properties_row(), "font-size:12px;")) + gap(2) + tr(td(help_row(design), "font-size:11px;"))
        + gap(2) + tr(follow_row("text")) + gap(12) + tr(td(buttons(design))), extra="width:100%;")
    return card(band, body, 480) + confidentiality(480)


def compact(name=AGENT_FULL):
    """Minimal mark: tile plus tight lines. For replies deep in a thread and narrow panes."""
    design = "support-hubspot-compact"
    contacts = (a(EMAIL, f"mailto:{EMAIL}") + dot() + a("P " + PRIORITY[0], PRIORITY[1])
                + dot() + a("O " + OFFICE[0], OFFICE[1]))
    links = (a("Open a ticket", TICKET[1], INK, 500) + "&nbsp;&nbsp;&nbsp;"
             + a("Help center", utm(HELP_CENTER, "help-center", design), INK, 500) + "&nbsp;&nbsp;&nbsp;"
             + a("Status", STATUS, INK, 500) + "&nbsp;&nbsp;&nbsp;"
             + a("WRLD Directory", utm(DIRECTORY[1], "wrld-directory", design), ACCENT, 600))
    right = table(
        tr(td(f'<span style="font-family:{FONT_DISPLAY};font-size:14px;font-weight:600;color:{INK};">{esc(name)}</span>'
              f'<span style="color:{MUTED};">&nbsp;&nbsp;{esc(TEAM)} &middot; Service desk</span>'))
        + tr(td(eyebrow("WRLD Tech Co. · WRLD Inc.")))
        + tr(td(contacts, "font-size:11px;padding-top:4px;"))
        + tr(td(f'<span style="color:{MUTED};">Priority line 24/7 for covered clients</span>', "font-size:11px;"))
        + tr(td(links, "font-size:11px;padding-top:2px;")))
    return table(tr(td(mark(48), "vertical-align:top;padding-right:14px;"), td(right, "vertical-align:top;")), 460) \
        + confidentiality(460)


VARIANTS = {
    "full": ("Full", "Ink band with the agent's name, team contacts, links and both CTAs. Use as the team default.", full),
    "compact": ("Compact", "Mark tile and four lines. For channels that reply often in long threads.", compact),
}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for key, (_, _, fn) in VARIANTS.items():
        # HubSpot does not need Spark's wrapper div; ship the bare markup.
        (OUT / f"{key}.html").write_text(fn() + "\n", encoding="utf-8")
    print(f"wrote {len(VARIANTS)} variants to {OUT}")


if __name__ == "__main__":
    main()
