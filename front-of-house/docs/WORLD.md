# Front of House World

The fictional acts, venues and places in the game, and a record of every name check ([CT-DEC-03](DECISIONS.md#ct-dec-03-artists-and-venues): the game's artists and venues are fictional). The numbers for each act live in `ARTISTS` in [`data.mjs`](../data.mjs); this page holds who they are.

## Acts on the Lot (tier 1)

| Act | Id | Genre | What they are like to book |
| --- | --- | --- | --- |
| Gravel Hymnal | `gravel-hymnal` | Folk | A small, cheap act with a loyal local crowd. Rarely the money-maker, but at $300 theirs is the roster's cheapest guarantee, and a guarantee always earns an act's trust. |
| Sodium Arcade | `sodium-arcade` | Indie rock | The first playable's act, named for the sodium streetlights over a parking lot. Plays for a guarantee or the door. |
| Juniper Switchboard | `juniper-switchboard` | Funk and soul | The Lot's biggest draw and the likeliest to sell it out. An established act that only plays for a guarantee. |

## Venues

| Venue | Tier | Notes |
| --- | --- | --- |
| Oak St. Lot | 1, the Lot | A rented parking lot, 24 by 16 tiles, permitted for 150 people. |
| Fathom Hall | 2, the Club | An indoor room, 20 by 14 tiles, permitted for 360, with a house PA and four pillars. |
| Loam Shell | 3, the Amphitheater | An outdoor shell, 28 by 18 tiles, permitted for 700, with 400 seats and holds of up to three nights. |
| Split Acre | 4, the Festival Grounds | A field, 40 by 24 tiles, permitted for 6,000, with a second stage, a sponsor and a broadcast. |

## Acts after the Lot

| Act | Id | Where | What they are like to book |
| --- | --- | --- | --- |
| Salt Ledger | `salt-ledger` | Club | Regional rock. The hall's default offer. Plays for a guarantee or the door. |
| Pallet Chorus | `pallet-chorus` | Club | Indie, cheaper than Salt Ledger, smaller draw. |
| Tin Relay | `tin-relay` | Club | Electronic. Guarantee only. |
| Gutter Census | `gutter-census` | Shell, and an opener on the grounds | National rock. Guarantee only. |
| Hollow Census | `hollow-census` | Shell | National folk. The shell's default offer. Plays for the door until the relationship sours. |
| Amber Turnout | `amber-turnout` | Shell | Pop, the shell's biggest ask. Guarantee only. |
| Paper Voltage | `paper-voltage` | Grounds | Headliner. The grounds' default offer. Guarantee only. |
| North Kettle | `north-kettle` | Grounds | Headliner, a smaller ask than Paper Voltage. Guarantee only. Opens the second stage when the other headliner is booked. |

## Name checks

A web search for each name in quotes, with "band", before it goes into the game. A name that belongs to a real act is not used.

| Date | Name | Result | Outcome |
| --- | --- | --- | --- |
| 2026-10-01 | Velvet Static | A real four-piece indie band from Nottinghamshire, UK, with releases on [Apple Music](https://music.apple.com/us/artist/velvet-static/1773921533) and [Bandcamp](https://velvetstatic2.bandcamp.com/) | Not usable; the first playable's act was renamed in save version 2 |
| 2026-10-01 | Sodium Arcade | No act by that name (bands named Sodium and Arcade exist separately) | Used (`sodium-arcade`) |
| 2026-10-01 | Copper Wren | A real acoustic band from Tucson, Arizona ([site](https://copperwrenband.wixsite.com/copperwren)) | Not usable |
| 2026-10-01 | Brasswick | A real annual brass band festival in Brooklyn, run by the L Train Brass Band ([site](https://ltrainbrassband.com/brasswick)) | Not usable |
| 2026-10-01 | Marrow Brass | No act by that name, but Marrow is a real Chicago band | Not used |
| 2026-10-01 | Cobalt Porchlight | No act by that name (Porch Light bands exist in Minneapolis and Portland) | Not used; too close to Porch Light |
| 2026-10-01 | Tin Lantern Choir | No act by that name, but Tin Bird Choir is a real Pennsylvania band | Not used; too close |
| 2026-10-01 | Gravel Hymnal | No act by that name (bands named Gravel exist) | Used (`gravel-hymnal`) |
| 2026-10-01 | Juniper Switchboard | No act by that name (Juniper and Juniper Lane exist) | Used (`juniper-switchboard`) |
| 2026-10-01 | Quarry Saints | No act by that name (The Quarry and The Delta Saints exist) | Held for later |
| 2026-10-01 | Cinder Meridian | A real act, album *Astral Cadence* (2025) on Apple Music | Not usable |
| 2026-10-01 | Latchkey Radio | No act by that exact name. Latchkey (Mendocino) and Latchkey Kidz (Los Angeles) are real | Not used; too close |
| 2026-10-01 | Apricot Circuit | No act by that exact name. Apricot Radio and The Apricots are real | Not used; too close |
| 2026-10-01 | Brine Parish | No act by that exact name. Parish is a real Austin venue, and Blue Parish is a real act | Not used; too close |
| 2026-10-01 | Relay Hall | No venue by that exact name. Relay Town Hall in Relay, Maryland is a real rental hall | Not used; too close |
| 2026-10-01 | Marrow Shell | No venue by that exact name. Marrow is a real band (more than one) | Not used; too close |
| 2026-10-01 | Salt Ledger | No act or venue by that name (Salt Live House, SaltEnders and [SALT] exist separately) | Used (`salt-ledger`) |
| 2026-10-01 | Pallet Chorus | No act by that name | Used (`pallet-chorus`) |
| 2026-10-01 | Tin Relay | No act by that name | Used (`tin-relay`) |
| 2026-10-01 | Gutter Census | No act by that name | Used (`gutter-census`) |
| 2026-10-01 | Hollow Census | No act by that name (The Hollow, The Hollow Hours and Critton Hollow Stringband exist) | Used (`hollow-census`) |
| 2026-10-01 | Amber Turnout | No act by that name | Used (`amber-turnout`) |
| 2026-10-01 | Paper Voltage | No act by that name (The Paper Kites, and bands named Voltage, exist separately) | Used (`paper-voltage`) |
| 2026-10-01 | North Kettle | No act by that name | Used (`north-kettle`) |
| 2026-10-01 | Fathom Hall | No venue by that name | Used (the Club) |
| 2026-10-01 | Loam Shell | No venue by that name | Used (the Amphitheater) |
| 2026-10-01 | Split Acre | No venue or act by that name | Used (the Festival Grounds) |


## Current name screening, 2026-10-05

Quoted-name searches paired with band or venue terms were reviewed for the eleven current acts and four rooms. These checks describe the returned evidence, not universal name uniqueness or legal clearance. Historical checks above remain unchanged.

| Date | Name | Returned evidence | Disposition |
| --- | --- | --- | --- |
| 2026-10-05 | Gravel Hymnal | No exact same-name act or venue identified in the returned titles and links. | Retain current fictional name; exact same-name act not established by this bounded check. |
| 2026-10-05 | Sodium Arcade | No exact same-name act or venue identified in the returned titles and links. | Retain current fictional name; exact same-name act not established by this bounded check. |
| 2026-10-05 | Juniper Switchboard | No exact same-name act or venue identified in the returned titles and links. | Retain current fictional name; exact same-name act not established by this bounded check. |
| 2026-10-05 | Salt Ledger | [Salt Ledger](https://music.amazon.com/albums/B0GXBSSTDG) is a single by D ZOOM LINE; accounting and book matches concern other domains. | Retain current fictional name; exact same-name act not established by this bounded check. |
| 2026-10-05 | Pallet Chorus | No exact same-name act or venue identified in the returned titles and links. | Retain current fictional name; exact same-name act not established by this bounded check. |
| 2026-10-05 | Tin Relay | No exact same-name act or venue identified in the returned titles and links. | Retain current fictional name; exact same-name act not established by this bounded check. |
| 2026-10-05 | Gutter Census | No exact same-name act or venue identified in the returned titles and links. | Retain current fictional name; exact same-name act not established by this bounded check. |
| 2026-10-05 | Hollow Census | [Hollow Census](https://music.amazon.com/albums/B0GZ368TZH) is an album by Deadweight Crown. | Retain current fictional name; exact same-name act not established by this bounded check. |
| 2026-10-05 | Amber Turnout | No exact same-name act or venue identified in the returned titles and links. | Retain current fictional name; exact same-name act not established by this bounded check. |
| 2026-10-05 | Paper Voltage | [Paper Voltage](https://music.amazon.com/albums/B0GQXRXGXJ) is a single by Megan Wilson. [Paper Voltage Dreamgsju](https://music.amazon.com/artists/B0GVDSFR2Z/paper-voltage-dreamgsju) is a related full artist name, differing from the fictional act. | Retain current fictional name; exact same-name act not established by this bounded check. Related-name proximity remains recorded for release review. |
| 2026-10-05 | North Kettle | Returned matches concern kettle-corn vendors or Kettle Moraine places; no exact same-name act identified among relevant returned titles. | Retain current fictional name; exact same-name act not established by this bounded check. |
| 2026-10-05 | Oak St. Lot | No exact same-name act or venue identified in the returned titles and links. | Retain current fictional name; exact same-name act not established by this bounded check. |
| 2026-10-05 | Fathom Hall | No exact same-name act or venue identified in the returned titles and links. | Retain current fictional name; exact same-name act not established by this bounded check. |
| 2026-10-05 | Loam Shell | No exact same-name act or venue identified in the returned titles and links. | Retain current fictional name; exact same-name act not established by this bounded check. |
| 2026-10-05 | Split Acre | No exact same-name act or venue identified in the returned titles and links. | Retain current fictional name; exact same-name act not established by this bounded check. |
| 2026-12-01 | Quiet Tarmac, Kiln Avenue, Fennel District, Copper Almanac, Brass Lantern Union, Parlour Weather, Gloss Margin, Tangent Picnic (B1 day acts) | Bounded web search: no exact same-name act found; nearest hits were Tarmac (Matlock) brass band, the band Parlour and The Tangent, none an exact match. Static Orchard and Lowtide Semaphore were dropped (a generator suggestion; Lowtide is a real band). | Used as fictional day acts. |

Music classifications use indexed primary catalog entries. Direct catalog opens returned cache misses; no successful direct live-page fetch is claimed. Empty candidate lists do not prove absence outside this search. No runtime name, artist ID or save field changes follow from this refresh.
