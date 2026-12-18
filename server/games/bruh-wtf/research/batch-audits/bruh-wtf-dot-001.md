# Bruh wtf? editorial review for Dot Pack 001

Reviewed on 2026-12-18 by Codex under the project owner's batch instructions. Accepted all 25 prompts for `content/bruh-wtf-dot-001.json` in production format version 1. Nine prompts kept their original wording and 16 were edited. No player session has been run.

## Coverage and originality

The pack spans 14 categories and 25 new template families. It names one player in 16 prompts, two in seven and three in two. Every prompt fits a three-player room. Most favor playful chaos, and the answers range from a song chorus to evidence caught on camera.

The comparison covered 125 production prompts, 11 loaded development fixtures, 34 rejection records and 10 reserved examples. No exact normalized duplicates or repeated comic premises were identified. The following cases share a setting or answer form.

- 009 and `bruh-b003-46-if-player1-player2-and-player3-became-an-infam` both use music. The new prompt asks players to turn a grocery receipt into a chorus. The older one asks for a pop trio's subject.
- 010 shares a chat setting with `bruh-b002-r04-group-chat-rent-invoice` and `bruh-b003-44-what-would-the-group-chat-name-be-for-player1`. Here a newly pinned message drives Grandma out of the chat.
- 011 and `bruh-b002-32-duo-romantic-autocorrect` both invite a romantic line. The florist discovers who the bouquet is for, while the earlier joke relies on a corrupted text.
- 021 and `dev-superpower` involve powers. The new prompt fixes the power and asks for the physical evidence of its cost.

The submitted pack had 21 player-first openings and 22 prompts using “what”. The edits reduced those counts to 10 and 12. The bus-seat bribe accepts barter, the picnic rules out the obvious cake answer and the missing sofa now exposes a secret. These changes aim to give voters more varied choices.

## Validation

Run from `server/`. Both the submitted and edited versions passed individual validation. The final checks were

```sh
npm run validate:bruh-wtf -- games/bruh-wtf/content/bruh-wtf-dot-001.json
npm run validate:bruh-wtf -- --all
```

The first command validated 25 prompts. The second validated five packs and 161 prompts, including the development fixtures. No schema, text integrity, placeholder or duplicate failures were reported. The game resolved all 25 prompts with three sample names.

## Audience and trends

All prompts use the evergreen tag. The flirting scenarios are non-explicit and the roasts concern fictional behavior. No answer requires sensitive personal information. No adult or trend-dependent tags were used.

## Decisions

| Question ID | Accepted wording | Category | Family | Premise fingerprint |
| --- | --- | --- | --- | --- |
| bruh-dot-001-001 | Original | friend-roasts | public-image-self-sabotage | wedding-slides-self-boo |
| bruh-dot-001-002 | Edited | absurd-hypotheticals | impossible-prop-tell | yoga-invisible-skates-giveaway |
| bruh-dot-001-003 | Original | social-flirting | romantic-salvage | empty-gift-romantic-spin |
| bruh-dot-001-004 | Original | pop-culture | misplaced-applause | concert-audience-ovation |
| bruh-dot-001-005 | Edited | ordinary-life | unexpected-pursuit-motive | stolen-lunch-guard-plea |
| bruh-dot-001-006 | Edited | friend-roasts | snack-contract | sandwich-bite-fine-print |
| bruh-dot-001-007 | Edited | money | petty-betrayal-auction | bus-seat-friendship-barter |
| bruh-dot-001-008 | Edited | creative-chaos | wrong-lift-opportunity | balcony-crane-penthouse-greeting |
| bruh-dot-001-009 | Edited | pop-culture | improvised-lyrics | karaoke-grocery-receipt-chorus |
| bruh-dot-001-010 | Edited | technology | brief-power-abuse | family-chat-pinned-message-exit |
| bruh-dot-001-011 | Edited | social-flirting | gesture-recipient-already-knows | florist-order-giveaway |
| bruh-dot-001-012 | Edited | pop-culture | eaten-prop-substitution | candy-ring-proposal-prop-replacement |
| bruh-dot-001-013 | Original | mystery | moving-in-visual-proof | doorbell-no-bags-move-in-tell |
| bruh-dot-001-014 | Edited | group-chaos | decoy-sacrifice | picnic-geese-cake-off-limits |
| bruh-dot-001-015 | Original | friend-roasts | horizontal-coach-hypocrisy | pushup-coach-stays-down |
| bruh-dot-001-016 | Original | money | returning-object-secret-message | returning-coin-keeper-note |
| bruh-dot-001-017 | Original | competition | winning-in-plain-sight | hide-and-seek-no-hiding-win |
| bruh-dot-001-018 | Edited | creative-chaos | commitment-through-physical-chaos | revolving-door-sock-save-face |
| bruh-dot-001-019 | Original | work-life | scent-mistaken-location | desk-candle-wrong-address |
| bruh-dot-001-020 | Edited | social-flirting | scoreboard-unwanted-reveal | bowling-crush-nickname-slip |
| bruh-dot-001-021 | Edited | fantasy-roles | supernatural-toll-trail | wall-walk-bathroom-toll |
| bruh-dot-001-022 | Edited | ordinary-life | edible-image-cut-taboo | birthday-photo-cake-cut-taboo |
| bruh-dot-001-023 | Edited | group-chaos | buried-sofa-secret | sofa-sale-rolling-evidence |
| bruh-dot-001-024 | Edited | ordinary-life | repeat-helping-disguise-fail | buffet-double-pass-tell |
| bruh-dot-001-025 | Original | fictional-worlds | imaginary-friend-returned-item | imaginary-friend-reunion-handoff |
