---
name: hds-icon
description: Add, reuse, or migrate HASHI HDS icons from SVG originals for web or React Native. Use when replacing app-local icon assets, generating icon exports, or changing size, color, or SVG masks without altering the existing artwork.
---

# HDS Icon

Use [Design System Icons](../../../docs/architecture/design-system-icons.md) for naming, placement, SVG safety, and public API rules. For HDS UI component work rather than icon assets, use `hds-component-creator`.

## Decide Where the Asset Belongs

- Put all UI icons in HDS, even if only one screen uses them. Do not add app-local UI icon files, inline artwork, or icon components in `apps/client` or other apps. Keep rendering decisions, labels, and screen behavior at the call site.
- Keep brand logos, favicons, PWA icons, and screen-specific graphics with the app. Examples: empty-state illustrations, the map loading spinner, review guide illustrations, friend-invite step artwork, and event-banner coins. Classify by purpose, not file format or current number of call sites.

## Check for an Existing Icon First

Before adding an icon for web or RN, search `packages/hds-icons/src/rawIcons`, the public exports, and existing call sites by meaning and shape. Check the actual artwork, even when the names differ: compare the silhouette, stroke weight, state or variant, and color behavior.

- If it matches, use the existing component. Set size or a colorable foreground at the call site instead of copying the SVG. If only the RN export is missing, follow the native steps below using the same SVG.
- In the handoff or PR summary, name the reused component and its import path. If a new icon is needed, name the closest existing match (or state that none was found) and explain the visual or color-behavior difference that prevents reuse.

## Name New Icons After the Artwork

Name HDS icons after the symbol and its visual variant, not the first screen, feature, or business domain that uses it. Use `WarningTriangleLightIcon` (`warning-triangle-light`) rather than `MapToastWarningIcon`, and `InfoCircleCompactIcon` (`info-circle-compact`) rather than `PaymentInformationIcon`. Keep existing WebView bridge IDs independent of component and SVG names.

## Web Workflow

1. Complete the reuse check above before adding or moving a UI icon.
2. If new icon artwork is needed, add or move a safe kebab-case SVG into `packages/hds-icons/src/rawIcons`. Preserve the `viewBox` and proportions. For a single-color icon, use `currentColor` on the foreground and leave `color` unset on the SVG root. Preserve any fixed backing surface or mask fill: a white backing does not make the foreground multicolor. Set the previous foreground color at existing call sites when migrating. Keep all colors of fixed multicolor artwork. When moving from `<img>` to inline SVG, remove unreferenced IDs and scope referenced mask or clip IDs per instance.
3. **For web icon changes, always generate only the SVGs you changed.** Use `pnpm --filter @hashi/hds-icons gen:icons --web-icons=trash,unlocked`, replacing the example with the changed SVG basenames (without `.svg`). Do not run the generator without a flag for a routine change: it regenerates unrelated icons and can overwrite their existing adjustments. If the same change affects RN, follow the native steps below separately. Review the generated diff and keep only the intended components and barrel changes. Edit the SVG or generator, not generated TSX or barrels. If retiring an icon, remove both its SVG and TSX so regeneration drops the old export.
4. Use `@hashi/hds-icons` on web, including pages rendered inside the app's WebView. Set dimensions explicitly when the existing layout depends on them, and keep decorative icons hidden from assistive technology.
5. Search for leftover imports and duplicate assets. Compare the original and new appearance in the affected states, including checked and keyboard focus where relevant. Render multiple copies if the SVG uses masks or clips. Run `pnpm verify` for migrations crossing package and app boundaries.

## When React Native Needs the Same Icon

1. Confirm the icon is rendered by an RN component, such as native tabs or a native toast. An icon displayed inside WebView alone does not need a native export.
2. Reuse the SVG under `packages/hds-icons/src/rawIcons`. For a direct SVG, add its basename (without `.svg`) to `NATIVE_ICONS` in `packages/hds-icons/scripts/generateIcons.mjs`. For a named variant generated from shared artwork, register the variant name instead of the source basename, e.g. `warning-triangle-light` rather than `warning-triangle-26` to get the fixed light outline. Run `pnpm --filter @hashi/hds-icons gen:icons --native-only` to regenerate `packages/hds-icons-native/src/artwork.ts`. Do not create a second SVG or edit the generated XML.
3. Add a named export in `packages/hds-icons-native/src/index.tsx`. Use the existing `monochrome` wrapper for colorable foregrounds and `fixed` for artwork whose colors must not be overridden, including fixed-color variants. Adjust size defaults as needed; check that a non-square SVG keeps its proportions. Import the icon from `@hashi/hds-icons/native` at the RN call site and pass `color` only for a colorable icon. Do not copy web Tailwind classes or DOM SVG props to RN.
4. Compare actual iOS and Android rendering with web for size, color, and state; explicitly check masks, clips, and filters when present because the renderer differs. Keep unrelated web and native generated output out of the diff and run `pnpm verify`.
