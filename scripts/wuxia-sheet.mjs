/**
 * Wuxia Sheet: an alternate character sheet for the DC20 system.
 *
 * There are two versions, and the module registers the one that fits the installed system:
 *   - V1, for DC20 0.10.x: based on the system's old sheet (ApplicationV1). Uses this module's copy of
 *     the template.
 *   - V2, for DC20 0.11 and the "dc20rpg-dev" test build: based on the system's new sheet
 *     (ApplicationV2). Uses the system's own templates, so it follows changes made there.
 * Both are called "Wuxia Sheet" and have the same sheet id, so a character that uses it keeps it when
 * the system is updated.
 *
 * The system does not export its sheet class, so it has to be found first. In order:
 *   1. during "init", by searching the registered actor sheets for the class by name,
 *   2. once the game is ready, from the sheet of a character actor (a temporary one if the world has none),
 *      which is how Foundry itself resolves the sheet class,
 *   3. when a character sheet of the system is first opened.
 * If none of that works, an error is shown on screen and the details are written to the browser console.
 *
 * Skill and trade names shown on this sheet can be changed by the GM, see skill-names.mjs.
 */
import { initSkillNames, applySkillNames } from "./skill-names.mjs";

const MODULE_ID = "wuxia-sheet";
const SYSTEM_SHEET_NAME = "DC20RpgActorSheet";
const TEMPLATE_PATH = `modules/${MODULE_ID}/templates/character.hbs`;

let registered = false;
let WuxiaSheetClass = null;

/** True for the Wuxia Sheet class (or a class based on it). */
function isWuxiaSheetClass(cls) {
  return !!WuxiaSheetClass && typeof cls === "function"
    && (cls === WuxiaSheetClass || cls.prototype instanceof WuxiaSheetClass);
}

Hooks.once("init", () => {
  try {
    initSkillNames(isWuxiaSheetClass);
  } catch (error) {
    console.error(`${MODULE_ID} | Could not set up the Skill Names setting.`, error);
  }
  register(findSheetClass(cls => cls.name === SYSTEM_SHEET_NAME), "init");
});

Hooks.once("ready", () => {
  if (!registered) register(sheetClassFromActor(), "ready");
  if (registered) return;

  console.error(`${MODULE_ID} | The DC20 character sheet class was not found. Registered actor sheets:\n${describe(CONFIG.Actor?.sheetClasses).join("\n")}`);
  ui.notifications.error("Wuxia Sheet could not be registered. Open the browser console (F12) and look for messages starting with 'wuxia-sheet'. It may still become available after a character sheet is opened.");
});

// Last resort: the first time a character sheet of the system is shown, its class is known for sure
for (const hook of ["renderActorSheet", "renderActorSheetV2"]) {
  Hooks.on(hook, app => {
    if (!registered && isSystemCharacterSheet(app)) register(app.constructor, "first sheet render");
  });
}

function register(SystemSheet, stage) {
  if (registered || !SystemSheet) return;
  try {
    const isV2 = isApplicationV2(SystemSheet);
    registerWuxiaSheet(isV2 ? createSheetV2(SystemSheet) : createSheetV1(SystemSheet));
    registered = true;
    console.log(`${MODULE_ID} | Wuxia Sheet ${isV2 ? "V2" : "V1"} registered (${stage}), based on ${SystemSheet.name}.`);
  } catch (error) {
    console.error(`${MODULE_ID} | (${stage}) Could not register the Wuxia Sheet.`, error);
  }
}

/** True if the system's sheet is the new kind (DC20 0.11), false for the old kind (DC20 0.10). */
function isApplicationV2(cls) {
  const ApplicationV2 = foundry.applications?.api?.ApplicationV2;
  return !!ApplicationV2 && cls.prototype instanceof ApplicationV2;
}

/** Shows the GM's skill and trade names. Only the data for drawing the sheet changes. */
function withSkillNames(context) {
  try {
    applySkillNames(context);
  } catch (error) {
    console.warn(`${MODULE_ID} | Could not apply the skill names.`, error);
  }
  return context;
}

