"""WRLD signatures as CodeTwo Email Signatures 365 templates (one template, every mailbox).

    py -3 email/signature_codetwo.py   # writes email/signatures/codetwo/signal-strip.html and banner.html

Paste into CodeTwo: Templates > edit > HTML source. CodeTwo fills the placeholders from Entra ID per
sender: {First name} {Last name} {Title} {Phone} {Mobile} {E-mail} {Company}. {RT}...{/RT} removes the
text between the tags when a placeholder inside is empty, so a missing mobile number drops its label and
separator too. Whole table rows are wrapped, never a tag that opens outside a table and closes inside it.

signal-strip: Ridge's signal strip v2 without the human-written badge (a shared template cannot vouch
that each message was written by a person). banner: name and contacts with the mark on the right, an ink
banner with the Directory CTA, then address and social tiles.
"""
from pathlib import Path
from urllib.parse import urlencode

from build import T, FONT_DISPLAY, FONT_BODY, ADDRESS
from signature import (INK, BODY, MUTED, ACCENT, SCHEDULE, DIRECTORY, MAP_URL, PROPERTIES, MARK_TILE, MARK_PAD,
                       R_MAX, esc, a, eyebrow, table, td, tr, gap, logo, card, button, properties_row, follow_row,
                       social_icons, confidentiality, LOGO_WHITE)

FIRST, LAST, TITLE = "{First name}", "{Last name}", "{Title}"
PHONE, MOBILE, EMAIL, COMPANY = "{Phone}", "{Mobile}", "{E-mail}", "{Company}"
FULL_NAME = f"{FIRST} {LAST}"
ENTITIES = "WRLD Tech Co. · WRLD Inc."
OUT = Path(__file__).parent / "signatures" / "codetwo"


def rt(html):
    """Remove-if-blank: CodeTwo drops everything between the tags when a placeholder inside is empty."""
    return "{RT}" + html + "{/RT}"


def utm(base, campaign, design):
    return base + "?" + urlencode({"utm_source": "emailsignature", "utm_medium": "email",
                                   "utm_campaign": campaign, "utm_content": design, "utm_term": "codetwo"})


def contact_row(label, value_html):
    return tr(td(eyebrow(label), "width:56px;vertical-align:baseline;padding:1px 0;"), td(value_html, "padding:1px 0;"))


def contact_rows():
    # Phone values are plain text: a tel: href built from a formatted Entra number is not reliably dialable.
    rows = (rt(contact_row("Email", a(EMAIL, f"mailto:{EMAIL}")))
            + rt(contact_row("Office", esc(PHONE)))
            + rt(contact_row("Mobile", esc(MOBILE)))
            + contact_row("Visit", a(ADDRESS, MAP_URL)))
    return table(rows)


def band_name():
    return (f'<div style="font-family:{FONT_DISPLAY};font-size:15px;line-height:19px;font-weight:600;color:{T["mono0"]};">'
            f'{esc(FULL_NAME)}</div>'
            + rt(f'<div style="font-family:{FONT_BODY};font-size:11px;line-height:16px;color:{T["mono400"]};">{esc(TITLE)}</div>'))


def buttons(design):
    return table(tr(button(SCHEDULE[0], utm(SCHEDULE[1], SCHEDULE[2], design), "ink"),
                    '<td style="width:8px;font-size:0;">&nbsp;</td>',
                    button(DIRECTORY[0], utm(DIRECTORY[1], DIRECTORY[2], design), "accent")))


def signal_strip():
    design = "codetwo-signal-strip"
    band = table(tr(td(logo(LOGO_WHITE, 112), "vertical-align:middle;"),
                    td(band_name(), "vertical-align:middle;text-align:right;")), extra="width:100%;")
    body = table(
        tr(td(eyebrow(ENTITIES))) + gap(8) + tr(td(contact_rows())) + gap(10)
        + tr(td(properties_row(), "font-size:12px;")) + gap(2) + tr(follow_row("text"))
        + gap(12) + tr(td(buttons(design))), extra="width:100%;")
    return card(band, body, 480) + confidentiality(480)


# ---- Banner: the layout from CodeTwo's stock template, in WRLD's system ----------------------

