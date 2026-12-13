# SUSSED! After Dark

The player client and its component showcase import the same [application stylesheet](../client/src/application.css). The cascade loads theme tokens first, screen and pre-game composition second, brand assets third and shared component rules last. A new game renderer can use the existing vote, result and standings components without defining its own theme.

## Choosing tokens

The [theme definitions](../client/src/theme.css) are the source of truth. Color names below omit the `--color-` prefix. Each group lists dark and light values in the same order as its roles.

| Role and tokens | Dark | Light |
| --- | --- | --- |
| Page, panel, popup, inset (`background`, `surface`, `surface-raised`, `surface-alt`) | #171825, #202230, #292B3C, #303246 | #F7F3ED, #FFFDF9, #FFFFFF, #EEE8E5 |
| Hero panel (`brand-surface`) | #2C2435 | #EFE3E9 |
| Reading hierarchy (`text`, `text-secondary`, `text-muted`) | #FFF8F2, #D7CED9, #B3AFC1 | #24212D, #4E4656, #655E6E |
| Separator and interactive boundary (`border-subtle`, `control-border`) | #414051, #878397 | #D8CFD2, #807684 |
| Primary action fill, hover and label (`accent`, `accent-hover`, `accent-contrast`) | #FF609A, #FF83B0, #21121C | #B51456, #941046, #FFFFFF |
| Selected label and background (`accent-light`, `selected-surface`) | #FF9BC1, #40263A | #9A154E, #F9E2EB |
| Secondary label, fill and hover (`secondary`, `secondary-surface`, `secondary-hover`) | #D3BEF1, #392E48, #493B58 | #59456E, #EEE5F4, #E2D5EA |
| Public visibility and in-game accent (`support`) | #85D8CB | #17675F |
| Success text, fill and boundary (`success-text`, `success-surface`, `success-border`) | #91E0B7, #21382F, #659E83 | #245F45, #E4F2E8, #527C61 |
| Warning text, fill and boundary (`warning-text`, `warning-surface`, `warning-border`) | #F1CD87, #392F22, #AE8D54 | #785412, #F7ECD5, #8E743D |
| Errors and destructive controls (`error`, `error-surface`) | #FFA49F, #40282E | #9E302F, #FBE6E1 |
| Disabled fill and label (`disabled-background`, `disabled-text`) | #30303C, #ADA8B5 | #E6E1DF, #615B66 |
| Keyboard focus (`focus`) | #FFACD0 | #851446 |
| Floating shadow and modal scrim (`dialog-shadow`, `overlay`) | #08081059, rgb(9 10 19 / 74%) | #30253826, rgb(29 23 34 / 59%) |

Use subtle boundaries between panels and the stronger border for inputs and outlined controls. Pair filled primary actions with `accent-contrast`. Destructive controls use the error pair and reverse their ink on hover. Reserve the floating shadow for raised UI. Existing narrower tokens such as `--color-host-badge-text`, `--color-trophy` and `--color-error-light` resolve through the same theme map.

## Type, states and brand

- The system font stack supplies body text at 1rem. Use `--type-display` for prominent names and display moments, `--type-page` for page titles and `--type-section` for sections. `--type-label` is .875rem and `--type-meta` is .8125rem. Scores and room codes use tabular numerals.
- Shared actions use a 44px minimum height. Keyboard targets have a 3px focus ring. Segmented round controls draw it inside the clipped group, with contrasting ink on the selected segment. Native disabled controls retain readable labels. Selected votes also have a checked radio and a border. Status badges carry text.
- Loading indicators retain their shape under reduced motion. Forced-colors mode uses the system highlight for focus and shows the wordmark's text alternative.
- The main header pairs the compact head with the separate SVG wordmark. The home hero uses the full mascot. The welcome wordmark and monochrome sign-in loading mark stand alone. The browser uses 16, 32 and 64px PNG icons. The source and production artwork live in [the brand directory](../client/public/assets/brand/).
- Dark, light and system preferences go through the existing application theme handler. Dialogs attached to the document body inherit the resolved root theme. A live guest-client check covered manual switching, reload persistence, live system preference changes and browser theme-color updates.