// The class name is part of the sheet id that is saved on characters: keep it the same in V1 and V2
function createSheetV2(SystemSheet) {
  return class WuxiaActorSheet extends SystemSheet {

    /** @override */
    static DEFAULT_OPTIONS = {
      classes: ["wuxia-sheet"] // css hook for the module styles, added to the system's own classes
    };

    /** @override */
    async _prepareContext(options) {
      return withSkillNames(await super._prepareContext(options));
    }
  };
}

function createSheetV1(SystemSheet) {
  return class WuxiaActorSheet extends SystemSheet {

    /** @override */
    static get defaultOptions() {
      const options = super.defaultOptions;
      return foundry.utils.mergeObject(options, {
        classes: [...options.classes, "wuxia-sheet"] // css hook for the module styles
      });
    }

    /** @override */
    get template() {
      return TEMPLATE_PATH;
    }

    /** @override */
    async getData(options) {
      return withSkillNames(await super.getData(options));
    }
  };
}

function registerWuxiaSheet(WuxiaActorSheet) {
  WuxiaSheetClass = WuxiaActorSheet;

  foundry.documents.collections.Actors.registerSheet(MODULE_ID, WuxiaActorSheet, {
    types: ["character"],
    makeDefault: false,
    label: "Wuxia Sheet"
  });

  if (!findSheetClass(cls => cls === WuxiaActorSheet)) {
    console.warn(`${MODULE_ID} | The sheet was registered, but was not found in CONFIG.Actor.sheetClasses. Registered actor sheets:\n${describe(CONFIG.Actor?.sheetClasses).join("\n")}`);
  }
}

/** True for a sheet that belongs to the DC20 system and is showing a character. */
function isSystemCharacterSheet(sheet) {
  if (sheet?.actor?.type !== "character") return false;
  return sheet.constructor?.name === SYSTEM_SHEET_NAME || String(sheet.template ?? "").includes("systems/dc20rpg");
}

/**
 * The class of the sheet that Foundry uses for characters. Taken from a character of the world, or from
 * a temporary one that is never saved.
 */
function sheetClassFromActor() {
  try {
    const actor = game.actors?.find(a => a.type === "character")
      ?? new CONFIG.Actor.documentClass({ name: "Wuxia Sheet probe", type: "character" });
    const sheet = actor.sheet;
    if (isSystemCharacterSheet(sheet)) return sheet.constructor;
    console.warn(`${MODULE_ID} | The sheet of a character is ${sheet?.constructor?.name}, which does not look like the DC20 sheet.`);
  } catch (error) {
    console.warn(`${MODULE_ID} | Could not get the sheet class from a character.`, error);
  }
  return undefined;
}

/**
 * Searches the registered actor sheets for a class. The search does not depend on how the registry
 * is organised (by actor type, by sheet id, ...), it looks for entries that hold a sheet class as "cls".
 */
function findSheetClass(matches, node = CONFIG.Actor?.sheetClasses, depth = 0) {
  if (!node || typeof node !== "object" || depth > 4) return undefined;
  if (typeof node.cls === "function" && matches(node.cls)) return node.cls;

  const children = node instanceof Map ? [...node.values()] : Object.values(node);
  for (const child of children) {
    const found = findSheetClass(matches, child, depth + 1);
    if (found) return found;
  }
  return undefined;
}

/** A readable listing of the registered sheets, for the console. */
function describe(node, path = "sheetClasses", depth = 0, lines = []) {
  if (typeof node === "function") lines.push(`${path}: class ${node.name}`);
  else if (!node || typeof node !== "object") lines.push(`${path}: ${node === null || node === undefined ? node : typeof node}`);
  else if (depth > 3) lines.push(`${path}: object with keys ${Object.keys(node).join(", ") || "(none)"}`);
  else {
    const entries = node instanceof Map ? [...node.entries()] : Object.entries(node);
    if (!entries.length) lines.push(`${path}: (empty)`);
    for (const [key, value] of entries) describe(value, `${path} > ${key}`, depth + 1, lines);
  }
  return lines;
}
