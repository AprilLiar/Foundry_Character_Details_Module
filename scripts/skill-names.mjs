/**
 * Skill names: display-only names for skills and trades, used by characters on the Wuxia Sheet.
 *
 * The GM sets the names in Module Settings > "Skill Names". They are stored in one world setting.
 * Nothing on the actors changes: the new names are put into the data the sheet draws from, and
 * into the text of the roll chat cards when they are shown. An empty name means the DC20 name.
 */
const MODULE_ID = "wuxia-sheet";
const SETTING = "skillNames";
const LISTS = ["skills", "trades"];
const LIST_TITLES = { skills: "Skills", trades: "Trades" };

let isWuxiaSheet = () => false;

/** Registers the setting, the settings menu and the chat card hook. Call during "init". */
export function initSkillNames(isWuxiaSheetClass) {
  isWuxiaSheet = isWuxiaSheetClass;

  game.settings.register(MODULE_ID, SETTING, {
    scope: "world",
    config: false,
    type: Object,
    default: { skills: {}, trades: {} },
    onChange: refreshShownNames
  });

  game.settings.registerMenu(MODULE_ID, "skillNamesMenu", {
    name: "Skill Names",
    label: "Edit Skill Names",
    hint: "Names shown for skills and trades on the Wuxia Sheet and in its roll chat cards. The skills themselves do not change.",
    icon: "fa-solid fa-signature",
    type: createSkillNamesConfig(),
    restricted: true
  });

  Hooks.on("renderChatMessageHTML", renameInChatCard);
  Hooks.on("renderRollDialog", renameInRollDialog); // the DC20 window that opens before a roll
}

/** The saved names, as { skills: {key: name}, trades: {key: name} }, without empty entries. */
export function getSkillNames() {
  let stored;
  try {
    stored = game.settings.get(MODULE_ID, SETTING);
  } catch {
    stored = undefined;
  }
  return cleanNames(stored);
}

/** Keeps only non-empty text names for the known lists. */
export function cleanNames(stored) {
  const names = {};
  for (const list of LISTS) {
    names[list] = {};
    for (const [key, value] of Object.entries(stored?.[list] ?? {})) {
      const name = typeof value === "string" ? value.trim() : "";
      if (name) names[list][key] = name;
    }
  }
  return names;
}

/**
 * Puts the display names into the sheet's data. Only the copies the sheet draws are changed.
 * A custom skill keeps its real name while edit mode is on, because its name field can then be
 * typed in and is saved with the sheet.
 */
export function applySkillNames(context, names = getSkillNames()) {
  for (const list of LISTS) {
    const entries = context?.skills?.[list];
    if (!entries) continue;
    for (const [key, skill] of Object.entries(entries)) {
      const name = names[list]?.[key];
      if (!name || !skill) continue;
      if (skill.custom && context.editMode) continue;
      entries[key] = { ...skill, label: name };
    }
  }
  return context;
}

/**
 * Pairs of [shown text, new text] for one actor, such as ["Awareness Check", "Perception Check"].
 * Both the system's name and the actor's own name of a skill are matched.
 */
export function renamePairs(actor, names = getSkillNames(), config = globalThis.CONFIG?.DC20RPG) {
  const pairs = new Map();
  for (const list of LISTS) {
    for (const [key, name] of Object.entries(names[list] ?? {})) {
      const labels = [config?.[list]?.[key], actor?.system?.[list]?.[key]?.label];
      // DC20 0.11 stores some names as translation keys, which can be shown either way
      const originals = new Set(labels.flatMap(label => [label, localized(label)]));
      for (const original of originals) {
        if (typeof original === "string" && original.trim() && original.trim() !== name) {
          pairs.set(`${original.trim()} Check`, `${name} Check`);
        }
      }
    }
  }
  // Longest first, so a name that is part of a longer one cannot cut into it
  return [...pairs.entries()].sort((a, b) => b[0].length - a[0].length);
}

