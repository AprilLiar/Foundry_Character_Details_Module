# DC20 Wuxia Sheet

An alternate character sheet for the [DC20 system](https://github.com/pazindorb/dc20rpg) on Foundry VTT.

A copy of the original DC20 character sheet, registered as a separate sheet named "Wuxia Sheet". It changes the
background images and can show other names for skills and trades. Layout and behaviour are those of the original
sheet.

There are two versions of it in the module. The one that fits the installed DC20 system is used automatically:

| Version | DC20 system | Based on |
|---|---|---|
| V1 | 0.10.x | The old character sheet, with a copy of its template |
| V2 | 0.11 (in development) and the `dc20rpg-dev` test build | The new character sheet (AppV2), with the system's own templates |

Characters that use the Wuxia Sheet keep it when the same world moves from 0.10 to 0.11.

## Requirements

- Foundry VTT v14 (verified on 14.367)
- DC20 system 0.10.7.0 or newer, or the `dc20rpg-dev` test build of 0.11

## Installing in Foundry

1. In Foundry's setup screen, open **Add-on Modules**, click **Install Module**, and paste this into the
   **Manifest URL** field at the bottom, then click **Install**:

   ```
   https://github.com/AprilLiar/Foundry_Character_Details_Module/releases/latest/download/module.json
   ```

2. Enable the module in your world.

Every push to the main branch publishes a new release automatically, so the newest change is available as
soon as the build finishes (about a minute). To get it, use **Check for Updates** on the module in Foundry
and update. The version is `<major>.<minor>.<number of commits>`, for example `0.1.7`. To start a new minor
or major version, edit `version` in `module.json`. The release process is in `.github/`.

## Using it

Open a character, use the sheet configuration (the Sheet button in the sheet's window header) and pick
"Wuxia Sheet". The module does not become the default sheet, so existing characters are not affected.

Only `character` actors can use it. NPCs, companions and storage actors keep the original sheet.

If "Wuxia Sheet" is missing from the list, reload the world after updating the module, then press F12 in the
browser, open the Console tab and look for messages starting with `wuxia-sheet`. A successful start logs
"Wuxia Sheet V1 registered" or "Wuxia Sheet V2 registered". A red message on screen when the world loads means registration failed.

## Skill names

The GM can change the names of skills and trades as they are shown, without changing the skills themselves:
the keys, masteries, bonuses and the names stored on the actors stay the same.

1. Open Foundry's settings, then Configure Settings, Module Settings (DC20 Wuxia Sheet).
2. Click **Edit Skill Names**. Type a new name next to each skill or trade you want to rename. An empty field
   keeps the DC20 name. **Clear all** empties every field.
3. Click **Save**. Open Wuxia sheets and the chat log update at once, for every user.

The names are one setting for the whole world, and only the GM can change them. They are used:

- On characters that use the Wuxia Sheet: the skill and trade lists. Characters on other sheets keep the DC20
  names.
- In chat cards from those characters: every "&lt;Skill&gt; Check" in the card, such as "Awareness Check",
  becomes "&lt;New name&gt; Check". This is done when a card is shown, so older cards change too. Cards from
  characters on other sheets are not changed.

- In the roll window that opens before a roll by those characters (its title and the "Roll: ..." button).

Not covered: roll requests sent by the GM, and other places that list
skills (item and effect settings, the system's skill dialogs). These still show the DC20 names. A custom skill
that the character added on their own sheet keeps its real name while edit mode is on, because its name can then
be typed in and would be saved.

## Color palette

`palettes/wuxia.json` is a color palette for the DC20 system. It replaces the standard purple with cinnabar red
and gold, to match the Wuxia Sheet backgrounds. It is a complete palette in the system's own export format:
20 of the 85 colors are changed, the rest are the system defaults. Changed: the primary colors, the table colors,
the highlight and action point colors, the character sheet colors (main colors, tables, and the tints over the
header, sidebar and class/ancestry bars). The NPC (blue) and storage (green) sheets and the resource and health
colors are unchanged. DC20 0.11 has more colors, such as those of the attributes: they are not in the file, and
the system fills them in with its defaults.

To use it:

1. Open the file in your browser, select all and copy it. The address is your Foundry address followed by
   `/modules/wuxia-sheet/palettes/wuxia.json`, or use the
   [file on GitHub](https://github.com/AprilLiar/Foundry_Character_Details_Module/blob/claude/jolly-allen-w7wetn/palettes/wuxia.json).
2. As the GM, open Foundry's settings, then Configure Settings, System Settings, and click
   **Open Color Palette Selection** (Select Color Palette).
3. Click the import icon next to the palette list, paste the text and click **Import Palette**.
4. Choose `wuxia` in the list and click **Use Selected Palette**.

Imported palettes are shared by the whole world, but each user chooses their own palette in the same dialog, so
players have to do step 4 themselves. The system refuses to import a palette whose name already exists, so to
update it later, remove the old `wuxia` palette with the minus icon first. Unlike the built-in `default`
palette, you can edit its colors in the dialog and save them with **Update Color Palette**.

## How it works

| File | Purpose |
|---|---|
| `scripts/wuxia-sheet.mjs` | Registers `Wuxia Sheet`. It extends the system's own character sheet class, so all sheet logic is inherited live from the system. Contains V1 and V2. V1 also swaps the template. |
| `scripts/skill-names.mjs` | The Skill Names setting and window, and the display renaming on the sheet and in chat cards. |
| `templates/character.hbs` | Unmodified copy of the system's character template (see `NOTICE.md`). Only used by V1. |
| `templates/skill-names.hbs` | The Skill Names window. |
| `styles/wuxia-sheet.css` | Background image overrides, scoped to the `wuxia-sheet` class so only this sheet is affected. Also the layout of the Skill Names window. |
| `images/` | The replacement backgrounds. |

### Background image map, V1

| Slot | Original | Replacement |
|---|---|---|
| Header banner | `header_background.jpg` | `gold-bamboo.png` |
| Sidebar background | `parchment.jpg` (tiled) | `ink-landscape.png` |
| Sidebar top banner | `char_banner_v1.jpg` | `ink-landscape.png` |
| Class, subclass, ancestry, background bars | `*_baner.jpg` | `gold-bamboo.png` |

The system's colours and blend modes are left unchanged, so the images are tinted by the system's colour
palette. Size and position are reset to `cover` and `center` because the original values were tuned for the
original artwork.

### Background image map, V2

| Slot | Original | Replacement |
|---|---|---|
| Character header | `header_background.jpg` | `gold-bamboo.png`, with the palette's tint at half strength |
| Rest of the sheet | No image | `ink-landscape.png` under a light or dark veil, following the interface theme |

## Known limitations

- V1: the template is a snapshot of system version 0.10.7.0. Later changes to the system's own template are not
  picked up. Changes to the system's sheet code can still break the copy, since the two must stay compatible.
- V2 is based on an unfinished version of the system. Changes there can break it.
- V2 has not been tested inside a running Foundry. It was checked in a browser with the system's real templates
  and CSS, outside of Foundry.
- The background images are 740x493 and 900x360 pixels and are stretched to larger areas, so they look soft.
  Check the licence of the images before distributing this module.
