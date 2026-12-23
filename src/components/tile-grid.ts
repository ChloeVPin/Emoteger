import {
  createChange,
  createFocusRecovery,
  createRovingFocus,
  createSelection,
  createTypeahead,
  definePrimitive,
  elements,
  isTypeaheadKey,
  labelOf,
  selects,
  spatialMove,
  type ChangeDetails,
  type PrimitiveOptions,
} from "@ui-sdk/core";

/**
 * Why the selection changed. "select" is someone building a selection on purpose: the check mark,
 * Shift, Command or Control, or Space. "item-press" is a plain press.
 */
export type TileGridReason = "item-press" | "select" | "list-navigation" | "clear-press" | "imperative";

export type TileGridOptions = PrimitiveOptions & {
  multiple?: boolean;
  /** With `multiple`: a plain press adds or removes, instead of choosing only that item. */
  toggles?: boolean;
  /** Arrow keys move the choice along with the focus. */
  followFocus?: boolean;
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[], details: ChangeDetails<TileGridReason>) => void;
};

type TileGridState = {
  multiple: boolean;
  toggles: boolean;
  followFocus: boolean;
  value: string[];
  focused: string | null;
};

export type TileGridItemProps = {
  value: string;
  label?: string;
  disabled?: boolean;
  index?: number;
};