/** Replaces each whole "<name> Check" in a text. */
export function renameText(text, pairs) {
  if (!text || !pairs.length) return text;
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(${pairs.map(([from]) => escapeRegExp(from)).join("|")})(?![\\p{L}\\p{N}])`, "gu");
  const lookup = new Map(pairs);
  return text.replace(pattern, match => lookup.get(match) ?? match);
}

/** Renames skill checks in the text of a DC20 chat card whose speaker is on the Wuxia Sheet. */
export function renameInChatCard(message, html) {
  try {
    const card = html?.querySelector?.(".chat_v2");
    if (!card) return;
    renameInElement(speakerActor(message), card);
  } catch (error) {
    console.warn(`${MODULE_ID} | Could not rename skills in a chat card.`, error);
  }
}

/** Renames skill checks in the roll window, when the rolling character is on the Wuxia Sheet. */
export function renameInRollDialog(app, element) {
  try {
    const root = element ?? app?.element;
    const content = root?.querySelector?.(".window-content") ?? root;
    renameInElement(app?.actor, content);
  } catch (error) {
    console.warn(`${MODULE_ID} | Could not rename skills in the roll window.`, error);
  }
}

/** Replaces "<Skill> Check" in all text inside an element, for an actor on the Wuxia Sheet. */
function renameInElement(actor, root) {
  if (!root || !actor || !isWuxiaSheet(sheetClassOf(actor))) return;
  const pairs = renamePairs(actor);
  if (!pairs.length) return;

  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const renamed = renameText(node.nodeValue, pairs);
    if (renamed !== node.nodeValue) node.nodeValue = renamed;
  }
}

function speakerActor(message) {
  const speaker = message?.speaker;
  if (!speaker) return undefined;
  const fromSpeaker = globalThis.ChatMessage?.implementation?.getSpeakerActor?.(speaker);
  return fromSpeaker ?? game.actors?.get(speaker.actor);
}

/** The sheet class an actor uses, without opening the sheet. */
function sheetClassOf(actor) {
  try {
    const cls = actor._getSheetClass?.();
    if (cls) return cls;
  } catch {
    // fall back to the sheet itself
  }
  return actor.sheet?.constructor;
}

/** Redraws open Wuxia sheets and the chat log, so a change of names shows at once. */
function refreshShownNames() {
  // Open V1 sheets are listed in ui.windows, V2 sheets in foundry.applications.instances
  const apps = [...Object.values(ui.windows ?? {}), ...(foundry.applications?.instances?.values() ?? [])];
  for (const app of apps) {
    if (isWuxiaSheet(app?.constructor)) app.render(false);
  }
  const messages = game.messages?.contents?.slice(-100) ?? [];
  for (const message of messages) {
    try {
      // a message that is not shown needs no redraw, so failures are ignored
      ui.chat?.updateMessage?.(message)?.catch?.(() => {});
    } catch {
      // see above
    }
  }
}

/** The translation of a label, or the label itself if it is not a translation key. */
function localized(label) {
  if (typeof label !== "string") return label;
  return globalThis.game?.i18n?.localize?.(label) ?? label;
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** The settings window. Built when "init" runs, because the Foundry classes are only then known for sure. */
function createSkillNamesConfig() {
  const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

  return class WuxiaSkillNamesConfig extends HandlebarsApplicationMixin(ApplicationV2) {
    static DEFAULT_OPTIONS = {
      id: "wuxia-skill-names",
      tag: "form",
      classes: ["wuxia-skill-names-config"],
      window: { title: "Wuxia Sheet: Skill Names", icon: "fa-solid fa-signature", resizable: true, contentClasses: ["standard-form"] },
      position: { width: 460, height: "auto" },
      form: { handler: WuxiaSkillNamesConfig.save, closeOnSubmit: true },
      actions: { clearAll: WuxiaSkillNamesConfig.clearAll }
    };

    static PARTS = {
      form: { template: `modules/${MODULE_ID}/templates/skill-names.hbs` }
    };

    async _prepareContext() {
      const names = getSkillNames();
      const groups = LISTS.map(list => ({
        list,
        title: LIST_TITLES[list],
        rows: Object.entries(CONFIG.DC20RPG?.[list] ?? {})
          .map(([key, label]) => ({ key, original: localized(label), value: names[list][key] ?? "" }))
          .sort((a, b) => a.original.localeCompare(b.original))
      }));
      return { groups };
    }

    /** Saves the names. Empty fields and names equal to the DC20 name are not stored. */
    static async save(event, form, formData) {
      const submitted = foundry.utils.expandObject(formData.object);
      const names = cleanNames(submitted);
      for (const list of LISTS) {
        for (const [key, name] of Object.entries(names[list])) {
          if (name === localized(CONFIG.DC20RPG?.[list]?.[key])) delete names[list][key];
        }
      }
      await game.settings.set(MODULE_ID, SETTING, names);
      ui.notifications.info("Skill names saved.");
    }

    /** Empties all fields. The names are removed once the window is saved. */
    static clearAll() {
      for (const input of this.element.querySelectorAll("input[type='text']")) input.value = "";
    }
  };
}