## Component showcase

From the repository root run `npm --prefix client run dev` and open `/style-preview.html` on the local Vite origin. Use the theme button or append `?theme=light` or `?theme=dark` for a reproducible view. The showcase is a development entry point. Production routing continues to use the application index.

The examples include button variants, an icon action, disabled and invalid controls, text fields, textarea, select, panels, avatar and badges, tabs, round segments, a loading state, toast, popover and modal. Voting and result cards use the game's own DOM factories. To reproduce the examples at rest, set the viewport in browser developer tools and open the corresponding path on the local Vite origin. The dialog, popover, toast and keyboard-operated tabs can be exercised on the page.

| Viewport | Dark | Light |
| --- | --- | --- |
| Desktop, 1440 × 900 | `/style-preview.html?theme=dark` | `/style-preview.html?theme=light` |
| Mobile, 390 × 844 | `/style-preview.html?theme=dark` | `/style-preview.html?theme=light` |

## Application coverage

Chromium rendered all 14 `AppView` values at 390px with the real `renderApp` dispatcher in each theme. Each run also rendered 22 game fixtures, using the client game-state validators. The checks sampled visible text against opaque surfaces and checked document overflow. The separate two-guest smoke scenario exercises a live General match, reconnect, lobby return and archived results.

| Views or phases | Shared styling and implementation |
| --- | --- |
| auth-loading, welcome, email-auth, restoring | Brand marks, page headings, labeled fields, loading, status and recovery actions in [views.ts](../client/src/views.ts). |
| home, game-selection, public-rooms | Name and code entry, room actions, discovery cards, visibility, loading and disabled states. [pregame.css](../client/src/pregame.css) retains the home and game-selection composition and cover illustrations. |
| lobby, starting | Room lock, code, invitation, roster, badges, round segments, actions and transition text use the shared roles. Chat and reactions share those roles in the lobby and on results screens. See [roomChat.ts](../client/src/roomChat.ts) and [reactionPicker.ts](../client/src/reactionPicker.ts). |
| profile, friends, public-profile, achievements | Account panels, display names, tabs, search, metadata, empty states and appearance controls inherit the document theme. Account coverage used local renderer fixtures. |
| game, General and Anime | Question, submission, reveal, vote, wait, round results, final standings and spectator fixtures use [fakeAnswer.ts](../client/src/games/fakeAnswer.ts) and [gamePresentation.ts](../client/src/ui/gamePresentation.ts). |
| game, Bruh WTF | Submission, vote, wait, round results, final standings and spectator fixtures use [bruhWtf.ts](../client/src/games/bruhWtf.ts) and the same presentation helpers. |
| Overlays across views | Invitation, player details, round feedback, reminders, moderator review, notification and account menus use the elevated surfaces, focus rules and action styles in [components.css](../client/src/components.css). Moderation has a separate destructive action in [reportReview.ts](../client/src/reportReview.ts). |

## Contrast and remaining exceptions

Ratios below are measured from Chromium's computed foreground and background colors on the showcase.

| Sample | Dark | Light |
| --- | ---: | ---: |
| Primary label on action | 6.33:1 | 6.56:1 |
| Disabled label on disabled control | 5.61:1 | 5.07:1 |
| Selected vote label | 6.88:1 | 6.60:1 |
| Error text on panel | 8.30:1 | 7.08:1 |
| Input border against field | 4.29:1 | 4.27:1 |
| Keyboard focus against page | 10.11:1 | 8.69:1 |

The retained screen stylesheet still owns page geometry, some compact type sizes and game illustrations. Game covers, the Google sign-in treatment and QR backgrounds have dedicated artwork or legibility colors. Browser-owned confirmations and emoji glyphs follow the platform. The earlier Playful Chaos experiment is outside the application stylesheet imports.

Verification used desktop Chromium with mobile viewport emulation. Native mobile browsers, assistive technology and live signed-in account data remain outside this visual check.