export const tileGrid = definePrimitive({
  name: "tile-grid",
  options: {
    multiple: "boolean",
    toggles: "boolean",
    followFocus: "boolean",
    value: "value",
    defaultValue: "value",
    onValueChange: "callback",
  },
  controlled: ["value"],
  state: (options: TileGridOptions): TileGridState => ({
    multiple: Boolean(options.multiple),
    toggles: Boolean(options.toggles),
    followFocus: Boolean(options.followFocus),
    value: options.value ?? options.defaultValue ?? [],
    focused: null,
  }),
  sync: (options) => ({
    ...(options.multiple === undefined ? {} : { multiple: options.multiple }),
    ...(options.toggles === undefined ? {} : { toggles: options.toggles }),
    ...(options.followFocus === undefined ? {} : { followFocus: options.followFocus }),
    ...(options.value === undefined ? {} : { value: options.value }),
  }),
  api: (context) => {
    const change = createChange(context);
    let typeahead: ReturnType<typeof createTypeahead> | undefined;
    const getTypeahead = () => (typeahead ??= createTypeahead());
    let mover: ReturnType<typeof spatialMove> | undefined;
    const roving = createRovingFocus<TileGridState, TileGridItemProps>(context, {
      slot: "item",
      key: "focused",
      disabled: (item) => Boolean(item.props.disabled),
      preferred: (item) => context.store.get().value.includes(item.key),
      claims: (state, item) => !item.props.disabled && (!state.value.length || state.value.includes(item.key)),
      move: (event, moveCtx) => (mover ??= spatialMove())(event, moveCtx),
    });
    const selection = createSelection(context, {
      key: "value",
      set: (value, details) => change("value", value, details as { reason: TileGridReason; event?: Event }),
      order: () => roving.items().map((item) => item.key),
      multiple: () => context.store.get().multiple,
      selectable: (key) => !context.props<TileGridItemProps>("item", key)?.disabled,
    });
    let recovery: ReturnType<typeof createFocusRecovery<TileGridItemProps>> | undefined;
    const getRecovery = () =>
      (recovery ??= createFocusRecovery<TileGridItemProps>({
        fallback: (lost) => {
          const items = roving.items();
          return (items[lost.props.index ?? 0] ?? items.at(-1))?.el;
        },
      }));

    /** For callers that only know what's on screen, like an agent: a key, or a label. */
    const resolveKey = (needle: string) => {
      const bound = elements<TileGridItemProps>(context, "item");
      const lower = needle.toLowerCase();
      const hit = bound.find((i) => i.key === needle) ?? bound.find((i) => (i.props.label ?? labelOf(i.el)).toLowerCase() === lower);
      return hit && !hit.props.disabled ? hit.key : null;
    };

    // Space reaches `press` as a click that looks just like Enter's, so its keydown leaves a note.
    let spaceDown = false;

    const follow = (key: string, event: Event) => {
      if (context.store.get().followFocus) selection.choose(key, { reason: "list-navigation", event });
    };

    return {
      roving,
      getRecovery,
      items: () =>
        elements<TileGridItemProps>(context, "item")
          .filter((i) => !i.props.disabled)
          .map((i) => ({ value: i.key, label: i.props.label ?? labelOf(i.el) })),
      toggle(needle: string) {
        const key = resolveKey(needle);
        return key !== null && selection.toggle(key, { reason: "imperative" });
      },
      setValue(next: string | string[] | null) {
        const keys = (Array.isArray(next) ? next : next === null ? [] : [next]).map(resolveKey).filter((k) => k !== null);
        return change("value", [...new Set(context.store.get().multiple ? keys : keys.slice(0, 1))], { reason: "imperative" });
      },
      clear: () => change("value", [], { reason: "clear-press" }),
      press(key: string, event?: Event) {
        const { multiple, toggles, value, focused } = context.store.get();
        const { shiftKey, metaKey, ctrlKey, target }: Partial<MouseEvent> = event ?? {};
        const picking = spaceDown || metaKey || ctrlKey || Boolean((target as Element | null)?.closest?.("[data-check]"));
        spaceDown = false;
        roving.remember(key);
        if (multiple && shiftKey) selection.extend(key, { reason: "select", event, from: focused });
        else if (multiple && picking) selection.toggle(key, { reason: "select", event });
        else if (toggles || (value.length === 1 && value[0] === key)) selection.toggle(key, { reason: "item-press", event });
        else selection.choose(key, { reason: "item-press", event });
      },
      keydown(event: KeyboardEvent, el: HTMLElement) {
        if (event.defaultPrevented) return;
        spaceDown = event.key === " " && !getTypeahead().active();
        const moved = roving.keydown(event, el);
        if (moved) {
          if (moved.shift && context.store.get().multiple) {
            selection.extend(moved.key, { reason: "select", event, from: moved.from });
          } else follow(moved.key, event);
          return;
        }
        if (isTypeaheadKey(event) && (event.key !== " " || getTypeahead().active())) {
          const items = roving.items();
          const index = getTypeahead()(
            event.key,
            items.map((item) => item.props.label ?? labelOf(item.el)),
            items.findIndex((item) => item.el === el),
          );
          if (index !== -1) {
            event.preventDefault();
            const { key } = items[index]!;
            roving.focus(key);
            follow(key, event);
          }
        }
      },
    };
  },
  slots: (slot) => ({
    root: slot({
      role: "group",
    }),
    item: slot<TileGridItemProps, { selected: boolean; disabled: boolean }>({
      role: "button",
      focus: "roving",
      props: {
        value: "string",
        label: "string",
        disabled: "boolean",
        index: "number",
      },
      selects: selects({ focused: ({ key }) => [key, null] }),
      state: (state, { key, props }) => ({
        selected: state.value.includes(key),
        disabled: Boolean(props.disabled),
      }),
      attrs: (state, part) => {
        const selected = state.value.includes(part.key);
        const disabled = Boolean(part.props.disabled);
        return {
          type: "button",
          tabindex: part.api.roving.tabIndex(state, part),
          "aria-pressed": String(selected),
          "aria-disabled": disabled ? "true" : undefined,
          "data-pressed": selected ? "" : undefined,
          "data-disabled": disabled ? "" : undefined,
        };
      },
      press: ({ api, key, props }, event) => {
        if (!props.disabled) api.press(key, event);
      },
      on: {
        keydown: (event, { el, api }) => {
          if (el) api.keydown(event, el);
        },
      },
      bind: (el, part) => {
        const unbindFocus = part.api.roving.bind(el, part);
        const unbindRecovery = part.api.getRecovery().bind(el, part);
        return () => {
          unbindFocus();
          unbindRecovery();
        };
      },
    }),
  }),
  agent: {
    actions: ["setValue", "toggle", "clear"],
    items: (api) => api.items(),
  },
});