def mark_lockup():
    """Ink tile with the starburst over a live-text WRLD.tech label: survives dark mode, unlike a black PNG lockup."""
    size = 60
    inner = size - 2 * MARK_PAD
    img = (f'<a href="https://wrld.tech" target="_blank" style="text-decoration:none;"><img src="{MARK_TILE}" width="{inner}" '
           f'height="{inner}" alt="WRLD" style="display:block;width:{inner}px;height:{inner}px;border:0;"></a>')
    tile = table(tr(f'<td bgcolor="{INK}" align="center" style="background-color:{INK};padding:{MARK_PAD}px;'
                    f'border-radius:{R_MAX}px;font-size:0;line-height:0;">{img}</td>'),
                 extra="border-collapse:separate;margin:0 0 0 auto;")
    label = (f'<div style="padding-top:6px;text-align:right;font-family:{FONT_DISPLAY};font-size:13px;line-height:14px;'
             f'font-weight:700;letter-spacing:0.02em;color:{INK};">WRLD<span style="font-weight:500;letter-spacing:0;'
             f'color:{MUTED};">.tech</span></div>')
    return tile + label


def label_value(label, value_html):
    return (f'<span style="font-family:{FONT_DISPLAY};font-weight:600;color:{INK};">{label}</span>&nbsp;'
            f'<span style="color:{BODY};">{value_html}</span>')


def banner_band(design):
    """Ink band in place of the stock image banner: live text, no image to block, and the one accent CTA."""
    link = utm(DIRECTORY[1], DIRECTORY[2], design)
    left = logo(LOGO_WHITE, 104)
    right = (f'<a href="{esc(link)}" target="_blank" style="font-family:{FONT_DISPLAY};font-size:13px;line-height:18px;'
             f'font-weight:600;color:{T["mono0"]};text-decoration:none;white-space:nowrap;">Every WRLD service, one directory'
             f'&nbsp;<span style="color:{ACCENT};">&rarr;</span></a>')
    inner = table(tr(td(left, "vertical-align:middle;"), td(right, "vertical-align:middle;text-align:right;")),
                  extra="width:100%;")
    return table(tr(f'<td bgcolor="{INK}" style="background-color:{INK};padding:14px 18px;border-radius:{R_MAX}px;">'
                    f'{inner}</td>'), extra="width:100%;border-collapse:separate;")


def banner():
    design = "codetwo-banner"
    name = (f'<span style="font-family:{FONT_DISPLAY};font-size:16px;line-height:22px;font-weight:600;color:{INK};">'
            f'{esc(FULL_NAME)}</span>'
            + rt(f'<span style="font-family:{FONT_BODY};font-size:13px;color:{MUTED};">&nbsp;|&nbsp;{esc(TITLE)}</span>'))
    # Same shape as CodeTwo's stock template: one RT per number, never nested.
    phones = (rt(label_value("T:", esc(PHONE)))
              + rt(f'<span style="color:{T["mono300"]};">&nbsp;&nbsp;|&nbsp;&nbsp;</span>' + label_value("M:", esc(MOBILE))))
    site = "&nbsp;&nbsp;&nbsp;".join(a(l, h, INK, 600) for l, h in PROPERTIES)
    left = table(
        tr(td(name)) + gap(6)
        + tr(td(phones, "font-size:12px;"))
        + rt(tr(td(label_value("E:", a(EMAIL, f"mailto:{EMAIL}", BODY)), "font-size:12px;")))
        + tr(td(site, "font-size:12px;padding-top:2px;")))
    top = table(tr(td(left, "vertical-align:top;"), td(mark_lockup(), "vertical-align:top;width:90px;")),
                extra="width:100%;")
    address = rt(esc(COMPANY) + ",&nbsp;") + a(ADDRESS, MAP_URL, MUTED)
    bottom = table(tr(td(address, "vertical-align:middle;font-size:11px;line-height:16px;padding-right:12px;"),
                      td(social_icons("tile"), "vertical-align:middle;width:160px;")), extra="width:100%;")
    return table(tr(td(top)) + gap(14) + tr(td(banner_band(design))) + gap(12) + tr(td(bottom)), 560) + confidentiality(560)


VARIANTS = {
    "signal-strip": ("Signal strip", "Ridge's signature for every mailbox, badge removed.", signal_strip),
    "banner": ("Banner", "CodeTwo's stock layout in the WRLD system: details and mark, ink banner, address and socials.", banner),
}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for key, (_, _, fn) in VARIANTS.items():
        (OUT / f"{key}.html").write_text(fn() + "\n", encoding="utf-8")
    print(f"wrote {len(VARIANTS)} variants to {OUT}")


if __name__ == "__main__":
    main()
